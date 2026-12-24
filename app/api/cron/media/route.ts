import { type NextRequest, NextResponse } from "next/server";

import { acceptInBackground } from "@/lib/cron-kick";
import { env } from "@/lib/env";
import { purgeExpiredMedia } from "@/lib/studio/media-retention-server";
import { safeEquals } from "@/lib/tokens";

/** The first passes over a full storage delete hundreds of files. */
export const maxDuration = 300;
export const dynamic = "force-dynamic";

/**
 * The studio's files whose retention ends (lib/studio/media-retention.ts).
 * Called once a day by the cron (app/api/cron/reminders). When the storage or
 * the database does not answer, nothing is deleted and the error is logged:
 * the next day's pass takes over. Authenticated by CRON_SECRET.
 */
export async function GET(request: NextRequest) {
  const header = request.headers.get("authorization") ?? "";
  if (!env.CRON_SECRET || !safeEquals(header, `Bearer ${env.CRON_SECRET}`)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return acceptInBackground("media", () => purgeExpiredMedia());
}
