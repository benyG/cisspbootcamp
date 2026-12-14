import type { CohortRow, CostRows, LeadRow, OperationsRows, RevenueRows } from "./aggregate";

/**
 * Synthetic inputs of the aggregate contract (EBOS 2D): invented rows, no
 * real person, amount or date of the business. They produce the published
 * fixtures (docs/enterprise-integration/fixtures/) and the tests.
 */

export const FIXTURE_NOW = new Date("2027-01-11T09:00:00.000Z");
const d = (iso: string) => new Date(iso);

export const REVENUE_ROWS: RevenueRows = {
  paid: [
    { amountUsd: 120_000, balanceUsd: 0, discountUsd: 0, method: "stripe", program: "cissp" },
    { amountUsd: 120_000, balanceUsd: 60_000, discountUsd: 10_000, method: "stripe", program: "cissp" },
    { amountUsd: 45_000, balanceUsd: 0, discountUsd: 0, method: "netticket", program: "cc" },
  ],
  balancesPaid: [{ balanceUsd: 60_000 }],
  pendingManual: [{ amountUsd: 45_000 }],
  balancesDue: [{ balanceUsd: 60_000 }],
  consultingPaid: [{ amountUsd: 6_000 }],
  depositsPaid: [{ depositUsd: 150_000 }],
};

const lead = (status: string, heatScore: number, source: string | null, country: string, consented = true, unsubscribed = false): LeadRow => ({
  status, heatScore, source, country, tier: country === "FR" ? "intl" : "africa", consentAt: consented ? d("2027-01-05T10:00:00Z") : null, unsubscribedAt: unsubscribed ? d("2027-01-08T10:00:00Z") : null,
});

export const LEAD_ROWS: LeadRow[] = [
  lead("new", 72, "linkedin", "CM"), lead("new", 40, "linkedin", "CM"), lead("booked", 65, "linkedin", "CM"),
  lead("called", 20, "scanner", "SN"), lead("new", 10, "scanner", "SN"), lead("registered", 80, "scanner", "SN"),
  lead("nurture", 35, "Une source écrite à la main", "CI", false), lead("lost", 5, null, "FR", true, true),
];
export const LEAD_STOCK = [...LEAD_ROWS.map((l) => ({ status: l.status, contactable: !!l.consentAt && !l.unsubscribedAt })), { status: "nurture", contactable: true }, { status: "lost", contactable: false }];
export const HEAT_THRESHOLDS = { hot: 60, warm: 30 };

export const COHORT_ROWS: CohortRow[] = [
  { id: 101, program: "cissp", status: "open", startsAt: d("2027-02-01T08:00:00Z"), endsAt: d("2027-02-26T17:00:00Z"), admissionClosesAt: d("2027-01-25T23:59:00Z"), capacity: 10, paid: 4, held: 1, preEngaged: 2, remaining: 5, pilot: { goal: 10, expected: 5, state: "late", weeklyPace: 1.5, pendingRecent: 2 } },
  { id: 102, program: "cc", status: "planned", startsAt: d("2027-03-01T08:00:00Z"), endsAt: d("2027-03-05T17:00:00Z"), admissionClosesAt: d("2027-02-22T23:59:00Z"), capacity: 12, paid: 0, held: 0, preEngaged: 1, remaining: 12, pilot: { goal: 12, expected: null, state: "not_open", weeklyPace: 0, pendingRecent: 0 } },
  { id: 103, program: "ia", status: "running", startsAt: d("2027-01-04T08:00:00Z"), endsAt: d("2027-01-29T17:00:00Z"), admissionClosesAt: null, capacity: 8, paid: 8, held: 0, preEngaged: 0, remaining: 0, pilot: null },
];

export const OPERATIONS_ROWS: OperationsRows = {
  guardrails: { stopped: false, off: ["playbooks", "scheduledPosts"] },
  wake: { lastAt: "2027-01-11T08:45:00.000Z", lastGithubAt: "2027-01-11T08:45:00.000Z", lastVercelAt: "2027-01-11T07:05:00.000Z", lastOtherAt: null, verdict: "ok" },
  cycle: {
    weekKey: "2027-01-11", mode: "trial", automation: "on",
    current: { objectives: 3, plan: [{ status: "planned" }, { status: "planned" }, { status: "done" }, { status: "waiting_ben" }] },
    lease: null,
    failures: [d("2027-01-10T06:10:00Z")],
  },
  pilotRuns: [
    { startedAt: d("2027-01-11T07:06:00Z"), finishedAt: d("2027-01-11T07:09:00Z"), status: "done", mode: "trial", trigger: "cron", actions: [{}, {}, {}] },
    { startedAt: d("2027-01-10T07:06:00Z"), finishedAt: d("2027-01-10T07:11:00Z"), status: "incomplete", mode: "trial", trigger: "cron", actions: new Array(24).fill({}) },
    { startedAt: d("2027-01-09T07:06:00Z"), finishedAt: null, status: "failed", mode: "trial", trigger: "cron", actions: [] },
    { startedAt: d("2027-01-09T09:30:00Z"), finishedAt: d("2027-01-09T09:33:00Z"), status: "done", mode: "trial", trigger: "resume", actions: [{}] },
  ],
  pending: [{ kind: "email" }, { kind: "email" }, { kind: "linkedin" }],
  decided: [{ status: "done" }, { status: "rejected" }, { status: "done" }],
};

export const COST_ROWS: CostRows = {
  month: { month: "2027-01", spentUsd: 12.34567, budgetUsd: 50, calls: 41 },
  windowUsage: [{ feature: "cycle", usd: 0.85 }, { feature: "cycle", usd: 0.9 }, { feature: "pilot", usd: 1.2 }, { feature: null, usd: 0.01 }],
  ads: [{ active: true, spentCents: 25_000 }, { active: false, spentCents: 10_000 }],
};
