import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";

/**
 * A ceiling on automatic paid AI attempts (EBOS #188, 14/12). The 15-minute
 * wake-up retries a failed job at every pass, or every hour behind a lease:
 * a failure that keeps coming back (an answer that never validates, a broken
 * prompt) would pay for one AI call each time, with nothing to show for it.
 *
 * Each automatic job may fail AUTO_FAILURE_LIMIT times per period (its week,
 * or its day). After that it pauses until the period ends or Ben runs it
 * himself; the pause is written once to the journal. A success clears the
 * count. Ben's own clicks are never capped and never counted. Kept in
 * site_settings: no table, no migration. Nothing here throws to the caller.
 */

export const AUTO_FAILURE_LIMIT = 3;

export type AutoJob = "cycle" | "cycle_review" | "cycle_report" | "content" | "watch";
export const AUTO_JOB_LABEL: Record<AutoJob, string> = {
  cycle: "écriture du cycle",
  cycle_review: "point d’ajustement du cycle",
  cycle_report: "bilan de la semaine",
  content: "rythme de contenu",
  watch: "veille du marché",
};

export type AutoFailures = { failures: number; lastAt: string | null; paused: boolean };
const EMPTY: AutoFailures = { failures: 0, lastAt: null, paused: false };

/** site_settings.key is VARCHAR(64). */
export const autoKey = (job: AutoJob, period: string) => `auto-fail:${job}:${period}`.slice(0, 64);

/** Pure: the stored count, whatever was stored. */
export function resolveAutoFailures(value: unknown): AutoFailures {
  const v = value as Partial<AutoFailures> | null;
  const failures = typeof v?.failures === "number" && Number.isFinite(v.failures) && v.failures > 0 ? Math.floor(v.failures) : 0;
  return { failures, lastAt: typeof v?.lastAt === "string" ? v.lastAt : null, paused: failures >= AUTO_FAILURE_LIMIT };
}

/** Pure: the count after one more automatic failure. */
export function afterFailure(prev: AutoFailures, now: Date): AutoFailures {
  const failures = prev.failures + 1;
  return { failures, lastAt: now.toISOString(), paused: failures >= AUTO_FAILURE_LIMIT };
}

export function pausedMessage(job: AutoJob): string {
  return `Essais automatiques de l’IA suspendus pour la période après ${AUTO_FAILURE_LIMIT} échecs (${AUTO_JOB_LABEL[job]}) : relancez à la main depuis l’admin.`;
}

async function load(job: AutoJob, period: string): Promise<AutoFailures> {
  const row = await prisma.siteSetting.findUnique({ where: { key: autoKey(job, period) } });
  return resolveAutoFailures(row?.value);
}

/** False once the job has failed AUTO_FAILURE_LIMIT times this period. A read error lets it run (it then fails on the database anyway). */
export async function autoAttemptAllowed(job: AutoJob, period: string): Promise<boolean> {
  try {
    return !(await load(job, period)).paused;
  } catch {
    return true;
  }
}

/** Counts one automatic failure; on the one that reaches the limit, writes the pause to the journal. */
export async function recordAutoFailure(job: AutoJob, period: string, now = new Date()): Promise<AutoFailures> {
  try {
    const prev = await load(job, period);
    const next = afterFailure(prev, now);
    const key = autoKey(job, period);
    const value = next as unknown as Prisma.InputJsonValue;
    await prisma.siteSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
    if (next.paused && !prev.paused) {
      console.error(`[auto-attempts] ${job} ${period} : ${next.failures} échecs, essais automatiques suspendus`);
      await prisma.actionLog.create({ data: { type: "ai_retries_paused", payload: { job, period, failures: next.failures } } }).catch(() => undefined);
    }
    return next;
  } catch (error) {
    console.error("[auto-attempts] record", error instanceof Error ? error.message : error);
    return EMPTY;
  }
}

/** A success, automatic or Ben's: the count starts again from zero. */
export async function clearAutoFailures(job: AutoJob, period: string): Promise<void> {
  try {
    await prisma.siteSetting.deleteMany({ where: { key: autoKey(job, period) } });
  } catch {
    // Nothing to clear, or the database is down: the next success clears it.
  }
}
