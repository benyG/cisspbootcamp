import { NextResponse, type NextRequest } from "next/server";

import { acceptInBackground } from "@/lib/cron-kick";
import { env } from "@/lib/env";
import { runIntegrationMonitor } from "@/lib/integration-alerts-server";
import { safeEquals } from "@/lib/tokens";

/** The Santé checks take up to 8 s each, in parallel; e-mails follow. */
export const maxDuration = 60;
export const dynamic = "force-dynamic";

/**
 * The integration watch (Ben, 08/12): called by the cron (app/api/cron/reminders)
 * once an hour. Runs the Santé checks and e-mails Ben on any failure, with a
 * reminder every 24 h and an e-mail when it is green again. Not stopped by the
 * general stop of Garde-fous: it writes only to Ben. Authenticated by CRON_SECRET.
 */
export async function GET(request: NextRequest) {
  const header = request.headers.get("authorization") ?? "";
  if (!env.CRON_SECRET || !safeEquals(header, `Bearer ${env.CRON_SECRET}`)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  return acceptInBackground("health", async () => runIntegrationMonitor().catch((error: unknown) => ({ error: error instanceof Error ? error.message.slice(0, 200) : "failed" })));
}
