import { prisma } from "@/lib/db";
import { automationRuns } from "@/lib/guardrails";
import { loadGuardrails } from "@/lib/guardrails-server";
import { acquireLease, markOnce, readMark, releaseLease } from "@/lib/leases";
import { type PilotAction, runPilotAgent } from "@/lib/pilot/agent";

import { workerBrief, startParts, loadBoardSettings, teamSpentToday } from "./submissions-server";
import { BUDGET_REASON, SUB_STEP, deliverablesOfRow, isWorker } from "./submissions";
import { AGENTS, displayName } from "./registry";
import { effectiveSkill } from "./skill-store-server";
import { skillInstructions } from "./skills";
import { TEAM_FEATURE, internalNote, TRIAL_NOTE, type TeamRunner, type TeamSettings, resolveTeamSettings, teamAllows, teamGuard, teamRunDue, teamSettingsSchema } from "./team";

/**
 * The internal agents' runs (Ben, 15/12): settings in site settings
 * (`agent-run:<id>`), the same loop as the pilot (lib/pilot/agent.ts) with
 * the agent's skill, tools and guard, the guardrails' general stop and the
 * AI budget. A worker runs when it holds a part (wake-server.ts), the
 * Strategist on its weekday, either on Ben's click. Each run leaves two
 * journal lines: `agent_run_started`, then `agent_run` with its report.
 */

const KEY = (id: TeamRunner) => `agent-run:${id}`;
const STALE_MS = 15 * 60_000;

export async function loadTeamSettings(id: TeamRunner): Promise<TeamSettings> {
  const row = await prisma.siteSetting.findUnique({ where: { key: KEY(id) } });
  return resolveTeamSettings(row?.value);
}

export async function saveTeamSettings(id: TeamRunner, raw: unknown): Promise<TeamSettings> {
  const next = teamSettingsSchema.parse(raw);
  await prisma.siteSetting.upsert({ where: { key: KEY(id) }, create: { key: KEY(id), value: next }, update: { value: next } });
  await prisma.actionLog.create({ data: { type: "agent_run_settings_saved", payload: { agent: id, mode: next.mode, hourUtc: next.hourUtc, weekday: next.weekday, paidImages: next.paidImages, by: "ben" } } });
  return next;
}

export type TeamRun = { at: string; trigger: string; mode: string; status: string; actions: PilotAction[]; report: string; error: string | null };

export async function lastTeamRuns(id: TeamRunner, take = 5): Promise<TeamRun[]> {
  const rows = await prisma.actionLog.findMany({ where: { type: "agent_run", payload: { path: "$.agent", equals: id } }, orderBy: { createdAt: "desc" }, take, select: { createdAt: true, payload: true } });
  return rows.map((r) => {
    const p = (r.payload ?? {}) as Partial<TeamRun>;
    return { at: r.createdAt.toISOString(), trigger: String(p.trigger ?? ""), mode: String(p.mode ?? ""), status: String(p.status ?? ""), actions: Array.isArray(p.actions) ? p.actions : [], report: String(p.report ?? ""), error: p.error ?? null };
  });
}

/** The skill as the agent reads it: its SKILL.md, and the shared rules it points to. */
export function instructionsOf(id: TeamRunner, skill: Awaited<ReturnType<typeof effectiveSkill>>): string {
  const rules = skill.files["references/regles-communes.md"];
  return [skillInstructions(skill), rules ? `\n\n# references/regles-communes.md\n\n${rules}` : "", `\n\n${internalNote(id)}`].join("");
}

export type TeamOutcome = "off" | "stopped" | "not_due" | "running" | "done" | "incomplete" | "failed";

/** The team's budget of the day, asked before each turn of a run: spent, the run writes its report and the rest waits for tomorrow. */
export async function dayBudgetGate(now = new Date()): Promise<string | null> {
  const [settings, spent] = await Promise.all([loadBoardSettings(), teamSpentToday(now)]);
  return spent >= settings.dailyBudgetUsd ? BUDGET_REASON : null;
}

/** One run of an internal agent: on Ben's click (admin), for the parts it holds (wake), or the Strategist's weekly note (cron) when due. */
export async function runTeamAgent(id: TeamRunner, opts: { trigger: "cron" | "admin" | "wake"; now?: Date }): Promise<{ outcome: TeamOutcome }> {
  const now = opts.now ?? new Date();
  const [settings, guardrails] = await Promise.all([loadTeamSettings(id), loadGuardrails()]);
  if (settings.mode === "off") return { outcome: "off" };
  if (!automationRuns(guardrails, "team")) return { outcome: "stopped" };
  const day = now.toISOString().slice(0, 10);
  if (opts.trigger === "cron") {
    if (!teamRunDue(settings, now, Boolean(await readMark(`team:${id}:${day}`)))) return { outcome: "not_due" };
  }
  const holder = `${opts.trigger}:${now.getTime()}:${Math.random().toString(36).slice(2, 8)}`;
  const lease = await acquireLease(`team-run:${id}`, holder, STALE_MS, now);
  if (!lease.ok) return { outcome: "running" };
  try {
    if (opts.trigger === "cron" && !(await markOnce(`team:${id}:${day}`, { at: now.toISOString() }))) return { outcome: "not_due" };
    return await execute(id, settings, opts.trigger, now);
  } finally {
    await releaseLease(`team-run:${id}`, holder).catch(() => undefined);
  }
}

async function execute(id: TeamRunner, settings: TeamSettings, trigger: "cron" | "admin" | "wake", now: Date): Promise<{ outcome: TeamOutcome }> {
  const skill = await effectiveSkill(id);
  const mode = settings.mode as Exclude<TeamSettings["mode"], "off">;
  const startedAt = now.toISOString();
  await prisma.actionLog.create({ data: { type: "agent_run_started", payload: { agent: id, trigger, mode, startedAt } } });
  // Its board: the parts it holds, with their mission. In trial, nothing is taken in hand.
  const context = isWorker(id) ? (await workerBrief(id)) || "TON TABLEAU : aucune partie ne t'est confiée. Dis-le en une phrase et arrête-toi." : undefined;
  if (isWorker(id) && mode === "on") await startParts(id, now);
  // The posts the review sent back: the only ones the Copywriter corrects itself.
  const editable = id === "copywriter" ? (await prisma.agentTask.findMany({ where: { step: SUB_STEP, assignee: id, status: "running", returns: { gt: 0 } }, select: { deliverables: true } })).flatMap((p) => deliverablesOfRow(p.deliverables).filter((d) => d.kind === "post").map((d) => d.id)) : [];
  const result = await runPilotAgent({
    mode,
    brief: settings.brief,
    now,
    instructions: instructionsOf(id, skill),
    context,
    // The Strategist's weekly note is outside the day's budget: it must not miss its Thursday.
    ...(id === "strategist" ? {} : { gate: () => dayBudgetGate() }),
    as: {
      clientId: `agent:${id}`,
      clientName: displayName(id),
      feature: TEAM_FEATURE[id],
      allow: (tool) => teamAllows(id, tool, mode),
      guard: teamGuard(id, mode, { paidImages: settings.paidImages, editable }),
      trialNote: TRIAL_NOTE,
      maxToolCalls: settings.maxToolCalls,
    },
  }).catch((error: unknown) => {
    console.error(`[team] ${id}`, error);
    return { status: "failed" as const, report: "", actions: [] as PilotAction[], error: "Le passage a échoué côté serveur." };
  });
  await prisma.actionLog.create({
    data: {
      type: "agent_run",
      payload: { agent: id, system: AGENTS[id].system, trigger, mode, startedAt, status: result.status, maxToolCalls: settings.maxToolCalls, actions: result.actions.slice(0, settings.maxToolCalls * 2), report: result.report.slice(0, 6000), error: result.error?.slice(0, 500) ?? null, skill: { origin: skill.origin, sha256: skill.sha256.slice(0, 12) } },
    },
  });
  const outcome = result.status === "stopped" ? "stopped" : result.status;
  return { outcome };
}
