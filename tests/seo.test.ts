import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

import { describe, expect, it, vi } from "vitest";

// The sitemaps list the online articles: one CISSP article here, none on the IA blog.
vi.mock("@/lib/db", () => ({
  prisma: { blogPost: { findMany: async ({ where }: { where: { site: string } }) => (where.site === "cissp" ? [{ slug: "combien-coute-le-cissp", updatedAt: new Date("2026-12-01") }] : []) } },
}));

import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { GET as iaRobots } from "@/app/api/ia/robots/route";
import { GET as iaSitemap } from "@/app/api/ia/sitemap/route";
import { DEPARTMENTS, notionPath, notions } from "@/lib/atlas";
import { CISSP_HOME_DESCRIPTION, CISSP_HOME_TITLE, DESCRIPTION_MAX, TITLE_MAX, cisspMeta, courseLd, faqLd, iaMeta, jsonLdScript } from "@/lib/seo";

const APP = resolve(__dirname, "..", "app", "(public)");
/** The page file behind a public path ("/conseil/bilan" → conseil/[code]/page.tsx). */
function pageFile(path: string, ia = false): string | null {
  const parts = path.split("/").filter(Boolean);
  const base = ia ? resolve(APP, "ia") : APP;
  const direct = resolve(base, ...parts, "page.tsx");
  if (existsSync(direct)) return direct;
  for (const param of ["[code]", "[slug]", "[departement]", "[parcours]"]) {
    const dynamic = resolve(base, ...parts.slice(0, -1), param, "page.tsx");
    if (existsSync(dynamic)) return dynamic;
  }
  if (parts[0] === "programme-cissp" && parts.length === 3) return resolve(base, "programme-cissp", "[departement]", "[notion]", "page.tsx");
  return null;
}

describe("métadonnées des pages (audit SEO, 11/12)", () => {
  it("donne à chaque page sa canonique, son titre de partage et son adresse", () => {
    const m = cisspMeta({ title: "T", description: "D", path: "/conseil", shareTitle: "Partage" });
    expect(m.alternates?.canonical).toBe("/conseil");
    expect(m.openGraph).toMatchObject({ title: "Partage", description: "D", url: "/conseil", images: ["/opengraph-image"] });
    expect(m.twitter).toMatchObject({ title: "Partage", images: ["/opengraph-image"] });
  });

  it("laisse la carte de partage du Bâtisseur IA à son segment", () => {
    const m = iaMeta({ title: "T", description: "D", path: "/diagnostic" });
    expect(m.openGraph).not.toHaveProperty("images");
    expect(m.openGraph).toMatchObject({ siteName: "Bâtisseur IA", url: "/diagnostic" });
  });

  it("donne une miniature à chaque page du Bâtisseur IA qui a son propre titre de partage (Ben, 19/12 : /rdv sans image sur WhatsApp)", () => {
    // A page that sets openGraph replaces the parent's card: it needs its own, unless it passes an image.
    const pages = (readdirSync(resolve(APP, "ia"), { recursive: true }) as string[]).filter((f) => f.endsWith("page.tsx"));
    const checked: string[] = [];
    for (const file of pages) {
      const source = readFileSync(resolve(APP, "ia", file), "utf8");
      if (!/openGraph|iaMeta\(/.test(source) || /\bimage:/.test(source)) continue;
      checked.push(file);
      for (const card of ["opengraph-image.tsx", "twitter-image.tsx"]) {
        expect(existsSync(resolve(APP, "ia", dirname(file), card)), `${file} → ${card}`).toBe(true);
      }
    }
    expect(checked).toContain(join("rdv", "page.tsx"));
  });

  it("garde le titre et la description de l'accueil dans ce que Google affiche", () => {
    expect(CISSP_HOME_TITLE.length).toBeLessThanOrEqual(TITLE_MAX);
    expect(CISSP_HOME_DESCRIPTION.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
  });
});

describe("données structurées", () => {
  it("décrit un cours avec sa prochaine session et sa fourchette de prix en dollars", () => {
    const ld = courseLd({ name: "C", description: "D", url: "https://x.test", provider: { name: "P", url: "https://x.test" }, next: { startsAt: new Date("2027-01-12T08:00:00Z") }, pricesUsdCents: [62_500, 120_000, 0] });
    expect(ld).toMatchObject({ "@type": "Course", inLanguage: "fr", offers: { lowPrice: 625, highPrice: 1200, priceCurrency: "USD", offerCount: 2 } });
    expect(ld.hasCourseInstance).toMatchObject({ courseMode: "Online", startDate: "2027-01-12" });
  });

  it("omet la session et les prix inconnus, et la FAQ vide", () => {
    const ld = courseLd({ name: "C", description: "D", url: "u", provider: { name: "P", url: "u" } });
    expect(ld).not.toHaveProperty("offers");
    expect(ld).not.toHaveProperty("hasCourseInstance");
    expect(faqLd([])).toBeNull();
  });

  it("ne laisse jamais une réponse de FAQ fermer la balise script", () => {
    const out = jsonLdScript(faqLd([{ q: "Q", a: "</script><script>alert(1)</script>" }])!);
    expect(out).not.toContain("</script>");
    expect(JSON.parse(out).mainEntity[0].acceptedAnswer.text).toBe("</script><script>alert(1)</script>");
  });
});

describe("sitemaps et robots.txt", () => {
  const disallowed = (rules: string[], path: string) => rules.some((r) => path.startsWith(r));

  it("CISSP : chaque adresse existe, est unique, sur le domaine du site, et n'est pas bloquée", async () => {
    const base = process.env.NEXT_PUBLIC_APP_URL!;
    const urls = (await sitemap()).map((e) => e.url);
    expect(new Set(urls).size).toBe(urls.length);
    const rule = robots().rules;
    const blocked = (Array.isArray(rule) ? rule : [rule]).flatMap((r) => (Array.isArray(r.disallow) ? r.disallow : r.disallow ? [r.disallow] : []));
    for (const url of urls) {
      expect(url.startsWith(`${base}/`), url).toBe(true);
      const path = url.slice(base.length) || "/";
      expect(disallowed(blocked, path), path).toBe(false);
      const file = pageFile(path);
      expect(file, path).not.toBeNull();
      // A page listed for Google must not ask Google to skip it.
      expect(readFileSync(file!, "utf8"), path).not.toMatch(/robots:\s*(NOINDEX|\{\s*index:\s*false)/);
    }
    expect(urls).toContain(`${base}/scanner`);
    expect(urls).toContain(`${base}/blog`);
    expect(urls).toContain(`${base}/blog/combien-coute-le-cissp`);
  });

  it("CISSP : le programme est listé en entier, après les articles, sans ses doublons", async () => {
    const paths = (await sitemap()).map((e) => new URL(e.url).pathname);
    const programme = paths.filter((p) => p.startsWith("/programme-cissp"));
    for (const d of DEPARTMENTS) for (const n of notions(d.id)) expect(programme).toContain(notionPath(d.id, n.id));
    // The SEO audit reads the first 60 addresses: the articles must come before the notions.
    expect(paths.indexOf("/programme-cissp")).toBeGreaterThan(paths.indexOf("/blog/combien-coute-le-cissp"));
    // Revision cards and summary sheets repeat the notions: not listed, and hidden from Google.
    expect(programme.filter((p) => /\/(reviser|pense-bete)$/.test(p))).toEqual([]);
    for (const page of ["reviser", "pense-bete"]) expect(readFileSync(resolve(APP, "programme-cissp", "[departement]", page, "page.tsx"), "utf8")).toMatch(/robots: NOINDEX/);
  });

  it("Bâtisseur IA : chaque adresse existe, n'est ni bloquée ni en noindex", async () => {
    const xml = await (await iaSitemap()).text();
    const robotsTxt = await iaRobots().text();
    const blocked = robotsTxt.split("\n").filter((l) => l.startsWith("Disallow: ")).map((l) => l.slice(10));
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
    expect(locs.length).toBeGreaterThan(0);
    for (const path of locs) {
      expect(disallowed(blocked, path), path).toBe(false);
      const file = pageFile(path.replace(/^\/ia(?=\/|$)/, ""), true);
      expect(file, path).not.toBeNull();
      expect(readFileSync(file!, "utf8"), path).not.toMatch(/noindex|index:\s*false/);
    }
  });
});
