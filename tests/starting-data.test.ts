import type { PrismaClient } from "@prisma/client";
import { describe, expect, it } from "vitest";

import { seedAvailability, seedCohorts, seedConsulting } from "../prisma/starting-data";

// Ben, 26/12/2026: the January cohort he had deleted came back on sale at
// every deploy. What he deletes in the admin must stay deleted.
type Row = Record<string, unknown>;

function table() {
  const rows: Row[] = [];
  return {
    rows,
    count: async ({ where = {} }: { where?: Row } = {}) => rows.filter((r) => Object.entries(where).every(([k, v]) => r[k] === v)).length,
    findUnique: async ({ where }: { where: { key: string } }) => rows.find((r) => r.key === where.key) ?? null,
    create: async ({ data }: { data: Row }) => void rows.push(data),
    createMany: async ({ data }: { data: Row[] }) => void rows.push(...data),
  };
}

function base() {
  const db = { cohort: table(), availabilityRule: table(), siteSetting: table() };
  const client = { ...db, $transaction: async (run: (tx: typeof db) => Promise<void>) => run(db) } as unknown as PrismaClient;
  return { ...db, client };
}

const now = new Date("2026-12-26T18:00:00Z");

describe("seedCohorts", () => {
  it("gives an empty base one open CISSP cohort and one open CC session", async () => {
    const db = base();
    expect(await seedCohorts(db.client, now)).toBe(true);
    expect(db.cohort.rows.map((c) => [c.program, c.name, c.status])).toEqual([
      ["cissp", "Cohorte janvier 2027", "open"],
      ["cc", "Session CC janvier 2027", "open"],
    ]);
    expect((db.cohort.rows[1]?.startsAt as Date).toISOString()).toBe("2027-01-25T18:00:00.000Z");
  });

  it("never brings back a cohort Ben deleted, even the last one", async () => {
    const db = base();
    await seedCohorts(db.client, now);
    db.cohort.rows.length = 0;
    expect(await seedCohorts(db.client, now)).toBe(false);
    expect(db.cohort.rows).toEqual([]);
  });

  it("creates nothing on the production base, which has cohorts but no marker yet", async () => {
    const db = base();
    db.cohort.rows.push({ program: "cissp", name: "Cohorte février 2027" });
    expect(await seedCohorts(db.client, now)).toBe(false);
    expect(db.cohort.rows).toHaveLength(1);
    // From then on the marker holds, whatever is deleted next.
    db.cohort.rows.length = 0;
    expect(await seedCohorts(db.client, now)).toBe(false);
    expect(db.cohort.rows).toEqual([]);
  });
});

describe("seedAvailability and seedConsulting", () => {
  it("open the default hours once, and never reopen the ones Ben removed", async () => {
    const db = base();
    expect(await seedAvailability(db.client, now)).toBe(true);
    expect(await seedConsulting(db.client, now)).toBe(true);
    expect(db.availabilityRule.rows).toHaveLength(6);
    db.availabilityRule.rows.length = 0;
    expect(await seedAvailability(db.client, now)).toBe(false);
    expect(await seedConsulting(db.client, now)).toBe(false);
    expect(db.availabilityRule.rows).toEqual([]);
  });
});
