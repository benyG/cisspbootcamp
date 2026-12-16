import type { Prisma } from "@prisma/client";
import { z } from "zod/v4";

import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { loadGuardrails } from "@/lib/guardrails-server";

import { isAggregateClient } from "./aggregate-access";
import { CHALLENGE_MAX, CHALLENGE_MINUTES, type ChallengeItem, approvalStatus, challengeDigest, challengeRefusal, newChallengeRef, receiptFor } from "./approval";
import { type Level, decider } from "./delegation";
import { autoDecidedToday, loadDelegation, requestCeiling } from "./delegation-server";
import { summarySha } from "./prepare";
import { ToolError, type ToolDef, defineTool } from "./protocol";
import { KIND_LABEL, decideRequest } from "./requests";

/**
 * « Avec mon oui » after the security review of #198 (docs/VALIDATION-CONVERSATION.md §3):
 * the agent opens a challenge for the requests it presented, Ben approves it
 * on his authenticated admin page, the agent reads the outcome and an
 * opaque receipt. No code, no secret, nothing an agent could replay.
 *
 * A batch is approved in one gesture, but it is not a transaction: each
 * request then runs on its own, in order, and keeps its own result (an
 * e-mail sent cannot be undone if the next request fails).
 */

const askedItem = z.object({ id: z.number().int().positive(), revisions: z.number().int().min(0), summarySha: z.string().regex(/^[0-9a-f]{64}$/, "sha256 hexadécimal") });

export const challengeInput = z.object({
  requests: z
    .array(askedItem)
    .min(1)
    .max(CHALLENGE_MAX)
    .refine((r) => new Set(r.map((x) => x.id)).size === r.length, "une demande en double")
    .describe("Les demandes que vous présentez à Ben (1 à 5), avec revisions et summarySha renvoyés par l'outil qui les a préparées ou par list_requests."),
}).strict();
export type ChallengeInput = z.infer<typeof challengeInput>;

/** The level in force for a pending request now: its kind's, lowered by its own ceiling and the link validation's state. */
export async function levelsInForce(rows: { id: number; kind: string; payload: unknown }[], now: Date): Promise<Map<number, Level>> {
  const [settings, guardrails, autoToday, approval] = await Promise.all([loadDelegation(), loadGuardrails(), autoDecidedToday(now), approvalStatus()]);
  const out = new Map<number, Level>();
  for (const r of rows) {
    const ceiling = await requestCeiling(r.kind, r.payload);
    out.set(r.id, decider(r.kind, settings, { stopped: guardrails.stopped, autoToday, approval: approval.state, ceiling }).level);
  }
  return out;
}

type Row = { id: number; kind: string; status: string; expiresAt: Date; revisions: number; summary: string; humanReviewRequired: boolean };

/** Pure: why a request cannot be put in a challenge (or approved through it), or null. */
export function itemRefusal(row: Row | null, asked: { id: number; revisions: number; summarySha: string }, level: Level | undefined, now: Date): string | null {
  if (!row) return `Demande n°${asked.id} introuvable.`;
  if (row.status !== "pending" || row.expiresAt <= now) return `Demande n°${row.id} déjà traitée ou expirée.`;
  if (row.revisions !== asked.revisions || summarySha(row.summary) !== asked.summarySha) return `Demande n°${row.id} modifiée depuis sa présentation : présentez la version actuelle (list_requests).`;
  if (row.humanReviewRequired) return `Demande n°${row.id} corrigée par un superviseur : Ben la valide dans Demandes.`;
  if (level !== "ben_chat") return `Demande n°${row.id} (${KIND_LABEL[row.kind] ?? row.kind}) n'est pas au niveau « Avec mon oui » : Ben la valide dans Demandes.`;
  return null;
}

const SELECT = { id: true, kind: true, status: true, expiresAt: true, revisions: true, summary: true, payload: true, humanReviewRequired: true } as const;

/** Where Ben approves a challenge: his admin page, behind his session. */
export const challengeUrl = (ref: string) => `${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/admin/mcp/validation/${ref}`;

async function authorisedClient(clientId: string): Promise<void> {
  const client = await prisma.mcpClient.findUnique({ where: { clientId }, select: { authorizedAt: true, readOnly: true } });
  if (!client?.authorizedAt || client.readOnly) throw new ToolError("Client non autorisé en lecture et actions : Ben valide dans Admin › Prise MCP › Demandes.");
  if (await isAggregateClient(clientId)) throw new ToolError("Identité agrégats : pas de validation de demande.");
}

/** The agent presents requests to Ben: a challenge bound to their ids, versions and fingerprints. Nothing runs. */
export async function openChallenge(input: ChallengeInput, ctx: { clientId: string; clientName: string; now: Date }) {
  const { now } = ctx;
  await authorisedClient(ctx.clientId);
  if ((await approvalStatus()).state !== "on") throw new ToolError("La validation sur lien n'est pas activée : Ben valide dans Admin › Prise MCP › Demandes.");
  if ((await loadGuardrails()).stopped) throw new ToolError("Arrêt général des garde-fous : aucune validation ne s'ouvre. Ben valide dans Demandes.");
  const rows = await prisma.mcpRequest.findMany({ where: { id: { in: input.requests.map((r) => r.id) } }, select: SELECT });
  const byId = new Map(rows.map((r) => [r.id, r]));
  const levels = await levelsInForce(rows.filter((r) => r.status === "pending"), now);
  const refusals = input.requests.map((a) => itemRefusal(byId.get(a.id) ?? null, a, levels.get(a.id), now)).filter((r): r is string => r !== null);
  if (refusals.length) throw new ToolError(`Rien n'a été ouvert. ${refusals.join(" ")}`);
  const items: ChallengeItem[] = input.requests.map((a) => ({ id: a.id, kind: byId.get(a.id)!.kind, revisions: a.revisions, summarySha: a.summarySha }));
  const ref = newChallengeRef();
  const expiresAt = new Date(now.getTime() + CHALLENGE_MINUTES * 60_000);
  await prisma.mcpApprovalChallenge.create({ data: { ref, clientId: ctx.clientId, clientName: ctx.clientName.slice(0, 120), items: items as unknown as Prisma.InputJsonValue, digest: challengeDigest(items), expiresAt } });
  await prisma.actionLog.create({ data: { type: "mcp_approval_opened", payload: { ref, clientId: ctx.clientId, requests: items.map((i) => i.id), at: now.toISOString() } } }).catch(() => undefined);
  return {
    validation: ref,
    lien: challengeUrl(ref),
    expire: expiresAt.toISOString(),
    demandes: items.map((i) => i.id),
    aDireABen: `Pour valider ${items.length > 1 ? `ces ${items.length} demandes` : "cette demande"}, ouvrez ce lien dans votre admin : ${challengeUrl(ref)} (valable ${CHALLENGE_MINUTES} minutes). Vous y verrez le texte exact avant de dire oui.`,
    suite: "Rien n'est fait tant que Ben n'a pas validé sur sa page. Lisez ensuite le résultat avec approval_status. Ne demandez jamais de code à Ben.",
  };
}

type Result = { demande: number; statut: "exécutée" | "échec"; message: string };

/** What Ben's page shows: the challenge and each request as it is now, flagged when it changed. */
export async function challengeView(ref: string, now = new Date()) {
  const ch = await prisma.mcpApprovalChallenge.findUnique({ where: { ref } });
  if (!ch) return null;
  const items = ch.items as unknown as ChallengeItem[];
  const rows = await prisma.mcpRequest.findMany({ where: { id: { in: items.map((i) => i.id) } }, select: SELECT });
  const byId = new Map(rows.map((r) => [r.id, r]));
  const levels = await levelsInForce(rows.filter((r) => r.status === "pending"), now);
  return {
    ref: ch.ref,
    clientName: ch.clientName,
    status: ch.status,
    digest: ch.digest,
    expiresAt: ch.expiresAt,
    createdAt: ch.createdAt,
    refusal: challengeRefusal(ch, now),
    results: (ch.results as unknown as Result[] | null) ?? null,
    items: items.map((i) => ({ ...i, summary: byId.get(i.id)?.summary ?? "", problem: itemRefusal(byId.get(i.id) ?? null, i, levels.get(i.id), now) })),
  };
}

/**
 * Ben's decision on his page (admin session checked by the caller). His yes
 * runs only if the challenge is the one his page showed (same digest), still
 * open, and every request is still the version presented; then the
 * challenge is claimed once, and each request runs through decideRequest,
 * bound to its version and to the exact text he saw.
 */
export async function decideChallenge(ref: string, approve: boolean, shownDigest: string, now = new Date()): Promise<{ ok: true; message: string; results?: Result[] } | { ok: false; error: string }> {
  const ch = await prisma.mcpApprovalChallenge.findUnique({ where: { ref } });
  const closed = challengeRefusal(ch, now);
  if (closed) return { ok: false, error: closed };
  if (ch!.digest !== shownDigest) return { ok: false, error: "La page affichée ne correspond plus à cette validation : rechargez-la." };
  if (!approve) {
    const out = await prisma.mcpApprovalChallenge.updateMany({ where: { ref, status: "open" }, data: { status: "refused", decidedAt: now } });
    if (!out.count) return { ok: false, error: "Déjà traitée." };
    await prisma.actionLog.create({ data: { type: "mcp_approval_refused", payload: { ref, at: now.toISOString() } } }).catch(() => undefined);
    return { ok: true, message: "Refusée : rien n'a été fait. Les demandes restent dans Demandes." };
  }
  if ((await approvalStatus()).state !== "on") return { ok: false, error: "Validation sur lien désactivée : validez dans Demandes." };
  if ((await loadGuardrails()).stopped) return { ok: false, error: "Arrêt général en place : validez demande par demande dans Demandes." };
  const items = ch!.items as unknown as ChallengeItem[];
  const rows = await prisma.mcpRequest.findMany({ where: { id: { in: items.map((i) => i.id) } }, select: SELECT });
  const byId = new Map(rows.map((r) => [r.id, r]));
  const levels = await levelsInForce(rows.filter((r) => r.status === "pending"), now);
  const problems = items.map((i) => itemRefusal(byId.get(i.id) ?? null, i, levels.get(i.id), now)).filter((p): p is string => p !== null);
  if (problems.length) {
    await prisma.mcpApprovalChallenge.updateMany({ where: { ref, status: "open" }, data: { status: "cancelled", decidedAt: now } });
    return { ok: false, error: `Rien n'a été fait : ${problems.join(" ")} L'agent doit vous la présenter de nouveau.` };
  }
  // One claim: two clicks, two tabs or a replay cannot run the batch twice.
  const claimed = await prisma.mcpApprovalChallenge.updateMany({ where: { ref, status: "open", expiresAt: { gt: now }, digest: shownDigest }, data: { status: "approved", decidedAt: now } });
  if (!claimed.count) return { ok: false, error: "Déjà traitée." };
  const results: Result[] = [];
  for (const i of items) {
    const row = byId.get(i.id)!;
    const r = await decideRequest(i.id, true, now, "ben_chat", i.revisions, { via: "owner", clientId: ch!.clientId, summarySha: i.summarySha, summary: row.summary });
    results.push({ demande: i.id, statut: r.ok ? "exécutée" : "échec", message: r.ok ? r.message : r.error });
    await prisma.actionLog.create({ data: { type: "mcp_request_approved_by_owner", payload: { requestId: i.id, kind: i.kind, ref, clientId: ch!.clientId, summarySha: i.summarySha, ok: r.ok, at: now.toISOString() } } }).catch(() => undefined);
  }
  await prisma.mcpApprovalChallenge.update({ where: { ref }, data: { results: results as unknown as Prisma.InputJsonValue } });
  const failed = results.filter((r) => r.statut === "échec").length;
  return { ok: true, message: failed ? `Validée : ${results.length - failed} exécutée(s), ${failed} en échec (chaque demande s'exécute seule).` : "Validée : tout est exécuté.", results };
}

/** The agent reads the outcome of its own challenge; the receipt is a reference, never an authorization. */
export async function challengeOutcome(ref: string, clientId: string, now = new Date()) {
  const ch = await prisma.mcpApprovalChallenge.findUnique({ where: { ref } });
  if (!ch || ch.clientId !== clientId) throw new ToolError("Validation introuvable pour cette application.");
  const status = ch.status === "open" && ch.expiresAt <= now ? "expirée" : ({ open: "en attente de Ben", approved: "validée", refused: "refusée", cancelled: "annulée" } as Record<string, string>)[ch.status] ?? ch.status;
  return {
    validation: ch.ref,
    statut: status,
    demandes: (ch.items as unknown as ChallengeItem[]).map((i) => i.id),
    ...(ch.status === "approved" && ch.decidedAt ? { recu: receiptFor(ch.ref, ch.digest, ch.decidedAt), resultats: (ch.results as unknown as Result[] | null) ?? [] } : {}),
    ...(ch.status === "open" && ch.expiresAt > now ? { lien: challengeUrl(ch.ref), expire: ch.expiresAt.toISOString() } : {}),
  };
}

/** The agent withdraws its own open challenge. */
export async function cancelChallenge(ref: string, clientId: string, now = new Date()) {
  const out = await prisma.mcpApprovalChallenge.updateMany({ where: { ref, clientId, status: "open" }, data: { status: "cancelled", decidedAt: now } });
  if (!out.count) throw new ToolError("Aucune validation ouverte de cette application avec cette référence.");
  return { validation: ref, statut: "annulée" };
}

export const requestApproval = defineTool({
  name: "request_approval",
  title: "Présenter des demandes à Ben",
  description:
    "Pour des demandes au niveau « Avec mon oui » : ouvre une validation liée à leurs numéros, versions (revisions) et empreintes (summarySha), et renvoie un lien vers la page d'admin de Ben. Donnez-lui le lien (aDireABen) ; il y lit le texte exact et valide ou refuse, connecté à son compte. Rien n'est fait avant. Ne demandez jamais de code ni de mot de passe à Ben. Une demande modifiée après la présentation doit être présentée de nouveau. Plusieurs demandes validées ensemble s'exécutent chacune seule, dans l'ordre : ce n'est pas un tout-ou-rien.",
  level: "write",
  input: challengeInput,
  run: (args, ctx) => openChallenge(args, ctx),
});

export const approvalStatusTool = defineTool({
  name: "approval_status",
  title: "Suivre une validation de Ben",
  description: "Où en est une validation que vous avez ouverte (request_approval) : en attente, validée (avec le résultat de chaque demande et un reçu, simple référence), refusée, annulée ou expirée. cancel: true la retire tant qu'elle est en attente.",
  level: "write",
  input: z.object({ validation: z.string().regex(/^[A-Za-z0-9_-]{16,40}$/).describe("La référence renvoyée par request_approval."), cancel: z.boolean().optional() }).strict(),
  run: ({ validation, cancel }, ctx) => (cancel ? cancelChallenge(validation, ctx.clientId, ctx.now) : challengeOutcome(validation, ctx.clientId, ctx.now)),
});

export const APPROVE_TOOLS: readonly ToolDef[] = [requestApproval, approvalStatusTool];
