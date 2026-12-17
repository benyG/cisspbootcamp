import { createHash, randomBytes } from "node:crypto";

import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { loadGuardrails } from "@/lib/guardrails-server";

import { isAggregateClient } from "./aggregate-access";
import { approvalStatus, consumeApprovalCode } from "./approval";
import { type Level, decider } from "./delegation";
import { autoDecidedToday, loadDelegation, requestCeiling } from "./delegation-server";
import { ToolError } from "./protocol";
import { KIND_LABEL, decideRequest } from "./requests";

/**
 * Ben's approval of « Avec mon oui » requests (docs/VALIDATION-CONVERSATION.md
 * §3, reworked after the review of #198):
 * 1. the agent asks with the request ids only (request_approval); the server
 *    freezes each one's version and summary fingerprint in a one-time
 *    challenge, valid CHALLENGE_MINUTES, and hands the agent a link;
 * 2. on that admin page (Ben's Google session), Ben reads the requests from
 *    the database and types his 6-digit code: the code never goes through an
 *    agent;
 * 3. the agent that asked collects a one-time opaque receipt
 *    (approval_status), kept here as its sha256 only, valid RECEIPT_MINUTES;
 * 4. approve_request spends the receipt once and runs each request through
 *    decideRequest, Ben's own path, only at the frozen version.
 * A batch is checked all together before Ben's code is spent; the requests
 * then run one by one: an e-mail sent stays sent if the next one fails.
 * The general stop, a revocation or disabling the code validation stops
 * every step.
 */

export const CHALLENGE_MINUTES = 15;
export const RECEIPT_MINUTES = 10;
/** Open challenges per agent at once: no flood of links. */
export const MAX_OPEN_PER_CLIENT = 5;
export const MAX_REQUESTS = 5;

export type Frozen = { id: number; revisions: number; summarySha: string };
type RequestRow = { id: number; kind: string; status: string; expiresAt: Date; revisions: number; summary: string; payload: unknown; humanReviewRequired: boolean };

export const sha256 = (value: string) => createHash("sha256").update(value, "utf8").digest("hex");
export const summarySha = (summary: string) => sha256(summary);
export const challengeUrl = (id: string) => `${env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "")}/admin/mcp/valider/${id}`;

/** Pure: why a request cannot go through the code validation now, or null. */
export function requestRefusal(row: RequestRow | null | undefined, id: number, level: Level | undefined, now: Date, frozen?: Frozen): string | null {
  if (!row) return `Demande n°${id} introuvable.`;
  if (row.status !== "pending" || row.expiresAt <= now) return `Demande n°${id} déjà traitée ou expirée.`;
  if (frozen && (row.revisions !== frozen.revisions || summarySha(row.summary) !== frozen.summarySha)) return `Demande n°${id} modifiée depuis la demande de validation : elle doit être redemandée.`;
  if (row.humanReviewRequired) return `Demande n°${id} corrigée par un superviseur : seul le clic de Ben dans Demandes peut la valider.`;
  if (level !== "ben_chat") return `Demande n°${id} (${KIND_LABEL[row.kind] ?? row.kind}) n'est pas au niveau « Avec mon oui » en ce moment : Ben la valide dans Demandes.`;
  return null;
}

/** Pure: the frozen list stored with a challenge, or null when unreadable. */
export function readFrozen(value: unknown): Frozen[] | null {
  if (!Array.isArray(value) || value.length < 1 || value.length > MAX_REQUESTS) return null;
  const out: Frozen[] = [];
  for (const v of value) {
    const f = v as Partial<Frozen>;
    if (!Number.isInteger(f.id) || !Number.isInteger(f.revisions) || typeof f.summarySha !== "string" || !/^[0-9a-f]{64}$/.test(f.summarySha)) return null;
    out.push({ id: f.id!, revisions: f.revisions!, summarySha: f.summarySha });
  }
  return out;
}

/** The level in force for pending requests now: their kind's, lowered by their own ceiling, the code validation's state and the general stop. */
export async function levelsInForce(rows: { id: number; kind: string; payload: unknown }[], now: Date): Promise<Map<number, Level>> {
  const [settings, guardrails, autoToday, approval] = await Promise.all([loadDelegation(), loadGuardrails(), autoDecidedToday(now), approvalStatus(now)]);
  const out = new Map<number, Level>();
  for (const r of rows) {
    const ceiling = await requestCeiling(r.kind, r.payload);
    out.set(r.id, decider(r.kind, settings, { stopped: guardrails.stopped, autoToday, approval: approval.state, ceiling }).level);
  }
  return out;
}

const SELECT = { id: true, kind: true, status: true, expiresAt: true, revisions: true, summary: true, payload: true, humanReviewRequired: true } as const;

async function loadRequests(ids: number[]): Promise<Map<number, RequestRow>> {
  const rows = await prisma.mcpRequest.findMany({ where: { id: { in: ids } }, select: SELECT });
  return new Map(rows.map((r) => [r.id, r]));
}

/** Every request still exactly as frozen and at « Avec mon oui »; the refusals otherwise. */
async function checkFrozen(frozen: Frozen[], now: Date): Promise<{ rows: Map<number, RequestRow>; refusals: string[] }> {
  const rows = await loadRequests(frozen.map((f) => f.id));
  const levels = await levelsInForce([...rows.values()].filter((r) => r.status === "pending"), now);
  const refusals = frozen.map((f) => requestRefusal(rows.get(f.id), f.id, levels.get(f.id), now, f)).filter((r): r is string => r !== null);
  return { rows, refusals };
}

/** An OAuth client Ben authorised to read and act; never an in-process agent (no row), never an aggregate identity. */
export async function requireActingClient(clientId: string): Promise<void> {
  const client = await prisma.mcpClient.findUnique({ where: { clientId }, select: { authorizedAt: true, readOnly: true } });
  if (!client?.authorizedAt || client.readOnly) throw new ToolError("Client non autorisé en lecture et actions : Ben valide dans Admin › Prise MCP › Demandes.");
  if (await isAggregateClient(clientId)) throw new ToolError("Identité agrégats : pas de validation de demande.");
}

async function requireCodeValidation(now: Date): Promise<void> {
  const [guardrails, approval] = await Promise.all([loadGuardrails(), approvalStatus(now)]);
  if (guardrails.stopped) throw new ToolError("Arrêt général des garde-fous : la validation par code est suspendue. Ben valide dans Admin › Prise MCP › Demandes.");
  if (approval.state === "off") throw new ToolError("La validation par code n'est pas activée : Ben valide dans Admin › Prise MCP › Demandes.");
  if (approval.state === "locked") throw new ToolError("Validation par code verrouillée après des codes faux : Ben valide dans Demandes.");
}

const log = (type: string, payload: Record<string, unknown>) => prisma.actionLog.create({ data: { type, payload: payload as object } }).catch(() => undefined);

/** 1. The agent asks: ids only; the server freezes what Ben will read. */
export async function createChallenge(ids: number[], ctx: { clientId: string; clientName: string; now: Date }) {
  const { now } = ctx;
  await requireActingClient(ctx.clientId);
  await requireCodeValidation(now);
  const unique = [...new Set(ids)];
  if (unique.length < 1 || unique.length > MAX_REQUESTS) throw new ToolError(`De 1 à ${MAX_REQUESTS} demandes différentes.`);
  const open = await prisma.mcpApprovalChallenge.count({ where: { clientId: ctx.clientId, status: "pending", expiresAt: { gt: now } } });
  if (open >= MAX_OPEN_PER_CLIENT) throw new ToolError(`Déjà ${open} validations en attente de Ben pour vous : attendez sa réponse ou qu'elles expirent.`);
  const rows = await loadRequests(unique);
  const levels = await levelsInForce([...rows.values()].filter((r) => r.status === "pending"), now);
  const refusals = unique.map((id) => requestRefusal(rows.get(id), id, levels.get(id), now)).filter((r): r is string => r !== null);
  if (refusals.length) throw new ToolError(`Aucune validation demandée. ${refusals.join(" ")}`);
  const frozen: Frozen[] = unique.map((id) => ({ id, revisions: rows.get(id)!.revisions, summarySha: summarySha(rows.get(id)!.summary) }));
  const id = randomBytes(16).toString("hex");
  const expiresAt = new Date(now.getTime() + CHALLENGE_MINUTES * 60_000);
  await prisma.mcpApprovalChallenge.create({ data: { id, clientId: ctx.clientId, clientName: ctx.clientName.slice(0, 120), requests: frozen, expiresAt } });
  await log("mcp_approval_requested", { challengeId: id, clientId: ctx.clientId, requestIds: unique, at: now.toISOString() });
  return { id, url: challengeUrl(id), expiresAt, frozen, rows };
}

export type ChallengeView = {
  id: string;
  clientName: string;
  status: "pending" | "approved" | "used" | "revoked" | "expired";
  expiresAt: Date;
  approvedAt: Date | null;
  usedAt: Date | null;
  requests: { id: number; kind: string; summary: string; changed: string | null }[];
  blocked: string[];
};

const effectiveStatus = (c: { status: string; expiresAt: Date; receiptExpiresAt: Date | null; approvedAt: Date | null }, now: Date): ChallengeView["status"] => {
  if (c.status === "pending" && c.expiresAt <= now) return "expired";
  if (c.status === "approved" && c.receiptExpiresAt && c.receiptExpiresAt <= now) return "expired";
  if (c.status === "approved" && !c.receiptExpiresAt && c.approvedAt && c.approvedAt.getTime() + RECEIPT_MINUTES * 60_000 <= now.getTime()) return "expired";
  return c.status as ChallengeView["status"];
};

/** 2. What the admin page shows: the requests as they are in the database, flagged when they moved. */
export async function loadChallengeView(id: string, now = new Date()): Promise<ChallengeView | null> {
  if (!/^[0-9a-f]{32}$/.test(id)) return null;
  const c = await prisma.mcpApprovalChallenge.findUnique({ where: { id } });
  if (!c) return null;
  const frozen = readFrozen(c.requests) ?? [];
  const { rows, refusals } = await checkFrozen(frozen, now);
  return {
    id: c.id,
    clientName: c.clientName,
    status: effectiveStatus(c, now),
    expiresAt: c.expiresAt,
    approvedAt: c.approvedAt,
    usedAt: c.usedAt,
    requests: frozen.map((f) => {
      const r = rows.get(f.id);
      return { id: f.id, kind: r?.kind ?? "", summary: r?.summary ?? "", changed: requestRefusal(r, f.id, "ben_chat", now, f) };
    }),
    blocked: refusals,
  };
}

/** 2. Ben's code, typed on the admin page (admin session checked by the caller). */
export async function confirmChallenge(id: string, code: string, now = new Date()): Promise<{ ok: true } | { ok: false; error: string }> {
  const c = await prisma.mcpApprovalChallenge.findUnique({ where: { id } });
  if (!c || effectiveStatus(c, now) !== "pending") return { ok: false, error: "Cette demande de validation n’est plus ouverte (déjà traitée, expirée ou révoquée)." };
  try {
    await requireCodeValidation(now);
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Validation par code indisponible." };
  }
  const frozen = readFrozen(c.requests);
  if (!frozen) return { ok: false, error: "Demande de validation illisible : refusez-la." };
  // All together before the code is spent.
  const { refusals } = await checkFrozen(frozen, now);
  if (refusals.length) return { ok: false, error: `Rien n’a été validé, votre code n’a pas servi. ${refusals.join(" ")}` };
  const check = await consumeApprovalCode(code, now);
  if (!check.ok) return { ok: false, error: check.error };
  const claimed = await prisma.mcpApprovalChallenge.updateMany({ where: { id, status: "pending", expiresAt: { gt: now } }, data: { status: "approved", approvedAt: now } });
  if (claimed.count !== 1) return { ok: false, error: "Cette demande de validation vient d’être traitée ailleurs." };
  await log("mcp_approval_confirmed", { challengeId: id, clientId: c.clientId, requestIds: frozen.map((f) => f.id), at: now.toISOString() });
  return { ok: true };
}

/** Ben refuses or withdraws it (admin session checked by the caller): nothing can run with it any more. */
export async function revokeChallenge(id: string, now = new Date()): Promise<boolean> {
  const out = await prisma.mcpApprovalChallenge.updateMany({ where: { id, status: { in: ["pending", "approved"] } }, data: { status: "revoked", revokedAt: now } });
  if (out.count) await log("mcp_approval_revoked", { challengeId: id, at: now.toISOString() });
  return out.count === 1;
}

/** Every open challenge and unused receipt, at once (code validation disabled or reset). */
export async function revokeAllChallenges(now = new Date()): Promise<number> {
  const out = await prisma.mcpApprovalChallenge.updateMany({ where: { status: { in: ["pending", "approved"] } }, data: { status: "revoked", revokedAt: now } });
  if (out.count) await log("mcp_approval_revoked", { all: true, count: out.count, at: now.toISOString() });
  return out.count;
}

/** 3. Where it stands, for the agent that asked; once approved, its one-time receipt. */
export async function challengeStatusFor(id: string, ctx: { clientId: string; now: Date }) {
  const { now } = ctx;
  await requireActingClient(ctx.clientId);
  const c = /^[0-9a-f]{32}$/.test(id) ? await prisma.mcpApprovalChallenge.findUnique({ where: { id } }) : null;
  // Another agent's challenge reads as unknown.
  if (!c || c.clientId !== ctx.clientId) throw new ToolError("Demande de validation inconnue.");
  const status = effectiveStatus(c, now);
  if (status === "pending") return { statut: "en attente de Ben", lien: challengeUrl(c.id), expire: c.expiresAt };
  if (status === "expired") return { statut: "expirée : rien n'a été fait. Redemandez la validation si Ben le souhaite." };
  if (status === "revoked") return { statut: "refusée ou annulée par Ben : rien n'a été fait." };
  if (status === "used") return { statut: "déjà exécutée avec son reçu." };
  if (c.receiptHash) return { statut: "validée par Ben ; le reçu a déjà été remis. Il ne se remet qu'une fois." };
  const receipt = `rcpt_${randomBytes(24).toString("base64url")}`;
  const receiptExpiresAt = new Date(now.getTime() + RECEIPT_MINUTES * 60_000);
  const issued = await prisma.mcpApprovalChallenge.updateMany({ where: { id: c.id, status: "approved", receiptHash: null }, data: { receiptHash: sha256(receipt), receiptExpiresAt } });
  if (issued.count !== 1) return { statut: "validée par Ben ; le reçu a déjà été remis. Il ne se remet qu'une fois." };
  return { statut: "validée par Ben", recu: receipt, expire: receiptExpiresAt, rappel: `Appelez approve_request avec ce reçu dans les ${RECEIPT_MINUTES} minutes. Il ne sert qu'une fois ; ne le recopiez nulle part.` };
}

export type ApproveResult = { demandes: { demande: number; statut: "exécutée" | "échec"; message: string }[] };

/** 4. The receipt, once: each request runs through Ben's path, only at the version he read. */
export async function runWithReceipt(receipt: string, ctx: { clientId: string; now: Date }): Promise<ApproveResult> {
  const { now } = ctx;
  await requireActingClient(ctx.clientId);
  const c = /^rcpt_[A-Za-z0-9_-]{32}$/.test(receipt) ? await prisma.mcpApprovalChallenge.findUnique({ where: { receiptHash: sha256(receipt) } }) : null;
  if (!c || c.clientId !== ctx.clientId) throw new ToolError("Reçu inconnu : rien n'a été fait.");
  if (effectiveStatus(c, now) !== "approved") throw new ToolError("Reçu expiré, déjà utilisé ou révoqué : rien n'a été fait.");
  const guardrails = await loadGuardrails();
  if (guardrails.stopped) throw new ToolError("Arrêt général des garde-fous : rien n'a été fait. Ben valide dans Demandes.");
  const frozen = readFrozen(c.requests);
  if (!frozen) throw new ToolError("Validation illisible : rien n'a été fait.");
  const claimed = await prisma.mcpApprovalChallenge.updateMany({ where: { id: c.id, status: "approved", usedAt: null, receiptExpiresAt: { gt: now } }, data: { status: "used", usedAt: now } });
  if (claimed.count !== 1) throw new ToolError("Reçu déjà utilisé : rien n'a été refait.");
  const out: ApproveResult["demandes"] = [];
  for (const f of frozen) {
    // Each one again, right before it runs: moved since Ben read it, it does not run.
    const { refusals } = await checkFrozen([f], now);
    const result = refusals.length
      ? { ok: false as const, error: refusals[0]! }
      : await decideRequest(f.id, true, now, "ben_chat", f.revisions, { via: "code", clientId: c.clientId, summarySha: f.summarySha, words: null });
    await log("mcp_request_approved_by_code", { requestId: f.id, challengeId: c.id, clientId: c.clientId, summarySha: f.summarySha, ok: result.ok, at: now.toISOString() });
    out.push({ demande: f.id, statut: result.ok ? "exécutée" : "échec", message: result.ok ? result.message : result.error });
  }
  return { demandes: out };
}
