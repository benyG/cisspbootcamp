import { loadQueue } from "@/lib/action-queue";
import { aiSpendThisMonth } from "@/lib/ai-usage-server";
import { loadPublishSettings, savePublishSettings } from "@/lib/cycle/publish-server";
import { cycleWeekKey } from "@/lib/cycle/rules";
import { cycleProgress, getCycle, loadCycleSettings, saveCycleSettings } from "@/lib/cycle/server";
import { prisma } from "@/lib/db";
import { setAutomationOn } from "@/lib/admin-ops/ops";
import type { AutomationKey } from "@/lib/guardrails";
import { loadGuardrails } from "@/lib/guardrails-server";
import { loadOpenIncidents } from "@/lib/integration-alerts-server";
import { loadBulletin } from "@/lib/loop-health-server";
import { loadPilot, savePilot } from "@/lib/pilot/server";
import type { Mode } from "@/lib/playbooks/rules";
import { loadModes, saveMode } from "@/lib/playbooks/server";

import { DOMAINS, type Domain, activityOf, effectiveLevels, isLevel } from "./control";

/** The control tower's data (lot 5c), in one call. */
export async function loadControl(now = new Date()) {
  const weekKey = cycleWeekKey(now);
  const since = new Date(now.getTime() - 7 * 86_400_000);
  const [guardrails, cycleSettings, publish, pilot, cycle, queue, spend, incidents, logs, lastPilot, bulletin, playbookModes] = await Promise.all([
    loadGuardrails(),
    loadCycleSettings(),
    loadPublishSettings(),
    loadPilot(),
    getCycle(weekKey),
    loadQueue(now).catch(() => ({ items: [] as Array<{ kind: string }>, kpis: null })),
    aiSpendThisMonth(now).catch(() => null),
    loadOpenIncidents().catch(() => []),
    prisma.actionLog.findMany({ where: { createdAt: { gte: since }, type: { in: ["cycle_written", "agent_task_moved", "cycle_autopublish", "pilot_run", "cycle_closed"] } }, select: { type: true, payload: true }, take: 1000 }),
    prisma.pilotRun.findFirst({ orderBy: { startedAt: "desc" }, select: { startedAt: true, status: true, report: true } }).catch(() => null),
    loadBulletin(now),
    loadModes(),
  ]);
  return {
    weekKey,
    guardrails,
    levels: effectiveLevels({ content: cycleSettings.mode, publish: publish.mode, pilot: pilot.mode, rhythm: playbookModes.content }, guardrails.off),
    cycle,
    progress: cycle ? cycleProgress(cycle, now) : [],
    waiting: queue.items.length,
    waitingByKind: queue.items.reduce<Record<string, number>>((m, i) => ({ ...m, [i.kind]: (m[i.kind] ?? 0) + 1 }), {}),
    spend,
    incidents,
    activity: activityOf(logs),
    lastPilot,
    bulletin,
  };
}

/**
 * One click on a domain's level: its mode and its guardrail switch together
 * (audit, 10/12).
 */
export async function setDomainLevel(domain: Domain, level: string): Promise<boolean> {
  if (!isLevel(domain, level)) return false;
  if (domain === "content") await saveCycleSettings({ ...(await loadCycleSettings()), mode: level });
  else if (domain === "publish") await savePublishSettings({ ...(await loadPublishSettings()), mode: level });
  else if (domain === "rhythm") await saveMode("content", level as Mode);
  else await savePilot({ ...(await loadPilot()), mode: level as "off" | "trial" | "on" });
  const guardrail = DOMAINS[domain].guardrail as AutomationKey | null;
  if (guardrail) await setAutomationOn(guardrail, level !== "off");
  await prisma.actionLog.create({ data: { type: "control_level_set", payload: { domain, level } } });
  return true;
}
