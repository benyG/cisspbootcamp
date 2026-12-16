import { z } from "zod";

import { prisma } from "@/lib/db";

/**
 * The « supervision des demandes » right (Ben, 16/12/2026: « si je pouvais
 * juste aller quelque part et puis te donner le privilège »). Ben grants it to
 * a connected application in one click (Admin › Prise MCP › Applications
 * connectées). It is read at every call: granted or withdrawn, it applies from
 * the next tool call, with no reconnection and no new client.
 *
 * A supervisor may amend with `replaces` a pending request another agent
 * prepared, of any kind, and refuse any pending request (refuse_request).
 * What it amends for another agent waits for Ben's click: never his code,
 * never the delegation.
 */
const KEY = "mcp_request_supervisors";

export function resolveRequestSupervisors(raw: unknown): string[] {
  const parsed = z.array(z.string().min(1)).safeParse(raw);
  return parsed.success ? [...new Set(parsed.data)] : [];
}

export async function requestSupervisors(): Promise<string[]> {
  const row = await prisma.siteSetting.findUnique({ where: { key: KEY } });
  return resolveRequestSupervisors(row?.value);
}

export async function setRequestSupervisor(clientId: string, enabled: boolean): Promise<void> {
  const current = await requestSupervisors();
  const value = enabled ? [...new Set([...current, clientId])] : current.filter((id) => id !== clientId);
  await prisma.siteSetting.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } });
  await prisma.actionLog.create({ data: { type: "mcp_request_supervision_grant", payload: { clientId, enabled, by: "ben" } } });
}

/**
 * Fail-closed: listed by Ben, and still an authorized « lecture et actions »
 * application. The in-process pilot (clientId "pilot") has no such row.
 */
export async function isRequestSupervisor(clientId: string): Promise<boolean> {
  if (!clientId) return false;
  if (!(await requestSupervisors()).includes(clientId)) return false;
  const client = await prisma.mcpClient.findUnique({ where: { clientId }, select: { authorizedAt: true, readOnly: true } });
  return Boolean(client?.authorizedAt && !client.readOnly);
}
