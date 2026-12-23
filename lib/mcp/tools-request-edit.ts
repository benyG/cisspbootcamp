import { z } from "zod/v4";

import { prisma } from "@/lib/db";
import { PROSPECT_WRITING } from "@/lib/prospects/rules";

import { REVIEW_URL } from "./prepare";
import { ToolError, defineTool, type ToolDef } from "./protocol";
import { currentValues, editRequestByAgent, editableFields } from "./request-edit";
import { KIND_LABEL, requestAuthors } from "./requests";

/**
 * Ben, 23/12/2026: « je peux parler avec mon IA et lui demander de corriger,
 * et elle a accès aux outils MCP pour le faire pour toutes les demandes ».
 * get_request reads a pending request with the texts that can be corrected;
 * edit_request rewrites them. Nothing is sent or decided: Ben validates.
 */
const id = z.number().int().positive();

export const getRequest = defineTool({
  name: "get_request",
  title: "Lire une demande en attente",
  description:
    "Lit une demande qui attend Ben, en entier : ce qu'il lit, son auteur, sa version et les textes qui se corrigent avec edit_request (champs, avec leur valeur actuelle). Pour un courriel de prospection, donne aussi les règles d'écriture.",
  level: "read",
  input: z.object({ requestId: id.describe("Le numéro de la demande (list_requests).") }).strict(),
  run: async ({ requestId }, ctx) => {
    const row = await prisma.mcpRequest.findUnique({ where: { id: requestId } });
    if (!row) throw new ToolError(`Aucune demande n°${requestId}.`);
    if (row.status !== "pending" || row.expiresAt <= ctx.now) throw new ToolError("Demande déjà traitée ou expirée.");
    const fields = editableFields(row.kind, row.payload);
    const values = fields.length ? await currentValues(row.kind, row.payload) : {};
    const mine = (await requestAuthors([row.id]).catch(() => new Map<number, string>())).get(row.id) === ctx.clientId;
    return {
      demande: row.id, type: KIND_LABEL[row.kind] ?? row.kind, auteur: row.clientName, votre: mine, version: row.revisions,
      verrouilleePourBen: row.humanReviewRequired, note: row.reviewNote, resume: row.summary,
      champs: fields.map((f) => ({ cle: f.key, libelle: f.label, max: f.max, valeur: values[f.key] ?? "" })),
      ...(row.kind === "prospect_email" ? { reglesEcriture: PROSPECT_WRITING } : {}),
      suite: fields.length
        ? "Corrigez avec edit_request (requestId, version, champs). Ben valide ensuite lui-même."
        : "Aucun texte à corriger ici : l'auteur la modifie en rappelant son outil avec replaces (tous les arguments), sinon refuse_request.",
      aValider: REVIEW_URL(),
    };
  },
});

export const editRequestTool = defineTool({
  name: "edit_request",
  title: "Corriger le texte d'une demande en attente",
  description:
    "Corrige les textes d'une demande qui attend Ben (courriel de prospection, e-mail à un prospect, analyse, post LinkedIn, gabarit, message à un participant) : get_request d'abord, puis tous les champs à changer avec la version lue (version). Vos demandes, ou toutes si Ben vous a accordé la supervision des demandes (Admin › Prise MCP › Applications connectées). Rien n'est envoyé : corrigée par un autre que son auteur, ou déjà verrouillée, la demande attend le clic de Ben (ni code ni délégation). Destinataire, montants et cibles ne changent pas ici.",
  level: "write",
  input: z.object({
    requestId: id,
    version: z.number().int().min(0).describe("La version lue (get_request, champ version) : si la demande a changé depuis, rien n'est enregistré."),
    champs: z.record(z.string(), z.string().max(6000)).describe("Clé du champ (get_request) → nouveau texte complet. Un champ absent garde sa valeur."),
  }).strict(),
  run: async ({ requestId, version, champs }, ctx) => {
    const row = await prisma.mcpRequest.findUnique({ where: { id: requestId }, select: { kind: true, payload: true } });
    if (!row) throw new ToolError(`Aucune demande n°${requestId}.`);
    const fields = editableFields(row.kind, row.payload);
    const unknown = Object.keys(champs).filter((k) => !fields.some((f) => f.key === k));
    if (unknown.length) throw new ToolError(`Champ${unknown.length > 1 ? "s" : ""} non modifiable${unknown.length > 1 ? "s" : ""} ici : ${unknown.join(", ")}. Champs possibles : ${fields.map((f) => f.key).join(", ") || "aucun"}.`);
    const values = { ...(await currentValues(row.kind, row.payload)), ...champs };
    const out = await editRequestByAgent(requestId, values, version, { clientId: ctx.clientId, clientName: ctx.clientName }, ctx.now);
    if (!out.ok) throw new ToolError(out.error);
    return { demande: requestId, version: out.revisions, message: out.message, rappel: "Rien n'est envoyé : Ben relit et valide dans l'admin.", aValider: REVIEW_URL() };
  },
});

export const REQUEST_EDIT_TOOLS: readonly ToolDef[] = [getRequest, editRequestTool];
