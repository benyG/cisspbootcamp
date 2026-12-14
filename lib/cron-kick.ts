/**
 * Starts another cron function without waiting for it to finish.
 *
 * The wake-up (/api/cron/reminders, 60 s) hands the long jobs to their own
 * functions: the cycle (AI, about 100 s), the pilot (several minutes), the
 * scheduled posts… Waiting for their answer inside after() kept the wake-up
 * alive until Vercel stopped it at 60 s (« Task timed out », 14/12). The
 * callee keeps running once its request is received (the 14/12 cycle went on
 * after the wake-up was stopped), so the caller now waits KICK_WAIT_MS at most
 * and lets go: short jobs still answer in time, long ones go on alone.
 */
export const KICK_WAIT_MS = 10_000;

export function kickCron(url: string, secret: string, fetchImpl: typeof fetch = fetch, waitMs = KICK_WAIT_MS): Promise<void> {
  return fetchImpl(url, { headers: { authorization: `Bearer ${secret}` }, signal: AbortSignal.timeout(waitMs) }).then(
    () => undefined,
    () => undefined,
  );
}
