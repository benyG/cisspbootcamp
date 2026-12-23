import { z } from "zod";

import { sendApproved } from "@/lib/prospects/server";

import { type RequestKindDef, defineKind } from "../request-kind";

/**
 * One outbound prospecting e-mail (19/12/2026): Ben reads the recipient, the
 * subject, the text and the files; his approval sends exactly that version
 * (fingerprint), or nothing if the file changed since.
 */
export const PROSPECTS_KINDS: Record<string, RequestKindDef> = {
  prospect_email: defineKind({
    label: "Courriel de prospection B2B",
    payload: z.object({ prospectId: z.number().int().positive(), hash: z.string().regex(/^[a-f0-9]{64}$/) }),
    execute: (p, now) => sendApproved(p, now),
  }),
};
