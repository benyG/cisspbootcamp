import { CYCLE_HOUR_UTC, cycleWeekKey } from "@/lib/cycle/rules";
import { loadPublishSettings } from "@/lib/cycle/publish-server";
import { loadCycleSettings } from "@/lib/cycle/server";
import { loadAdjustSettings } from "@/lib/cycle/adjust-server";
import { prisma } from "@/lib/db";
import { automationRuns } from "@/lib/guardrails";
import { loadGuardrails } from "@/lib/guardrails-server";
import { reportIntegrationSuccess } from "@/lib/integration-alerts-server";
import { PILOT_HOUR_UTC } from "@/lib/pilot/rules";
import { loadPilot } from "@/lib/pilot/server";
import { RESCHEDULE_PREFIX } from "@/lib/publishing/spg-post-state";

import { type BulletinLine, type WakeSource, type WakeState, WAKE_KEY, loopBulletin, recordWake, resolveWake } from "./loop-health";

/**
 * Loop reliability, server side (lot 7): every pass of the cron is recorded
 * with its source, and the bulletin of the loop is read from the dates of the
 * last passes. Nothing here throws to the caller.
 */

export { WAKE_KEY };

export async function loadWake(): Promise<WakeState> {
  const row = await prisma.siteSetting.findUnique({ where: { key: WAKE_KEY } }).catch(() => null);
  return resolveWake(row?.value);
}

/**
 * Records one pass of /api/cron/reminders. A frequent tick (GitHub) closes an
 * open « réveil automatique » alert at once, with its « rétabli » e-mail.
 */
export async function recordWakePass(source: WakeSource, now = new Date()): Promise<WakeState> {
  try {
    const next = recordWake(await loadWake(), source, now);
    await prisma.siteSetting.upsert({ where: { key: WAKE_KEY }, create: { key: WAKE_KEY, value: next }, update: { value: next } });
    if (source !== "vercel") await reportIntegrationSuccess("wake", undefined, now);
    return next;
  } catch (error) {
    console.error("[loop-health] wake", error instanceof Error ? error.message : error);
    return loadWake();
  }
}

/** The bulletin of the loop, for the morning e-mail and the control tower. Never throws. */
export async function loadBulletin(now = new Date()): Promise<BulletinLine[]> {
  try {
    // Loaded lazily: the motion server pulls in the whole Studio (and its clients) for one boolean.
    const { headlessRenderEnabled } = await import("@/lib/marketing/motion/server");
    const [wake, g, cycleSettings, adjust, publish, pilot, cycles, lastPilot, lastRender, lastFailed, lastPost, failedPending, incidents] = await Promise.all([
      loadWake(),
      loadGuardrails(),
      loadCycleSettings(),
      loadAdjustSettings(),
      loadPublishSettings(),
      loadPilot(),
      prisma.weeklyCycle.findMany({ orderBy: { weekKey: "desc" }, take: 2, select: { weekKey: true, reviews: true } }),
      prisma.pilotRun.findFirst({ orderBy: { startedAt: "desc" }, select: { startedAt: true, status: true } }),
      prisma.marketingAnimation.findFirst({ where: { renderedAt: { not: null } }, orderBy: { renderedAt: "desc" }, select: { renderedAt: true } }),
      prisma.marketingAnimation.findFirst({ where: { status: "failed", renderRequestedAt: { not: null } }, orderBy: { updatedAt: "desc" }, select: { updatedAt: true } }),
      prisma.marketingPost.findFirst({ where: { publishedAt: { not: null } }, orderBy: { publishedAt: "desc" }, select: { publishedAt: true } }),
      prisma.marketingPost.count({ where: { publishError: { not: null }, NOT: { publishError: { startsWith: RESCHEDULE_PREFIX } }, publishedAt: null, scheduledFor: { not: null } } }),
      prisma.integrationIncident.findMany({ where: { resolvedAt: null, service: { in: ["motion_render", "voice", "linkedin"] } }, select: { service: true } }),
    ]);
    const open = new Set(incidents.map((i) => i.service));
    const weekKey = cycleWeekKey(now);
    const reviewDays = cycles.flatMap((c) => Object.keys((c.reviews as Record<string, unknown> | null) ?? {})).sort();
    return loopBulletin({
      now,
      wake,
      cycle: { mode: automationRuns(g, "cycle") ? cycleSettings.mode : "off", writtenThisWeek: cycles.some((c) => c.weekKey === weekKey), hourUtc: CYCLE_HOUR_UTC },
      review: { mode: adjust.mode, lastDay: reviewDays.pop() ?? null, hourUtc: CYCLE_HOUR_UTC },
      pilot: { mode: automationRuns(g, "pilot") ? pilot.mode : "off", last: lastPilot, hourUtc: PILOT_HOUR_UTC },
      video: { configured: headlessRenderEnabled(), incident: open.has("motion_render") || open.has("voice"), lastRenderedAt: lastRender?.renderedAt ?? null, lastFailedAt: lastFailed?.updatedAt ?? null },
      publish: { mode: automationRuns(g, "autoPublish") ? publish.mode : "off", incident: open.has("linkedin"), lastPublishedAt: lastPost?.publishedAt ?? null, failedPending },
    });
  } catch (error) {
    console.error("[loop-health] bulletin", error instanceof Error ? error.message : error);
    return [];
  }
}
