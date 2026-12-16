import { prisma } from "@/lib/db";
import { z } from "zod/v4";
import { env } from "@/lib/env";
import { iaUrl } from "@/lib/ia-domain";
import { bookingLinkProblems, followupTextProblems } from "@/lib/marketing/followup-policy";
import { sha256 } from "./oauth";
import { defineTool, ToolError, type ToolDef, type ToolContext } from "./protocol";
import { fullName, REVIEW_URL } from "./prepare";

const KEY = "mcp_email_supervisors";
export function resolveEmailSupervisors(raw: unknown): string[] {
  const parsed = z.array(z.string().min(1)).safeParse(raw);
  return parsed.success ? [...new Set(parsed.data)] : [];
}
export async function emailSupervisors() {
  const row = await prisma.siteSetting.findUnique({ where: { key: KEY } });
  return resolveEmailSupervisors(row?.value);
}
export async function setEmailSupervisor(clientId: string, enabled: boolean) {
  const current = await emailSupervisors();
  const value = enabled ? [...new Set([...current, clientId])] : current.filter(id => id !== clientId);
  await prisma.siteSetting.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } });
  await prisma.actionLog.create({ data: { type: "mcp_email_supervision_grant", payload: { clientId, enabled, by: "ben" } } });
}
async function requireSupervisor(ctx: ToolContext) {
  if (!(await emailSupervisors()).includes(ctx.clientId)) throw new ToolError("Permission de supervision des courriels manquante. Ben l'accorde dans Admin › Prise MCP › Applications connectées.");
  const client = await prisma.mcpClient.findUnique({ where: { clientId: ctx.clientId }, select: { authorizedAt: true, readOnly: true } });
  if (!client?.authorizedAt || client.readOnly) throw new ToolError("Client non autorisé en lecture et actions.");
}
const payloadSchema = z.object({ type: z.literal("followup"), leadId: z.number().int().positive(), subject: z.string(), text: z.string() });
const id = z.number().int().positive();
const version = (row: { revisions: number; payload: unknown; reviewNote: string | null }) => sha256(JSON.stringify([row.revisions, row.payload, row.reviewNote]));
export function supervisionRefusal(row: { kind: string; status: string; expiresAt: Date; payload: unknown }, now: Date) {
  if (row.status !== "pending" || row.expiresAt <= now) return "Demande déjà traitée ou expirée.";
  if (row.kind !== "email" || !payloadSchema.safeParse(row.payload).success) return "Seules les relances commerciales en attente peuvent être supervisées.";
  return null;
}
async function load(requestId: number, ctx: ToolContext) {
  await requireSupervisor(ctx);
  const row = await prisma.mcpRequest.findUnique({ where: { id: requestId } });
  if (!row) throw new ToolError("Demande introuvable.");
  const refusal = supervisionRefusal(row, ctx.now);
  if (refusal) throw new ToolError(refusal);
  const payload = payloadSchema.parse(row.payload);
  const lead = await prisma.lead.findUnique({ where: { id: payload.leadId }, select: { firstName: true, lastName: true, email: true, consentAt: true, unsubscribedAt: true } });
  if (!lead) throw new ToolError("Prospect introuvable.");
  return { row, payload, lead };
}
const readResult = (r: Awaited<ReturnType<typeof load>>) => ({
  demande: r.row.id, auteur: r.row.clientName, statut: r.row.status, version: version(r.row),
  leadId: r.payload.leadId, destinataire: fullName(r.lead), objet: r.payload.subject, message: r.payload.text,
  consentementValide: Boolean(r.lead.consentAt && !r.lead.unsubscribedAt), revisions: r.row.revisions,
  validationHumaineObligatoire: r.row.humanReviewRequired, aValider: REVIEW_URL(),
});
export const getPendingEmail = defineTool({
  name: "get_pending_email", title: "Lire une relance à superviser",
  description: "Lit l’objet et le corps complets d’une relance commerciale encore en attente, même créée par le pilote ou un autre agent. Permission de supervision accordée par Ben nécessaire. Renvoie la version à transmettre à edit_pending_email.",
  level: "read", input: z.object({ requestId: id }).strict(),
  run: async ({ requestId }, ctx) => readResult(await load(requestId, ctx)),
});
export const editPendingEmail = defineTool({
  name: "edit_pending_email", title: "Corriger une relance en attente",
  description: "Modifie uniquement l’objet et le texte d’une relance existante (get_pending_email d’abord). Permission de supervision nécessaire. Conserve demande, destinataire et auteur initial. Aucun envoi ni délégation automatique : Ben devra valider. N’accepte ni destinataire ni changement de type.",
  level: "write",
  input: z.object({ requestId: id, expectedVersion: z.string().length(64), subject: z.string().trim().min(3).max(160), text: z.string().trim().min(20).max(5000) }).strict(),
  run: async (args, ctx) => {
    const r = await load(args.requestId, ctx);
    if (version(r.row) !== args.expectedVersion) throw new ToolError("La demande a changé : relisez-la avant de la corriger.");
    if (!r.lead.consentAt || r.lead.unsubscribedAt) throw new ToolError("Le consentement du prospect n’est plus valide.");
    const problems = [...followupTextProblems(args.text, "submitted"), ...bookingLinkProblems(args.text, [`${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/rdv`, iaUrl("/ia/rdv", env.NEXT_PUBLIC_APP_URL)])];
    if (problems.length) throw new ToolError(problems.join(" ; "));
    if (args.subject === r.payload.subject && args.text === r.payload.text && r.row.humanReviewRequired) return { ...readResult(r), modifiee: false };
    const payload = { ...r.payload, subject: args.subject, text: args.text };
    const summary = ["E-mail à un prospect", `À ${fullName(r.lead)} <${r.lead.email}>`, `Objet : ${args.subject}`, "", args.text].join("\n");
    const note = `Supervision : modifiée par ${ctx.clientName} le ${ctx.now.toISOString()} ; validation humaine obligatoire.`;
    const reviewNote = [r.row.reviewNote, note].filter(Boolean).join("\n");
    const updated = await prisma.$transaction(async tx => {
      const change = await tx.mcpRequest.updateMany({
        where: { id: r.row.id, status: "pending", expiresAt: { gt: ctx.now }, revisions: r.row.revisions, reviewNote: r.row.reviewNote },
        data: { payload, summary, revisions: { increment: 1 }, humanReviewRequired: true, reviewNote },
      });
      if (!change.count) throw new ToolError("La demande a changé ou a été traitée. Relisez-la.");
      await tx.actionLog.create({ data: { leadId: r.payload.leadId, type: "mcp_email_supervised", payload: { requestId: r.row.id, originalAuthor: r.row.clientName, supervisor: ctx.clientName, supervisorId: ctx.clientId, revision: r.row.revisions + 1, before: { subject: r.payload.subject, text: r.payload.text }, after: { subject: args.subject, text: args.text } } } });
      return tx.mcpRequest.findUniqueOrThrow({ where: { id: r.row.id } });
    });
    return { ...readResult({ ...r, row: updated, payload }), modifiee: true, rappel: "Aucun e-mail envoyé. Ben doit valider." };
  },
});
export const EMAIL_SUPERVISION_TOOLS: readonly ToolDef[] = [getPendingEmail, editPendingEmail];
