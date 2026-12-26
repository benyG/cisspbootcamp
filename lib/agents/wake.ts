import { after } from "next/server";

import { kickCron } from "@/lib/cron-kick";
import { env } from "@/lib/env";

/**
 * Wakes the team right after this answer, instead of at the next pass of the
 * cron (15 minutes at most): new missions of EBOS, a mission EBOS sent back.
 * It only knocks: /api/cron/team decides who is due, under the general stop,
 * the modes and the ceilings. Lost knocks are harmless, what waits is read
 * from the database at every pass. Never throws.
 */
export function wakeSoon(): void {
  try {
    if (!env.CRON_SECRET) return;
    after(() => kickCron(`${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/api/cron/team`, env.CRON_SECRET));
  } catch {
    // Outside a request (tests, scripts): the cron's next pass does it.
  }
}
