import { NextResponse, type NextRequest } from "next/server";

import { acceptInBackground, kickCron } from "@/lib/cron-kick";
import { env } from "@/lib/env";
import { runPilot } from "@/lib/pilot/server";
import { safeEquals } from "@/lib/tokens";

/** A run reads, acts and writes its report: several minutes with the model. */
export const maxDuration = 300;
export const dynamic = "force-dynamic";

/** Called by the cron (app/api/cron/reminders) after its own work; runs once a day. Authenticated by CRON_SECRET. */
export async function GET(request: NextRequest) {
  const header = request.headers.get("authorization") ?? "";
  if (!env.CRON_SECRET || !safeEquals(header, `Bearer ${env.CRON_SECRET}`)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  return acceptInBackground("pilot", async () => {
    const pilot = await runPilot({ trigger: "cron" }).catch(() => ({ outcome: "failed" }));
    // What it gave out wakes the agents at once.
    if (pilot.outcome === "done" || pilot.outcome === "incomplete") await kickCron(`${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/api/cron/team`, env.CRON_SECRET);
    return { pilot };
  });
}
