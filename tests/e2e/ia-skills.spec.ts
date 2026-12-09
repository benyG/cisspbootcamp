import { createHash, randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

import manifest from "../../training/ia-v2/releases/manifest.json";

test("les archives IA sont réservées aux participants payés de la cohorte", async ({ page, request }) => {
  const db = new PrismaClient();
  const token = randomUUID();
  const calendar = `/ia/calendrier/${token}`;
  const skill = `${calendar}/skill/2`;
  try {
    await db.$transaction(async (tx) => {
      const { code: tier } = await tx.pricingTier.findFirstOrThrow({ orderBy: { code: "asc" } });
      const lead = await tx.lead.create({
        data: { firstName: "Test", lastName: "Kit IA", email: `${token}@example.test`, country: "CI", tier, unsubscribeToken: token },
      });
      const cohort = await tx.cohort.create({
        data: { name: token, program: "ia", startsAt: new Date(), endsAt: new Date() },
      });
      await tx.iaPlan.create({ data: { token, leadId: lead.id, cohortId: cohort.id } });
      await tx.registration.create({
        data: { leadId: lead.id, cohortId: cohort.id, tier, reference: token, amountUsd: 1, method: "manual" },
      });
    });
    expect((await request.get(`/ia/calendrier/${randomUUID()}/skill/2`)).status()).toBe(404);
    expect((await request.get(skill)).status()).toBe(404);
    await page.goto(calendar);
    await expect(page.getByRole("heading", { name: "Skills des ateliers J2 à J6" })).toHaveCount(0);

    await db.registration.update({ where: { reference: token }, data: { status: "paid" } });
    await page.reload();
    await expect(page.getByRole("link", { name: /^Télécharger la skill/ })).toHaveCount(5);
    for (const entry of manifest) {
      const response = await request.get(`${calendar}/skill/${entry.day}`);
      expect(response.status()).toBe(200);
      expect(response.headers()["cache-control"]).toContain("no-store");
      expect(response.headers()["content-disposition"]).toContain(entry.file);
      const bytes = await response.body();
      expect(bytes.length).toBe(entry.bytes);
      expect(createHash("sha256").update(bytes).digest("hex")).toBe(entry.sha256);
    }
    expect((await request.get(`${calendar}/skill/1`)).status()).toBe(404);
    await db.registration.update({ where: { reference: token }, data: { status: "pending" } });
    expect((await request.get(skill)).status()).toBe(404);
  } finally {
    await db.$transaction([
      db.registration.deleteMany({ where: { reference: token } }),
      db.lead.deleteMany({ where: { email: `${token}@example.test` } }),
      db.cohort.deleteMany({ where: { name: token } }),
    ]).finally(() => db.$disconnect());
  }
});
