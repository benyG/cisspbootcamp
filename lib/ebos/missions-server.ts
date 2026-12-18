import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";

import {
  DELIVERABLE_KINDS,
  MAX_DELIVERABLES,
  MAX_EVENTS,
  type DeliverableKind,
  type MissionAction,
  type MissionBrand,
  type MissionStatus,
  type MissionsAccount,
  OPEN_STATUSES,
  type PlanPart,
  type QueueReason,
  type Verdict,
  checkAction,
  missionsAccount,
  moveProblem,
  outgoingProblem,
  queueReason,
} from "./missions";

/**
 * The storage side of EBOS's missions (lib/ebos/missions.ts has the rules):
 * tables ebos_actions and ebos_action_events. Every read and every write
 * that EBOS or an agent asks for names its brand; a mission of the other
 * brand is unknown to it. Nothing here calls, sends or publishes anything.
 */

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const isUnique = (e: unknown) => typeof e === "object" && e !== null && (e as { code?: unknown }).code === "P2002";
const trace = (type: string, payload: Prisma.InputJsonObject) => prisma.actionLog.create({ data: { type, payload } }).then(() => undefined, () => undefined);

const EVENTS = { orderBy: { id: "desc" }, take: MAX_EVENTS } as const;
/** The events come latest first (so the cap keeps the latest): put back in order. */
const inOrder = <R extends { events: unknown[] }>(row: R): R => ({ ...row, events: [...row.events].reverse() });

// ── From EBOS ──────────────────────────────────────────────────────────────

export type PlanReceipt = { accepted: string[]; already_known: string[]; rejected: Array<{ action_id: string; reason: string }> };

/** Stores the missions of an approved plan's part, once each (key: action_id). Every action sent is in the answer exactly once. */
export async function receiveMissions(part: PlanPart, now = new Date()): Promise<PlanReceipt> {
  const receipt: PlanReceipt = { accepted: [], already_known: [], rejected: [] };
  const ids = part.actions.map((a) => a.id);
  const rows = await prisma.ebosAction.findMany({ where: { actionId: { in: ids } }, select: { actionId: true, planId: true } });
  const known = new Map(rows.map((r) => [r.actionId, r.planId]));
  for (const { id, raw } of part.actions) {
    const checked = checkAction(raw, part);
    if (!checked.ok) {
      receipt.rejected.push({ action_id: id, reason: checked.reason });
      continue;
    }
    let plan = known.get(id);
    if (!plan) {
      try {
        await createMission(checked.action, part, now);
        receipt.accepted.push(id);
        continue;
      } catch (error) {
        if (!isUnique(error)) throw error;
        // The same plan sent twice at once: the other call stored it.
        plan = (await prisma.ebosAction.findUnique({ where: { actionId: id }, select: { planId: true } }))?.planId;
      }
    }
    if (plan === part.planId) receipt.already_known.push(id);
    else receipt.rejected.push({ action_id: id, reason: "known_in_another_plan" });
  }
  if (receipt.accepted.length) await trace("ebos_missions_received", { plan: part.planId, brand: part.brandId, actions: receipt.accepted });
  return receipt;
}

async function createMission(action: MissionAction, part: PlanPart, now: Date) {
  await prisma.ebosAction.create({
    data: {
      actionId: action.action_id,
      planId: part.planId,
      brandId: part.brandId,
      objectiveId: action.objective_id,
      title: action.title,
      dueOn: action.due_on,
      content: action as unknown as Prisma.InputJsonValue,
      approvalRef: part.approvalRef,
      approvedOn: part.approvedOn,
      events: { create: { event: "received", toStatus: "received", actor: "ebos", at: now } },
    },
  });
}

/** What EBOS reads back for one brand and one plan (and one mission, after its verdict). */
export async function readAccount(scope: { brandId: MissionBrand; planId: string; actionId?: string }, now = new Date()): Promise<MissionsAccount> {
  const rows = await prisma.ebosAction.findMany({
    where: { brandId: scope.brandId, planId: scope.planId, ...(scope.actionId ? { actionId: scope.actionId } : {}) },
    orderBy: { actionId: "asc" },
    take: 50,
    include: { events: EVENTS },
  });
  return missionsAccount({ brandId: scope.brandId, planId: scope.planId, missions: rows.map(inOrder) }, now);
}

/**
 * EBOS's verdict on a delivered mission. The same verdict again changes
 * nothing; another one replaces it (the events keep both). It moves no
 * status: a refused mission comes back to Ben's queue, nothing more.
 */
export async function recordVerdict(input: { actionId: string; brandId: MissionBrand; verdict: Verdict; decisionRef: string }, now = new Date()): Promise<{ ok: true; account: MissionsAccount } | { ok: false; status: 404 | 409; error: string }> {
  const find = () => prisma.ebosAction.findUnique({ where: { actionId: input.actionId }, select: { id: true, brandId: true, planId: true, status: true, verdict: true } });
  const row = await find();
  if (!row || row.brandId !== input.brandId) return { ok: false, status: 404, error: "unknown_action" };
  if (row.verdict !== input.verdict) {
    if (row.status !== "delivered") return { ok: false, status: 409, error: "not_delivered" };
    const recorded = await prisma.$transaction(async (tx) => {
      const { count } = await tx.ebosAction.updateMany({ where: { id: row.id, status: row.status, verdict: row.verdict }, data: { verdict: input.verdict, verdictRef: input.decisionRef, verdictAt: now } });
      if (count !== 1) return false;
      await tx.ebosActionEvent.create({ data: { ebosActionId: row.id, event: input.verdict, ref: input.decisionRef, actor: "ebos", at: now } });
      return true;
    });
    if (recorded) await trace("ebos_mission_verdict", { action: input.actionId, brand: row.brandId, verdict: input.verdict });
    else if ((await find())?.verdict !== input.verdict) return { ok: false, status: 409, error: "changed_meanwhile" };
  }
  return { ok: true, account: await readAccount({ brandId: input.brandId, planId: row.planId, actionId: input.actionId }, now) };
}

// ── In the product ─────────────────────────────────────────────────────────

const clean = (v: string | null | undefined) => v?.trim() || null;

/** Ben moves a mission: started, delivered (a note or a reference), blocked (a reason), closed or cancelled. */
export async function moveMission(input: { id: number; to: MissionStatus; note?: string | null; ref?: string | null }, now = new Date()): Promise<Result<{ actionId: string }>> {
  const row = await prisma.ebosAction.findUnique({ where: { id: input.id }, select: { id: true, actionId: true, status: true, verdict: true } });
  if (!row) return { ok: false, error: "Mission inconnue." };
  const note = clean(input.note);
  const ref = clean(input.ref);
  const from = row.status as MissionStatus;
  const hasDeliverable = input.to === "delivered" && !note && !ref && (await prisma.ebosActionEvent.count({ where: { ebosActionId: row.id, kind: { not: null } } })) > 0;
  const problem = moveProblem({ from, to: input.to, verdict: row.verdict, note, ref, hasDeliverable });
  if (problem) return { ok: false, error: problem };
  const delivered = input.to === "delivered";
  const moved = await prisma.$transaction(async (tx) => {
    // A new delivery waits for a new verdict.
    const { count } = await tx.ebosAction.updateMany({ where: { id: row.id, status: from, verdict: row.verdict }, data: { status: input.to, ...(delivered ? { verdict: "pending", verdictRef: null, verdictAt: null } : {}) } });
    if (count !== 1) return false;
    await tx.ebosActionEvent.create({ data: { ebosActionId: row.id, event: input.to, fromStatus: from, toStatus: input.to, kind: delivered && (note || ref) ? (ref ? "reference" : "note") : null, ref: delivered ? ref : null, note, actor: "ben", at: now } });
    return true;
  });
  if (!moved) return { ok: false, error: "La mission a changé entre-temps : relisez-la." };
  await trace("ebos_mission_updated", { action: row.actionId, from, to: input.to, by: "ben" });
  return { ok: true, actionId: row.actionId };
}

/**
 * An agent attaches what it made to a mission of one brand. A mission just
 * received becomes started; saying it is delivered stays Ben's. It records
 * a reference, nothing else: no spend, no publication, no message.
 */
export async function attachDeliverable(input: { actionId: string; brandId: MissionBrand; kind: DeliverableKind; ref?: string | null; note?: string | null; actor: string }, now = new Date()): Promise<Result<{ status: MissionStatus }>> {
  const ref = clean(input.ref);
  const note = clean(input.note);
  if (!(DELIVERABLE_KINDS as readonly string[]).includes(input.kind) || (!ref && !note)) return { ok: false, error: "Donnez une référence ou une note de ce qui est fait." };
  for (const value of [ref, note]) {
    const problem = value ? outgoingProblem(value) : null;
    if (problem) return { ok: false, error: problem };
  }
  const row = await prisma.ebosAction.findUnique({ where: { actionId: input.actionId }, select: { id: true, brandId: true, status: true } });
  if (!row || row.brandId !== input.brandId) return { ok: false, error: "Mission inconnue pour cette marque." };
  const from = row.status as MissionStatus;
  if (from === "closed" || from === "cancelled") return { ok: false, error: "Cette mission est terminée." };
  if ((await prisma.ebosActionEvent.count({ where: { ebosActionId: row.id, kind: { not: null } } })) >= MAX_DELIVERABLES) return { ok: false, error: `Déjà ${MAX_DELIVERABLES} livrables sur cette mission.` };
  const to: MissionStatus = from === "received" ? "started" : from;
  const attached = await prisma.$transaction(async (tx) => {
    const { count } = await tx.ebosAction.updateMany({ where: { id: row.id, status: from }, data: { status: to } });
    if (count !== 1) return false;
    await tx.ebosActionEvent.create({ data: { ebosActionId: row.id, event: "deliverable", fromStatus: from, toStatus: to, kind: input.kind, ref, note, actor: input.actor.slice(0, 120), at: now } });
    return true;
  });
  if (!attached) return { ok: false, error: "La mission a changé entre-temps : relisez-la." };
  await trace("ebos_mission_updated", { action: input.actionId, from, to, by: input.actor.slice(0, 120), deliverable: input.kind });
  return { ok: true, status: to };
}

/** The missions of one brand, the latest due first (admin page, agents). */
export async function listMissions(brandId: MissionBrand, opts: { openOnly?: boolean; take?: number } = {}) {
  const rows = await prisma.ebosAction.findMany({
    where: { brandId, ...(opts.openOnly ? { OR: [{ status: { in: [...OPEN_STATUSES] } }, { status: "delivered", verdict: { not: "validated" } }] } : {}) },
    orderBy: [{ dueOn: "desc" }, { actionId: "asc" }],
    take: opts.take ?? 50,
    include: { events: EVENTS },
  });
  return rows.map((r) => ({ ...inOrder(r), status: r.status as MissionStatus, content: r.content as unknown as MissionAction }));
}
export type Mission = Awaited<ReturnType<typeof listMissions>>[number];

export type DueMission = { missionId: number; brandId: MissionBrand; title: string; dueOn: string; reason: QueueReason };

/** The missions Ben has to look at today, both brands, each with its own. */
export async function missionsDue(now = new Date()): Promise<DueMission[]> {
  const rows = await prisma.ebosAction.findMany({
    where: { OR: [{ status: { in: [...OPEN_STATUSES] } }, { status: "delivered", verdict: "rejected" }] },
    orderBy: [{ dueOn: "asc" }, { actionId: "asc" }],
    take: 50,
    select: { id: true, brandId: true, title: true, dueOn: true, status: true, verdict: true },
  });
  return rows.flatMap((r) => {
    const reason = queueReason(r, now);
    return reason ? [{ missionId: r.id, brandId: r.brandId as MissionBrand, title: r.title, dueOn: r.dueOn, reason }] : [];
  });
}
