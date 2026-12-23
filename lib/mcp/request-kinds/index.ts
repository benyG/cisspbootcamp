import type { RequestKindDef } from "../request-kind";

import { COHORTS_KINDS } from "./cohorts";
import { CONTENT_KINDS } from "./content";
import { OFFERS_KINDS } from "./offers";
import { OPS_KINDS } from "./ops";
import { PROSPECTS_KINDS } from "./prospects";

/**
 * Request kinds added by the domains (MCP parity, Ben 28/11), merged with
 * the core kinds of lib/mcp/requests.ts. One import and one spread per domain.
 */
export const DOMAIN_KINDS: Record<string, RequestKindDef> = { ...COHORTS_KINDS, ...OFFERS_KINDS, ...CONTENT_KINDS, ...OPS_KINDS, ...PROSPECTS_KINDS };
