import { NextResponse, after, type NextRequest } from "next/server";

import { sendBalanceReminders } from "@/lib/balance-reminders";
import { sendDueReminders } from "@/lib/booking";
import { sendSessionReminders } from "@/lib/cohort-sessions-send";
import { syncCohortStatuses } from "@/lib/cohorts-admin";
import { advancePendingFinalVideos } from "@/lib/marketing/motion/server";
import { advancePendingLongVideos } from "@/lib/marketing/motion/long-server";
import { publishValidatedVideos } from "@/lib/studio/publish-server";
import { syncPendingVideos } from "@/lib/minimax";
import { sendPersonalReminders } from "@/lib/personal-schedule-send";
import { syncReplays } from "@/lib/replays-server";
import { env } from "@/lib/env";
import { syncEvaluations } from "@/lib/evaluations-server";
import { sendIaReminders, syncIaInvites } from "@/lib/ia-plan-server";
import { sweepPendingTests } from "@/lib/examboot/service";
import { sendResultReminders } from "@/lib/followups-auto";
import { processSeatHolds } from "@/lib/seat-holds";
import { sendMondayReport } from "@/lib/pilotage-server";
import { runPlaybooks } from "@/lib/playbooks/server";
import { cronAuthorized } from "@/lib/cron-auth";
import { kickCron } from "@/lib/cron-kick";
import { automationRuns } from "@/lib/guardrails";
import { guarded, loadGuardrails } from "@/lib/guardrails-server";
import { issueMissingReceipts, sendAdminReminders } from "@/lib/admin-records-server";
import { purgeConversations } from "@/lib/assistant-server";
import { sendMorningDigest } from "@/lib/morning-server";
import { PILOT_HOUR_UTC } from "@/lib/pilot/rules";
import { wakeSourceOf } from "@/lib/loop-health";
import { acquireLease } from "@/lib/leases";
import { recordWakePass } from "@/lib/loop-health-server";

/** Drive copies of the replays use up to 45 s of each run. */
export const maxDuration = 60;

/** An hourly job runs on the first tick after its lease ends: a little under an hour, so a late tick does not push it out. */
const HOURLY_MS = 55 * 60_000;
/** Same idea for a daily job. */
const DAILY_MS = 23.5 * 3_600_000;
export const dynamic = "force-dynamic";

/**
 * The site's wake-up: GitHub Actions every 15 minutes (?source=github,
 * .github/workflows/reminders.yml) and Vercel's daily cron as a fallback
 * (vercel.json). Authenticated by CRON_SECRET.
 */
export async function GET(request: NextRequest) {
  if (!cronAuthorized(request.headers.get("authorization"), { external: true })) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  // Lot 7a: every pass is recorded with its source, so the Santé page and the morning e-mail see a stopped tick.
  const source = wakeSourceOf(request.headers.get("user-agent"), request.nextUrl.searchParams.get("source"));
  await recordWakePass(source);

  // Guardrails (lot A): the general stop and the switch of each automation.
  // Payment confirmations, seat holds, cohort statuses and syncs always run.
  const g = await loadGuardrails();
  const [reminders, holds, tests, resultReminders, sessionReminders, videos, cohorts, personalReminders, replays, evaluations, iaInvites, iaReminders, balanceReminders, mondayReport, playbooks, scheduledPosts, receipts, adminReminders, conversations, morningDigest] = await Promise.all([
    guarded(g, "bookingReminders", () => sendDueReminders()),
    processSeatHolds(),
    sweepPendingTests(),
    guarded(g, "resultReminders", () => sendResultReminders()),
    guarded(g, "sessionReminders", () => sendSessionReminders()),
    // Clips first, then the final videos waiting for them (« Produire la vidéo finale »). Publishing them stops with the planned posts.
    syncPendingVideos().then(async (n) => { await advancePendingFinalVideos().catch(() => 0); await advancePendingLongVideos().catch(() => 0); if (automationRuns(g, "scheduledPosts")) await publishValidatedVideos().catch(() => 0); return n; }),
    syncCohortStatuses(new Date(), { revalidate: true }),
    guarded(g, "personalReminders", () => sendPersonalReminders()),
    guarded(g, "replays", () => syncReplays()),
    guarded(g, "evaluations", () => syncEvaluations()),
    guarded(g, "iaParticipants", () => syncIaInvites().catch(() => -1)),
    guarded(g, "iaParticipants", () => sendIaReminders().catch(() => -1)),
    guarded(g, "balanceReminders", () => sendBalanceReminders().catch(() => -1)),
    guarded(g, "mondayReport", () => sendMondayReport().catch(() => "failed" as const)),
    guarded(g, "playbooks", () => runPlaybooks().catch(() => "failed" as const)),
    // The scheduled posts run in their own function (videos and Reels take minutes, lot 8): started below.
    guarded(g, "scheduledPosts", async () => "own_function" as const),
    // Receipts are numbered even when everything is stopped: they are the accounts.
    issueMissingReceipts().catch(() => -1),
    guarded(g, "adminReminders", () => sendAdminReminders().catch(() => -1)),
    // The assistant's conversations are deleted after 30 days, stopped or not.
    purgeConversations().catch(() => -1),
    guarded(g, "morningDigest", () => sendMorningDigest().catch(() => "failed" as const)),
  ]);
  const base = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  if (automationRuns(g, "scheduledPosts")) after(() => kickCron(`${base}/api/cron/posts`, env.CRON_SECRET));
  // The studio's orders (production-order.v1): taken, followed and delivered, each production in a call of its own.
  if (automationRuns(g, "studioOrders")) after(() => kickCron(`${base}/api/cron/commandes`, env.CRON_SECRET));
  // The content rhythm (AI) runs in its own function, so it gets its own minute.
  if (automationRuns(g, "content")) after(() => kickCron(`${base}/api/cron/content`, env.CRON_SECRET));
  // On Sundays, the market watch (AI, web search) for the same report.
  if (new Date().getUTCDay() === 0 && automationRuns(g, "watch")) after(() => kickCron(`${base}/api/cron/watch`, env.CRON_SECRET));
  // On Mondays, each brand's topic bank (mission 2, piste 1): its own function, a model call per brand.
  if (new Date().getUTCDay() === 1 && automationRuns(g, "topics")) after(() => kickCron(`${base}/api/cron/topics`, env.CRON_SECRET));
  // The automatic pilot (AI agent, several minutes) in its own function; it decides itself whether today's run is due.
  if (automationRuns(g, "pilot") && new Date().getUTCHours() >= PILOT_HOUR_UTC) after(() => kickCron(`${base}/api/cron/pilot`, env.CRON_SECRET));
  // The team's chain: what was handed in is reviewed, whoever has something to do is woken (lib/agents/wake-server.ts).
  if (automationRuns(g, "team") || automationRuns(g, "pilot")) after(() => kickCron(`${base}/api/cron/team`, env.CRON_SECRET));
  // Once an hour, on the first tick of the hour whatever its minute (EBOS P0-1): GitHub's 15-minute schedule runs late,
  // and a « minute < 15 » window lost whole hours (no cycle written or measured, no health check).
  const hourly = async (name: string) => (await acquireLease(`hourly:${name}`, "tick", HOURLY_MS).catch(() => ({ ok: false as const }))).ok;
  // The integration watch: the Santé checks once an hour, an e-mail to Ben on any failure. Never stopped: it writes only to Ben.
  // Vercel's daily pass always runs it: when the GitHub tick is missing, it is the only one left to e-mail Ben (lot 7a).
  if (source === "vercel" || (await hourly("health"))) after(() => kickCron(`${base}/api/cron/health`, env.CRON_SECRET));
  // Once a day, the studio's files whose time has come (direction, 23/12/2026). Never stopped: it is what bounds the storage.
  if ((await acquireLease("daily:media", "tick", DAILY_MS).catch(() => ({ ok: false as const }))).ok) after(() => kickCron(`${base}/api/cron/media`, env.CRON_SECRET));
  // The week's cycle (AI, lot 4): written on Monday when missing, then measured; once an hour is enough.
  if (automationRuns(g, "cycle") && (await hourly("cycle"))) after(() => kickCron(`${base}/api/cron/cycle`, env.CRON_SECRET));
  return NextResponse.json({ source, stopped: g.stopped, bookingReminders: reminders, holds, tests, resultReminders, sessionReminders, videos, cohorts, personalReminders, replays, evaluations, iaInvites, iaReminders, balanceReminders, mondayReport, playbooks, scheduledPosts, receipts, adminReminders, conversations, morningDigest });
}
