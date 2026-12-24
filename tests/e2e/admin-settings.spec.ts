import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { encode } from "next-auth/jwt";

/**
 * Ben, 24/12: every setting shows its current value, answers the click and
 * says it is saved; the side menu stays on every page of the admin. On the
 * throwaway test base only.
 */
test("les réglages montrent leur valeur, répondent au clic, et le menu reste", async ({ browser, baseURL }) => {
  const name = "authjs.session-token";
  const secret = process.env.AUTH_SECRET;
  const email = process.env.ADMIN_EMAIL;
  if (!secret || !email || !baseURL || new URL(baseURL).hostname !== "127.0.0.1") throw new Error("Ce test exige un serveur de recette local et le compte de test Auth.js.");
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, isMobile: false });
  await context.addCookies([{ name, value: await encode({ secret, salt: name, token: { email } }), url: baseURL, httpOnly: true }]);
  const page = await context.newPage();
  const db = new PrismaClient();
  const clientId = `recette-${randomUUID()}`;
  const label = `Recette réglages ${clientId.slice(-6)}`;

  try {
    // The menu, on the page whose address begins like the sign-in's.
    await page.goto("/admin/connexions");
    await expect(page.getByRole("complementary", { name: "Menu de l'administration" })).toBeVisible();

    // A permission: off, then on at the click, still on after a reload.
    await db.mcpClient.create({ data: { clientId, name: label, redirectUris: [], authorizedAt: new Date(), readOnly: false } });
    await page.goto("/admin/mcp");
    const production = page.locator("li").filter({ hasText: label }).getByRole("switch", { name: "Production pour une autre marque" });
    await expect(production).not.toBeChecked();
    await expect(production).toContainText("Non autorisée");
    await production.click();
    await expect(production).toBeChecked();
    await expect(page.locator("li").filter({ hasText: label }).getByText("Accordée.")).toBeVisible();
    await page.reload();
    await expect(production).toBeChecked();

    // A playbook: the choice moves, says it is saved, and stays.
    await page.goto("/admin/garde-fous");
    const mode = page.getByRole("group", { name: "Mode du playbook En retard sur la courbe" });
    await mode.getByRole("button", { name: "Arrêté" }).click();
    await expect(mode.getByRole("button", { name: "Arrêté" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText("Enregistré : Arrêté")).toBeVisible();
    await page.reload();
    await expect(mode.getByRole("button", { name: "Arrêté" })).toHaveAttribute("aria-pressed", "true");
  } finally {
    await db.siteSetting.deleteMany({ where: { key: `mcp-production:${clientId}` } }).catch(() => undefined);
    await db.mcpClient.deleteMany({ where: { clientId } }).catch(() => undefined);
    await db.$disconnect();
    await context.close();
  }
});
