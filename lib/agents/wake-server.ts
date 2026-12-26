import { syncCyclePlan } from "@/lib/cycle/server";
import { prisma } from "@/lib/db";
import { automationRuns } from "@/lib/guardrails";
import { loadGuardrails } from "@/lib/guardrails-server";
import { acquireLease, releaseLease } from "@/lib/leases";
import { loadPilot, runPilot } from "@/lib/pilot/server";

import type { AgentId } from "./registry";
import { WORKERS, type WorkItem, type Worker, coordinatorWork, heldReason, wakeDue, workerWork } from "./submissions";
import { chainState, loadBoardSettings, reviewSubmitted, teamSpentToday } from "./submissions-server";
import { loadTeamSettings, runTeamAgent } from "./team-server";

/**
 * The team chains by itself (26/12/2026). One pass, every 15 minutes and
 * right after each event (a mission received or refused, a run finished):
 * what was handed in is reviewed, then the one agent that has something to
 * do and may run now is woken. When another is due, the route knocks again:
 * a mission goes from EBOS to its delivery without a click. Nothing runs
 * under the general stop, out of hours, past the day's budget or past an
 * agent's runs of the day: what waits is read again at the next pass.
 */

export type WakeResult = { state: "stopped" | "busy" | "ran"; reviewed?: number; woken?: AgentId; outcome?: string; why?: string; held?: Partial<Record<AgentId, string>>; again: boolean };

const LEASE = "team-wake";
const LEASE_MS = 6 * 60_000;

type Runs = { today: number; lastAt: Date | null; handledAt: Date | null };

/** An agent's runs: how many today, the last one, and the last that dealt with its work in this mode (a run that died did not). */
async function runsOf(agent: "dispatcher" | Worker, mode: string, now: Date): Promise<Runs> {
  const day = new Date(`${now.toISOString().slice(0, 10)}T00:00:00Z`);
  if (agent === "dispatcher") {
    const rows = await prisma.pilotRun.findMany({ orderBy: { startedAt: "desc" }, take: 20, select: { startedAt: true, status: true, mode: true } });
    return { today: rows.filter((r) => r.startedAt >= day).length, lastAt: rows[0]?.startedAt ?? null, handledAt: rows.find((r) => r.mode === mode && r.status !== "failed" && r.status !== "stopped")?.startedAt ?? null };
  }
  const of = (type: string, take: number) => prisma.actionLog.findMany({ where: { type, payload: { path: "$.agent", equals: agent } }, orderBy: { id: "desc" }, take, select: { createdAt: true, payload: true } });
  const [started, ended] = await Promise.all([of("agent_run_started", 20), of("agent_run", 20)]);
  const done = ended.map((r) => r.payload as { mode?: string; status?: string; startedAt?: string } | null).find((p) => p?.startedAt && p.mode === mode && p.status !== "failed" && p.status !== "stopped");
  return { today: started.filter((r) => r.createdAt >= day).length, lastAt: started[0]?.createdAt ?? null, handledAt: done?.startedAt ? new Date(done.startedAt) : null };
}

/** Who has something to do now, the coordinator first, and why the others are held. */
export async function dueAgents(now: Date, allowed: { pilot: boolean; team: boolean }): Promise<{ due: Array<{ agent: "dispatcher" | Worker; work: WorkItem }>; held: Partial<Record<AgentId, string>> }> {
  const [state, settings, spentTodayUsd] = await Promise.all([chainState(), loadBoardSettings(), teamSpentToday(now)]);
  const due: Array<{ agent: "dispatcher" | Worker; work: WorkItem }> = [];
  const held: Partial<Record<AgentId, string>> = {};
  const agents: Array<"dispatcher" | Worker> = ["dispatcher", ...WORKERS];
  for (const agent of agents) {
    const work = agent === "dispatcher" ? coordinatorWork(state.missions, state.subs) : workerWork(agent, state.subs);
    // A production asked for another brand by EBOS is the Videographer's too.
    if (agent === "videographer") for (const m of await prisma.productionMission.findMany({ where: { status: "requested" }, orderBy: { id: "asc" }, take: 5, select: { createdAt: true, missionId: true } })) work.push({ since: m.createdAt, why: `production demandée : ${m.missionId}` });
    if (!work.length) continue;
    if (!(agent === "dispatcher" ? allowed.pilot : allowed.team)) { held[agent] = "Les garde-fous l’arrêtent."; continue; }
    const mode = agent === "dispatcher" ? (await loadPilot()).mode : (await loadTeamSettings(agent)).mode;
    if (mode === "off") { held[agent] = "Cet agent est arrêté : ses parties l’attendent."; continue; }
    const runs = await runsOf(agent, mode, now);
    const item = wakeDue(work, runs.handledAt, now, mode === "trial");
    if (!item) continue;
    const why = heldReason({ settings, now, spentTodayUsd, runsToday: runs.today, lastRunAt: runs.lastAt });
    if (why) held[agent] = why;
    else due.push({ agent, work: item });
  }
  return { due, held };
}

/** One pass of the chain. `again`: another agent is due right now. */
export async function wakeTeam(now = new Date()): Promise<WakeResult> {
  const guardrails = await loadGuardrails();
  const allowed = { pilot: automationRuns(guardrails, "pilot"), team: automationRuns(guardrails, "team") };
  if (!allowed.pilot && !allowed.team) return { state: "stopped", again: false };
  const holder = `wake:${now.getTime()}:${Math.random().toString(36).slice(2, 8)}`;
  if (!(await acquireLease(LEASE, holder, LEASE_MS, now)).ok) return { state: "busy", again: false };
  try {
    // The Strategist's weekly note, on its own day and outside the day's budget.
    if (allowed.team) {
      const note = await runTeamAgent("strategist", { trigger: "cron", now });
      if (["done", "incomplete", "failed"].includes(note.outcome)) return { state: "ran", woken: "strategist", outcome: note.outcome, again: true };
    }
    const settings = await loadBoardSettings();
    const reviews = (await teamSpentToday(now)) < settings.dailyBudgetUsd ? await reviewSubmitted(now) : { reviewed: 0, waiting: 0 };
    const first = await dueAgents(now, allowed);
    const next = first.due[0];
    if (!next) {
      await syncCyclePlan(now).catch(() => undefined);
      return { state: "ran", reviewed: reviews.reviewed, held: first.held, again: reviews.reviewed > 0 && reviews.waiting > 0 && !("error" in reviews && reviews.error) };
    }
    const run = next.agent === "dispatcher" ? await runPilot({ now, trigger: "wake" }) : await runTeamAgent(next.agent, { trigger: "wake", now });
    await syncCyclePlan(new Date()).catch(() => undefined);
    const after = new Date();
    const more = (await dueAgents(after, allowed)).due.length > 0 || (await prisma.agentTask.count({ where: { step: "mission", status: "submitted", review: { path: "$.verdict", equals: "pending" } } })) > 0;
    // A run that could not start (another one holds it) is not asked again at once.
    const started = !["running", "off", "stopped", "not_due"].includes(run.outcome);
    return { state: "ran", reviewed: reviews.reviewed, woken: next.agent, why: next.work.why, outcome: run.outcome, held: first.held, again: started && more };
  } finally {
    await releaseLease(LEASE, holder).catch(() => undefined);
  }
}
