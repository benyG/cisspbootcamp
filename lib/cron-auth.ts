import { createHash } from "node:crypto";

import { env } from "@/lib/env";
import { safeEquals } from "@/lib/tokens";

/**
 * Who may call a cron route.
 *
 * - CRON_SECRET: Vercel's daily cron, the GitHub workflow and the site's own
 *   fan-out (reminders → content, cycle, pilot…).
 * - The external scheduler (scheduler/cloudflare-worker.js) holds its own
 *   token; only its SHA-256 is configured here (CRON_EXTERNAL_SHA256), so
 *   revoking it never touches CRON_SECRET. It opens only the routes that
 *   call `cronAuthorized(header, { external: true })`: the 15-minute wake-up
 *   and the mobile-money poll.
 */
export function cronAuthorized(
  header: string | null,
  opts: { external?: boolean } = {},
  secrets: { secret: string; externalSha256: string } = { secret: env.CRON_SECRET, externalSha256: env.CRON_EXTERNAL_SHA256 },
): boolean {
  const h = header ?? "";
  if (secrets.secret && safeEquals(h, `Bearer ${secrets.secret}`)) return true;
  if (!opts.external || !secrets.externalSha256 || !h.startsWith("Bearer ")) return false;
  const token = h.slice("Bearer ".length);
  if (token.length < 32) return false;
  return safeEquals(createHash("sha256").update(token, "utf8").digest("hex"), secrets.externalSha256);
}
