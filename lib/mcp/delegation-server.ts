import { prisma } from "@/lib/db";
import { loadGuardrails } from "@/lib/guardrails-server";

import { approvalStatus } from "./approval";
import { DELEGATION_KEY, type Delegation, type Level, chosenLevel, decider, resolveDelegation } from "./delegation";
import { KIND_LABEL, decideRequest } from "./requests";
import { reviewRequest } from "./validator";

/** Ben's delegation settings; « Moi seul » everywhere when nothing is stored or the database is unreachable. */
export async function loadDelegation(): Promise<Delegation> {
  try {
    const row = await prisma.siteSetting.findUnique({ where: { key: DELEGATION_KEY } });
    return resolveDelegation(row?.value);
  } catch {
    return resolveDelegation(null);
  }
}

export async function saveDelegation(next: Delegation): Promise<Delegation> {
  const value = resolveDelegation(next);
  await prisma.siteSetting.upsert({ where: { key: DELEGATION_KEY }, create: { key: DELEGATION_KEY, value }, update: { value } });
  return value;
}

const dayStart = (now: Date) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

/** Requests decided without Ben since midnight (UTC). */
export async function autoDecidedToday(now = new Date()): Promise<number> {
  return prisma.mcpRequest.count({ where: { decidedBy: { in: ["agent", "validator"] }, decidedAt: { gte: dayStart(now) } } });
}

/**
 * A stricter level this very request calls for (Ben, 16/12, réponse 5): an
 * IA date that people already hold a seat on, whose time changes or that
 * closes, needs at least Ben's yes, whatever its kind is set to.
 */
export async function requestCeiling(kind: string, payload: unknown): Promise<Level | undefined> {
  if (kind !== "cohorts_ia_day_update") return undefined;
  const p = payload as { id?: number; start?: string; closed?: boolean; before?: { start?: string; closed?: boolean } } | null;
  if (!p?.id || !p.before) return undefined;
  const touchesPeople = p.start !== p.before.start || (p.closed === true && p.before.closed !== true);
  if (!touchesPeople) return undefined;
  // People on it: a seat on the date, or a registration or a held seat on its entry (J1). Unreadable: treated as taken.
  const day = await prisma.iaDay.findUnique({ where: { id: p.id }, select: { _count: { select: { seats: true } }, cohort: { select: { _count: { select: { registrations: true, seatHolds: true } } } } } }).catch(() => undefined);
  if (day === undefined) return "ben_chat";
  const people = (day?._count.seats ?? 0) + (day?.cohort?._count.registrations ?? 0) + (day?.cohort?._count.seatHolds ?? 0);
  return people > 0 ? "ben_chat" : undefined;
}

/**
 * Pure: the stored delegation brought under today's ceilings (16/12), and
 * the kinds that went down to « Avec mon oui » on the way.
 */
export function capDelegation(d: Delegation): { capped: Delegation; lowered: string[] } {
  const levels: Record<string, Level> = {};
  const lowered: string[] = [];
  for (const [kind, wanted] of Object.entries(d.levels)) {
    const level = chosenLevel(kind, d);
    if (level !== wanted && level === "ben_chat") lowered.push(kind);
    if (level !== "ben") levels[kind] = level;
  }
  return { capped: { ...d, levels }, lowered };
}

export const LOWERED_KEY = "mcp-delegation-lowered";

/**
 * Once after the 16/12 deploy (and whenever a ceiling goes down again): the
 * stored levels above their ceiling are rewritten, journaled with before
 * and after, and the kinds brought down to « Avec mon oui » are kept for
 * the delegation page to list, until Ben saves it.
 */
export async function capStoredDelegation(now = new Date()): Promise<string[]> {
  const before = await loadDelegation();
  const { capped, lowered } = capDelegation(before);
  if (JSON.stringify(capped.levels) !== JSON.stringify(before.levels)) {
    await saveDelegation(capped);
    await prisma.actionLog.create({ data: { type: "mcp_delegation_saved", payload: { before, after: capped, by: "plafonds du 16/12", at: now.toISOString() } } }).catch(() => undefined);
    if (lowered.length) await prisma.siteSetting.upsert({ where: { key: LOWERED_KEY }, create: { key: LOWERED_KEY, value: lowered }, update: { value: lowered } });
  }
  const row = await prisma.siteSetting.findUnique({ where: { key: LOWERED_KEY } }).catch(() => null);
  return Array.isArray(row?.value) ? (row!.value as string[]) : [];
}

export type DelegationOutcome =
  | { by: "ben"; note: string | null }
  | { by: "ben_chat"; note: null }
  | { by: "agent" | "validator"; ok: boolean; message: string; note: string | null };

/**
 * Right after a request is written: applies Ben's delegation for its kind.
 * « Moi seul » and « Avec mon oui » leave it pending. « Agent seul » runs it now. « Avec
 * contrôle » asks the validator; approved, it runs; otherwise it stays
 * pending for Ben with the validator's note. Every run goes through
 * decideRequest, the same path as Ben's click (claimed once, journaled).
 */
export async function applyDelegation(request: { id: number; kind: string; summary: string; payload: unknown; clientName: string; revisions?: number }, now = new Date()): Promise<DelegationOutcome> {
  const [settings, guardrails, autoToday, approval, ceiling] = await Promise.all([loadDelegation(), loadGuardrails(), autoDecidedToday(now), approvalStatus(), requestCeiling(request.kind, request.payload)]);
  const { level, reason } = decider(request.kind, settings, { stopped: guardrails.stopped, autoToday, approval: approval.state, ceiling });
  // « Avec mon oui »: it waits for Ben's yes on his admin page, through a validation the agent presents (request_approval).
  if (level === "ben_chat") return { by: "ben_chat", note: null };
  if (level === "ben") {
    if (reason) await prisma.mcpRequest.update({ where: { id: request.id }, data: { reviewNote: reason } });
    return { by: "ben", note: reason };
  }
  if (level === "checked") {
    const review = await reviewRequest({ kindLabel: KIND_LABEL[request.kind] ?? request.kind, summary: request.summary, payload: request.payload, clientName: request.clientName });
    await prisma.mcpRequest.update({ where: { id: request.id }, data: { reviewNote: `Validateur : ${review.reason}` } });
    if (review.decision !== "approve") return { by: "ben", note: review.reason };
    // Only the version the validator read runs.
    const out = await decideRequest(request.id, true, now, "validator", request.revisions);
    return { by: "validator", ok: out.ok, message: out.ok ? out.message : out.error, note: review.reason };
  }
  const out = await decideRequest(request.id, true, now, "agent", request.revisions);
  return { by: "agent", ok: out.ok, message: out.ok ? out.message : out.error, note: null };
}
