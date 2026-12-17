import { z } from "zod/v4";

import { createChallenge, challengeStatusFor, runWithReceipt } from "./approval-challenge";
import { spokenSummary } from "./prepare";
import { defineTool } from "./protocol";

export { levelsInForce } from "./approval-challenge";

/**
 * The three steps of Ben's yes at « Avec mon oui » (lib/mcp/approval-challenge.ts):
 * request_approval (ids only) → Ben confirms on an admin page with his code →
 * approval_status (one-time receipt) → approve_request (runs them).
 * No tool takes or returns Ben's code.
 */

export const requestApproval = defineTool({
  name: "request_approval",
  title: "Demander la validation de Ben",
  description:
    "Pour des demandes en attente au niveau « Avec mon oui » (1 à 5) : crée une validation à usage unique et renvoie un lien vers une page de l'admin. Donnez ce lien à Ben : il y lit les demandes telles qu'elles sont enregistrées et confirme avec son code à 6 chiffres, sur la page. Ne lui demandez jamais son code dans la conversation. Ensuite, appelez approval_status.",
  level: "write",
  input: z.object({
    requests: z.array(z.number().int().positive()).min(1).max(5).describe("Les numéros des demandes à faire valider ensemble."),
  }),
  run: async ({ requests }, ctx) => {
    const c = await createChallenge(requests, ctx);
    return {
      validation: c.id,
      lien: c.url,
      expire: c.expiresAt,
      demandes: c.frozen.map((f) => ({ demande: f.id, aLireABen: spokenSummary(c.rows.get(f.id)!.summary) })),
      rappel: "Donnez ce lien à Ben. Il confirme sur la page avec son code ; vous ne voyez jamais ce code. Puis appelez approval_status avec ce numéro de validation.",
    };
  },
});

export const approvalStatusTool = defineTool({
  name: "approval_status",
  title: "Où en est la validation de Ben",
  description:
    "Dit si Ben a confirmé une validation demandée par vous avec request_approval. Une fois confirmée, renvoie une seule fois un reçu à passer à approve_request dans les 10 minutes.",
  level: "write",
  input: z.object({ validation: z.string().regex(/^[0-9a-f]{32}$/, "numéro de validation renvoyé par request_approval") }),
  run: ({ validation }, ctx) => challengeStatusFor(validation, ctx),
});

export const approveRequest = defineTool({
  name: "approve_request",
  title: "Exécuter ce que Ben a validé",
  description:
    "Exécute les demandes que Ben a validées sur la page de l'admin, avec le reçu renvoyé par approval_status. Le reçu sert une seule fois. Chaque demande s'exécute à part, seulement dans la version que Ben a lue ; le résultat de chacune est donné.",
  level: "write",
  input: z.object({ receipt: z.string().regex(/^rcpt_[A-Za-z0-9_-]{32}$/, "reçu renvoyé par approval_status") }),
  run: ({ receipt }, ctx) => runWithReceipt(receipt, ctx),
});

export const APPROVE_TOOLS = [requestApproval, approvalStatusTool, approveRequest] as const;
export const APPROVAL_TOOL_NAMES = new Set<string>(APPROVE_TOOLS.map((t) => t.name));
