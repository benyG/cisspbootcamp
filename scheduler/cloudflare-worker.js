/**
 * The site's 15-minute wake-up, on Cloudflare Workers (free plan).
 *
 * GitHub's scheduled workflows ran about twice a day instead of every
 * 15 minutes, and Vercel Hobby only allows a daily cron. This Worker calls
 * the same two routes the GitHub workflow called:
 *   /api/cron/reminders?source=cloudflare   (recorded as an « other » wake-up)
 *   /api/cron/netticket                     (pending mobile-money payments)
 *
 * Configuration (Cloudflare dashboard or API, never in this file):
 *   APP_URL      plain variable, https://www.cisspbootcamp.online
 *   CRON_TOKEN   secret, a random token of its own; Vercel only holds its
 *                SHA-256 in CRON_EXTERNAL_SHA256 (lib/cron-auth.ts)
 * Trigger: cron "*\/15 * * * *". No fetch handler: the Worker has no public route.
 *
 * Revoking: delete the CRON_TOKEN secret (or the Worker) and empty
 * CRON_EXTERNAL_SHA256 on Vercel. CRON_SECRET is not involved.
 */
const worker = {
  async scheduled(_event, env, ctx) {
    const base = String(env.APP_URL || "").replace(/\/$/, "");
    if (!base || !env.CRON_TOKEN) throw new Error("APP_URL ou CRON_TOKEN manquant");
    const headers = { authorization: `Bearer ${env.CRON_TOKEN}`, "user-agent": "cisspbootcamp-scheduler/1" };
    const call = async (path) => {
      const res = await fetch(`${base}${path}`, { headers, signal: AbortSignal.timeout(120_000) });
      if (!res.ok) throw new Error(`${path} : HTTP ${res.status}`);
    };
    // Both calls run; the first failure is what the Cron Events table shows.
    ctx.waitUntil(call("/api/cron/reminders?source=cloudflare"));
    ctx.waitUntil(call("/api/cron/netticket"));
  },
};

export default worker;
