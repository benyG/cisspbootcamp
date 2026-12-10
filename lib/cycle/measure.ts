import { prisma } from "@/lib/db";

import { METRIC_KEYS, type Metric } from "./rules";

type GlobalMetric = Exclude<Metric, "cohort_paid">;

/**
 * The week's counts (Ben, 08/12): from Monday 00:00 UTC to `now`, each
 * indicator an objective can target, counted in the database. Never an
 * estimate; the same numbers the rest of the admin shows.
 */
export async function measureWeek(weekKey: string, now = new Date(), cohortIds: readonly number[] = []): Promise<Record<string, number>> {
  const from = new Date(`${weekKey}T00:00:00Z`);
  const range = { gte: from, lte: now };
  const [analyses, diagnostics, calls, paid, visitors, posts, perCohort] = await Promise.all([
    prisma.scannerResponse.count({ where: { createdAt: range } }),
    prisma.iaDiagnostic.count({ where: { createdAt: range } }),
    prisma.booking.count({ where: { createdAt: range, status: { not: "cancelled" } } }),
    prisma.registration.count({ where: { status: "paid", paidAt: range } }),
    prisma.funnelEvent.groupBy({ by: ["visitorId"], where: { createdAt: range, utmContent: { not: null }, visitorId: { not: null } } }).then((rows) => rows.length),
    prisma.marketingPost.count({ where: { publishedAt: range } }),
    // Each curve objective's cohort (audit, 10/12): its seats paid this week.
    cohortIds.length ? prisma.registration.groupBy({ by: ["cohortId"], where: { status: "paid", paidAt: range, cohortId: { in: [...cohortIds] } }, _count: { _all: true } }) : Promise.resolve([]),
  ]);
  const values: Record<GlobalMetric, number> = { analyses, diagnostics, calls, paid, visitors, posts };
  const out: Record<string, number> = Object.fromEntries(METRIC_KEYS.filter((k): k is GlobalMetric => k !== "cohort_paid").map((k) => [k, values[k]]));
  for (const id of cohortIds) out[`cohort_paid:${id}`] = perCohort.find((r) => r.cohortId === id)?._count._all ?? 0;
  return out;
}
