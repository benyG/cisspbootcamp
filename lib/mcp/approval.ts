import { createHmac, randomBytes } from "node:crypto";

import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";
import { env } from "@/lib/env";

import type { ApprovalState } from "./delegation";
import { sha256 } from "./oauth";

/**
 * Ben's yes to the requests an agent presents him (« Avec mon oui »),
 * redesigned after the security review of #198 (docs/VALIDATION-CONVERSATION.md §3):
 *
 * - no code ever goes through an agent: the agent opens a challenge naming
 *   the requests (id, version, fingerprint of the summary) and gives Ben a
 *   link; Ben approves on his authenticated admin page, which shows the
 *   requests as they are now;
 * - the challenge is bound to those ids, versions and fingerprints (its
 *   digest), serves once, expires, can be refused or revoked, and is refused
 *   during the emergency stop;
 * - the agent gets back an opaque receipt (a reference, never an
 *   authorization: no tool accepts one) and each request's result.
 *
 * Off until Ben switches it on (Délégation): the requests « Avec mon oui »
 * then wait for his click in Demandes, as before.
 */

export const OWNER_APPROVAL_KEY = "mcp-owner-approval";
/** How long a challenge waits for Ben. */
export const CHALLENGE_MINUTES = 30;
/** Requests in one challenge, at most. */
export const CHALLENGE_MAX = 5;

export type ChallengeItem = { id: number; kind: string; revisions: number; summarySha: string };
export type ChallengeStatus = "open" | "approved" | "refused" | "cancelled";

/** Pure: the digest of what Ben is asked to approve (ids, kinds, versions, fingerprints), in a canonical order. */
export function challengeDigest(items: readonly ChallengeItem[]): string {
  const canonical = [...items].sort((a, b) => a.id - b.id).map((i) => `${i.id}:${i.kind}:${i.revisions}:${i.summarySha}`).join("\n");
  return sha256(canonical);
}

/** An opaque, unguessable public reference for a challenge (not an authorization: its page needs Ben's session). */
export const newChallengeRef = () => randomBytes(18).toString("base64url");

/** Pure: the receipt of an approval, opaque and verifiable by the server only. */
export function receiptFor(ref: string, digest: string, decidedAt: Date, secret = env.AUTH_SECRET): string {
  return `rcpt_${createHmac("sha256", secret).update(`${ref}.${digest}.${decidedAt.toISOString()}`).digest("base64url").slice(0, 32)}`;
}

/** Pure: why a challenge cannot be decided now, or null. */
export function challengeRefusal(row: { status: string; expiresAt: Date } | null, now: Date): string | null {
  if (!row) return "Validation introuvable.";
  if (row.status !== "open") return row.status === "approved" ? "Déjà validée." : row.status === "refused" ? "Déjà refusée." : "Annulée ou révoquée.";
  if (row.expiresAt <= now) return "Expirée : demandez à l'agent de vous la présenter de nouveau.";
  return null;
}

/** For the decider and the pages: whether Ben has switched the link validation on. */
export async function approvalStatus(): Promise<{ state: ApprovalState; enabledAt: string | null }> {
  try {
    const row = await prisma.siteSetting.findUnique({ where: { key: OWNER_APPROVAL_KEY } });
    const enabledAt = (row?.value as { enabledAt?: string } | null)?.enabledAt ?? null;
    return { state: enabledAt ? "on" : "off", enabledAt };
  } catch {
    return { state: "off", enabledAt: null };
  }
}

/** « Activer » (admin session only). */
export async function enableOwnerApproval(now = new Date()): Promise<void> {
  const value = { enabledAt: now.toISOString() } as Prisma.InputJsonValue;
  await prisma.siteSetting.upsert({ where: { key: OWNER_APPROVAL_KEY }, create: { key: OWNER_APPROVAL_KEY, value }, update: { value } });
  await prisma.actionLog.create({ data: { type: "mcp_approval_enabled", payload: { at: now.toISOString() } } }).catch(() => undefined);
}

/** Revokes every open challenge (Ben's « tout révoquer », the switch off). */
export async function revokeOpenChallenges(now = new Date()): Promise<number> {
  const out = await prisma.mcpApprovalChallenge.updateMany({ where: { status: "open" }, data: { status: "cancelled", decidedAt: now } });
  return out.count;
}

/** « Désactiver »: also revokes every open challenge. */
export async function disableOwnerApproval(now = new Date()): Promise<number> {
  await prisma.siteSetting.deleteMany({ where: { key: OWNER_APPROVAL_KEY } });
  const revoked = await revokeOpenChallenges(now);
  await prisma.actionLog.create({ data: { type: "mcp_approval_disabled", payload: { at: now.toISOString(), revoked } } }).catch(() => undefined);
  return revoked;
}
