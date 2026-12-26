import { NextResponse, type NextRequest } from "next/server";

import { runAutoPublish } from "@/lib/cycle/publish-server";
import { closeDueCycle } from "@/lib/cycle/report-server";
import { CYCLE_HOUR_UTC } from "@/lib/cycle/rules";
import { runCycle } from "@/lib/cycle/server";
import { acceptInBackground } from "@/lib/cron-kick";
import { env } from "@/lib/env";
import { automationRuns, automationState } from "@/lib/guardrails";
import { loadGuardrails } from "@/lib/guardrails-server";
import { safeEquals } from "@/lib/tokens";

/** The week's report (Claude), then the visuals of the posts to schedule, take a while: it runs on its own. */
export const maxDuration = 300;
export const dynamic = "force-dynamic";

/** Called by the cron (app/api/cron/reminders) once an hour. Authenticated by CRON_SECRET. */
export async function GET(request: NextRequest) {
  const header = request.headers.get("authorization") ?? "";
  if (!env.CRON_SECRET || !safeEquals(header, `Bearer ${env.CRON_SECRET}`)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const g = await loadGuardrails();
  const state = automationState(g, "cycle");
  if (state !== "on") return NextResponse.json({ cycle: state });
  // Answers at once; the work goes on after the response (lib/cron-kick.ts).
  return acceptInBackground("cycle", async () => {
    // The end of the loop (lot 4e): a finished week gets its report and updates the memory before the next week is opened.
    const closed = await closeDueCycle().catch(() => null);
    const cycle = await runCycle().catch(() => "failed" as const);
    const now = new Date();
    // Autonomous publication (lot 5a): the plan's approved posts are scheduled for their day.
    const published = cycle === "measured" && now.getUTCHours() >= CYCLE_HOUR_UTC && automationRuns(g, "autoPublish") ? await runAutoPublish(now).catch(() => ({ ok: false as const, error: "failed" })) : null;
    return { closed, cycle, published: published ? (published.ok ? published.skipped ?? { scheduled: published.scheduled, escalated: published.escalated } : published.error) : null };
  });
}
