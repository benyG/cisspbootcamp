import { loadQueue } from "@/lib/action-queue";
import { aiSpendThisMonth } from "@/lib/ai-usage-server";
import { loadAdjustSettings, saveAdjustSettings } from "@/lib/cycle/adjust-server";
import { loadPublishSettings, savePublishSettings } from "@/lib/cycle/publish-server";
import { cycleWeekKey } from "@/lib/cycle/rules";
import { cycleProgress, getCycle, loadCycleSettings, saveCycleSettings } from "@/lib/cycle/server";
import { prisma } from "@/lib/db";
import { loadGuardrails } from "@/lib/guardrails-server";
import { loadOpenIncidents } from "@/lib/integration-alerts-server";
import { loadBulletin } from "@/lib/loop-health-server";
import { loadPilot, savePilot } from "@/lib/pilot/server";

import { type Domain, activityOf, isLevel } from "./control";

/** The control tower's data (lot 5c), in one call. */
export async function loadControl(now = new Date()) {
  const weekKey = cycleWeekKey(now);
  const since = new Date(now.getTime() - 7 * 86_400_000);
  const [guardrails, cycleSettings, adjust, publish, pilot, cycle, queue, spend, incidents, logs, lastPilot, bulletin] = await Promise.all([
    loadGuardrails(),
    loadCycleSettings(),
    loadAdjustSettings(),
    loadPublishSettings(),
    loadPilot(),
    getCycle(weekKey),
    loadQueue(now).catch(() => ({ items: [] as Array<{ kind: string }>, kpis: null })),
    aiSpendThisMonth(now).catch(() => null),
    loadOpenIncidents().catch(() => []),
    prisma.actionLog.findMany({ where: { createdAt: { gte: since }, type: { in: ["cycle_written", "cycle_adjusted", "cycle_autopublish", "cycle_content", "pilot_run", "cycle_closed"] } }, select: { type: true, payload: true }, take: 500 }),
    prisma.pilotRun.findFirst({ orderBy: { startedAt: "desc" }, select: { startedAt: true, status: true, report: true } }).catch(() => null),
    loadBulletin(now),
  ]);
  const review = cycle ? await prisma.weeklyCycle.findUnique({ where: { weekKey }, select: { reviews: true } }) : null;
  const reviews = (review?.reviews as Record<string, { diagnosis: string }> | null) ?? {};
  const lastReview = Object.entries(reviews).sort(([a], [b]) => b.localeCompare(a))[0];
  return {
    weekKey,
    guardrails,
    levels: { content: cycleSettings.mode, adjust: adjust.mode, publish: publish.mode, pilot: pilot.mode } as Record<Domain, string>,
    cycle,
    progress: cycle ? cycleProgress(cycle, now) : [],
    lastReview: lastReview ? { day: lastReview[0], diagnosis: lastReview[1].diagnosis } : null,
    waiting: queue.items.length,
    waitingByKind: queue.items.reduce<Record<string, number>>((m, i) => ({ ...m, [i.kind]: (m[i.kind] ?? 0) + 1 }), {}),
    spend,
    incidents,
    activity: activityOf(logs),
    lastPilot,
    bulletin,
  };
}

/** One click on a domain's level. */
export async function setDomainLevel(domain: Domain, level: string): Promise<boolean> {
  if (!isLevel(domain, level)) return false;
  if (domain === "content") await saveCycleSettings({ ...(await loadCycleSettings()), mode: level });
  else if (domain === "adjust") await saveAdjustSettings({ ...(await loadAdjustSettings()), mode: level });
  else if (domain === "publish") await savePublishSettings({ ...(await loadPublishSettings()), mode: level });
  else await savePilot({ ...(await loadPilot()), mode: level as "off" | "trial" | "on" });
  await prisma.actionLog.create({ data: { type: "control_level_set", payload: { domain, level } } });
  return true;
}
