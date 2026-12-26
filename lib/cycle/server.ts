import type { Prisma } from "@prisma/client";

import { loadAdBudget } from "@/lib/ads-server";
import { prisma } from "@/lib/db";
import { pilot } from "@/lib/pilotage";
import { cohortTitle, loadPilotCohorts } from "@/lib/pilotage-server";

import { autoAttemptAllowed, clearAutoFailures, pausedMessage, recordAutoFailure } from "@/lib/auto-attempts";
import { acquireLease, releaseLease } from "@/lib/leases";

import { measureWeek } from "./measure";
import type { CycleReport } from "./report";
import {
  CYCLE_HOUR_UTC,
  CYCLE_KEY,
  type CycleMode,
  type CycleOutput,
  type CycleSettings,
  type CurveCohort,
  type Measurements,
  type PlanItem,
  type PlanPart,
  type PlanPatch,
  STRATEGY_KEY,
  type Strategy,
  applyPlanPatch,
  cohortIdsOf,
  countOf,
  curveObjectives,
  cycleDay,
  cut,
  dueForBen,
  cycleSettingsSchema,
  cycleWeekKey,
  latest,
  planFromParts,
  progressOf,
  resolveCycleSettings,
  resolveStrategy,
  strategySchema,
  syncWithPosts,
} from "./rules";

/**
 * The week's cycle (Ben, 08/12, lot 4), server side. Since
 * 26/12/2026 no model writes it: EBOS gives the missions, the Dispatcher
 * splits them (lib/agents/submissions-server.ts), and the week's plan is
 * those parts, day by day; the code measures every hour. Nothing here
 * publishes, sends or spends.
 */

// --- Settings -----------------------------------------------------------------------

export async function loadStrategy(): Promise<Strategy> {
  const row = await prisma.siteSetting.findUnique({ where: { key: STRATEGY_KEY } }).catch(() => null);
  return resolveStrategy(row?.value);
}

export async function saveStrategy(value: unknown): Promise<{ ok: true; strategy: Strategy } | { ok: false; error: string }> {
  const parsed = strategySchema.safeParse(value);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Cadre invalide." };
  await prisma.siteSetting.upsert({ where: { key: STRATEGY_KEY }, create: { key: STRATEGY_KEY, value: parsed.data }, update: { value: parsed.data } });
  return { ok: true, strategy: parsed.data };
}

export async function loadCycleSettings(): Promise<CycleSettings> {
  const row = await prisma.siteSetting.findUnique({ where: { key: CYCLE_KEY } }).catch(() => null);
  return resolveCycleSettings(row?.value);
}

export async function saveCycleSettings(value: unknown): Promise<CycleSettings> {
  const parsed = cycleSettingsSchema.parse(value);
  await prisma.siteSetting.upsert({ where: { key: CYCLE_KEY }, create: { key: CYCLE_KEY, value: parsed }, update: { value: parsed } });
  return parsed;
}

// --- Reading a cycle ------------------------------------------------------------------

export type CycleView = {
  id: number;
  weekKey: string;
  mode: CycleMode;
  status: string;
  frame: Strategy;
  output: CycleOutput;
  plan: PlanItem[];
  measurements: Measurements;
  /** The end-of-week report, once the cycle is closed (lot 4e). */
  report: CycleReport | null;
  model: string;
  createdAt: Date;
  updatedAt: Date;
};

type Row = NonNullable<Awaited<ReturnType<typeof prisma.weeklyCycle.findUnique>>>;
const toView = (row: Row): CycleView => ({
  id: row.id,
  weekKey: row.weekKey,
  mode: (row.mode === "on" ? "on" : "trial") as CycleMode,
  status: row.status,
  frame: resolveStrategy(row.frame),
  output: row.output as unknown as CycleOutput,
  plan: (row.plan as unknown as PlanItem[]) ?? [],
  measurements: (row.measurements as unknown as Measurements) ?? {},
  report: (row.report as unknown as CycleReport | null) ?? null,
  model: row.model,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});

export async function getCycle(weekKey: string): Promise<CycleView | null> {
  const row = await prisma.weeklyCycle.findUnique({ where: { weekKey } });
  return row ? toView(row) : null;
}

export async function listCycles(take = 8): Promise<Array<{ weekKey: string; mode: string }>> {
  return prisma.weeklyCycle.findMany({ orderBy: { weekKey: "desc" }, take, select: { weekKey: true, mode: true } });
}

/** The cycle's objectives with their latest count and where they stand today. */
export function cycleProgress(cycle: CycleView, now = new Date()) {
  const counts = latest(cycle.measurements);
  const day = cycleWeekKey(now) === cycle.weekKey ? cycleDay(now) : 6;
  return cycle.output.objectives.map((o) => {
    const actual = countOf(counts, o);
    return { ...o, actual, ...progressOf(o.target, actual, day) };
  });
}

// --- Opening a week ------------------------------------------------------------------------

/** Each cohort in campaign, today and on Sunday, as its curve expects (audit, 10/12). */
export async function curveCohorts(now: Date): Promise<CurveCohort[]> {
  const sunday = new Date(`${cycleWeekKey(now)}T23:59:59Z`);
  sunday.setUTCDate(sunday.getUTCDate() + 6);
  const cohorts = await loadPilotCohorts(now);
  return cohorts.map((c) => ({
    id: c.id,
    title: cohortTitle(c),
    goal: c.pilot.goal,
    paid: c.pilot.paid,
    expectedNow: c.pilot.expected,
    expectedSunday: pilot(c.input, sunday).expected,
    open: c.pilot.state !== "not_open",
  }));
}

export type CycleResult = { ok: true; weekKey: string; objectives: number; missions: number; actions: number } | { ok: false; error: string };

/** How long one writing of the cycle may hold the week. */
export const CYCLE_WRITE_LEASE_MS = 10 * 60_000;
/** After a failed writing, the cron waits this long before trying again. */
export const CYCLE_RETRY_MS = 60 * 60_000;
export const cycleWriteLease = (weekKey: string) => `cycle:write:${weekKey}`;

/**
 * Writes (or rewrites) the week's cycle, one writer at a time (EBOS P0-1):
 * two ticks, or a tick and Ben's « Réécrire », never write the same week
 * together. A failure keeps the week's
 * lease for CYCLE_RETRY_MS with its reason (the cron backs off; Ben's
 * click does not wait) and is logged, so a missing cycle has a visible cause.
 */
export async function generateCycle(now = new Date(), mode?: CycleMode, opts: { byBen?: boolean } = {}): Promise<CycleResult> {
  const weekKey = cycleWeekKey(now);
  const current = mode ?? (await loadCycleSettings()).mode;
  if (current === "off") return { ok: false, error: "Le cycle est arrêté : choisissez Essai ou Actif." };
  // A ceiling on automatic retries (lib/auto-attempts.ts): Ben's click is never capped.
  if (!opts.byBen && !(await autoAttemptAllowed("cycle", weekKey))) return { ok: false, error: pausedMessage("cycle") };
  const holder = `${opts.byBen ? "ben" : "cron"}:${now.getTime()}:${Math.random().toString(36).slice(2, 8)}`;
  let lease = await acquireLease(cycleWriteLease(weekKey), holder, CYCLE_WRITE_LEASE_MS, now);
  // Ben does not wait for the cron's back-off; he still never writes beside a running writer.
  if (!lease.ok && opts.byBen && lease.heldBy.state === "backoff") {
    await releaseLease(cycleWriteLease(weekKey), lease.heldBy.holder);
    lease = await acquireLease(cycleWriteLease(weekKey), holder, CYCLE_WRITE_LEASE_MS, now);
  }
  if (!lease.ok) {
    return { ok: false, error: lease.heldBy.state === "backoff" ? `Dernier essai en échec (${lease.heldBy.note ?? "raison inconnue"}) : nouvel essai automatique après ${lease.heldBy.expiresAt.slice(11, 16)} UTC.` : "Le cycle de la semaine est déjà en cours d'écriture." };
  }
  const r = await writeCycle(weekKey, now, current).catch((error: unknown) => {
    console.error("[cycle]", error);
    return { ok: false as const, error: "L'écriture du cycle a échoué côté serveur." };
  });
  if (r.ok) {
    await releaseLease(cycleWriteLease(weekKey), holder);
    await clearAutoFailures("cycle", weekKey);
  } else {
    await releaseLease(cycleWriteLease(weekKey), holder, { keepMs: CYCLE_RETRY_MS, now, note: r.error, state: "backoff" });
    await prisma.actionLog.create({ data: { type: "cycle_failed", payload: { weekKey, error: r.error.slice(0, 300), by: opts.byBen ? "ben" : "cron" } } }).catch(() => undefined);
    if (!opts.byBen) await recordAutoFailure("cycle", weekKey, now);
  }
  return r;
}

/** The parts of the week: those of its days, and the earlier ones not finished or not scheduled yet. */
async function weekParts(weekKey: string): Promise<PlanPart[]> {
  const sunday = new Date(new Date(`${weekKey}T00:00:00Z`).getTime() + 6 * 86_400_000).toISOString().slice(0, 10);
  const since = new Date(new Date(`${weekKey}T00:00:00Z`).getTime() - 21 * 86_400_000).toISOString().slice(0, 10);
  const rows = await prisma.agentTask.findMany({ where: { step: "mission", day: { gte: since, lte: sunday } }, orderBy: { id: "asc" }, take: 300, select: { id: true, brandId: true, assignee: true, title: true, brief: true, status: true, day: true, channel: true, ebosActionId: true, deliverables: true, error: true } });
  if (!rows.length) return [];
  const postOf = (r: (typeof rows)[number]) => (Array.isArray(r.deliverables) ? (r.deliverables as Array<{ kind?: string; id?: number }>) : []).filter((d) => d.kind === "post" && d.id).at(-1)?.id;
  const [missions, posts] = await Promise.all([
    prisma.ebosAction.findMany({ where: { id: { in: rows.flatMap((r) => (r.ebosActionId ? [r.ebosActionId] : [])) } }, select: { id: true, actionId: true } }),
    prisma.marketingPost.findMany({ where: { id: { in: rows.flatMap((r) => postOf(r) ?? []) } }, select: { id: true, topic: true, publishedAt: true, linkedinUrn: true, scheduledFor: true, publishError: true, autoReview: true } }),
  ]);
  const actionIds = new Map(missions.map((m) => [m.id, m.actionId]));
  const byId = new Map(posts.map((p) => [p.id, p]));
  return rows.map((r) => {
    const p = byId.get(postOf(r) ?? 0);
    return {
      id: r.id, brandId: r.brandId, assignee: r.assignee, title: r.title ?? "", brief: r.brief, status: r.status, day: r.day ?? weekKey, channel: r.channel,
      missionId: r.ebosActionId ? (actionIds.get(r.ebosActionId) ?? null) : null, reason: r.error,
      post: p ? { id: p.id, topic: p.topic ?? "", state: p.publishedAt || p.linkedinUrn ? "out" : p.scheduledFor || p.publishError || p.autoReview ? "held" : "free" } : null,
    };
  });
}

/** This week's plan, brought up to date with the missions' parts. Called after each run of the team, and every hour. */
export async function syncCyclePlan(now = new Date()): Promise<number> {
  const weekKey = cycleWeekKey(now);
  const row = await prisma.weeklyCycle.findUnique({ where: { weekKey }, select: { plan: true } });
  if (!row) return 0;
  const before = (row.plan as unknown as PlanItem[]) ?? [];
  const plan = planFromParts(before, await weekParts(weekKey), weekKey, now);
  if (JSON.stringify(plan) === JSON.stringify(before)) return 0;
  await prisma.weeklyCycle.update({ where: { weekKey }, data: { plan: plan as unknown as Prisma.InputJsonValue } });
  return plan.filter((p) => p.missionId).length;
}

/**
 * Opens (or rewrites) the week, by code only: EBOS's missions are its
 * objectives, the cohorts' curves its measures, the missions' parts its
 * plan. Without a mission, it says so and invents nothing. Ben's frame is
 * kept with the week: every agent reads it as its limits.
 */
async function writeCycle(weekKey: string, now: Date, current: Exclude<CycleMode, "off">): Promise<CycleResult> {
  const sunday = new Date(new Date(`${weekKey}T00:00:00Z`).getTime() + 6 * 86_400_000).toISOString().slice(0, 10);
  const [stored, curve, ads, parts, row, missions] = await Promise.all([
    loadStrategy(),
    curveCohorts(now).then(curveObjectives),
    loadAdBudget(now).catch(() => null),
    weekParts(weekKey),
    prisma.weeklyCycle.findUnique({ where: { weekKey }, select: { plan: true } }),
    prisma.ebosAction.findMany({ where: { brandId: { in: ["cissp", "ia"] }, status: { notIn: ["closed", "cancelled"] }, OR: [{ dueOn: { gte: weekKey, lte: sunday } }, { status: { in: ["received", "started", "blocked"] } }] }, orderBy: [{ dueOn: "asc" }, { id: "asc" }], take: 40, select: { actionId: true, brandId: true, title: true } }),
  ]);
  // One ad budget (audit, 10/12): the week's comes from the cohorts' campaign budgets, not from a figure typed apart.
  const frame = { ...stored, adsBudgetUsd: ads?.weeklyUsd ?? 0 };
  const plan = planFromParts((row?.plan as unknown as PlanItem[]) ?? [], parts, weekKey, now);
  const of = (brand: string) => missions.filter((m) => m.brandId === brand).length;
  const output: CycleOutput = {
    summary: missions.length
      ? `${missions.length} mission${missions.length > 1 ? "s" : ""} d’EBOS cette semaine (CISSP Bootcamp : ${of("cissp")}, Bâtisseur IA : ${of("ia")}). Le Dispatcher les répartit entre les agents ; le plan se remplit à mesure.`
      : "Aucune mission d’EBOS cette semaine : les agents font seulement le service du jour (prospects chauds, inscriptions en attente).",
    objectives: curve,
    strategy: { diagnosis: "", priorities: missions.slice(0, 5).map((m) => cut(m.title, 240)), channels: [], contentMix: "", budget: "", risks: [] },
    communication: { keyMessage: "", themes: [] },
    sources: [], baseline: [], hypotheses: [], plan: [],
  };
  const measurements: Measurements = { [now.toISOString().slice(0, 10)]: await measureWeek(weekKey, now, cohortIdsOf(curve)) };
  const data = {
    mode: current,
    status: "active",
    frame: frame as unknown as Prisma.InputJsonValue,
    output: output as unknown as Prisma.InputJsonValue,
    plan: plan as unknown as Prisma.InputJsonValue,
    measurements: measurements as unknown as Prisma.InputJsonValue,
    model: "EBOS",
  };
  await prisma.weeklyCycle.upsert({ where: { weekKey }, create: { weekKey, ...data }, update: data });
  await prisma.actionLog.create({ data: { type: "cycle_written", payload: { weekKey, mode: current, objectives: curve.length, missions: missions.length, actions: plan.length } } });
  return { ok: true, weekKey, objectives: curve.length, missions: missions.length, actions: plan.length };
}

// --- Measuring ------------------------------------------------------------------------

/**
 * Today's counts for the week's cycle, stored under today's date; and what
 * the code can see for itself in the plan: an item whose post went out is
 * done (lot 4c).
 */
export async function measureCycle(now = new Date()): Promise<boolean> {
  const weekKey = cycleWeekKey(now);
  const row = await prisma.weeklyCycle.findUnique({ where: { weekKey }, select: { measurements: true, plan: true, output: true } });
  if (!row) return false;
  const objectives = (row.output as unknown as CycleOutput | null)?.objectives ?? [];
  const measurements = { ...((row.measurements as unknown as Measurements) ?? {}), [now.toISOString().slice(0, 10)]: await measureWeek(weekKey, now, cohortIdsOf(objectives)) };
  const plan = (row.plan as unknown as PlanItem[]) ?? [];
  const postIds = plan.flatMap((p) => p.postIds ?? []);
  const published = postIds.length ? new Set((await prisma.marketingPost.findMany({ where: { id: { in: postIds }, OR: [{ publishedAt: { not: null } }, { linkedinUrn: { not: null } }] }, select: { id: true } })).map((p) => p.id)) : new Set<number>();
  const synced = syncWithPosts(plan, published);
  await prisma.weeklyCycle.update({ where: { weekKey }, data: { measurements: measurements as unknown as Prisma.InputJsonValue, ...(synced.changed ? { plan: synced.plan as unknown as Prisma.InputJsonValue } : {}) } });
  await syncCyclePlan(now);
  return true;
}

/**
 * One change to this week's plan (lot 4c): the pilot reports what it did
 * (done, requested, failed, a note, the posts it wrote), Ben closes his own
 * items. The rules (applyPlanPatch) keep Ben's items his.
 */
export async function updatePlanItem(itemId: string, patch: PlanPatch, by: "agent" | "ben", now = new Date()): Promise<{ ok: true; item: PlanItem } | { ok: false; error: string }> {
  const weekKey = cycleWeekKey(now);
  const row = await prisma.weeklyCycle.findUnique({ where: { weekKey }, select: { plan: true } });
  if (!row) return { ok: false, error: "Pas de cycle cette semaine." };
  const r = applyPlanPatch((row.plan as unknown as PlanItem[]) ?? [], itemId, patch, by);
  if (!r.ok) return r;
  await prisma.weeklyCycle.update({ where: { weekKey }, data: { plan: r.plan as unknown as Prisma.InputJsonValue } });
  await prisma.actionLog.create({ data: { type: "cycle_plan_update", payload: { weekKey, itemId, by, ...patch } } });
  return { ok: true, item: r.item };
}

/** Ben's items due today or before in this week's plan, for his action queue. */
export async function benItemsDue(now = new Date()): Promise<PlanItem[]> {
  const row = await prisma.weeklyCycle.findUnique({ where: { weekKey: cycleWeekKey(now) }, select: { plan: true } });
  return row ? dueForBen((row.plan as unknown as PlanItem[]) ?? [], cycleDay(now)) : [];
}

/**
 * From the cron: writes the week's cycle when it is missing (Monday from
 * CYCLE_HOUR_UTC, or later in the week if it was off), then measures.
 * The guardrails' general stop and the « cycle » switch are checked by
 * the caller.
 */
export async function runCycle(now = new Date()): Promise<"off" | "written" | "measured" | "failed" | "waiting" | "busy" | "paused"> {
  const { mode } = await loadCycleSettings();
  if (mode === "off") return "off";
  const weekKey = cycleWeekKey(now);
  const exists = await prisma.weeklyCycle.findUnique({ where: { weekKey }, select: { id: true } });
  if (!exists) {
    if (cycleDay(now) === 0 && now.getUTCHours() < CYCLE_HOUR_UTC) return "waiting";
    const r = await generateCycle(now, mode);
    if (!r.ok) {
      // Paused after too many automatic failures this week (lib/auto-attempts.ts): no call was made.
      if (r.error === pausedMessage("cycle")) return "paused";
      console.error("[cycle]", r.error);
      // Another writer, or the back-off after a failure: not a new failure.
      return /déjà en cours|nouvel essai automatique/.test(r.error) ? "busy" : "failed";
    }
    return "written";
  }
  return (await measureCycle(now)) ? "measured" : "failed";
}
