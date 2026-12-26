import { prisma } from "@/lib/db";
import { sha256 } from "@/lib/mcp/oauth";
import type { OpResult } from "@/lib/admin-ops/leads";
import { KIND_LABEL, REQUEST_REGISTRY, type RequestAuthor, requestAuthors } from "@/lib/mcp/requests";
import { changePost, handNow } from "@/lib/marketing/schedule";
import { isRequestSupervisor } from "@/lib/mcp/request-supervisors";
import { dossierSchema, writingProblems, type ProspectBrand } from "@/lib/prospects/rules";
import { prospectEmailLines } from "@/lib/prospects/server";

/**
 * Ben edits a request before validating it (Ben, 13/12/2026: « je peux
 * modifier et valider ensuite »). Only what is written for someone can be
 * edited: an e-mail's subject and text, a diagnosis message, a LinkedIn
 * post, a message template. Amounts, targets and deletions are not: a wrong
 * one is refused and redone from its own screen. The edited request goes
 * through the same validation as the agent's, and a request Ben edited is
 * never decided by the delegation: he validates it himself.
 *
 * Ben, 23/12/2026: « toutes les demandes doivent pouvoir être modifiables,
 * même par une IA qui a les droits ». The same edit is open to an agent over
 * MCP (edit_request): its author, or an agent Ben granted the supervision of
 * requests. Edited by anyone but its author, or already locked for Ben, the
 * request waits for Ben's own click. What is not text is changed by its
 * author with `replaces` (all the arguments), as before.
 */

export type EditableField = { key: string; label: string; max: number; rows: number };

const EDITABLE: Record<string, { fields: EditableField[]; when?: (p: Record<string, unknown>) => boolean }> = {
  email: { when: (p) => p.type === "followup", fields: [{ key: "subject", label: "Objet", max: 160, rows: 1 }, { key: "text", label: "Message", max: 5000, rows: 10 }] },
  // The text lives on the file (prospects); the request keeps its fingerprint, recomputed on each edit.
  prospect_email: { fields: [{ key: "subject", label: "Objet", max: 160, rows: 1 }, { key: "text", label: "Texte, sans signature (la signature de l’entreprise et la désinscription sont ajoutées d’office ; {{lien}} = lien de rendez-vous)", max: 4000, rows: 14 }] },
  cohorts_personal_refuse: { fields: [{ key: "note", label: "Message au participant", max: 1000, rows: 5 }] },
  diagnosis: { when: (p) => p.decision === "send", fields: [{ key: "message", label: "Message", max: 5000, rows: 12 }] },
  linkedin: { fields: [{ key: "text", label: "Texte du post", max: 6000, rows: 10 }] },
  content_template_update: { fields: [{ key: "subject", label: "Objet", max: 255, rows: 1 }, { key: "body", label: "Contenu", max: 5000, rows: 12 }] },
};

/** Pure: the fields Ben may edit on this request, or none. */
export function editableFields(kind: string, payload: unknown): EditableField[] {
  const rule = EDITABLE[kind];
  const p = (payload ?? {}) as Record<string, unknown>;
  if (!rule || (rule.when && !rule.when(p))) return [];
  return rule.fields;
}

/** Pure: the summary with the old texts replaced by the new ones, and the edit noted. */
export function editedSummary(summary: string, before: Record<string, string>, after: Record<string, string>): string {
  let out = summary;
  for (const [k, old] of Object.entries(before)) if (old && after[k] !== undefined && after[k] !== old) out = out.split(old).join(after[k]);
  return out;
}

/** The current values of the editable fields (a LinkedIn post's text lives on the post). */
export async function currentValues(kind: string, payload: unknown): Promise<Record<string, string>> {
  const p = (payload ?? {}) as Record<string, unknown>;
  if (kind === "linkedin") {
    const post = await prisma.marketingPost.findUnique({ where: { id: Number(p.postId) }, select: { text: true } });
    return { text: post?.text ?? "" };
  }
  if (kind === "prospect_email") {
    const f = await prisma.prospect.findUnique({ where: { id: Number(p.prospectId) }, select: { emailSubject: true, emailBody: true } });
    return { subject: f?.emailSubject ?? "", text: f?.emailBody ?? "" };
  }
  return Object.fromEntries(editableFields(kind, payload).map((f) => [f.key, typeof p[f.key] === "string" ? (p[f.key] as string) : ""]));
}

/** Who edits: Ben in the admin, or an agent over MCP (locked for Ben unless it is the author of an unlocked request). */
export type Editor = { by: "ben" } | { by: "agent"; clientId: string; clientName: string; lock: boolean };

export async function editRequest(requestId: number, values: Record<string, string>, now = new Date(), expectedRevisions?: number, editor: Editor = { by: "ben" }): Promise<OpResult & { revisions?: number }> {
  const row = await prisma.mcpRequest.findUnique({ where: { id: requestId } });
  if (!row || row.status !== "pending" || row.expiresAt <= now) return { ok: false, error: "Demande déjà traitée ou expirée." };
  // Ben edits the version he read (EBOS recette): amended by the agent meanwhile, it is shown again.
  if (expectedRevisions !== undefined && row.revisions !== expectedRevisions) return { ok: false, error: editor.by === "ben" ? "L'agent a modifié cette demande pendant que vous la lisiez : relisez-la, rien n'a été enregistré." : "La demande a changé depuis votre lecture : relisez-la (get_request), rien n'a été enregistré." };
  const fields = editableFields(row.kind, row.payload);
  if (!fields.length) return { ok: false, error: editor.by === "ben" ? "Cette demande ne se modifie pas : refusez-la et faites-le depuis son écran." : "Cette demande ne contient pas de texte à corriger : son auteur la modifie en rappelant son outil avec replaces (tous les arguments), sinon refusez-la (refuse_request)." };
  const def = REQUEST_REGISTRY[row.kind];
  const before = await currentValues(row.kind, row.payload);
  const after: Record<string, string> = {};
  for (const f of fields) {
    const v = (values[f.key] ?? "").replace(/\r\n/g, "\n").trim();
    if (v.length > f.max) return { ok: false, error: `${f.label} : ${f.max} caractères au plus.` };
    after[f.key] = v;
  }
  if (fields.every((f) => after[f.key] === before[f.key])) return { ok: true, message: "Rien n’a changé.", revisions: row.revisions };

  let payload: Record<string, unknown> = { ...(row.payload as Record<string, unknown>) };
  let summary = editedSummary(row.summary, before, after);
  let prospectHash: { from: string; to: string } | null = null;
  if (row.kind === "linkedin") {
    if (after.text.length < 10) return { ok: false, error: "Texte du post : 10 caractères au moins." };
    if (sha256(before.text) !== payload.textSha) return { ok: false, error: "Le post a changé depuis la demande : refusez-la et modifiez le post dans Marketing." };
    payload.textSha = sha256(after.text);
  } else if (row.kind === "prospect_email") {
    const file = await prisma.prospect.findUnique({ where: { id: Number(payload.prospectId) } });
    if (!file || file.status !== "pending" || file.requestId !== row.id || file.approvedHash !== payload.hash) return { ok: false, error: "Le dossier a changé depuis la demande : refusez-la et préparez-en une nouvelle." };
    const checked = dossierSchema.pick({ emailSubject: true, emailBody: true }).safeParse({ emailSubject: after.subject, emailBody: after.text });
    if (!checked.success) return { ok: false, error: checked.error.issues.map((i) => `${i.path[0] === "emailSubject" ? "Objet" : "Texte"} : ${i.message}`).join(" ; ") };
    // An AI's correction meets the same writing floor as a first draft; Ben's own edit is his call.
    if (editor.by !== "ben") {
      const problems = writingProblems(file.brandId as ProspectBrand, after.subject, after.text);
      if (problems.length) return { ok: false, error: `Texte refusé : ${problems.join(" ")}` };
    }
    const next = prospectEmailLines({ ...file, emailSubject: after.subject, emailBody: after.text });
    prospectHash = { from: file.approvedHash ?? "", to: next.hash };
    payload.hash = next.hash;
    summary = [KIND_LABEL[row.kind] ?? row.kind, ...next.lines].join("\n");
  } else {
    for (const f of fields) payload[f.key] = after[f.key] || undefined;
  }
  const parsed = def.payload.safeParse(payload);
  if (!parsed.success) return { ok: false, error: parsed.error.issues.map((i) => `${fields.find((f) => f.key === i.path[0])?.label ?? i.path.join(".")} : ${i.message}`).join(" ; ") };
  payload = parsed.data as Record<string, unknown>;

  const stamp = now.toISOString().slice(0, 16).replace("T", " ");
  const lock = editor.by === "ben" || editor.lock || row.humanReviewRequired;
  const note = editor.by === "ben"
    ? `Modifiée par Ben le ${stamp} UTC : la délégation ne s’applique plus.`
    : `Texte corrigé par ${editor.clientName} le ${stamp} UTC${lock ? " : validation de Ben obligatoire (ni code, ni délégation)." : "."}`;
  // A planned post EBOS already holds: withdrawn first, handed again with the new text below.
  if (row.kind === "linkedin") {
    const free = await changePost(Number(payload.postId));
    if (!free.ok) return free;
  }
  const ok = await prisma.$transaction(async (tx) => {
    // Compare-and-set on the version read: an agent's amendment in between is not overwritten blind.
    const changed = await tx.mcpRequest.updateMany({
      where: { id: requestId, status: "pending", expiresAt: { gt: now }, revisions: row.revisions },
      // Locked for Ben (EBOS audit P0-2): no agent `replaces` may rewrite his edit, and no delegation may decide it.
      data: { payload: payload as object, summary, reviewNote: row.reviewNote ? `${row.reviewNote}\n${note}` : note, revisions: { increment: 1 }, ...(lock ? { humanReviewRequired: true } : {}) },
    });
    if (!changed.count) return false;
    if (row.kind === "linkedin") await tx.marketingPost.update({ where: { id: Number(payload.postId) }, data: { text: after.text } });
    if (prospectHash) {
      // The file carries the text Ben will approve: same fingerprint on both sides, or nothing is saved.
      const file = await tx.prospect.updateMany({ where: { id: Number(payload.prospectId), status: "pending", requestId, approvedHash: prospectHash.from }, data: { emailSubject: after.subject, emailBody: after.text, approvedHash: prospectHash.to } });
      if (file.count !== 1) throw new Error("prospect_changed");
    }
    return true;
  }).catch((error: unknown) => {
    if (error instanceof Error && error.message === "prospect_changed") return false;
    throw error;
  });
  if (row.kind === "linkedin") await handNow(Number(payload.postId), now);
  if (!ok) return { ok: false, error: "La demande a changé ou a été traitée pendant votre modification : relisez-la, rien n'a été enregistré." };
  await prisma.actionLog.create({ data: { type: "mcp_request_edited", payload: { requestId, kind: row.kind, by: editor.by === "ben" ? "ben" : editor.clientName, ...(editor.by === "agent" ? { clientId: editor.clientId } : {}), before, after } } }).catch(() => undefined);
  return { ok: true, message: "Modification enregistrée.", revisions: row.revisions + 1 };
}

/**
 * An agent corrects the text of a pending request (MCP edit_request): its own,
 * or any other if Ben granted it the supervision of requests. A request
 * locked for Ben (edited by him, or supervised) needs the supervision too.
 */
export async function editRequestByAgent(requestId: number, values: Record<string, string>, expectedRevisions: number, actor: RequestAuthor, now = new Date()): Promise<OpResult & { revisions?: number }> {
  if (!actor.clientId) return { ok: false, error: "Agent non identifié." };
  const row = await prisma.mcpRequest.findUnique({ where: { id: requestId }, select: { status: true, expiresAt: true, humanReviewRequired: true } });
  if (!row) return { ok: false, error: `Aucune demande n°${requestId}.` };
  if (row.status !== "pending" || row.expiresAt <= now) return { ok: false, error: "Demande déjà traitée ou expirée." };
  let own: boolean;
  let supervisor: boolean;
  try {
    own = (await requestAuthors([requestId])).get(requestId) === actor.clientId;
    supervisor = own && !row.humanReviewRequired ? false : await isRequestSupervisor(actor.clientId);
  } catch (error) {
    console.error("[mcp] edit_request", error instanceof Error ? error.message : error);
    return { ok: false, error: "Auteur ou droit de supervision non vérifiable pour l'instant : rien n'a été modifié, réessayez dans quelques minutes." };
  }
  if (!own && !supervisor) return { ok: false, error: "Cette demande a été préparée par un autre agent : pour la corriger, il faut la supervision des demandes, que Ben accorde en un clic (Admin › Prise MCP › Applications connectées)." };
  if (row.humanReviewRequired && !supervisor) return { ok: false, error: "Demande verrouillée pour Ben (modifiée par lui ou supervisée) : seule une application avec la supervision des demandes peut encore corriger son texte." };
  return editRequest(requestId, values, now, expectedRevisions, { by: "agent", clientId: actor.clientId, clientName: actor.clientName, lock: !own });
}
