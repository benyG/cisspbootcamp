import { NextResponse, type NextRequest } from "next/server";

import { reviewCycle } from "@/lib/cycle/adjust-server";
import { runAutoPublish } from "@/lib/cycle/publish-server";
import { closeDueCycle } from "@/lib/cycle/report-server";
import { CYCLE_HOUR_UTC } from "@/lib/cycle/rules";
import { runCycle } from "@/lib/cycle/server";
import { acceptInBackground } from "@/lib/cron-kick";
import { env } from "@/lib/env";
import { automationRuns, automationState } from "@/lib/guardrails";
import { loadGuardrails } from "@/lib/guardrails-server";
import { safeEquals } from "@/lib/tokens";

/** Writing the cycle (Claude) and drafting its posts (ChatGPT) take a while: it runs on its own. */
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
    // The end of the loop (lot 4e): a finished week gets its report and updates the memory before the next cycle is written.
    const closed = await closeDueCycle().catch(() => null);
    const cycle = await runCycle().catch(() => "failed" as const);
    // The closed loop (lot 4d): once a day, after the measure and before the pilot's run, the plan is reviewed.
    const now = new Date();
    const review = cycle === "measured" && now.getUTCHours() >= CYCLE_HOUR_UTC ? await reviewCycle(now).catch(() => ({ ok: false as const, error: "failed" })) : null;
    // Autonomous publication (lot 5a): after the review, the plan's written posts that pass the checks are scheduled.
    const published = cycle === "measured" && now.getUTCHours() >= CYCLE_HOUR_UTC && automationRuns(g, "autoPublish") ? await runAutoPublish(now).catch(() => ({ ok: false as const, error: "failed" })) : null;
    return { closed, cycle, published: published ? (published.ok ? published.skipped ?? { scheduled: published.scheduled, escalated: published.escalated } : published.error) : null, review: review ? (review.ok ? review.skipped ?? { applied: review.applied, proposed: review.proposed } : review.error) : null };
  });
}
