import { prisma } from "@/lib/db";
import { automationRuns } from "@/lib/guardrails";
import { loadGuardrails } from "@/lib/guardrails-server";

import { CYCLE_KEY, resolveCycleSettings } from "./rules";

/**
 * One content generator at a time (audit, 10/12): while the cycle runs in
 * « Actif » mode, it drafts the week's posts from its plan, and the content
 * rhythm (lib/playbooks/content.ts) stands aside. It drafts again, as a
 * fallback, when the cycle is in trial, off, or switched off.
 */
export async function cycleProducesContent(): Promise<boolean> {
  const [guardrails, row] = await Promise.all([loadGuardrails(), prisma.siteSetting.findUnique({ where: { key: CYCLE_KEY } }).catch(() => null)]);
  return automationRuns(guardrails, "cycle") && resolveCycleSettings(row?.value).mode === "on";
}
