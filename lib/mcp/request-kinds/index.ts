import type { RequestKindDef } from "../request-kind";

/**
 * Request kinds added by the domains (MCP parity, Ben 28/11), merged with
 * the core kinds of lib/mcp/requests.ts. One import and one spread per domain.
 */
export const DOMAIN_KINDS: Record<string, RequestKindDef> = {};
