import { env } from "@/lib/env";
import { PROGRAMS, type ProgramCode } from "@/lib/programs";

import type { ToolContext } from "./protocol";
import { applyDelegation } from "./delegation-server";
import { ToolError } from "./protocol";
import { KIND_LABEL, RequestRefused, type RequestKind, createRequest, reviseRequest } from "./requests";
import { sha256 } from "./oauth";

/**
 * What every request tool returns (lot 3): the request is written, in
 * plain French, and waits in Admin › Prise MCP › Demandes until Ben clicks
 * « Valider » — unless Ben delegated its kind (lib/mcp/delegation.ts), in
 * which case it runs now, or after the validator agent's review. Shared by
 * tools-request.ts and the domain tools.
 */

export const fullName = (l: { firstName: string; lastName: string }) => `${l.firstName} ${l.lastName}`.trim();
export const cohortName = (c: { program: string; name: string }) => `${PROGRAMS[c.program as ProgramCode]?.name ?? c.program} — ${c.name}`;
export const REVIEW_URL = () => `${env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "")}/admin/mcp/demandes`;

/** The fingerprint of the text presented to Ben: a validation runs only that version (request_approval). */
export const summarySha = (summary: string) => sha256(summary);

/** Pure: the request said aloud, in one or two sentences (label, then its lines). */
export function spokenSummary(summary: string): string {
  const [title, ...lines] = summary.split("\n").map((l) => l.trim()).filter(Boolean);
  const body = lines.join(" ; ");
  return body ? `${title} : ${body}.`.replace(/\.\.$/, ".") : `${title}.`;
}

/** What an agent needs to ask Ben's yes (level « Avec mon oui »). */
export const ASK_BEN = "Présentez cette demande à Ben avec request_approval (revisions et summarySha) et donnez-lui le lien : il valide sur sa page d'admin, où il lit le texte exact. Ne lui demandez jamais de code. Il peut aussi valider dans Demandes.";

export async function prepare(kind: RequestKind, payload: unknown, lines: string[], ctx: ToolContext) {
  const summary = [KIND_LABEL[kind] ?? kind, ...lines].join("\n");
  // `replaces`: the agent amends its own pending request instead of preparing a second one.
  let row: { id: number; expiresAt: Date; revisions?: number; duplicate?: true; humanReviewRequired?: true };
  // The authenticated client id, never the display name, says who prepared it (EBOS).
  const author = { clientId: ctx.clientId, clientName: ctx.clientName };
  if (ctx.replaces) {
    const revised = await reviseRequest(ctx.replaces, kind, payload, summary, author, ctx.now, ctx.tool);
    if (!revised.ok) throw new ToolError(revised.error);
    row = revised.row;
  } else {
    try {
      row = await createRequest(kind, payload, summary, author, ctx.now, ctx.tool);
    } catch (error) {
      if (error instanceof RequestRefused) throw new ToolError(error.message);
      throw error;
    }
  }
  // The same request prepared again (a resumed run, a retry): the one already waiting, not a second (EBOS P0-1).
  if (row.duplicate) {
    return {
      demande: row.id,
      doublon: true,
      statut: "déjà en attente de validation par Ben : aucune nouvelle demande créée",
      resume: summary,
      aValider: REVIEW_URL(),
      expire: row.expiresAt,
      rappel: `Une demande identique (n°${row.id}) attend déjà Ben. Pour la changer, rappelez cet outil avec replaces: ${row.id}.`,
    };
  }
  const amended = ctx.replaces ? { modifiee: true } : {};
  // Amended by a supervisor, or already locked for Ben: neither his code nor the delegation, only his click (Ben, 16/12).
  if (row.humanReviewRequired) {
    return {
      demande: row.id,
      ...amended,
      statut: "en attente du clic de Ben dans l'admin",
      validationHumaineObligatoire: true,
      resume: summary,
      aValider: REVIEW_URL(),
      expire: row.expiresAt,
      rappel: "Demande modifiée par un superviseur ou verrouillée pour Ben : elle ne se valide ni par code ni par délégation, seulement par le clic « Valider » de Ben dans l'admin.",
    };
  }
  // Ben's delegation for this kind (Admin › Prise MCP › Délégation): it may run now.
  const outcome = await applyDelegation({ id: row.id, kind, summary, payload, clientName: ctx.clientName, revisions: row.revisions }, ctx.now);
  if (outcome.by === "ben_chat") {
    return {
      demande: row.id,
      ...amended,
      statut: "attend le oui de Ben",
      aLireABen: spokenSummary(summary),
      revisions: row.revisions ?? 0,
      summarySha: summarySha(summary),
      rappel: ASK_BEN,
      resume: summary,
      aValider: REVIEW_URL(),
      expire: row.expiresAt,
    };
  }
  if (outcome.by !== "ben") {
    return {
      demande: row.id,
      ...amended,
      statut: outcome.ok ? "exécutée" : "échec à l'exécution",
      decidePar: outcome.by === "agent" ? "délégation : agent seul" : "délégation : agent validateur",
      resultat: outcome.message,
      ...(outcome.note ? { noteDuValidateur: outcome.note } : {}),
      resume: summary,
    };
  }
  return {
    demande: row.id,
    ...amended,
    statut: "en attente de validation par Ben",
    resume: summary,
    ...(outcome.note ? { note: outcome.note } : {}),
    aValider: REVIEW_URL(),
    expire: row.expiresAt,
    rappel: "Rien n'est fait tant que Ben n'a pas cliqué « Valider ». Suivez-la avec list_requests ; pour la modifier, rappelez le même outil avec replaces: " + row.id + ".",
  };
}
