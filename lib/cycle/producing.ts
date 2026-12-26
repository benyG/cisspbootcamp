import { prisma } from "@/lib/db";
import { automationRuns } from "@/lib/guardrails";
import { loadGuardrails } from "@/lib/guardrails-server";

import { resolveTeamSettings, teamSettingKey } from "@/lib/agents/team";

/**
 * One writer at a time (audit, 10/12; 26/12): while the Copywriter works,
 * every post comes from a mission or from the Dispatcher, and the content
 * rhythm (lib/playbooks/content.ts) stands aside. It drafts again, as a
 * fallback, when the Copywriter is in trial, off, or switched off.
 */
export async function cycleProducesContent(): Promise<boolean> {
  const [guardrails, row] = await Promise.all([loadGuardrails(), prisma.siteSetting.findUnique({ where: { key: teamSettingKey("copywriter") } }).catch(() => null)]);
  return automationRuns(guardrails, "team") && resolveTeamSettings(row?.value).mode === "on";
}
