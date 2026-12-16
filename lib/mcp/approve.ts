import { z } from "zod/v4";

import { prisma } from "@/lib/db";
import { loadGuardrails } from "@/lib/guardrails-server";

import { isAggregateClient } from "./aggregate-access";
import { approvalStatus, consumeApprovalCode } from "./approval";
import { type Level, decider } from "./delegation";
import { autoDecidedToday, loadDelegation, requestCeiling } from "./delegation-server";
import { summarySha } from "./prepare";
import { ToolError, defineTool } from "./protocol";
import { KIND_LABEL, decideRequest } from "./requests";

/**
 * Ben's yes in the conversation (docs/VALIDATION-CONVERSATION.md §3.2): the
 * agent read him the summary, he gave his 6-digit code, the agent relays
 * both. Only the version read to him runs, through decideRequest, the same
 * path as his click. A wrong code runs nothing and counts toward the lock.
 */

export const approveInput = z.object({
  code: z.string().trim().regex(/^\d{6}$/, "6 chiffres").describe("Le code à 6 chiffres que Ben vient de vous donner (application d'authentification de son téléphone)."),
  requests: z
    .array(z.object({ id: z.number().int().positive(), revisions: z.number().int().min(0), summarySha: z.string().regex(/^[0-9a-f]{64}$/, "sha256 hexadécimal") }))
    .min(1)
    .max(5)
    .refine((r) => new Set(r.map((x) => x.id)).size === r.length, "une demande en double")
    .describe("Les demandes lues à Ben et qu'il approuve ensemble (1 à 5), avec revisions et summarySha renvoyés par l'outil qui les a préparées ou par list_requests."),
  benWords: z.string().trim().min(1).max(500).describe("La réponse de Ben, citée telle quelle."),
});
export type ApproveInput = z.infer<typeof approveInput>;

/** The level in force for a pending request now: its kind's, lowered by its own ceiling and the code validation's state. */
export async function levelsInForce(rows: { id: number; kind: string; payload: unknown }[], now: Date): Promise<Map<number, Level>> {
  const [settings, guardrails, autoToday, approval] = await Promise.all([loadDelegation(), loadGuardrails(), autoDecidedToday(now), approvalStatus(now)]);
  const out = new Map<number, Level>();
  for (const r of rows) {
    const ceiling = await requestCeiling(r.kind, r.payload);
    out.set(r.id, decider(r.kind, settings, { stopped: guardrails.stopped, autoToday, approval: approval.state, ceiling }).level);
  }
  return out;
}

/** Pure: why a request cannot be approved with the code, or null. */
export function approvalRefusal(
  row: { id: number; kind: string; status: string; expiresAt: Date; revisions: number; summary: string; humanReviewRequired: boolean } | null,
  asked: { id: number; revisions: number; summarySha: string },
  level: Level | undefined,
  now: Date,
): string | null {
  if (!row) return `Demande n°${asked.id} introuvable.`;
  if (row.status !== "pending" || row.expiresAt <= now) return `Demande n°${row.id} déjà traitée ou expirée.`;
  if (row.revisions !== asked.revisions || summarySha(row.summary) !== asked.summarySha) return `Demande n°${row.id} modifiée depuis que vous l'avez lue à Ben : relisez-lui la version actuelle (list_requests).`;
  if (row.humanReviewRequired) return `Demande n°${row.id} corrigée par un superviseur : seul le clic de Ben dans l'admin peut la valider.`;
  if (level !== "ben_chat") return `Demande n°${row.id} (${KIND_LABEL[row.kind] ?? row.kind}) n'est pas au niveau « Avec mon oui » : Ben la valide dans l'admin.`;
  return null;
}

export type ApproveResult = { demandes: { demande: number; statut: "exécutée" | "échec"; message: string }[] };

export async function approveByCode(input: ApproveInput, ctx: { clientId: string; now: Date }): Promise<ApproveResult> {
  const { now } = ctx;
  // 1. An OAuth client Ben authorised to read and act; never the in-process agents (no row), never an aggregate identity.
  const client = await prisma.mcpClient.findUnique({ where: { clientId: ctx.clientId }, select: { authorizedAt: true, readOnly: true } });
  if (!client?.authorizedAt || client.readOnly) throw new ToolError("Client non autorisé en lecture et actions : Ben valide dans Admin › Prise MCP › Demandes.");
  if (await isAggregateClient(ctx.clientId)) throw new ToolError("Identité agrégats : pas de validation de demande.");

  // 2. The code validation on and not locked.
  const status = await approvalStatus(now);
  if (status.state === "off") throw new ToolError("La validation par code n'est pas activée : Ben valide dans Admin › Prise MCP › Demandes.");
  if (status.state === "locked") throw new ToolError("Validation par code verrouillée après des codes faux : Ben valide dans l'admin.");

  // 4-6. Every request as read to Ben, at « Avec mon oui », before the code is spent.
  const ids = input.requests.map((r) => r.id);
  const rows = await prisma.mcpRequest.findMany({ where: { id: { in: ids } }, select: { id: true, kind: true, status: true, expiresAt: true, revisions: true, summary: true, payload: true, humanReviewRequired: true } });
  const byId = new Map(rows.map((r) => [r.id, r]));
  const levels = await levelsInForce(rows.filter((r) => r.status === "pending"), now);
  const refusals = input.requests.map((asked) => approvalRefusal(byId.get(asked.id) ?? null, asked, levels.get(asked.id), now)).filter((r): r is string => r !== null);
  if (refusals.length) throw new ToolError(`Rien n'a été fait, le code n'a pas servi. ${refusals.join(" ")}`);

  // 3 and 7. The code, once, for all of them.
  const check = await consumeApprovalCode(input.code, now);
  if (!check.ok) throw new ToolError(check.error);

  // 8. Each through Ben's path, only the version read to him.
  const out: ApproveResult["demandes"] = [];
  for (const asked of input.requests) {
    const sha = asked.summarySha;
    const result = await decideRequest(asked.id, true, now, "ben_chat", asked.revisions, { via: "code", clientId: ctx.clientId, summarySha: sha, words: input.benWords });
    await prisma.actionLog
      .create({ data: { type: "mcp_request_approved_by_code", payload: { requestId: asked.id, kind: byId.get(asked.id)?.kind ?? null, clientId: ctx.clientId, summarySha: sha, ok: result.ok, at: now.toISOString() } } })
      .catch(() => undefined);
    out.push({ demande: asked.id, statut: result.ok ? "exécutée" : "échec", message: result.ok ? result.message : result.error });
  }
  return { demandes: out };
}

export const approveRequest = defineTool({
  name: "approve_request",
  title: "Valider avec le code de Ben",
  description:
    "Exécute des demandes au niveau « Avec mon oui » que Ben vient d'approuver dans la conversation. Lisez-lui d'abord le résumé (aLireABen) ; s'il est d'accord, demandez-lui son code de validation à 6 chiffres et passez-le ici avec revisions et summarySha de chaque demande, et sa réponse citée. Sans code, rien n'est fait ; ne devinez ni ne réutilisez jamais un code. Un code sert une seule fois ; cinq codes faux verrouillent la validation 30 minutes.",
  level: "write",
  input: approveInput,
  run: (args, ctx) => approveByCode(args, ctx),
});

export const APPROVE_TOOLS = [approveRequest] as const;
