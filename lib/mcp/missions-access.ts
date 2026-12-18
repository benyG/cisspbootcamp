import { prisma } from "@/lib/db";

/**
 * Which OAuth clients are « Missions EBOS seulement » (scope ebos_missions):
 * they open the three routes of app/api/ebos/v1 and no MCP tool. Same
 * server-side allowlist as the aggregate identity (aggregate-access.ts), one
 * site_settings row per client, and the same rule: a lookup that fails stops
 * the call. EBOS holds two separate identities, one to read the aggregates
 * and this one; neither opens what the other does.
 */

export const MISSIONS_SCOPE = "ebos_missions";
export const MISSIONS_PREFIX = "mcp-ebos-missions:";
export const missionsKey = (clientId: string) => `${MISSIONS_PREFIX}${clientId}`;

/** Throws when the lookup fails: the caller must not read that as « not listed ». */
export async function isMissionsClient(clientId: string): Promise<boolean> {
  return !!(await prisma.siteSetting.findUnique({ where: { key: missionsKey(clientId) }, select: { key: true } }));
}

/** The listed clients, for the admin page. */
export async function loadMissionsClients(): Promise<string[]> {
  const rows = await prisma.siteSetting.findMany({ where: { key: { startsWith: MISSIONS_PREFIX } }, select: { key: true } });
  return rows.map((r) => r.key.slice(MISSIONS_PREFIX.length));
}

/** Lists or unlists one client; the others are untouched. */
export async function setMissionsClient(clientId: string, on: boolean, now = new Date()): Promise<void> {
  const key = missionsKey(clientId);
  if (on) await prisma.siteSetting.upsert({ where: { key }, create: { key, value: { since: now.toISOString() } }, update: {} });
  else await prisma.siteSetting.deleteMany({ where: { key } });
}
