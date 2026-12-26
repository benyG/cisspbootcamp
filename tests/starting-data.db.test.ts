import { execSync } from "node:child_process";

import { afterAll, describe, expect, it } from "vitest";

/**
 * The real seed, as a production deploy runs it, on a real MySQL database
 * (CI, right after the first seed, INTEGRATION_DB=1): what was deleted stays
 * deleted. The rows are put back afterwards for the browser journey.
 */
const enabled = process.env.INTEGRATION_DB === "1";

describe.skipIf(!enabled)("seed sur base réelle", async () => {
  const { prisma } = await import("@/lib/db");
  const cohorts = enabled ? await prisma.cohort.findMany() : [];
  const rules = enabled ? await prisma.availabilityRule.findMany() : [];

  afterAll(async () => {
    await prisma.cohort.createMany({ data: cohorts.map((c) => ({ ...c, campaign: c.campaign ?? undefined })), skipDuplicates: true });
    await prisma.availabilityRule.createMany({ data: rules, skipDuplicates: true });
    await prisma.$disconnect();
  });

  it("ne recrée ni cohorte ni plage supprimée", { timeout: 60_000 }, async () => {
    expect(cohorts.map((c) => c.program).sort()).toEqual(["cc", "cissp"]);
    expect(rules.length).toBeGreaterThan(0);
    await prisma.cohort.deleteMany();
    await prisma.availabilityRule.deleteMany();
    execSync("pnpm db:seed", { stdio: "pipe" });
    expect(await prisma.cohort.count()).toBe(0);
    expect(await prisma.availabilityRule.count()).toBe(0);
  });
});
