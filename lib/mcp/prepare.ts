import { env } from "@/lib/env";
import { PROGRAMS, type ProgramCode } from "@/lib/programs";

import type { ToolContext } from "./protocol";
import { KIND_LABEL, type RequestKind, createRequest } from "./requests";

/**
 * What every request tool returns (lot 3): the request is written, in
 * plain French, and waits in Admin › Prise MCP › Demandes until Ben clicks
 * « Valider ». Shared by tools-request.ts and the domain tools.
 */

export const fullName = (l: { firstName: string; lastName: string }) => `${l.firstName} ${l.lastName}`.trim();
export const cohortName = (c: { program: string; name: string }) => `${PROGRAMS[c.program as ProgramCode]?.name ?? c.program} — ${c.name}`;
export const REVIEW_URL = () => `${env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "")}/admin/mcp/demandes`;

export async function prepare(kind: RequestKind, payload: unknown, lines: string[], ctx: ToolContext) {
  const summary = [KIND_LABEL[kind] ?? kind, ...lines].join("\n");
  const row = await createRequest(kind, payload, summary, ctx.clientName, ctx.now);
  return {
    demande: row.id,
    statut: "en attente de validation par Ben",
    resume: summary,
    aValider: REVIEW_URL(),
    expire: row.expiresAt,
    rappel: "Rien n'est fait tant que Ben n'a pas cliqué « Valider ». Suivez-la avec list_requests.",
  };
}
