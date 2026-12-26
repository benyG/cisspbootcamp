import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { automationRuns } from "@/lib/guardrails";
import { loadGuardrails } from "@/lib/guardrails-server";

import { dayBudgetGate } from "@/lib/agents/team-server";
import { effectiveSkill } from "@/lib/agents/skill-store-server";
import { skillInstructions } from "@/lib/agents/skills";
import { chainState, coordinatorBrief } from "@/lib/agents/submissions-server";

import { type PilotAction, runPilotAgent } from "./agent";
import { acquireLease, markOnce, releaseLease } from "@/lib/leases";

import { PILOT_KEY, PILOT_MODE_LABEL, PILOT_SERVICE_TOOL_CALLS, PILOT_STALE_MINUTES, type PilotSettings, pilotPlan, resolvePilot } from "./rules";

/** Ben's pilot settings; « Arrêté » when nothing is stored or the database is unreachable. */
export async function loadPilot(): Promise<PilotSettings> {
  try {
    const row = await prisma.siteSetting.findUnique({ where: { key: PILOT_KEY } });
    return resolvePilot(row?.value);
  } catch {
    return resolvePilot(null);
  }
}

export async function savePilot(next: PilotSettings): Promise<PilotSettings> {
  const value = resolvePilot(next);
  await prisma.siteSetting.upsert({ where: { key: PILOT_KEY }, create: { key: PILOT_KEY, value }, update: { value } });
  return value;
}

export type RunOutcome = "off" | "stopped" | "not_due" | "running" | "done" | "incomplete" | "failed";

/** The lease that keeps two runs from ever overlapping (cron ticks, a resume, Ben's click). */
const RUN_LEASE = "pilot:run";

/** What the previous run of the day already did, for its resume: it must not do it again. */
export function resumeBrief(previous: { error: string | null; actions: PilotAction[] }): string {
  const done = previous.actions.map((a) => `- ${a.tool} ${a.args}${a.ok ? "" : " (refusé ou en échec)"}`);
  return [
    `REPRISE : le passage précédent d'aujourd'hui s'est interrompu (${previous.error ?? "raison inconnue"}). Il avait déjà appelé ces outils :`,
    done.length ? done.join("\n") : "- aucun",
    "Ne refais rien de ce qui est déjà fait : relis list_requests et weekly_cycle avant d'agir ; une demande déjà en attente ne se refait pas. Si l'issue d'une action est incertaine, vérifie son état avant de la retenter. Termine le plan du jour, puis rends ton rapport.",
  ].join("\n");
}

/**
 * One run of the pilot (EBOS P0-1): the cron calls it every tick; it runs
 * once a day, and resumes once if that run died, with only the calls the
 * day has left (`force` is Ben's « Lancer maintenant »). Skipped when the
 * pilot is off, its automation is switched off, or the general stop is on.
 * A lease keeps runs from overlapping and a once-only mark per day keeps
 * two ticks from both starting the day's run. The report goes to Ben by
 * e-mail and stays on the Pilote page; a run cut by a ceiling is reported
 * as such. « wake » (26/12) is a run asked by the chain, beside the day's own
 * (lib/agents/wake-server.ts, which counts the runs of the day and the
 * budget): a mission to split, a part to decide; no e-mail for those, the
 * board shows them.
 */
export async function runPilot(opts: { now?: Date; trigger?: "cron" | "admin" | "wake"; force?: boolean } = {}): Promise<{ outcome: RunOutcome; runId?: number }> {
  const now = opts.now ?? new Date();
  const [settings, guardrails] = await Promise.all([loadPilot(), loadGuardrails()]);
  if (settings.mode === "off") return { outcome: "off" };
  if (!automationRuns(guardrails, "pilot")) return { outcome: "stopped" };

  // A run that died with its function stops blocking the next one.
  await prisma.pilotRun.updateMany({ where: { status: "running", startedAt: { lt: new Date(now.getTime() - PILOT_STALE_MINUTES * 60_000) } }, data: { status: "failed", error: "Interrompu (délai dépassé).", finishedAt: now } });
  const day = now.toISOString().slice(0, 10);
  const today = await prisma.pilotRun.findMany({ where: { startedAt: { gte: new Date(`${day}T00:00:00Z`) } }, orderBy: { startedAt: "asc" }, select: { id: true, trigger: true, status: true, actions: true, error: true } });
  const plan = opts.trigger === "wake" ? wakePlan(today, settings.maxToolCalls) : pilotPlan(now, today.filter((r) => r.trigger !== "wake" || r.status === "running").map((r) => ({ trigger: r.trigger, status: r.status, actions: Array.isArray(r.actions) ? r.actions.length : 0 })), opts.force, settings.maxToolCalls);
  if (plan.kind === "none") return { outcome: plan.reason === "running" ? "running" : "not_due" };

  const holder = `${plan.kind}:${now.getTime()}:${Math.random().toString(36).slice(2, 8)}`;
  const lease = await acquireLease(RUN_LEASE, holder, PILOT_STALE_MINUTES * 60_000, now);
  if (!lease.ok) return { outcome: "running" };
  try {
    // The day's run and its single resume start once, even if two ticks got here together.
    if (plan.kind !== "admin" && plan.kind !== "wake" && !(await markOnce(`pilot:${day}:${plan.kind}`, { at: now.toISOString(), holder }))) return { outcome: "not_due" };
    const previous = plan.kind === "resume" ? today[today.length - 1] : undefined;
    const resume = previous ? resumeBrief({ error: previous.error, actions: (previous.actions as unknown as PilotAction[]) ?? [] }) : undefined;
    return await execute(settings, plan.kind === "new" ? "cron" : plan.kind, plan.maxToolCalls, now, resume);
  } finally {
    await releaseLease(RUN_LEASE, holder).catch(() => undefined);
  }
}

const wakePlan = (today: Array<{ status: string }>, cap: number) => (today.at(-1)?.status === "running" ? { kind: "none" as const, reason: "running" } : { kind: "wake" as const, maxToolCalls: cap });

async function execute(settings: PilotSettings, trigger: "cron" | "resume" | "admin" | "wake", calls: number, now: Date, resume?: string): Promise<{ outcome: RunOutcome; runId: number }> {
  const run = await prisma.pilotRun.create({ data: { mode: settings.mode, trigger, startedAt: now } });
  const actions: PilotAction[] = [];
  // Its board, given with the first message; with nothing on it, the day is the service alone: a short run.
  const [state, context] = await Promise.all([chainState().catch(() => null), coordinatorBrief(now).catch(() => "TON TABLEAU n'a pas pu être lu : commence par team_board.")]);
  const maxToolCalls = state && !state.missions.length && !state.subs.length ? Math.min(calls, PILOT_SERVICE_TOOL_CALLS) : calls;
  // The Dispatcher's skill (imported by Ben, or the repository's): the pilot's instructions.
  const skill = await effectiveSkill("dispatcher");
  const result = await runPilotAgent({
    mode: settings.mode as Exclude<PilotSettings["mode"], "off">,
    brief: settings.brief,
    instructions: skillInstructions(skill),
    now,
    maxToolCalls,
    resume,
    context,
    // Ben's own click is not held by the day's budget; the month's always is.
    ...(trigger === "admin" ? {} : { gate: () => dayBudgetGate() }),
    onAction: async (a) => {
      actions.push(a);
      // The journal is the checkpoint: a resume reads what this run already did.
      await prisma.pilotRun.update({ where: { id: run.id }, data: { actions: actions as unknown as Prisma.InputJsonValue } }).catch(() => undefined);
    },
  }).catch((error: unknown) => {
    console.error("[pilot] run", error);
    return { status: "failed" as const, report: "", actions, error: "Le passage a échoué côté serveur." };
  });

  await prisma.pilotRun.update({
    where: { id: run.id },
    data: { status: result.status, report: result.report || null, actions: result.actions as unknown as Prisma.InputJsonValue, error: result.error?.slice(0, 500) ?? null, finishedAt: new Date() },
  });
  await prisma.actionLog.create({ data: { type: "pilot_run", payload: { runId: run.id, mode: settings.mode, trigger, status: result.status, actions: result.actions.length, skill: { origin: skill.origin, sha256: skill.sha256.slice(0, 12) } } } }).catch(() => undefined);

  if (trigger === "wake") return { outcome: result.status, runId: run.id };
  const link = `${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/admin/equipe#pilote`;
  const incomplete = result.status !== "done";
  const { sendEmail } = await import("@/lib/messaging/email");
  await sendEmail({
    to: env.ADMIN_EMAIL,
    subject: `Pilote automatique (${PILOT_MODE_LABEL[settings.mode].toLowerCase()}) · ${trigger === "resume" ? "reprise · " : ""}${result.status === "failed" ? "passage interrompu" : incomplete ? "la suite reprend demain" : "rapport du jour"}`,
    text: [
      "Bonjour Ben,",
      "",
      // A cut run says so before its report, even when the report reads as finished.
      ...(incomplete && result.report ? [`${(result.error ?? "Arrêté avant la fin.").replace(/\.?$/, ".")} Ce qui reste attend au tableau et reprend au prochain passage.`, ""] : []),
      result.report || `Le passage n'a pas pu se terminer : ${result.error ?? "raison inconnue"}.`,
      "",
      `${result.actions.length} action(s) d'outil sur ${maxToolCalls} au plus, dont ${result.actions.filter((a) => !a.ok).length} en échec. Le détail et les réglages : ${link}`,
      "Les demandes en attente : " + `${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/admin/mcp/demandes`,
    ].join("\n"),
  }).catch(() => undefined);

  return { outcome: result.status === "failed" ? "failed" : result.status === "done" ? "done" : result.status === "incomplete" ? "incomplete" : "stopped", runId: run.id };
}
