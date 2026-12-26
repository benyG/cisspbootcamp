import { NextResponse, type NextRequest } from "next/server";

import { wakeTeam } from "@/lib/agents/wake-server";
import { acceptInBackground, kickCron } from "@/lib/cron-kick";
import { env } from "@/lib/env";
import { safeEquals } from "@/lib/tokens";

/** A run reads, acts and writes its report: several minutes with the model. */
export const maxDuration = 300;
export const dynamic = "force-dynamic";

/**
 * One pass of the team's chain (lib/agents/wake-server.ts): called by the
 * cron every 15 minutes, by EBOS's missions as they arrive, and by itself
 * while another agent is due. Authenticated by CRON_SECRET.
 */
export async function GET(request: NextRequest) {
  const header = request.headers.get("authorization") ?? "";
  if (!env.CRON_SECRET || !safeEquals(header, `Bearer ${env.CRON_SECRET}`)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  return acceptInBackground("team", async () => {
    const pass = await wakeTeam();
    if (pass.again) await kickCron(`${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/api/cron/team`, env.CRON_SECRET);
    return pass;
  });
}
