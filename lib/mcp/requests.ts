import { z } from "zod";

import { PAYMENT_MODES, confirmBalance, confirmRegistrationPayment, confirmServiceOrder, deleteCohortCore, deleteLeadCore, publishPostNow, registerDirect, remindSessionBookingCore, sendCohortDocuments, sendDiagnosis, sendLeadEmail, setDiagnosisAside, setPrice } from "@/lib/admin-ops/sensitive";
import type { OpResult } from "@/lib/admin-ops/leads";
import { sendRemainingSessions } from "@/lib/cohort-sessions-send";
import { prisma } from "@/lib/db";
import { markKey, markOnce, readMark, readMarks, repointMark } from "@/lib/leases";
import { sha256 } from "@/lib/mcp/oauth";
import { isRequestSupervisor } from "@/lib/mcp/request-supervisors";
import { sendCatchUp } from "@/lib/playbooks/catchup";

import { type RequestKindDef } from "./request-kind";
import { DOMAIN_KINDS } from "./request-kinds";

/**
 * Lot 3 of the MCP plug (docs/MCP.md): Claude prepares a sensitive action,
 * Ben reads it in the admin and clicks "Valider"; only then does it run,
 * through the same code as the admin's own button. A request runs once, is
 * re-checked when it runs, and lapses after a week.
 */

export const REQUEST_TTL_DAYS = 7;
const id = z.number().int().positive();

const PAYLOADS = {
  payment: z.object({ target: z.enum(["registration", "balance", "consulting"]), id, note: z.string().trim().max(200).optional() }),
  registration: z.object({ leadId: id, cohortId: id, amountUsd: z.number().min(0).max(100_000), paymentMode: z.enum(PAYMENT_MODES), paymentDetail: z.string().trim().max(150).optional(), notify: z.boolean(), onboard: z.boolean() }),
  diagnosis: z.object({ scannerResponseId: id, decision: z.enum(["send", "set_aside"]), message: z.string().trim().min(20).max(5000).optional() }),
  email: z.object({ type: z.enum(["followup", "session_reminder"]), leadId: id.optional(), orderId: id.optional(), subject: z.string().trim().min(3).max(160).optional(), text: z.string().trim().min(20).max(5000).optional() }),
  catch_up: z.object({ cohortId: id }),
  // The text Ben read: a post edited after the request is not published.
  linkedin: z.object({ postId: id, imageId: id.optional(), textSha: z.string().length(64) }),
  cohort_send: z.object({ cohortId: id, what: z.enum(["documents", "sessions"]) }),
  price: z.object({ program: z.enum(["cissp", "cc", "ia"]), tier: z.string().min(1).max(32), amountUsd: z.number().min(0).max(100_000) }),
  deletion: z.object({ target: z.enum(["lead", "cohort"]), id, moveToCohortId: id.optional() }),
} as const;

type CoreKind = keyof typeof PAYLOADS;

const CORE_LABEL: Record<CoreKind, string> = {
  payment: "Confirmer un paiement",
  registration: "Inscription directe",
  diagnosis: "Analyse à envoyer",
  email: "E-mail à un prospect",
  catch_up: "Rattrapage d’une cohorte",
  linkedin: "Publication LinkedIn immédiate",
  cohort_send: "Envoi aux inscrits d’une cohorte",
  price: "Changement de prix",
  deletion: "Suppression",
};

/** Runs a validated request through the shared code. */
async function executeCore(kind: CoreKind, raw: unknown, now: Date): Promise<OpResult> {
  switch (kind) {
    case "payment": {
      const p = PAYLOADS.payment.parse(raw);
      // The note (« virement »…) stays in the request: it is not a transaction id, a unique column (EBOS P0-3).
      if (p.target === "registration") return confirmRegistrationPayment(p.id, null, now);
      if (p.target === "balance") return confirmBalance(p.id, p.note, now);
      return confirmServiceOrder(p.id, null, now);
    }
    case "registration": {
      const p = PAYLOADS.registration.parse(raw);
      return registerDirect({ ...p, amountUsdCents: Math.round(p.amountUsd * 100) });
    }
    case "diagnosis": {
      const p = PAYLOADS.diagnosis.parse(raw);
      return p.decision === "send" ? sendDiagnosis(p.scannerResponseId, p.message, now) : setDiagnosisAside(p.scannerResponseId, now);
    }
    case "email": {
      const p = PAYLOADS.email.parse(raw);
      if (p.type === "session_reminder") return p.orderId ? remindSessionBookingCore(p.orderId) : { ok: false, error: "orderId manquant." };
      if (!p.leadId || !p.subject || !p.text) return { ok: false, error: "Destinataire, objet et message requis." };
      return sendLeadEmail(p.leadId, p.subject, p.text);
    }
    case "catch_up": {
      const out = await sendCatchUp(PAYLOADS.catch_up.parse(raw).cohortId, now);
      if ("error" in out) return { ok: false, error: out.error };
      if (out.sent === 0 && out.failed > 0) return { ok: false, error: `${out.failed} e-mail(s) en échec.` };
      return { ok: true, message: `${out.sent} e-mail(s) envoyé(s)${out.failed ? `, ${out.failed} en échec` : ""}${out.remaining ? `, ${out.remaining} à envoyer au prochain rattrapage` : ""}.` };
    }
    case "linkedin": {
      const p = PAYLOADS.linkedin.parse(raw);
      const post = await prisma.marketingPost.findUnique({ where: { id: p.postId }, select: { text: true } });
      if (post && sha256(post.text) !== p.textSha) return { ok: false, error: "Le post a changé depuis la demande : rien n’a été publié. Demandez à Claude de la refaire." };
      return publishPostNow(p.postId, p.imageId ? { imageId: p.imageId } : null);
    }
    case "cohort_send": {
      const p = PAYLOADS.cohort_send.parse(raw);
      if (p.what === "documents") return sendCohortDocuments(p.cohortId);
      return sendRemainingSessions(p.cohortId, now);
    }
    case "price": {
      const p = PAYLOADS.price.parse(raw);
      return setPrice({ program: p.program, tier: p.tier, amountUsdCents: Math.round(p.amountUsd * 100) });
    }
    case "deletion": {
      const p = PAYLOADS.deletion.parse(raw);
      if (p.target === "lead") return deleteLeadCore(p.id);
      return deleteCohortCore({ cohortId: p.id, targetId: p.moveToCohortId ?? null, acknowledged: true }, now);
    }
  }
}


/** Every kind: the core ones above, then those of the domains (lib/mcp/request-kinds). */
export const REQUEST_REGISTRY: Record<string, RequestKindDef> = {
  ...Object.fromEntries((Object.keys(PAYLOADS) as CoreKind[]).map((k) => [k, { label: CORE_LABEL[k], payload: PAYLOADS[k], execute: (raw: never, now: Date) => executeCore(k, raw, now) } satisfies RequestKindDef])),
  ...DOMAIN_KINDS,
};

export type RequestKind = string;
export const REQUEST_KINDS = Object.keys(REQUEST_REGISTRY);
export const KIND_LABEL: Record<string, string> = Object.fromEntries(Object.entries(REQUEST_REGISTRY).map(([k, d]) => [k, d.label]));

async function execute(kind: string, raw: unknown, now: Date): Promise<OpResult> {
  const def = REQUEST_REGISTRY[kind];
  if (!def) return { ok: false, error: "Type de demande inconnu." };
  return def.execute(def.payload.parse(raw) as never, now);
}

/** Pure: JSON with its keys sorted, so the same arguments give the same text. */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (value && typeof value === "object") return `{${Object.keys(value).sort().filter((k) => (value as Record<string, unknown>)[k] !== undefined).map((k) => `${JSON.stringify(k)}:${canonicalJson((value as Record<string, unknown>)[k])}`).join(",")}}`;
  return JSON.stringify(value) ?? "null";
}

/**
 * Who prepared a request (EBOS: identity of agents). `clientId` is the
 * authenticated, stable identifier: the OAuth client of the token
 * (app/api/mcp/route.ts), or "pilot" for the in-process pilot, which no
 * OAuth client can bear (theirs are `mcp_…`). `clientName` is only what Ben
 * reads: names are chosen by the client, and not unique.
 */
export type RequestAuthor = { clientId: string; clientName: string };

/**
 * The author of a request, written with it in one transaction: until a
 * `client_id` column is added (once preview builds no longer migrate the
 * production base, see docs/enterprise-integration/verification.md), it
 * lives in site_settings under `lease:mcpauthor:<id>`.
 */
export const authorMarkName = (requestId: number) => `mcpauthor:${requestId}`;

/** The once-only mark of a request: same kind, same authenticated agent, same arguments. */
export const requestMarkName = (kind: string, clientId: string, payload: unknown) => `mcpreq:${sha256(`${kind}|${clientId}|${canonicalJson(payload)}`).slice(0, 40)}`;

/** A request still being written holds its mark this long before another call may take it over. */
const PREPARING_MS = 60_000;

/** Refusals an agent reads as they are (prepare.ts turns them into a tool error). */
export class RequestRefused extends Error {}

const DEDUPE_DOWN = "Vérification anti-doublon indisponible : aucune demande n'a été créée. Réessayez dans quelques minutes, après avoir vérifié list_requests.";
const NO_IDENTITY = "Agent non identifié : une demande ne peut être préparée que par un client MCP authentifié.";

/**
 * The same request, prepared twice (a resumed pilot run, an agent that
 * retries after a timeout), is one request (EBOS P0-1): an identical one
 * still waiting for Ben is returned instead of a second. Atomic on
 * site_settings' primary key; a decided or expired request frees its mark.
 */
async function claimRequestMark(name: string, now: Date, depth = 0): Promise<{ ok: true; seen?: Date } | { ok: false; requestId: number | null }> {
  if (await markOnce(name, { requestId: null, at: now.toISOString() })) return { ok: true };
  const mark = await readMark(name);
  if (!mark) {
    if (depth > 2) throw new Error("marque introuvable après conflit");
    return claimRequestMark(name, now, depth + 1);
  }
  const requestId = typeof mark.value.requestId === "number" ? mark.value.requestId : null;
  if (requestId) {
    const r = await prisma.mcpRequest.findUnique({ where: { id: requestId }, select: { status: true, expiresAt: true } });
    if (r && r.status === "pending" && r.expiresAt > now) return { ok: false, requestId };
  } else if (now.getTime() - new Date(String(mark.value.at)).getTime() < PREPARING_MS) {
    return { ok: false, requestId: null };
  }
  return (await repointMark(name, mark.updatedAt, { requestId: null, at: now.toISOString() })) ? { ok: true } : { ok: false, requestId: null };
}

/** Frees a key this call claimed (still « being prepared ») and could not use. */
async function releaseUnusedMark(name: string): Promise<void> {
  const mark = await readMark(name).catch(() => null);
  if (mark && mark.value.requestId == null) await prisma.siteSetting.deleteMany({ where: { key: markKey(name), updatedAt: mark.updatedAt } }).catch(() => undefined);
}

/**
 * Fail-closed (EBOS, Ben 13/12): when the duplicate check cannot run, no
 * request is created. The request, its author and its dedupe mark are
 * written in one transaction: none without the others.
 */
export async function createRequest(kind: RequestKind, payload: unknown, summary: string, author: RequestAuthor, now = new Date(), tool?: string): Promise<{ id: number; expiresAt: Date; revisions?: number; duplicate?: true }> {
  const def = REQUEST_REGISTRY[kind];
  if (!def) throw new Error(`Type de demande inconnu : ${kind}`);
  if (!author.clientId) throw new RequestRefused(NO_IDENTITY);
  const data = def.payload.parse(payload);
  const mark = requestMarkName(kind, author.clientId, data);
  let claim: Awaited<ReturnType<typeof claimRequestMark>>;
  try {
    claim = await claimRequestMark(mark, now);
  } catch (error) {
    console.error("[mcp] dedupe", error instanceof Error ? error.message : error);
    throw new RequestRefused(DEDUPE_DOWN);
  }
  if (!claim.ok) {
    if (!claim.requestId) throw new RequestRefused("Une demande identique est en cours de préparation : vérifiez list_requests avant de la refaire.");
    const existing = await prisma.mcpRequest.findUnique({ where: { id: claim.requestId }, select: { id: true, expiresAt: true } });
    if (!existing) throw new RequestRefused(DEDUPE_DOWN);
    return { ...existing, duplicate: true };
  }
  const at = now.toISOString();
  return prisma.$transaction(async (tx) => {
    const row = await tx.mcpRequest.create({
      data: { kind, payload: data as object, summary, clientName: author.clientName, tool: tool ?? null, expiresAt: new Date(now.getTime() + REQUEST_TTL_DAYS * 86_400_000) },
      select: { id: true, expiresAt: true },
    });
    await tx.siteSetting.create({ data: { key: markKey(authorMarkName(row.id)), value: { clientId: author.clientId, clientName: author.clientName, at } } });
    await tx.siteSetting.update({ where: { key: markKey(mark) }, data: { value: { requestId: row.id, at } } });
    // Its version: 0 until an agent, a supervisor or Ben changes it.
    return { ...row, revisions: 0 };
  });
}

/** The authenticated author of each request (absent: prepared before authors were recorded). */
export async function requestAuthors(ids: number[]): Promise<Map<number, string>> {
  const marks = await readMarks(ids.map(authorMarkName));
  const out = new Map<number, string>();
  for (const id of ids) {
    const clientId = marks.get(authorMarkName(id))?.clientId;
    if (typeof clientId === "string" && clientId) out.set(id, clientId);
  }
  return out;
}

/** Pure: why an agent may not amend this request, or null when it may (its author is checked apart, by id). */
export function revisionRefusal(row: { status: string; expiresAt: Date; kind: string; tool: string | null }, kind: string, tool: string | undefined, now: Date): string | null {
  if (row.status !== "pending" || row.expiresAt <= now) return "Cette demande n'est plus en attente (déjà traitée, refusée ou expirée) : préparez-en une nouvelle, sans replaces.";
  if (row.kind !== kind) return `Cette demande est de type « ${KIND_LABEL[row.kind] ?? row.kind} » : rappelez l'outil qui l'a préparée${row.tool ? ` (${row.tool})` : ""}, avec replaces.`;
  if (row.tool && tool && row.tool !== tool) return `Cette demande a été préparée par l'outil ${row.tool} : rappelez-le, avec replaces.`;
  return null;
}

/** Pure: the top-level arguments a revision changes, so Ben reads what moved (a recipient above all). */
export function changedFields(before: unknown, after: unknown): string[] {
  const a = (before && typeof before === "object" ? before : {}) as Record<string, unknown>;
  const b = (after && typeof after === "object" ? after : {}) as Record<string, unknown>;
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => canonicalJson(a[k]) !== canonicalJson(b[k])).sort();
}

/** Arguments that say who receives or is affected: their change is named first. */
const RECIPIENT_FIELDS = new Set(["leadId", "orderId", "cohortId", "moveToCohortId", "scannerResponseId", "email", "to", "recipient", "id", "target"]);

/**
 * The agent amends its own pending request (Ben, 13/12: « je dois pouvoir lui
 * demander de modifier ça »): same kind, same checks as a new one, the same
 * request number, a fresh expiry; Ben sees that it was amended. Its author
 * is the authenticated client id recorded with the request, never a name;
 * a request without a recorded author, or an author that cannot be read,
 * is not amended (fail-closed).
 *
 * A supervisor (Ben's « supervision des demandes » right, 16/12) may amend a
 * request another agent prepared. The author stays recorded; the request is
 * then locked for Ben's click (humanReviewRequired): neither his code nor
 * the delegation runs it.
 */
export async function reviseRequest(id: number, kind: RequestKind, payload: unknown, summary: string, author: RequestAuthor, now = new Date(), tool?: string) {
  const def = REQUEST_REGISTRY[kind];
  if (!def) throw new Error(`Type de demande inconnu : ${kind}`);
  if (!author.clientId) return { ok: false as const, error: NO_IDENTITY };
  const row = await prisma.mcpRequest.findUnique({ where: { id }, select: { status: true, expiresAt: true, kind: true, tool: true, payload: true, reviewNote: true, revisions: true, humanReviewRequired: true } });
  if (!row) return { ok: false as const, error: `Aucune demande n°${id}.` };
  const refusal = revisionRefusal(row, kind, tool, now);
  if (refusal) return { ok: false as const, error: refusal };
  let recorded: Record<string, unknown> | null;
  try {
    recorded = (await readMark(authorMarkName(id)))?.value ?? null;
  } catch (error) {
    console.error("[mcp] author", error instanceof Error ? error.message : error);
    return { ok: false as const, error: "Auteur de la demande non vérifiable pour l'instant : réessayez dans quelques minutes." };
  }
  const ownerId = recorded && typeof recorded.clientId === "string" ? recorded.clientId : null;
  const wasLocked = row.humanReviewRequired === true;
  // Asked only when it matters: another agent's request, an unrecorded author, or one locked for Ben.
  let supervisor = false;
  if (wasLocked || ownerId !== author.clientId) {
    try {
      supervisor = await isRequestSupervisor(author.clientId);
    } catch (error) {
      console.error("[mcp] supervisor", error instanceof Error ? error.message : error);
      return { ok: false as const, error: "Droit de supervision non vérifiable pour l'instant : réessayez dans quelques minutes." };
    }
  }
  if (wasLocked && !supervisor) return { ok: false as const, error: "Demande verrouillée pour Ben (modifiée par lui ou supervisée) : un superviseur peut la corriger ; sinon, refusez-la avec refuse_request si vous en êtes l'auteur, puis préparez-en une nouvelle." };
  if (!ownerId && !supervisor) return { ok: false as const, error: "Auteur de cette demande non enregistré (préparée avant ce contrôle) : demandez à Ben de la refuser, puis préparez-en une nouvelle." };
  if (ownerId !== author.clientId && !supervisor) return { ok: false as const, error: "Cette demande a été préparée par un autre agent : seul son auteur peut la modifier, ou un agent à qui Ben a accordé la supervision des demandes (Admin › Prise MCP › Applications connectées)." };
  // Amended by someone other than its author: only Ben's click may run it (Ben, 16/12).
  const supervised = ownerId !== author.clientId;
  const locked = supervised || wasLocked;
  const data = def.payload.parse(payload);
  const changed = changedFields(row.payload, data);
  const recipients = changed.filter((k) => RECIPIENT_FIELDS.has(k));
  const at = now.toISOString().slice(0, 16).replace("T", " ");
  const note = [
    supervised ? `Modifiée par le superviseur ${author.clientName} le ${at} UTC (version ${row.revisions + 2}) ; préparée par un autre agent ; votre clic dans l'admin est obligatoire.` : `Modifiée par l'agent ${author.clientName} le ${at} UTC (version ${row.revisions + 2}).`,
    recipients.length ? `Destinataire ou cible changé : ${recipients.join(", ")}.` : "",
    changed.length ? `Arguments changés : ${changed.join(", ")}.` : "",
  ].filter(Boolean).join(" ");
  const expiresAt = new Date(now.getTime() + REQUEST_TTL_DAYS * 86_400_000);
  // Its new words are a dedupe key like a new request's (EBOS): amended into the twin of
  // another pending request, it would make two identical requests. That key is claimed
  // first; its old key is released with the update, so the old words are free again.
  // The key stays its author's, whoever amends it.
  const markOwner = ownerId ?? author.clientId;
  const newName = requestMarkName(kind, markOwner, data);
  const oldName = requestMarkName(row.kind, markOwner, row.payload);
  let oldMark: Awaited<ReturnType<typeof readMark>> = null;
  let claimedNew = false;
  if (newName !== oldName) {
    let claim: Awaited<ReturnType<typeof claimRequestMark>>;
    try {
      claim = await claimRequestMark(newName, now);
      oldMark = await readMark(oldName);
    } catch (error) {
      console.error("[mcp] dedupe", error instanceof Error ? error.message : error);
      return { ok: false as const, error: "Vérification anti-doublon indisponible : la demande n'a pas été modifiée. Réessayez dans quelques minutes." };
    }
    claimedNew = claim.ok;
    if (!claim.ok && claim.requestId !== id) {
      return {
        ok: false as const,
        error: claim.requestId
          ? `Une autre demande (n°${claim.requestId}) attend déjà Ben avec exactement ces arguments : modifiez plutôt celle-là, ou gardez celle-ci différente.`
          : "Une demande identique est en cours de préparation : vérifiez list_requests avant de modifier celle-ci.",
      };
    }
  }
  const mark = markKey(newName);
  const markValue = { requestId: id, at: now.toISOString() };
  // Claimed on its state: a request Ben decides meanwhile is not rewritten under him. Its dedupe keys move with it.
  // Compare-and-set (EBOS recette): still pending, not lapsed, and the version this call read.
  // Two amendments at once: one wins, the other is told; none resurrects an expired request.
  const updated = await prisma.$transaction(async (tx) => {
    const r = await tx.mcpRequest.updateMany({
      where: { id, status: "pending", humanReviewRequired: wasLocked, expiresAt: { gt: now }, revisions: row.revisions },
      data: { payload: data as object, summary, tool: tool ?? row.tool, revisions: { increment: 1 }, reviewNote: row.reviewNote ? `${row.reviewNote}\n${note}` : note, expiresAt, ...(locked ? { humanReviewRequired: true } : {}) },
    });
    if (!r.count) return 0;
    await tx.siteSetting.upsert({ where: { key: mark }, create: { key: mark, value: markValue }, update: { value: markValue } });
    // Only if it still points here, unchanged since it was read.
    if (oldMark && oldMark.value.requestId === id) await tx.siteSetting.deleteMany({ where: { key: markKey(oldName), updatedAt: oldMark.updatedAt } });
    return r.count;
  });
  if (!updated) {
    // The key claimed for these words is not left half-taken.
    if (claimedNew) await releaseUnusedMark(newName);
    const now2 = await (async () => prisma.mcpRequest.findUnique({ where: { id }, select: { status: true, expiresAt: true, humanReviewRequired: true } }))().catch(() => null);
    if (now2 && now2.status === "pending" && now2.expiresAt > now && (supervisor || !now2.humanReviewRequired)) return { ok: false as const, error: "Cette demande vient d'être modifiée par un autre appel : relisez-la (list_requests), puis rappelez l'outil avec replaces." };
    if (now2?.humanReviewRequired) return { ok: false as const, error: "Demande verrouillée pour Ben pendant votre modification : demandez-lui de la refuser, puis préparez-en une nouvelle." };
    if (now2 && now2.status === "pending") return { ok: false as const, error: "Cette demande a expiré : préparez-en une nouvelle, sans replaces." };
    return { ok: false as const, error: "Ben vient de traiter cette demande : préparez-en une nouvelle, sans replaces." };
  }
  await prisma.actionLog.create({ data: { type: supervised ? "mcp_request_supervised" : "mcp_request_revised", payload: { requestId: id, kind, clientId: author.clientId, clientName: author.clientName, revision: row.revisions + 1, ...(supervised ? { authorClientId: ownerId, changed } : {}) } } }).catch(() => undefined);
  return { ok: true as const, row: { id, expiresAt, revisions: row.revisions + 1, ...(locked ? { humanReviewRequired: true as const } : {}) } };
}

/**
 * Ben's click. The request is claimed atomically (pending and not lapsed),
 * so a double click or a second tab cannot run it twice.
 */
export type Decider = "ben" | "ben_chat" | "validator" | "agent";
/** decidedBy of a request an agent refused (refuseRequestByAgent): not a delegation, not counted in its cap. */
export const AGENT_REFUSAL = "agent_refusal";

/** How Ben approved (§3.4): his click in Demandes, or his click on a validation an agent presented (bound to the exact text he saw). */
export type Approval = { via: "admin" } | { via: "owner"; clientId: string; summarySha: string; summary: string };

/**
 * `expectedRevisions`: the version the decider read (Ben's page, the validator's review).
 * An approval runs only that version (EBOS recette): amended in between, it is not run,
 * and Ben is told to read it again. A refusal runs nothing, whatever the version.
 */
export async function decideRequest(requestId: number, approve: boolean, now = new Date(), by: Decider = "ben", expectedRevisions?: number, approval?: Approval): Promise<OpResult> {
  const version = approve && expectedRevisions !== undefined ? { revisions: expectedRevisions } : {};
  // A validation an agent presented checked humanReviewRequired before; the claim refuses it again, so only Ben's click in Demandes runs a supervised draft.
  // It also runs only the exact text Ben saw (summary in the claim), not just the same version number.
  const traced = approve && approval ? (approval.via === "admin" ? { approvedVia: "admin" } : { approvedVia: "owner", approvalClientId: approval.clientId, approvalSummarySha: approval.summarySha }) : {};
  const sameText = approve && approval?.via === "owner" ? { summary: approval.summary } : {};
  const claimed = await prisma.mcpRequest.updateMany({ where: { id: requestId, status: "pending", expiresAt: { gt: now }, ...version, ...sameText, ...(by === "ben" ? {} : { humanReviewRequired: false }) }, data: { status: approve ? "running" : "rejected", decidedAt: now, decidedBy: by, ...traced } });
  if (claimed.count === 0) {
    if (approve && expectedRevisions !== undefined) {
      const r = await (async () => prisma.mcpRequest.findUnique({ where: { id: requestId }, select: { status: true, expiresAt: true, revisions: true } }))().catch(() => null);
      if (r && r.status === "pending" && r.expiresAt > now && r.revisions !== expectedRevisions) return { ok: false, error: "La demande a été modifiée depuis que vous l'avez lue : rien n'a été fait, relisez-la avant de valider." };
    }
    return { ok: false, error: "Demande déjà traitée ou expirée." };
  }
  if (!approve) return { ok: true, message: "Demande refusée : rien n’a été fait." };
  const row = await prisma.mcpRequest.findUnique({ where: { id: requestId }, select: { kind: true, payload: true } });
  let result: OpResult;
  try {
    result = row ? await execute(row.kind, row.payload, now) : { ok: false, error: "Demande introuvable." };
  } catch (error) {
    console.error("[mcp] request", requestId, error);
    result = { ok: false, error: "L’action a échoué côté serveur." };
  }
  await prisma.mcpRequest.update({ where: { id: requestId }, data: { status: result.ok ? "done" : "failed", result: result.ok ? result.message : result.error } });
  await prisma.actionLog.create({ data: { type: "mcp_request_decided", payload: { requestId, kind: row?.kind ?? null, ok: result.ok, by } } });
  return result;
}

/**
 * An agent refuses a pending request (Ben, 16/12/2026): its own, or any if
 * Ben granted it the « supervision des demandes » right. Nothing runs; the
 * reason is mandatory (Ben wants to know why) and kept with the request and
 * in the journal. Final, like Ben's « Refuser »: a corrected request is
 * prepared again, and the refused one frees its dedupe key.
 */
export async function refuseRequestByAgent(requestId: number, reason: string, actor: RequestAuthor, now = new Date()): Promise<OpResult> {
  if (!actor.clientId) return { ok: false, error: NO_IDENTITY };
  const why = reason.trim();
  if (why.length < 5) return { ok: false, error: "Donnez la raison du refus (5 caractères au moins)." };
  const row = await prisma.mcpRequest.findUnique({ where: { id: requestId }, select: { id: true, kind: true, status: true, expiresAt: true, clientName: true } });
  if (!row) return { ok: false, error: `Aucune demande n°${requestId}.` };
  if (row.status !== "pending" || row.expiresAt <= now) return { ok: false, error: "Demande déjà traitée ou expirée : rien à refuser." };
  let ownerId: string | null;
  let supervisor: boolean;
  try {
    const recorded = (await readMark(authorMarkName(requestId)))?.value;
    ownerId = recorded && typeof recorded.clientId === "string" ? recorded.clientId : null;
    supervisor = ownerId === actor.clientId ? false : await isRequestSupervisor(actor.clientId);
  } catch (error) {
    console.error("[mcp] refuse", error instanceof Error ? error.message : error);
    return { ok: false, error: "Auteur ou droit de supervision non vérifiable pour l'instant : rien n'a été refusé, réessayez dans quelques minutes." };
  }
  const own = ownerId !== null && ownerId === actor.clientId;
  if (!own && !supervisor) return { ok: false, error: "Cette demande a été préparée par un autre agent : vous ne pouvez refuser que les vôtres, sauf si Ben vous accorde la supervision des demandes (Admin › Prise MCP › Applications connectées)." };
  const result = `Refusée par ${supervisor ? "le superviseur" : "l'agent"} ${actor.clientName} : ${why}`.slice(0, 2000);
  const claimed = await prisma.mcpRequest.updateMany({ where: { id: requestId, status: "pending", expiresAt: { gt: now } }, data: { status: "rejected", decidedAt: now, decidedBy: AGENT_REFUSAL, result } });
  if (!claimed.count) return { ok: false, error: "Demande traitée entre-temps : rien n'a été refusé." };
  await prisma.actionLog.create({ data: { type: "mcp_request_refused_by_agent", payload: { requestId, kind: row.kind, clientId: actor.clientId, clientName: actor.clientName, own, supervisor, reason: why } } }).catch(() => undefined);
  return { ok: true, message: `Demande n°${requestId} refusée : rien n'a été fait. Refus définitif ; pour la refaire, préparez une nouvelle demande.` };
}

/** Lapsed requests leave the queue on their own. */
export async function expireRequests(now = new Date()): Promise<number> {
  const out = await prisma.mcpRequest.updateMany({ where: { status: "pending", expiresAt: { lte: now } }, data: { status: "expired" } });
  return out.count;
}
