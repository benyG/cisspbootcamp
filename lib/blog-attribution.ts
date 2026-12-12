/**
 * What an article brings commercially (Ben, 11/12/2026). Pure: the server
 * part (lib/blog-seo-server.ts) reads the events, leads and registrations.
 *
 * The model (docs/AUDIT-SEO.md, « Attribution des articles »):
 * - views: blog_article_view events whose label is the article's address;
 *   visitors: their distinct first-party visitor ids (90-day cookie);
 * - direct: what follows a click on the article's call to action, whose
 *   link carries utm_source=blog and utm_content=<address>, remembered for
 *   the browser session: diagnostics started and finished, leads created
 *   with that origin, their paid registrations and revenue;
 * - assisted: a lead with another origin whose browser read the article
 *   before the lead was created (same visitor id). Counted apart, never
 *   added to the direct figures.
 *
 * Limits: a reader on another device or after clearing cookies is not
 * linked; ad blockers can stop the events.
 */

export const STARTS = ["scanner_start", "ia_diagnostic_start"] as const;
export const FINISHES = ["scanner_submit", "ia_diagnostic_submit"] as const;

export type AttributionInput = {
  views: ReadonlyArray<{ visitorId: string | null; createdAt: Date }>;
  /** Events carrying the article's utm_content (and utm_source=blog). */
  directEvents: ReadonlyArray<{ name: string; visitorId: string | null }>;
  leads: ReadonlyArray<{ id: number; createdAt: Date; direct: boolean; visitorIds: readonly string[] }>;
  registrations: ReadonlyArray<{ leadId: number; status: string; amountUsd: number }>;
};

export type Attribution = {
  views: number;
  visitors: number;
  ctaVisitors: number;
  diagnosticsStarted: number;
  diagnosticsFinished: number;
  leads: { direct: number; assisted: number };
  registrations: { direct: number; assisted: number };
  revenueUsd: { direct: number; assisted: number };
  conversionRate: number | null;
};

export function attribute(input: AttributionInput): Attribution {
  const firstView = new Map<string, number>();
  for (const v of input.views) {
    if (!v.visitorId) continue;
    const t = v.createdAt.getTime();
    if (!firstView.has(v.visitorId) || t < firstView.get(v.visitorId)!) firstView.set(v.visitorId, t);
  }
  const distinct = (names: readonly string[]) => new Set(input.directEvents.filter((e) => names.includes(e.name) && e.visitorId).map((e) => e.visitorId)).size;

  const direct = new Set<number>();
  const assisted = new Set<number>();
  for (const lead of input.leads) {
    if (lead.direct) direct.add(lead.id);
    else if (lead.visitorIds.some((v) => firstView.has(v) && firstView.get(v)! < lead.createdAt.getTime())) assisted.add(lead.id);
  }
  const paid = input.registrations.filter((r) => r.status === "paid");
  const sum = (ids: Set<number>) => paid.filter((r) => ids.has(r.leadId));
  const d = sum(direct);
  const a = sum(assisted);
  const visitors = firstView.size;
  return {
    views: input.views.length,
    visitors,
    ctaVisitors: new Set(input.directEvents.filter((e) => e.visitorId).map((e) => e.visitorId)).size,
    diagnosticsStarted: distinct(STARTS),
    diagnosticsFinished: distinct(FINISHES),
    leads: { direct: direct.size, assisted: assisted.size },
    registrations: { direct: d.length, assisted: a.length },
    revenueUsd: { direct: Math.round(d.reduce((s, r) => s + r.amountUsd, 0) / 100), assisted: Math.round(a.reduce((s, r) => s + r.amountUsd, 0) / 100) },
    conversionRate: visitors > 0 ? Math.round((direct.size / visitors) * 1000) / 10 : null,
  };
}
