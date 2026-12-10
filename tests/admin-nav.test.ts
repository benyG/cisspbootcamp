import { existsSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { ADMIN_NAV } from "@/lib/admin-nav";

const items = ADMIN_NAV.flatMap((c) => c.items);

describe("ADMIN_NAV", () => {
  it("garde entre 4 et 6 catégories, toutes non vides", () => {
    expect(ADMIN_NAV.length).toBeGreaterThanOrEqual(4);
    expect(ADMIN_NAV.length).toBeLessThanOrEqual(6);
    for (const c of ADMIN_NAV) {
      expect(c.items.length, c.title).toBeGreaterThan(0);
      expect(c.hint.trim(), c.title).not.toBe("");
    }
  });

  it("n'a aucun lien en double", () => {
    const hrefs = items.map((i) => i.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it("ne pointe que vers des pages admin qui existent", () => {
    for (const href of items.flatMap((i) => [i.href, ...(i.also ?? [])])) {
      expect(href.startsWith("/admin/"), href).toBe(true);
      expect(existsSync(resolve(__dirname, "..", "app", `.${href}`, "page.tsx")), href).toBe(true);
    }
  });
});
