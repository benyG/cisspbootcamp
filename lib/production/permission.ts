import { prisma } from "@/lib/db";
import { isAggregateClient } from "@/lib/mcp/aggregate-access";

/**
 * Who may write a production for another brand (receive a mission, launch
 * its render): an MCP client Ben granted it in Admin › Prise MCP ›
 * Applications connectées, one row per client in site_settings
 * (`mcp-production:<clientId>`), so two grants at once never lose one. No
 * migration.
 *
 * Distinct from the EBOS aggregates token (lib/mcp/aggregate-access.ts): a
 * client listed « Agrégats seulement » can never hold it (refused when
 * granted, refused again at each call), and a read-only client neither.
 * Fail-closed: a lookup that fails refuses the call.
 */

export const PRODUCTION_PREFIX = "mcp-production:";
export const productionKey = (clientId: string) => `${PRODUCTION_PREFIX}${clientId}`;

/** The granted clients, for the admin page. */
export async function loadProductionAgents(): Promise<string[]> {
  const rows = await prisma.siteSetting.findMany({ where: { key: { startsWith: PRODUCTION_PREFIX } }, select: { key: true } });
  return rows.map((r) => r.key.slice(PRODUCTION_PREFIX.length));
}

/** Why a client may not hold the grant, or null. */
export async function productionGrantRefusal(clientId: string): Promise<string | null> {
  const client = await prisma.mcpClient.findUnique({ where: { clientId }, select: { authorizedAt: true, readOnly: true } });
  if (!client?.authorizedAt || client.readOnly) return "Application non autorisée en lecture et actions.";
  if (await isAggregateClient(clientId)) return "Une application « Agrégats seulement » (EBOS) ne peut pas produire : connectez l'agent de production avec un autre jeton.";
  return null;
}

/** Grants or withdraws the permission (Ben only, from the admin), traced. */
export async function setProductionAgent(clientId: string, enabled: boolean, now = new Date()): Promise<{ ok: true } | { ok: false; error: string }> {
  const key = productionKey(clientId);
  if (enabled) {
    const refusal = await productionGrantRefusal(clientId);
    if (refusal) return { ok: false, error: refusal };
    await prisma.siteSetting.upsert({ where: { key }, create: { key, value: { since: now.toISOString() } }, update: {} });
  } else {
    await prisma.siteSetting.deleteMany({ where: { key } });
  }
  await prisma.actionLog.create({ data: { type: "mcp_production_grant", payload: { clientId, enabled, by: "ben" } } });
  return { ok: true };
}

/**
 * Why this client may not write a production now, or null: granted by Ben,
 * still authorized for actions, never an aggregates client. Checked at
 * every call, so a withdrawn grant or a client moved to aggregates stops
 * at once.
 */
export async function producerRefusal(clientId: string): Promise<string | null> {
  try {
    const granted = await prisma.siteSetting.findUnique({ where: { key: productionKey(clientId) }, select: { key: true } });
    if (!granted) return "Permission de production pour une autre marque manquante. Ben l'accorde dans Admin › Prise MCP › Applications connectées.";
    return await productionGrantRefusal(clientId);
  } catch {
    return "Vérification de la permission impossible pour l'instant : rien n'a été fait. Réessayez.";
  }
}
