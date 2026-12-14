import { z } from "zod/v4";

/**
 * EBOS 2D (#188): the aggregate read contract. An identity authorized
 * « Agrégats seulement » sees only the ebos_* tools; each answers counts,
 * amounts, rates, enumerated states and dates. Never a name, an e-mail, a
 * phone, a free text (report, plan, note, message, error), nor a row id of
 * a person or an organization.
 *
 * Pure: the projections below take the rows already fetched (only the
 * columns they need) and return an object validated by a strict schema, so
 * an unexpected field fails the call instead of leaving the server. The
 * schemas are published in docs/enterprise-integration/aggregate-contract.v1.json.
 */

export const AGGREGATE_CONTRACT = "cisspbootcamp.aggregate.v1";

/** Smallest group a breakdown shows; smaller ones are merged into « other » (no single person singled out). */
export const MIN_BUCKET = 3;

const DAY_MS = 86_400_000;
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const isoTime = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/);
const count = z.number().int().min(0);
const cents = z.number().int();
/** Category keys: lowercase codes only, never free text. */
const code = z.string().regex(/^[a-z0-9_:-]{1,40}$/);
const breakdown = z.array(z.object({ key: code, count }).strict());

const envelope = <T extends z.ZodRawShape>(tool: string, shape: T) =>
  z
    .object({
      contract: z.literal(AGGREGATE_CONTRACT),
      tool: z.literal(tool),
      generatedAt: isoTime,
      window: z.object({ days: count, from: isoTime, to: isoTime }).strict(),
      ...shape,
    })
    .strict();

export const windowOf = (days: number, now: Date) => ({ days, from: new Date(now.getTime() - days * DAY_MS).toISOString(), to: now.toISOString() });
const head = (tool: string, days: number, now: Date) => ({ contract: AGGREGATE_CONTRACT, tool, generatedAt: now.toISOString(), window: windowOf(days, now) });

/** A key safe to show: a short lowercase code, else « other ». */
export function safeKey(value: string | null | undefined): string {
  const v = (value ?? "").trim().toLowerCase();
  return /^[a-z0-9_:-]{1,40}$/.test(v) ? v : "other";
}

/** Counts per key, groups under MIN_BUCKET merged into « other », sorted by size then key. */
export function bucket(values: Array<string | null | undefined>, min = MIN_BUCKET): Array<{ key: string; count: number }> {
  const counts = new Map<string, number>();
  for (const v of values) counts.set(safeKey(v), (counts.get(safeKey(v)) ?? 0) + 1);
  let other = 0;
  const out: Array<{ key: string; count: number }> = [];
  for (const [key, n] of counts) {
    if (key === "other" || n < min) other += n;
    else out.push({ key, count: n });
  }
  out.sort((a, b) => b.count - a.count || a.key.localeCompare(b.key));
  if (other) out.push({ key: "other", count: other });
  return out;
}

// ── Revenue ───────────────────────────────────────────────────────────

export const RevenueSchema = envelope("ebos_revenue", {
  currency: z.literal("USD"),
  unit: z.literal("cents"),
  registrations: z
    .object({
      paidCount: count,
      /** First payments received in the window: amount minus the balance still due then (as payments_overview « encaissé »). */
      firstPaymentsCents: cents,
      /** Second instalments paid in the window. */
      balancePaymentsCents: cents,
      collectedCents: cents,
      discountCents: cents,
      byProgram: z.array(z.object({ key: code, count, collectedCents: cents }).strict()),
      byMethod: z.array(z.object({ key: code, count, collectedCents: cents }).strict()),
    })
    .strict(),
  pendingManual: z.object({ count, amountCents: cents }).strict(),
  balancesDue: z.object({ count, amountCents: cents }).strict(),
  consulting: z.object({ paidCount: count, collectedCents: cents }).strict(),
  enterpriseDeposits: z.object({ paidCount: count, collectedCents: cents }).strict(),
  totalCollectedCents: cents,
});
export type Revenue = z.infer<typeof RevenueSchema>;

export type RevenueRows = {
  paid: Array<{ amountUsd: number; balanceUsd: number; discountUsd: number; method: string; program: string }>;
  balancesPaid: Array<{ balanceUsd: number }>;
  pendingManual: Array<{ amountUsd: number }>;
  balancesDue: Array<{ balanceUsd: number }>;
  consultingPaid: Array<{ amountUsd: number }>;
  depositsPaid: Array<{ depositUsd: number | null }>;
};

const sumBy = <T>(rows: T[], f: (r: T) => number) => rows.reduce((s, r) => s + f(r), 0);
function groupMoney<T>(rows: T[], key: (r: T) => string, money: (r: T) => number) {
  const m = new Map<string, { count: number; collectedCents: number }>();
  for (const r of rows) {
    const k = safeKey(key(r));
    const g = m.get(k) ?? { count: 0, collectedCents: 0 };
    g.count += 1;
    g.collectedCents += money(r);
    m.set(k, g);
  }
  return [...m.entries()].map(([k, g]) => ({ key: k, ...g })).sort((a, b) => b.collectedCents - a.collectedCents || a.key.localeCompare(b.key));
}

export function projectRevenue(rows: RevenueRows, days: number, now: Date): Revenue {
  const first = (r: RevenueRows["paid"][number]) => r.amountUsd - r.balanceUsd;
  const firstPaymentsCents = sumBy(rows.paid, first);
  const balancePaymentsCents = sumBy(rows.balancesPaid, (r) => r.balanceUsd);
  const consultingCents = sumBy(rows.consultingPaid, (r) => r.amountUsd);
  const depositCents = sumBy(rows.depositsPaid, (r) => r.depositUsd ?? 0);
  return RevenueSchema.parse({
    ...head("ebos_revenue", days, now),
    currency: "USD",
    unit: "cents",
    registrations: {
      paidCount: rows.paid.length,
      firstPaymentsCents,
      balancePaymentsCents,
      collectedCents: firstPaymentsCents + balancePaymentsCents,
      discountCents: sumBy(rows.paid, (r) => r.discountUsd),
      byProgram: groupMoney(rows.paid, (r) => r.program, first),
      byMethod: groupMoney(rows.paid, (r) => r.method, first),
    },
    pendingManual: { count: rows.pendingManual.length, amountCents: sumBy(rows.pendingManual, (r) => r.amountUsd) },
    balancesDue: { count: rows.balancesDue.length, amountCents: sumBy(rows.balancesDue, (r) => r.balanceUsd) },
    consulting: { paidCount: rows.consultingPaid.length, collectedCents: consultingCents },
    enterpriseDeposits: { paidCount: rows.depositsPaid.length, collectedCents: depositCents },
    totalCollectedCents: firstPaymentsCents + balancePaymentsCents + consultingCents + depositCents,
  });
}

// ── Leads ─────────────────────────────────────────────────────────────

export const LeadsSchema = envelope("ebos_leads", {
  /** Test addresses and the administrator's own are not counted. */
  excludes: z.literal("admin_and_test_accounts"),
  minBucket: z.literal(MIN_BUCKET),
  created: count,
  consented: count,
  unsubscribed: count,
  byStatus: breakdown,
  byHeat: z.object({ hot: count, warm: count, cold: count }).strict(),
  bySource: breakdown,
  byCountry: breakdown,
  byTier: breakdown,
  /** All leads, whatever their date: where the base stands now. */
  stock: z.object({ total: count, contactable: count, byStatus: breakdown }).strict(),
});
export type Leads = z.infer<typeof LeadsSchema>;

export type LeadRow = { status: string; heatScore: number; source: string | null; country: string; tier: string; consentAt: Date | null; unsubscribedAt: Date | null };

export function projectLeads(created: LeadRow[], stock: Array<{ status: string; contactable: boolean }>, thresholds: { hot: number; warm: number }, days: number, now: Date): Leads {
  const heat = { hot: 0, warm: 0, cold: 0 };
  for (const l of created) heat[l.heatScore >= thresholds.hot ? "hot" : l.heatScore >= thresholds.warm ? "warm" : "cold"] += 1;
  return LeadsSchema.parse({
    ...head("ebos_leads", days, now),
    excludes: "admin_and_test_accounts",
    minBucket: MIN_BUCKET,
    created: created.length,
    consented: created.filter((l) => l.consentAt).length,
    unsubscribed: created.filter((l) => l.unsubscribedAt).length,
    // Statuses are an enum: every value shown, however small.
    byStatus: bucket(created.map((l) => l.status), 1),
    byHeat: heat,
    bySource: bucket(created.map((l) => l.source)),
    byCountry: bucket(created.map((l) => l.country)),
    byTier: bucket(created.map((l) => l.tier), 1),
    stock: { total: stock.length, contactable: stock.filter((s) => s.contactable).length, byStatus: bucket(stock.map((s) => s.status), 1) },
  });
}

// ── Cohorts ───────────────────────────────────────────────────────────

const PILOT_STATES = ["not_open", "late", "on_track", "ahead", "reached", "closed", "unknown"] as const;

export const CohortsSchema = envelope("ebos_cohorts", {
  cohorts: z.array(
    z
      .object({
        cohortId: count,
        program: code,
        status: code,
        startsOn: isoDate,
        endsOn: isoDate,
        admissionClosesOn: isoDate.nullable(),
        capacity: count,
        paid: count,
        held: count,
        preEngaged: count,
        remaining: z.number().int(),
        goal: count.nullable(),
        expectedToday: count.nullable(),
        pilotState: z.enum(PILOT_STATES).nullable(),
        weeklyPace: z.number().nullable(),
        pendingRecent: count.nullable(),
      })
      .strict(),
  ),
  totals: z.object({ cohorts: count, capacity: count, paid: count, held: count, remaining: z.number().int() }).strict(),
});
export type Cohorts = z.infer<typeof CohortsSchema>;

export type CohortRow = {
  id: number; program: string; status: string; startsAt: Date; endsAt: Date; admissionClosesAt: Date | null;
  capacity: number; paid: number; held: number; preEngaged: number; remaining: number;
  pilot: { goal: number; expected: number | null; state: string; weeklyPace: number | null; pendingRecent: number } | null;
};

const day = (d: Date) => d.toISOString().slice(0, 10);

export function projectCohorts(rows: CohortRow[], days: number, now: Date): Cohorts {
  const cohorts = rows.map((c) => ({
    cohortId: c.id,
    program: safeKey(c.program),
    status: safeKey(c.status),
    startsOn: day(c.startsAt),
    endsOn: day(c.endsAt),
    admissionClosesOn: c.admissionClosesAt ? day(c.admissionClosesAt) : null,
    capacity: c.capacity,
    paid: c.paid,
    held: c.held,
    preEngaged: c.preEngaged,
    remaining: c.remaining,
    goal: c.pilot?.goal ?? null,
    expectedToday: c.pilot?.expected ?? null,
    pilotState: c.pilot ? ((PILOT_STATES as readonly string[]).includes(c.pilot.state) ? (c.pilot.state as (typeof PILOT_STATES)[number]) : "unknown") : null,
    weeklyPace: c.pilot?.weeklyPace ?? null,
    pendingRecent: c.pilot?.pendingRecent ?? null,
  }));
  return CohortsSchema.parse({
    ...head("ebos_cohorts", days, now),
    cohorts,
    totals: { cohorts: cohorts.length, capacity: sumBy(cohorts, (c) => c.capacity), paid: sumBy(cohorts, (c) => c.paid), held: sumBy(cohorts, (c) => c.held), remaining: sumBy(cohorts, (c) => c.remaining) },
  });
}

// ── Operations (states) ───────────────────────────────────────────────

const PILOT_RUN_STATUSES = ["done", "incomplete", "stopped", "failed", "running"] as const;

export const OperationsSchema = envelope("ebos_operations", {
  guardrails: z.object({ stopped: z.boolean(), automationsOff: z.array(code) }).strict(),
  scheduler: z
    .object({
      lastWakeAt: isoTime.nullable(),
      lastGithubAt: isoTime.nullable(),
      lastVercelAt: isoTime.nullable(),
      lastOtherAt: isoTime.nullable(),
      verdict: z.enum(["ok", "warn", "fail"]),
    })
    .strict(),
  cycle: z
    .object({
      weekKey: isoDate,
      mode: z.enum(["off", "trial", "on"]),
      automation: z.enum(["on", "off", "stopped"]),
      exists: z.boolean(),
      objectives: count.nullable(),
      planItems: count.nullable(),
      planByStatus: breakdown.nullable(),
      writeLease: z.enum(["none", "writing", "backoff"]),
      retryAfter: isoTime.nullable(),
      lastFailureAt: isoTime.nullable(),
      failuresInWindow: count,
    })
    .strict(),
  pilot: z
    .object({
      runsInWindow: count,
      byStatus: z.object(Object.fromEntries(PILOT_RUN_STATUSES.map((s) => [s, count])) as Record<(typeof PILOT_RUN_STATUSES)[number], typeof count>).strict(),
      byTrigger: breakdown,
      lastRun: z.object({ startedAt: isoTime, finishedAt: isoTime.nullable(), status: code, mode: code, trigger: code, actions: count }).strict().nullable(),
    })
    .strict(),
  requests: z.object({ pending: count, pendingByKind: breakdown, decidedInWindow: breakdown }).strict(),
});
export type Operations = z.infer<typeof OperationsSchema>;

export type OperationsRows = {
  guardrails: { stopped: boolean; off: string[] };
  wake: { lastAt: string | null; lastGithubAt: string | null; lastVercelAt: string | null; lastOtherAt: string | null; verdict: "ok" | "warn" | "fail" };
  cycle: {
    weekKey: string; mode: string; automation: "on" | "off" | "stopped";
    current: { objectives: number; plan: Array<{ status: string }> } | null;
    lease: { state?: string; expiresAt: string } | null;
    failures: Date[];
  };
  pilotRuns: Array<{ startedAt: Date; finishedAt: Date | null; status: string; mode: string; trigger: string; actions: unknown }>;
  pending: Array<{ kind: string }>;
  decided: Array<{ status: string }>;
};

const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);

export function projectOperations(rows: OperationsRows, days: number, now: Date): Operations {
  const byStatus = Object.fromEntries(PILOT_RUN_STATUSES.map((s) => [s, rows.pilotRuns.filter((r) => r.status === s).length]));
  const last = rows.pilotRuns[0] ?? null;
  const lease = rows.cycle.lease;
  const failures = [...rows.cycle.failures].sort((a, b) => b.getTime() - a.getTime());
  return OperationsSchema.parse({
    ...head("ebos_operations", days, now),
    guardrails: { stopped: rows.guardrails.stopped, automationsOff: [...new Set(rows.guardrails.off.map(safeKey))].sort() },
    scheduler: { lastWakeAt: rows.wake.lastAt, lastGithubAt: rows.wake.lastGithubAt, lastVercelAt: rows.wake.lastVercelAt, lastOtherAt: rows.wake.lastOtherAt, verdict: rows.wake.verdict },
    cycle: {
      weekKey: rows.cycle.weekKey,
      mode: rows.cycle.mode === "on" ? "on" : rows.cycle.mode === "off" ? "off" : "trial",
      automation: rows.cycle.automation,
      exists: !!rows.cycle.current,
      objectives: rows.cycle.current?.objectives ?? null,
      planItems: rows.cycle.current?.plan.length ?? null,
      planByStatus: rows.cycle.current ? bucket(rows.cycle.current.plan.map((p) => p.status), 1) : null,
      writeLease: !lease ? "none" : lease.state === "backoff" ? "backoff" : "writing",
      retryAfter: lease?.state === "backoff" ? new Date(lease.expiresAt).toISOString() : null,
      lastFailureAt: iso(failures[0]),
      failuresInWindow: failures.length,
    },
    pilot: {
      runsInWindow: rows.pilotRuns.length,
      byStatus,
      byTrigger: bucket(rows.pilotRuns.map((r) => r.trigger), 1),
      lastRun: last ? { startedAt: last.startedAt.toISOString(), finishedAt: iso(last.finishedAt), status: safeKey(last.status), mode: safeKey(last.mode), trigger: safeKey(last.trigger), actions: Array.isArray(last.actions) ? last.actions.length : 0 } : null,
    },
    requests: { pending: rows.pending.length, pendingByKind: bucket(rows.pending.map((r) => r.kind), 1), decidedInWindow: bucket(rows.decided.map((r) => r.status), 1) },
  });
}

// ── Costs ─────────────────────────────────────────────────────────────

export const CostsSchema = envelope("ebos_costs", {
  /** AI spend is fractional: USD with 4 decimals, not cents. */
  ai: z
    .object({
      unit: z.literal("usd_decimal"),
      month: z.string().regex(/^\d{4}-\d{2}$/),
      monthSpentUsd: z.number().min(0),
      monthBudgetUsd: z.number().min(0),
      monthCalls: count,
      windowSpentUsd: z.number().min(0),
      windowCalls: count,
      windowByFeature: z.array(z.object({ key: code, usd: z.number().min(0), calls: count }).strict()),
    })
    .strict(),
  ads: z.object({ unit: z.literal("cents"), activeCampaigns: count, spentCents: cents }).strict(),
});
export type Costs = z.infer<typeof CostsSchema>;

export type CostRows = {
  month: { month: string; spentUsd: number; budgetUsd: number; calls: number };
  windowUsage: Array<{ feature: string | null; usd: number }>;
  ads: Array<{ active: boolean; spentCents: number }>;
};

const r4 = (n: number) => Math.round(n * 10_000) / 10_000;

export function projectCosts(rows: CostRows, days: number, now: Date): Costs {
  const by = new Map<string, { usd: number; calls: number }>();
  for (const u of rows.windowUsage) {
    const k = safeKey(u.feature);
    const g = by.get(k) ?? { usd: 0, calls: 0 };
    g.usd += u.usd;
    g.calls += 1;
    by.set(k, g);
  }
  return CostsSchema.parse({
    ...head("ebos_costs", days, now),
    ai: {
      unit: "usd_decimal",
      month: rows.month.month,
      monthSpentUsd: r4(rows.month.spentUsd),
      monthBudgetUsd: r4(rows.month.budgetUsd),
      monthCalls: rows.month.calls,
      windowSpentUsd: r4(sumBy(rows.windowUsage, (u) => u.usd)),
      windowCalls: rows.windowUsage.length,
      windowByFeature: [...by.entries()].map(([key, g]) => ({ key, usd: r4(g.usd), calls: g.calls })).sort((a, b) => b.usd - a.usd || a.key.localeCompare(b.key)),
    },
    ads: { unit: "cents", activeCampaigns: rows.ads.filter((a) => a.active).length, spentCents: sumBy(rows.ads, (a) => a.spentCents) },
  });
}

export const AGGREGATE_SCHEMAS = { ebos_revenue: RevenueSchema, ebos_leads: LeadsSchema, ebos_cohorts: CohortsSchema, ebos_operations: OperationsSchema, ebos_costs: CostsSchema } as const;
