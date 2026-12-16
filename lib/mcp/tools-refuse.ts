import { z } from "zod/v4";

import { ToolError, defineTool, type ToolDef } from "./protocol";
import { refuseRequestByAgent } from "./requests";

/**
 * An agent refuses a pending request (Ben, 16/12/2026): « pourquoi est-ce que
 * tu n'arrives pas à refuser toi-même ? ». Its own, or any if Ben granted it
 * the « supervision des demandes » right. Nothing runs, the reason is kept.
 */
export const refuseRequest = defineTool({
  name: "refuse_request",
  title: "Refuser une demande en attente",
  description:
    "Refuse une demande encore en attente : la vôtre, ou celle d'un autre agent si Ben vous a accordé la supervision des demandes (Admin › Prise MCP › Applications connectées). Rien n'est exécuté. La raison est obligatoire et Ben la lit avec la demande. Refus définitif : pour la refaire, préparez une nouvelle demande.",
  level: "write",
  input: z.object({
    requestId: z.number().int().positive().describe("Le numéro de la demande (list_requests)."),
    reason: z.string().trim().min(5).max(500).describe("Pourquoi elle est refusée, en une phrase que Ben lira."),
  }).strict(),
  run: async ({ requestId, reason }, ctx) => {
    const out = await refuseRequestByAgent(requestId, reason, { clientId: ctx.clientId, clientName: ctx.clientName }, ctx.now);
    if (!out.ok) throw new ToolError(out.error);
    return { demande: requestId, statut: "refusée", raison: reason.trim(), message: out.message };
  },
});

export const REFUSE_TOOLS: readonly ToolDef[] = [refuseRequest];
