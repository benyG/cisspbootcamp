import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";
import { attachDeliverable } from "@/lib/ebos/missions-server";
import { automationRuns } from "@/lib/guardrails";
import { loadGuardrails } from "@/lib/guardrails-server";
import { acquireLease, releaseLease } from "@/lib/leases";
import { ALL_TOOLS } from "@/lib/mcp/catalog";
import { type PilotAction, runPilotAgent } from "@/lib/pilot/agent";

import {
  type ChainBrand,
  type ChainMode,
  type ChainStep,
  type Deliverable,
  CHAIN_STEPS,
  MAX_ATTEMPTS,
  MAX_CHAINS_PER_DAY,
  STEP_TOOL_CALLS,
  childKey,
  chainInputSchema,
  deliverablesOf,
  ebosAccount,
  nextStep,
  rootKey,
  stepBrief,
  stepGuard,
  verdictLine,
} from "./delegation";
import { AGENTS, type AgentId, displayName } from "./registry";
import { effectiveSkill } from "./skill-store-server";
import { TEAM_FEATURE, TRIAL_NOTE, isTeamRunner, teamAllows, teamGuard } from "./team";
import { instructionsOf, loadTeamSettings } from "./team-server";

/**
 * Agent-to-agent delegation (direction, 19/12/2026, R01): persistent tasks
 * (agent_tasks), one step per call so a request never outlives its function,
 * each step received and run under its own agent identity, with a lease per
 * chain, ceilings, a journal line per run and, at the end, the Dispatcher's
 * account to EBOS when the chain answers an EBOS mission.
 */

type Result<T> = ({ ok: true } & T) | { ok: false; error: string };

const LEASE_MS = 10 * 60_000;
const LEVEL = new Map(ALL_TOOLS.map((t) => [t.name, t.level] as const));

/** Starts a chain: the Dispatcher's root and its first assignment. Never runs the model. */
export async function startChain(raw: unknown, by: string, now = new Date()): Promise<Result<{ rootId: number }>> {
  const parsed = chainInputSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Marque, objectif (10 à 600 caractères) et mode sont requis." };
  const input = parsed.data;
  if (!automationRuns(await loadGuardrails(), "team")) return { ok: false, error: "Les garde-fous arrêtent les agents : rien n’est lancé." };
  if (input.ebosActionId) {
    const mission = await prisma.ebosAction.findUnique({ where: { id: input.ebosActionId }, select: { brandId: true, status: true } });
    if (!mission || mission.brandId !== input.brand) return { ok: false, error: "Cette mission EBOS n’est pas de cette marque." };
    if (mission.status === "closed" || mission.status === "cancelled") return { ok: false, error: "Cette mission EBOS est terminée." };
  }
  const open = await prisma.agentTask.count({ where: { parentId: null, brandId: input.brand, status: { in: ["assigned", "running"] } } });
  if (open) return { ok: false, error: "Une chaîne est déjà en cours pour cette marque : terminez-la ou annulez-la." };
  const day = now.toISOString().slice(0, 10);
  const today = await prisma.agentTask.count({ where: { parentId: null, brandId: input.brand, createdAt: { gte: new Date(`${day}T00:00:00Z`) } } });
  if (today >= MAX_CHAINS_PER_DAY) return { ok: false, error: `Déjà ${MAX_CHAINS_PER_DAY} chaînes aujourd’hui pour cette marque.` };
  try {
    const root = await prisma.$transaction(async (tx) => {
      const r = await tx.agentTask.create({
        data: { brandId: input.brand, ebosActionId: input.ebosActionId, step: "root", assignee: "dispatcher", assignedBy: by.slice(0, 20), mode: input.mode, brief: input.objective, status: "running", receivedAt: now, startedAt: now, idempotencyKey: rootKey(input.brand, day, today + 1) },
      });
      await assign(tx, r, CHAIN_STEPS[0].step, CHAIN_STEPS[0].assignee, now);
      return r;
    });
    await journal("agent_task_assigned", { chain: root.id, brand: input.brand, step: CHAIN_STEPS[0].step, from: "dispatcher", to: CHAIN_STEPS[0].assignee, by });
    return { ok: true, rootId: root.id };
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return { ok: false, error: "Une chaîne vient d’être lancée : rechargez la page." };
    throw e;
  }
}

type Tx = Prisma.TransactionClient;
type Root = { id: number; brandId: string; mode: string };

/** The Dispatcher assigns one step (idempotent: the step's key exists once). */
async function assign(tx: Tx | typeof prisma, root: Root, step: ChainStep, assignee: AgentId, now: Date) {
  const key = childKey(root.id, step);
  const found = await tx.agentTask.findUnique({ where: { idempotencyKey: key } });
  if (found) return found;
  return tx.agentTask.create({ data: { parentId: root.id, brandId: root.brandId, step, assignee, assignedBy: "dispatcher", mode: root.mode, brief: "", idempotencyKey: key, createdAt: now } });
}

export type AdvanceOutcome = "advanced" | "complete" | "running" | "blocked" | "failed" | "stopped" | "unknown";

/**
 * Advances a chain by one step: the assigned agent receives its task, runs it
 * under its own identity, and the Dispatcher assigns the next step. A failed
 * step is tried again on the next call (MAX_ATTEMPTS), never duplicated.
 */
export async function advanceChain(rootId: number, now = new Date(), deps: { run?: typeof runPilotAgent } = {}): Promise<{ outcome: AdvanceOutcome; message: string }> {
  const root = await prisma.agentTask.findUnique({ where: { id: rootId }, include: { children: { orderBy: { id: "asc" } } } });
  if (!root || root.parentId !== null) return { outcome: "unknown", message: "Chaîne inconnue." };
  if (root.status !== "running") return { outcome: "complete", message: "Cette chaîne est terminée." };
  if (!automationRuns(await loadGuardrails(), "team")) return { outcome: "stopped", message: "Les garde-fous arrêtent les agents." };
  const holder = `chain:${now.getTime()}:${Math.random().toString(36).slice(2, 8)}`;
  const lease = await acquireLease(`agent-chain:${root.id}`, holder, LEASE_MS, now);
  if (!lease.ok) return { outcome: "running", message: "Une étape de cette chaîne est déjà en cours." };
  try {
    const step = nextStep(root.children);
    if (!step) return await closeChain(root.id, now);
    const task = root.children.find((c) => c.step === step.step) ?? (await assign(prisma, root, step.step, step.assignee, now));
    if (task.status === "failed" && task.attempts >= MAX_ATTEMPTS) {
      await prisma.agentTask.update({ where: { id: root.id }, data: { status: "failed", finishedAt: now, error: `Étape ${step.step} en échec après ${MAX_ATTEMPTS} essais.` } });
      return { outcome: "failed", message: `L’étape ${step.step} a échoué ${MAX_ATTEMPTS} fois : chaîne arrêtée.` };
    }
    return await runStep(root, task, step.step, now, deps.run ?? runPilotAgent);
  } finally {
    await releaseLease(`agent-chain:${root.id}`, holder).catch(() => undefined);
  }
}

async function runStep(
  root: { id: number; brandId: string; mode: string; brief: string; ebosActionId: number | null },
  task: { id: number; assignee: string; attempts: number },
  step: ChainStep,
  now: Date,
  run: typeof runPilotAgent,
): Promise<{ outcome: AdvanceOutcome; message: string }> {
  const assignee = task.assignee as AgentId;
  const brand = root.brandId as ChainBrand;
  const chainMode = root.mode as ChainMode;
  // The agent's own setting holds: off stops the step, trial keeps it read-only.
  let pilotMode: "trial" | "on" = "trial";
  if (isTeamRunner(assignee)) {
    const settings = await loadTeamSettings(assignee);
    if (settings.mode === "off") {
      await prisma.agentTask.update({ where: { id: task.id }, data: { status: "blocked", error: `${AGENTS[assignee].system} est arrêté (Admin › Équipe).` } });
      return { outcome: "blocked", message: `${AGENTS[assignee].system} est arrêté : mettez-le en Essai ou Actif, puis relancez l’étape.` };
    }
    pilotMode = chainMode === "read" ? "trial" : settings.mode;
  }
  const done = await prisma.agentTask.findMany({ where: { parentId: root.id, status: "done" }, orderBy: { id: "asc" }, select: { step: true, report: true } });
  const mission = root.ebosActionId ? await prisma.ebosAction.findUnique({ where: { id: root.ebosActionId }, select: { actionId: true, title: true } }) : null;
  const brief = stepBrief({ step, brand, mode: chainMode, objective: root.brief, ebosMission: mission ? `${mission.actionId} — ${mission.title}` : null, done });
  // Received: by the assignee, under its identity.
  await prisma.agentTask.update({ where: { id: task.id }, data: { status: "running", brief, receivedAt: now, startedAt: now, attempts: { increment: 1 }, error: null } });
  await journal("agent_task_received", { chain: root.id, task: task.id, step, agent: assignee });

  const chainGuard = stepGuard({ step, mode: chainMode, brand });
  const ownGuard = isTeamRunner(assignee) ? teamGuard(assignee, pilotMode, {}) : null;
  const made: Deliverable[] = [];
  const skill = isTeamRunner(assignee) ? await effectiveSkill(assignee) : null;
  const result = await run({
    mode: pilotMode,
    brief,
    now,
    instructions: isTeamRunner(assignee) && skill ? instructionsOf(assignee, skill) : undefined,
    onResult: (tool, text, ok) => {
      if (ok) made.push(...deliverablesOf(tool, text));
    },
    as: {
      clientId: `agent:${assignee}`,
      clientName: displayName(assignee),
      feature: isTeamRunner(assignee) ? TEAM_FEATURE[assignee] : "pilot",
      allow: (tool) => (isTeamRunner(assignee) ? teamAllows(assignee, tool) : tool.level === "read"),
      guard: (tool, args) => chainGuard(tool, args, LEVEL.get(tool) ?? "write") ?? ownGuard?.(tool, args) ?? null,
      trialNote: TRIAL_NOTE,
      maxToolCalls: STEP_TOOL_CALLS[step],
    },
  }).catch((error: unknown) => {
    console.error(`[chain] ${root.id} ${step}`, error);
    return { status: "failed" as const, report: "", actions: [] as PilotAction[], error: "Le passage a échoué côté serveur." };
  });
  const log = await prisma.actionLog.create({
    data: { type: "agent_run", payload: { agent: assignee, system: AGENTS[assignee].system, trigger: "chain", chain: root.id, task: task.id, step, mode: pilotMode, status: result.status, actions: result.actions.slice(0, 24), report: result.report.slice(0, 6000), error: result.error?.slice(0, 500) ?? null } },
  });
  const ok = result.status === "done" || result.status === "incomplete";
  await prisma.agentTask.update({
    where: { id: task.id },
    data: { status: ok ? "done" : "failed", report: result.report.slice(0, 12_000) || null, deliverables: made as unknown as Prisma.InputJsonValue, error: ok ? (result.error?.slice(0, 500) ?? null) : (result.error ?? "Échec").slice(0, 500), runLogId: log.id, finishedAt: new Date() },
  });
  await journal(ok ? "agent_task_done" : "agent_task_failed", { chain: root.id, task: task.id, step, agent: assignee, deliverables: made.length });
  if (!ok) return { outcome: "failed", message: `${AGENTS[assignee].system} n’a pas fini son étape : ${result.error ?? "échec"}. Relancez pour un nouvel essai.` };
  // The Dispatcher assigns the next step at once (it runs on the next call).
  const idx = CHAIN_STEPS.findIndex((s) => s.step === step);
  const next = CHAIN_STEPS[idx + 1];
  if (next) {
    await assign(prisma, { id: root.id, brandId: root.brandId, mode: root.mode }, next.step, next.assignee, new Date());
    await journal("agent_task_assigned", { chain: root.id, step: next.step, from: "dispatcher", to: next.assignee });
    return { outcome: "advanced", message: `${AGENTS[assignee].system} a rendu son étape ; Dispatcher confie la suivante à ${AGENTS[next.assignee].system}.` };
  }
  return await closeChain(root.id, new Date());
}

/** Ends a chain: the root takes the control's verdict; EBOS gets the account (its own verdict stays separate). */
async function closeChain(rootId: number, now: Date): Promise<{ outcome: AdvanceOutcome; message: string }> {
  const root = await prisma.agentTask.findUnique({ where: { id: rootId }, include: { children: true } });
  if (!root) return { outcome: "unknown", message: "Chaîne inconnue." };
  const control = root.children.find((c) => c.step === "control");
  const deliverables = root.children.flatMap((c) => (Array.isArray(c.deliverables) ? (c.deliverables as Deliverable[]) : []));
  const verdict = verdictLine(control?.report ?? null);
  let ebos = "";
  if (root.ebosActionId) {
    const mission = await prisma.ebosAction.findUnique({ where: { id: root.ebosActionId }, select: { actionId: true, brandId: true } });
    if (mission) {
      const r = await attachDeliverable({ actionId: mission.actionId, brandId: mission.brandId as ChainBrand, kind: "report", ref: `chain:${root.id}`, note: ebosAccount({ verdictLine: verdict, deliverables }), actor: "Dispatcher" }, now);
      ebos = r.ok ? " Compte rendu déposé sur la mission EBOS (verdict EBOS en attente)." : ` Compte rendu EBOS non déposé : ${r.error}`;
    }
  }
  await prisma.agentTask.update({ where: { id: root.id }, data: { status: "done", report: `${verdict}${ebos}`.slice(0, 2000), deliverables: deliverables as unknown as Prisma.InputJsonValue, finishedAt: now } });
  await journal("agent_chain_done", { chain: root.id, brand: root.brandId, deliverables: deliverables.length });
  return { outcome: "complete", message: `Chaîne terminée. ${verdict}${ebos}` };
}

/** Cancels an open chain (Ben). */
export async function cancelChain(rootId: number, now = new Date()): Promise<boolean> {
  const { count } = await prisma.agentTask.updateMany({ where: { OR: [{ id: rootId, parentId: null }, { parentId: rootId }], status: { in: ["assigned", "running", "failed", "blocked"] } }, data: { status: "cancelled", finishedAt: now } });
  return count > 0;
}

/** The latest chains, with their steps (Admin › Équipe). */
export async function recentChains(take = 6) {
  return prisma.agentTask.findMany({ where: { parentId: null }, orderBy: { id: "desc" }, take, include: { children: { orderBy: { id: "asc" } } } });
}

async function journal(type: string, payload: Record<string, unknown>) {
  await prisma.actionLog.create({ data: { type, payload: payload as Prisma.InputJsonValue } }).catch(() => undefined);
}
