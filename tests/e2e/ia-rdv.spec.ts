import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

/** The Bâtisseur IA 10-minute call (Ben, 13/12/2026): one choice, a slot, the contact, then its own page. */
test("Bâtisseur IA : une entreprise réserve un échange de 10 minutes, puis l'annule", async ({ page }) => {
  const db = new PrismaClient();
  const email = `e2e-ia-rdv-${Date.now()}@example.com`;
  try {
    await page.goto("/ia/rdv");
    await expect(page.getByRole("heading", { name: /un échange de 10 minutes/i })).toBeVisible();
    await page.getByRole("link", { name: /mon entreprise/i }).click();
    await expect(page).toHaveURL(/motif=entreprise/);

    const slot = page.getByRole("button").filter({ hasText: /^\d{1,2}:\d{2}$/ }).first();
    await slot.click();
    await page.getByPlaceholder("Prénom").fill("Koffi");
    await page.getByPlaceholder("Nom", { exact: true }).fill("Mensah");
    await page.getByPlaceholder("E-mail").fill(email);
    await page.getByRole("checkbox").check();
    await page.getByLabel(/qu’aimeriez-vous savoir/i).fill("Automatiser nos relances de devis.");
    await page.getByRole("button", { name: /réserver mes 10 minutes/i }).click();

    await expect(page).toHaveURL(/\/ia\/rdv\/[A-Za-z0-9_-]+$/, { timeout: 30_000 });
    await expect(page.getByRole("heading", { name: /à bientôt, koffi/i })).toBeVisible();

    const lead = await db.lead.findUniqueOrThrow({ where: { email }, include: { bookings: true } });
    expect(lead.source).toBe("ia_rdv");
    expect(lead.bookings).toHaveLength(1);
    const booking = lead.bookings[0];
    expect(booking.kind).toBe("ia_call");
    expect(booking.endsAt.getTime() - booking.startsAt.getTime()).toBe(10 * 60_000);
    const log = await db.actionLog.findFirstOrThrow({ where: { leadId: lead.id, type: "call_booked" } });
    expect(log.payload).toMatchObject({ kind: "ia_call", motive: "entreprise", note: "Automatiser nos relances de devis." });

    await page.getByRole("button", { name: /annuler cet échange/i }).click();
    await expect(page.getByRole("heading", { name: /échange annulé/i })).toBeVisible();
    expect((await db.booking.findUniqueOrThrow({ where: { id: booking.id } })).status).toBe("cancelled");
  } finally {
    await db.lead.deleteMany({ where: { email } }).catch(() => undefined);
    await db.$disconnect();
  }
});
