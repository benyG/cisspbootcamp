import type { ToolDef } from "./protocol";
import { APPROVE_TOOLS } from "./approve";
import { EMAIL_SUPERVISION_TOOLS } from "./email-supervision";
import { REFUSE_TOOLS } from "./tools-refuse";
import { REQUEST_EDIT_TOOLS } from "./tools-request-edit";
import { AGGREGATE_TOOLS } from "./tools-aggregate";
import { BLOG_TOOLS } from "./tools-blog";
import { PROSPECTS_TOOLS } from "./tools-prospects";
import { VEILLE_TOOLS } from "./tools-veille";
import { MCP_TOOLS } from "./tools";
import { COHORTS_TOOLS } from "./tools-cohorts";
import { MISSIONS_TOOLS } from "./tools-missions";
import { CONTENT_TOOLS } from "./tools-content";
import { OFFERS_TOOLS } from "./tools-offers";
import { OPS_TOOLS } from "./tools-ops";
import { REQUEST_TOOLS as CORE_REQUEST_TOOLS } from "./tools-request";
import { WRITE_TOOLS as CORE_WRITE_TOOLS } from "./tools-write";

/**
 * Every tool of the MCP plug: lot 1 (reading), lot 2 (reversible actions),
 * lot 3 (requests Ben validates), then the domains added for MCP parity
 * (Ben, 28/11: everything the admin does, an agent can ask for).
 */
export const ALL_TOOLS: readonly ToolDef[] = [...MCP_TOOLS, ...CORE_WRITE_TOOLS, ...CORE_REQUEST_TOOLS, ...APPROVE_TOOLS, ...REFUSE_TOOLS, ...REQUEST_EDIT_TOOLS, ...EMAIL_SUPERVISION_TOOLS, ...COHORTS_TOOLS, ...OFFERS_TOOLS, ...CONTENT_TOOLS, ...BLOG_TOOLS, ...VEILLE_TOOLS, ...PROSPECTS_TOOLS, ...OPS_TOOLS, ...MISSIONS_TOOLS];

/** The same tools by level, for the admin page. */
export const READ_TOOLS = ALL_TOOLS.filter((t) => t.level === "read");
export const WRITE_TOOLS = ALL_TOOLS.filter((t) => t.level === "write");
export const REQUEST_TOOLS = ALL_TOOLS.filter((t) => t.level === "request");

/**
 * What a client may see and call, decided at every call from its server-side
 * state: the EBOS missions identity no tool at all (it only opens
 * app/api/ebos/v1), an aggregate identity (EBOS 2D) the ebos_* tools only, a read-only
 * client the read tools, an authorized « lecture et actions » client the rest.
 */
export function toolsFor(client: { readOnly: boolean; aggregate: boolean; missions?: boolean }): readonly ToolDef[] {
  if (client.missions) return [];
  if (client.aggregate) return AGGREGATE_TOOLS;
  return client.readOnly ? READ_TOOLS : ALL_TOOLS;
}
