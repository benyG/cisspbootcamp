import { NextResponse, type NextRequest } from "next/server";

import { runDueTeamAgents } from "@/lib/agents/team-server";
import { acceptInBackground } from "@/lib/cron-kick";
import { env } from "@/lib/env";
import { safeEquals } from "@/lib/tokens";

/** A run reads, acts and writes its report: several minutes with the model. */
export const maxDuration = 300;
export const dynamic = "force-dynamic";

/** Called by the cron (app/api/cron/reminders) after its own work: the internal agents whose day's run is due. Authenticated by CRON_SECRET. */
export async function GET(request: NextRequest) {
  const header = request.headers.get("authorization") ?? "";
  if (!env.CRON_SECRET || !safeEquals(header, `Bearer ${env.CRON_SECRET}`)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  return acceptInBackground("team", async () => ({ team: await runDueTeamAgents().catch(() => ({ error: "failed" })) }));
}
