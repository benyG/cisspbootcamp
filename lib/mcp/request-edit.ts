import { prisma } from "@/lib/db";
import { sha256 } from "@/lib/mcp/oauth";
import type { OpResult } from "@/lib/admin-ops/leads";
import { REQUEST_REGISTRY } from "@/lib/mcp/requests";

/**
 * Ben edits a request before validating it (Ben, 13/12/2026: « je peux
 * modifier et valider ensuite »). Only what is written for someone can be
 * edited: an e-mail's subject and text, a diagnosis message, a LinkedIn
 * post, a message template. Amounts, targets and deletions are not: a wrong
 * one is refused and redone from its own screen. The edited request goes
 * through the same validation as the agent's, and a request Ben edited is
 * never decided by the delegation: he validates it himself.
 */

export type EditableField = { key: string; label: string; max: number; rows: number };

const EDITABLE: Record<string, { fields: EditableField[]; when?: (p: Record<string, unknown>) => boolean }> = {
  email: { when: (p) => p.type === "followup", fields: [{ key: "subject", label: "Objet", max: 160, rows: 1 }, { key: "text", label: "Message", max: 5000, rows: 10 }] },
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
  return Object.fromEntries(editableFields(kind, payload).map((f) => [f.key, typeof p[f.key] === "string" ? (p[f.key] as string) : ""]));
}

export async function editRequest(requestId: number, values: Record<string, string>, now = new Date(), expectedRevisions?: number): Promise<OpResult & { revisions?: number }> {
  const row = await prisma.mcpRequest.findUnique({ where: { id: requestId } });
  if (!row || row.status !== "pending" || row.expiresAt <= now) return { ok: false, error: "Demande déjà traitée ou expirée." };
  // Ben edits the version he read (EBOS recette): amended by the agent meanwhile, it is shown again.
  if (expectedRevisions !== undefined && row.revisions !== expectedRevisions) return { ok: false, error: "L'agent a modifié cette demande pendant que vous la lisiez : relisez-la, rien n'a été enregistré." };
  const fields = editableFields(row.kind, row.payload);
  if (!fields.length) return { ok: false, error: "Cette demande ne se modifie pas : refusez-la et faites-le depuis son écran." };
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
  if (row.kind === "linkedin") {
    if (after.text.length < 10) return { ok: false, error: "Texte du post : 10 caractères au moins." };
    if (sha256(before.text) !== payload.textSha) return { ok: false, error: "Le post a changé depuis la demande : refusez-la et modifiez le post dans Marketing." };
    payload.textSha = sha256(after.text);
  } else {
    for (const f of fields) payload[f.key] = after[f.key] || undefined;
  }
  const parsed = def.payload.safeParse(payload);
  if (!parsed.success) return { ok: false, error: parsed.error.issues.map((i) => `${fields.find((f) => f.key === i.path[0])?.label ?? i.path.join(".")} : ${i.message}`).join(" ; ") };
  payload = parsed.data as Record<string, unknown>;

  const note = `Modifiée par Ben le ${now.toISOString().slice(0, 16).replace("T", " ")} UTC : la délégation ne s’applique plus.`;
  // Compare-and-set on the version read: an agent's amendment in between is not overwritten blind.
  const changed = await prisma.mcpRequest.updateMany({
    where: { id: requestId, status: "pending", expiresAt: { gt: now }, revisions: row.revisions },
    // Locked for Ben (EBOS audit P0-2): no agent `replaces` may rewrite his edit, and no delegation may decide it.
    data: { payload: payload as object, summary: editedSummary(row.summary, before, after), reviewNote: row.reviewNote ? `${row.reviewNote}\n${note}` : note, humanReviewRequired: true, revisions: { increment: 1 } },
  });
  if (!changed.count) return { ok: false, error: "La demande a changé ou a été traitée pendant votre modification : relisez-la, rien n'a été enregistré." };
  if (row.kind === "linkedin") await prisma.marketingPost.update({ where: { id: Number(payload.postId) }, data: { text: after.text } });
  await prisma.actionLog.create({ data: { type: "mcp_request_edited", payload: { requestId, kind: row.kind, before, after } } }).catch(() => undefined);
  return { ok: true, message: "Modification enregistrée.", revisions: row.revisions + 1 };
}
