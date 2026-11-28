import type { z } from "zod";

import type { OpResult } from "@/lib/admin-ops/leads";

/**
 * One kind of sensitive action an agent may only *prepare* (docs/MCP.md,
 * lot 3): what Ben reads in Admin › Prise MCP › Demandes, the payload kept
 * with the request, and the shared code that runs when Ben clicks
 * « Valider ». Each domain declares its kinds in lib/mcp/request-kinds/.
 */
export type RequestKindDef = {
  label: string;
  payload: z.ZodTypeAny;
  execute: (payload: never, now: Date) => Promise<OpResult>;
};

export const defineKind = <S extends z.ZodTypeAny>(def: { label: string; payload: S; execute: (payload: z.output<S>, now: Date) => Promise<OpResult> }): RequestKindDef => def as unknown as RequestKindDef;
