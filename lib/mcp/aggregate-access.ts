import { prisma } from "@/lib/db";

/**
 * Which MCP clients are « Agrégats seulement » (EBOS 2D, #188): a server-side
 * allowlist in site_settings, one row per client (`mcp-aggregate:<clientId>`),
 * so two consents at once never lose an entry. No migration. Such a client
 * sees the ebos_* tools and nothing else, whatever its OAuth consent
 * otherwise allows.
 *
 * Fail-closed in both directions: a client is listed before its code is
 * issued (a failure leaves it more restricted, never less), and a lookup
 * that fails stops the call (app/api/mcp/route.ts answers 503) rather than
 * guessing the client is an ordinary one.
 */

export const AGGREGATE_PREFIX = "mcp-aggregate:";
export const aggregateKey = (clientId: string) => `${AGGREGATE_PREFIX}${clientId}`;

/** Throws when the lookup fails: the caller must not read that as « not listed ». */
export async function isAggregateClient(clientId: string): Promise<boolean> {
  return !!(await prisma.siteSetting.findUnique({ where: { key: aggregateKey(clientId) }, select: { key: true } }));
}

/** The listed clients, for the admin page. */
export async function loadAggregateClients(): Promise<string[]> {
  const rows = await prisma.siteSetting.findMany({ where: { key: { startsWith: AGGREGATE_PREFIX } }, select: { key: true } });
  return rows.map((r) => r.key.slice(AGGREGATE_PREFIX.length));
}

/** Lists or unlists one client; the others are untouched. */
export async function setAggregateClient(clientId: string, on: boolean, now = new Date()): Promise<void> {
  const key = aggregateKey(clientId);
  if (on) await prisma.siteSetting.upsert({ where: { key }, create: { key, value: { since: now.toISOString() } }, update: {} });
  else await prisma.siteSetting.deleteMany({ where: { key } });
}
