import { prisma } from "@/lib/db";

import { METRIC_KEYS, type Metric } from "./rules";

/**
 * The week's counts (Ben, 08/12): from Monday 00:00 UTC to `now`, each
 * indicator an objective can target, counted in the database. Never an
 * estimate; the same numbers the rest of the admin shows.
 */
export async function measureWeek(weekKey: string, now = new Date()): Promise<Record<Metric, number>> {
  const from = new Date(`${weekKey}T00:00:00Z`);
  const range = { gte: from, lte: now };
  const [analyses, diagnostics, calls, paid, visitors, posts] = await Promise.all([
    prisma.scannerResponse.count({ where: { createdAt: range } }),
    prisma.iaDiagnostic.count({ where: { createdAt: range } }),
    prisma.booking.count({ where: { createdAt: range, status: { not: "cancelled" } } }),
    prisma.registration.count({ where: { status: "paid", paidAt: range } }),
    prisma.funnelEvent.groupBy({ by: ["visitorId"], where: { createdAt: range, utmContent: { not: null }, visitorId: { not: null } } }).then((rows) => rows.length),
    prisma.marketingPost.count({ where: { publishedAt: range } }),
  ]);
  const values: Record<Metric, number> = { analyses, diagnostics, calls, paid, visitors, posts };
  return Object.fromEntries(METRIC_KEYS.map((k) => [k, values[k]])) as Record<Metric, number>;
}
