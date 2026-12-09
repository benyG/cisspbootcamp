import { NextResponse, after, type NextRequest } from "next/server";

import { sendBalanceReminders } from "@/lib/balance-reminders";
import { sendDueReminders } from "@/lib/booking";
import { sendSessionReminders } from "@/lib/cohort-sessions-send";
import { syncCohortStatuses } from "@/lib/cohorts-admin";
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
import { safeEquals } from "@/lib/tokens";
import { automationRuns } from "@/lib/guardrails";
import { guarded, loadGuardrails } from "@/lib/guardrails-server";
import { issueMissingReceipts, sendAdminReminders } from "@/lib/admin-records-server";
import { purgeConversations } from "@/lib/assistant-server";
import { sendMorningDigest } from "@/lib/morning-server";
import { PILOT_HOUR_UTC } from "@/lib/pilot/rules";
import { wakeSourceOf } from "@/lib/loop-health";
import { recordWakePass } from "@/lib/loop-health-server";

/** Drive copies of the replays use up to 45 s of each run. */
export const maxDuration = 60;
export const dynamic = "force-dynamic";

/**
 * The site's wake-up: GitHub Actions every 15 minutes (?source=github,
 * .github/workflows/reminders.yml) and Vercel's daily cron as a fallback
 * (vercel.json). Authenticated by CRON_SECRET.
 */
export async function GET(request: NextRequest) {
  const header = request.headers.get("authorization") ?? "";
  if (!env.CRON_SECRET || !safeEquals(header, `Bearer ${env.CRON_SECRET}`)) {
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
    syncPendingVideos(),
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
  if (automationRuns(g, "scheduledPosts")) after(() => fetch(`${base}/api/cron/posts`, { headers: { authorization: `Bearer ${env.CRON_SECRET}` } }).then(() => undefined, () => undefined));
  // The content rhythm (AI) runs in its own function, so it gets its own minute.
  if (automationRuns(g, "content")) after(() => fetch(`${base}/api/cron/content`, { headers: { authorization: `Bearer ${env.CRON_SECRET}` } }).then(() => undefined, () => undefined));
  // On Sundays, the analyst of the week (AI) for the Monday report, in its own function too.
  // On Sundays too, the market watch (AI, web search) for the same report.
  if (new Date().getUTCDay() === 0 && automationRuns(g, "watch")) after(() => fetch(`${base}/api/cron/watch`, { headers: { authorization: `Bearer ${env.CRON_SECRET}` } }).then(() => undefined, () => undefined));
  // The automatic pilot (AI agent, several minutes) in its own function; it decides itself whether today's run is due.
  if (automationRuns(g, "pilot") && new Date().getUTCHours() >= PILOT_HOUR_UTC) after(() => fetch(`${base}/api/cron/pilot`, { headers: { authorization: `Bearer ${env.CRON_SECRET}` } }).then(() => undefined, () => undefined));
  // The integration watch: the Santé checks once an hour, an e-mail to Ben on any failure. Never stopped: it writes only to Ben.
  // Vercel's daily pass always runs it: when the GitHub tick is missing, it is the only one left to e-mail Ben (lot 7a).
  if (new Date().getUTCMinutes() < 15 || source === "vercel") after(() => fetch(`${base}/api/cron/health`, { headers: { authorization: `Bearer ${env.CRON_SECRET}` } }).then(() => undefined, () => undefined));
  // The week's cycle (AI, lot 4): written on Monday when missing, then measured; once an hour is enough.
  if (automationRuns(g, "cycle") && new Date().getUTCMinutes() < 15) after(() => fetch(`${base}/api/cron/cycle`, { headers: { authorization: `Bearer ${env.CRON_SECRET}` } }).then(() => undefined, () => undefined));
  if (new Date().getUTCDay() === 0 && automationRuns(g, "analyst")) after(() => fetch(`${base}/api/cron/analyst`, { headers: { authorization: `Bearer ${env.CRON_SECRET}` } }).then(() => undefined, () => undefined));
  return NextResponse.json({ source, stopped: g.stopped, bookingReminders: reminders, holds, tests, resultReminders, sessionReminders, videos, cohorts, personalReminders, replays, evaluations, iaInvites, iaReminders, balanceReminders, mondayReport, playbooks, scheduledPosts, receipts, adminReminders, conversations, morningDigest });
}
