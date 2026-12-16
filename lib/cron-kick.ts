import { NextResponse, after } from "next/server";

/**
 * The wake-up (/api/cron/reminders, 60 s) hands its long jobs to their own
 * functions: the cycle (AI, about 100 s), the pilot (several minutes), the
 * scheduled posts (videos)… On 14/12 it waited inside after() for their
 * answer and Vercel stopped it at 60 s (« Task timed out »).
 *
 * Two halves, so that nothing rests on what Vercel does with a request whose
 * caller has gone:
 * - the job route answers 202 at once and does its work in after()
 *   (acceptInBackground), which Vercel documents as running after the
 *   response, within that route's own maxDuration;
 * - the wake-up waits KICK_WAIT_MS at most for that 202 (kickCron), then lets go.
 * No job is added or repeated: the same calls, once each, as before.
 */
export const KICK_WAIT_MS = 10_000;

export function kickCron(url: string, secret: string, fetchImpl: typeof fetch = fetch, waitMs = KICK_WAIT_MS): Promise<void> {
  return fetchImpl(url, { headers: { authorization: `Bearer ${secret}` }, signal: AbortSignal.timeout(waitMs) }).then(
    () => undefined,
    () => undefined,
  );
}

/**
 * Answers 202 and runs the job after the response (Next.js after() = Vercel
 * waitUntil), logging its outcome. The outcome itself stays where each job
 * already writes it durably (cycle_written / cycle_failed, pilot_runs, the
 * journal), so a run can be checked after the one-hour log retention.
 */
export function acceptInBackground(label: string, job: () => Promise<unknown>, schedule: (task: () => Promise<void>) => void = after): NextResponse {
  schedule(async () => {
    const started = Date.now();
    try {
      const result = await job();
      console.log(`[cron:${label}] ${Math.round((Date.now() - started) / 1000)} s`, JSON.stringify(result ?? null).slice(0, 300));
    } catch (error) {
      console.error(`[cron:${label}] ${Math.round((Date.now() - started) / 1000)} s`, error instanceof Error ? error.message.slice(0, 200) : "failed");
    }
  });
  return NextResponse.json({ accepted: label }, { status: 202 });
}
