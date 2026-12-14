import { prisma } from "@/lib/db";
import { loadGuardrails } from "@/lib/guardrails-server";

import { DELEGATION_KEY, type Delegation, decider, resolveDelegation } from "./delegation";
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

export type DelegationOutcome =
  | { by: "ben"; note: string | null }
  | { by: "agent" | "validator"; ok: boolean; message: string; note: string | null };

/**
 * Right after a request is written: applies Ben's delegation for its kind.
 * « Moi seul » leaves it pending. « Agent seul » runs it now. « Avec
 * contrôle » asks the validator; approved, it runs; otherwise it stays
 * pending for Ben with the validator's note. Every run goes through
 * decideRequest, the same path as Ben's click (claimed once, journaled).
 */
export async function applyDelegation(request: { id: number; kind: string; summary: string; payload: unknown; clientName: string; revisions?: number }, now = new Date()): Promise<DelegationOutcome> {
  const [settings, guardrails, autoToday] = await Promise.all([loadDelegation(), loadGuardrails(), autoDecidedToday(now)]);
  const { level, reason } = decider(request.kind, settings, { stopped: guardrails.stopped, autoToday });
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
