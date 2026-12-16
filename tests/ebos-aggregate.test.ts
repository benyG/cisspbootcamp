import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { AGGREGATE_SCHEMAS, LeadsSchema, MIN_BUCKET, bucket, projectLeads, projectOperations, projectRevenue, safeKey } from "@/lib/mcp/aggregate";
import { aggregateContract, aggregateFixtures } from "@/lib/mcp/aggregate-contract";
import { FIXTURE_NOW, HEAT_THRESHOLDS, LEAD_ROWS, LEAD_STOCK, OPERATIONS_ROWS, REVENUE_ROWS } from "@/lib/mcp/aggregate-fixtures";

/** EBOS 2D (#188): the aggregate projections, their privacy, and the published contract. */

const DOCS = join(process.cwd(), "docs/enterprise-integration");
const read = (p: string) => JSON.parse(readFileSync(join(DOCS, p), "utf8"));

/** Every string an aggregate answer may carry: a contract literal, an ISO date or time, or a category code. */
const SAFE_STRING = /^(cisspbootcamp\.aggregate\.v1|ebos_[a-z]+|USD|cents|usd_decimal|admin_and_test_accounts|\d{4}-\d{2}(-\d{2}(T\d{2}:\d{2}:\d{2}(\.\d{3})?Z)?)?|[a-z0-9_:-]{1,40})$/;
const FORBIDDEN_KEYS = /^(nom|name|firstName|lastName|email|phone|telephone|whatsapp|text|texte|report|rapport|summary|resume|note|notes|error|erreur|message|plan|details|need|besoin|organization|entreprise|contact|reference|leadId|registrationId|requestId|payload)$/i;

function scan(value: unknown, path = "$"): string[] {
  if (typeof value === "string") return SAFE_STRING.test(value) ? [] : [`${path} = ${JSON.stringify(value)}`];
  if (Array.isArray(value)) return value.flatMap((v, i) => scan(v, `${path}[${i}]`));
  if (value && typeof value === "object") return Object.entries(value).flatMap(([k, v]) => (FORBIDDEN_KEYS.test(k) ? [`${path}.${k} (clé interdite)`] : scan(v, `${path}.${k}`)));
  return [];
}

describe("aggregate projections (EBOS 2D)", () => {
  it("revenue reuses payments_overview's « encaissé » and adds balances, consulting and deposits", () => {
    const r = projectRevenue(REVENUE_ROWS, 30, FIXTURE_NOW);
    expect(r.registrations).toMatchObject({ paidCount: 3, firstPaymentsCents: 120_000 + 60_000 + 45_000, balancePaymentsCents: 60_000, collectedCents: 285_000, discountCents: 10_000 });
    expect(r.registrations.byProgram).toEqual([{ key: "cissp", count: 2, collectedCents: 180_000 }, { key: "cc", count: 1, collectedCents: 45_000 }]);
    expect(r).toMatchObject({ pendingManual: { count: 1, amountCents: 45_000 }, balancesDue: { count: 1, amountCents: 60_000 }, consulting: { paidCount: 1, collectedCents: 6_000 }, enterpriseDeposits: { paidCount: 1, collectedCents: 150_000 }, totalCollectedCents: 441_000 });
    expect(r.window).toEqual({ days: 30, from: "2026-12-12T09:00:00.000Z", to: "2027-01-11T09:00:00.000Z" });
  });

  it("leads: heat by the scoring thresholds, small groups and free text merged into « other »", () => {
    const l = projectLeads(LEAD_ROWS, LEAD_STOCK, HEAT_THRESHOLDS, 30, FIXTURE_NOW);
    expect(l).toMatchObject({ created: 8, consented: 7, unsubscribed: 1, byHeat: { hot: 3, warm: 2, cold: 3 } });
    // « Une source écrite à la main » (free text) and a null source never appear as such.
    expect(l.bySource).toEqual([{ key: "linkedin", count: 3 }, { key: "scanner", count: 3 }, { key: "other", count: 2 }]);
    // Countries below MIN_BUCKET (CI, FR: one person each) are not singled out.
    expect(l.byCountry).toEqual([{ key: "cm", count: 3 }, { key: "sn", count: 3 }, { key: "other", count: 2 }]);
    expect(l.stock).toMatchObject({ total: 10, contactable: 7 });
    expect(MIN_BUCKET).toBe(3);
  });

  it("bucket and safeKey never let a free text through", () => {
    expect(safeKey("Awa Kamara <awa@x.test>")).toBe("other");
    expect(safeKey("LinkedIn")).toBe("linkedin");
    expect(bucket(["a", "a", "a", "b", "Jean Dupont"])).toEqual([{ key: "a", count: 3 }, { key: "other", count: 2 }]);
  });

  it("operations: states and counts only, never the pilot's report, actions or error", () => {
    const o = projectOperations(OPERATIONS_ROWS, 7, FIXTURE_NOW);
    expect(o.pilot).toMatchObject({ runsInWindow: 4, byStatus: { done: 2, incomplete: 1, failed: 1, stopped: 0, running: 0 }, lastRun: { status: "done", actions: 3 } });
    expect(o.cycle).toMatchObject({ weekKey: "2027-01-11", mode: "trial", automation: "on", exists: true, objectives: 3, planItems: 4, writeLease: "none", failuresInWindow: 1, lastFailureAt: "2027-01-10T06:10:00.000Z" });
    const noCycle = projectOperations({ ...OPERATIONS_ROWS, cycle: { ...OPERATIONS_ROWS.cycle, current: null, lease: { state: "backoff", expiresAt: "2027-01-11T10:00:00.000Z" } } }, 7, FIXTURE_NOW);
    expect(noCycle.cycle).toMatchObject({ exists: false, objectives: null, planByStatus: null, writeLease: "backoff", retryAfter: "2027-01-11T10:00:00.000Z" });
    expect(o.requests).toEqual({ pending: 3, pendingByKind: [{ key: "email", count: 2 }, { key: "linkedin", count: 1 }], decidedInWindow: [{ key: "done", count: 2 }, { key: "rejected", count: 1 }] });
  });

  it("every answer is an object of codes, numbers and dates: no name, e-mail, phone or free text", () => {
    for (const [name, value] of Object.entries(aggregateFixtures())) {
      expect(Array.isArray(value), name).toBe(false);
      expect(scan(value), name).toEqual([]);
    }
  });

  it("an unexpected field fails the answer instead of leaving the server", () => {
    const ok = projectLeads(LEAD_ROWS, LEAD_STOCK, HEAT_THRESHOLDS, 30, FIXTURE_NOW);
    expect(() => LeadsSchema.parse({ ...ok, emails: ["awa@x.test"] })).toThrow();
    expect(() => LeadsSchema.parse({ ...ok, bySource: [{ key: "linkedin", count: 3, nom: "Awa" }] })).toThrow();
    expect(() => LeadsSchema.parse({ ...ok, bySource: [{ key: "Awa Kamara", count: 3 }] })).toThrow();
  });
});

describe("published contract and fixtures", () => {
  it("are up to date with the code (pnpm ebos:contract)", () => {
    expect(read("aggregate-contract.v1.json")).toEqual(JSON.parse(JSON.stringify(aggregateContract())));
    for (const [name, value] of Object.entries(aggregateFixtures())) expect(read(`fixtures/${name}.json`), name).toEqual(JSON.parse(JSON.stringify(value)));
  });

  it("each fixture validates against its published tool schema", () => {
    const contract = read("aggregate-contract.v1.json");
    expect(Object.keys(contract.tools).sort()).toEqual(Object.keys(AGGREGATE_SCHEMAS).sort());
    for (const name of Object.keys(AGGREGATE_SCHEMAS) as Array<keyof typeof AGGREGATE_SCHEMAS>) {
      expect(AGGREGATE_SCHEMAS[name].safeParse(read(`fixtures/${name}.json`)).success, name).toBe(true);
      expect(contract.tools[name].output.additionalProperties, name).toBe(false);
      expect(contract.tools[name].input.type).toBe("object");
    }
  });
});
