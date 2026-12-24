import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { ADMIN_NAV, adminNavPaths, adminSection, isBareAdminPage } from "@/lib/admin-nav";

const items = ADMIN_NAV.flatMap((c) => c.items);
const APP = resolve(__dirname, "..", "app");

/** Every admin page's address, from app/admin/…/page.tsx ([id] kept as is). */
function adminPages(dir = join(APP, "admin")): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return adminPages(full);
    return name === "page.tsx" ? [`/${dir.slice(APP.length + 1)}`] : [];
  });
}

describe("ADMIN_NAV", () => {
  it("garde entre 4 et 6 parcours, toutes non vides, et au plus 12 entrées", () => {
    expect(ADMIN_NAV.length).toBeGreaterThanOrEqual(4);
    expect(ADMIN_NAV.length).toBeLessThanOrEqual(6);
    for (const c of ADMIN_NAV) {
      expect(c.items.length, c.title).toBeGreaterThan(0);
      expect(c.hint.trim(), c.title).not.toBe("");
    }
    expect(items.length).toBeLessThanOrEqual(12);
  });

  it("n'a aucune adresse dans deux entrées ou deux onglets", () => {
    const byPath = new Map<string, Set<string>>();
    for (const p of adminNavPaths()) byPath.set(p.path, (byPath.get(p.path) ?? new Set()).add(`${p.section.item.href}|${p.section.tab?.href ?? ""}`));
    for (const [path, owners] of byPath) expect(owners.size, `${path} : ${[...owners].join(", ")}`).toBe(1);
  });

  it("ouvre chaque entrée sur son premier onglet", () => {
    for (const i of items) if (i.tabs) expect(i.tabs[0].href, i.label).toBe(i.href);
  });

  it("ne pointe que vers des pages admin qui existent", () => {
    for (const { path } of adminNavPaths()) {
      expect(path.startsWith("/admin/"), path).toBe(true);
      const page = existsSync(join(APP, `.${path}`, "page.tsx"));
      // A folder of pages without an index (e.g. /admin/marketing/longues/[id]) counts.
      expect(page || existsSync(join(APP, `.${path}`)), path).toBe(true);
    }
  });

  it("ne laisse aucune page admin orpheline", () => {
    const bare = ["/admin", "/admin/connexion"];
    for (const page of adminPages()) {
      if (bare.includes(page)) continue;
      // Old addresses that only redirect to their new home (/admin/pilote, /admin/playbooks).
      const source = readFileSync(join(APP, `.${page}`, "page.tsx"), "utf8");
      if (/^\s*redirect\(/m.test(source) && source.split("\n").length < 12) continue;
      expect(adminSection(page), page).not.toBeNull();
    }
  });

  it("montre le menu sur toutes les pages, sauf la page de connexion", () => {
    expect(adminPages().filter(isBareAdminPage)).toEqual(["/admin/connexion"]);
    expect(isBareAdminPage("/admin/connexions")).toBe(false);
  });

  it("allume l'onglet de la page, même sous une sous-page", () => {
    expect(adminSection("/admin/promos")?.item.label).toBe("Prix et promos");
    expect(adminSection("/admin/marketing/calendrier")?.tab?.label).toBe("Calendrier");
    expect(adminSection("/admin/marketing/longues/12")?.item.label).toBe("Studio vidéo");
    expect(adminSection("/admin/mcp/demandes")?.tab?.label).toBe("Claude (MCP)");
    expect(adminSection("/admin/parametres/google")?.tab?.label).toBe("Connexions");
    expect(adminSection("/admin/cohortes/3/sessions")?.tab?.label).toBe("Cohortes");
    expect(adminSection("/admin/analyste")?.item.label).toBe("Équipe IA");
  });
});
