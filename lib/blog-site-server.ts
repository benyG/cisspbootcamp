import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { GET as iaRobots } from "@/app/api/ia/robots/route";
import { GET as iaSitemap } from "@/app/api/ia/sitemap/route";
import { type BlogSite, isOnline } from "@/lib/blog";
import type { CheckContext } from "@/lib/blog-check";
import { prisma } from "@/lib/db";
import { allPackages } from "@/lib/enterprise";
import { loadOffer } from "@/lib/enterprise-server";
import { env } from "@/lib/env";
import { iaDomain, iaOrigin, iaPath } from "@/lib/ia-domain";

/**
 * What each site is, read from the application itself (Ben, 11/12/2026):
 * its domain, its public pages (the sitemap is the truth), its robots
 * rules, the pages that turn readers into leads, and the prices that may be
 * quoted. Shared by the quality check, the editorial guide and the SEO
 * audit, so all three see the same site.
 */

export type SiteInfo = {
  site: BlogSite;
  origin: string;
  hosts: string[];
  /** Indexable public pages, as written on the site's domain (from its sitemap). */
  pages: string[];
  disallow: string[];
  /** Where an article should send its reader, first one preferred. */
  ctaPaths: string[];
};

const hostOf = (origin: string) => new URL(origin).hostname.replace(/^www\./, "");

export async function siteInfo(site: BlogSite): Promise<SiteInfo> {
  if (site === "cissp") {
    const origin = env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");
    const urls = (await sitemap()).map((e) => new URL(e.url).pathname);
    const rule = robots().rules;
    const disallow = (Array.isArray(rule) ? rule : [rule]).flatMap((r) => (Array.isArray(r.disallow) ? r.disallow : r.disallow ? [r.disallow] : []));
    return { site, origin, hosts: [hostOf(origin)], pages: urls, disallow, ctaPaths: ["/scanner", "/test", "/rdv", "/demarrer", "/conseil"] };
  }
  const origin = iaOrigin(env.NEXT_PUBLIC_APP_URL);
  const xml = await (await iaSitemap()).text();
  const pages = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1].replace(/&amp;/g, "&")).pathname);
  const disallow = (await (await iaRobots()).text()).split("\n").filter((l) => l.startsWith("Disallow: ")).map((l) => l.slice(10).trim());
  const domain = iaDomain();
  return { site, origin, hosts: [hostOf(origin), ...(domain ? [domain] : [])], pages, disallow, ctaPaths: [iaPath("/ia/diagnostic"), iaPath("/ia/entreprises"), iaPath("/ia")] };
}

export type VerifiedPrice = { label: string; usd: number };

/** The prices the application sells at, in whole dollars, per site. Never invented: read from the database and the catalogue. */
export async function verifiedPrices(site: BlogSite): Promise<VerifiedPrice[]> {
  const usd = (cents: number) => Math.round(cents / 100);
  if (site === "cissp") {
    const [tiers, cc, services] = await Promise.all([
      prisma.pricingTier.findMany({ select: { code: true, label: true, amountUsd: true } }).catch(() => []),
      prisma.programPrice.findMany({ where: { program: "cc" }, select: { tier: true, amountUsd: true } }).catch(() => []),
      prisma.service.findMany({ where: { active: true }, select: { name: true, prices: { select: { tier: true, amountUsd: true } } } }).catch(() => []),
    ]);
    return [
      ...tiers.map((t) => ({ label: `Bootcamp CISSP, palier ${t.label}`, usd: usd(t.amountUsd) })),
      ...cc.map((p) => ({ label: `Formation CC d’ISC², palier ${p.tier}`, usd: usd(p.amountUsd) })),
      ...services.flatMap((s) => s.prices.map((p) => ({ label: `${s.name}, palier ${p.tier}`, usd: usd(p.amountUsd) }))),
    ].filter((p) => p.usd > 0);
  }
  const [ia, offer] = await Promise.all([prisma.programPrice.findMany({ where: { program: "ia" }, select: { tier: true, amountUsd: true } }).catch(() => []), loadOffer()]);
  return [
    ...ia.map((p) => ({ label: `Formation Bâtisseur IA, palier ${p.tier}`, usd: usd(p.amountUsd) })),
    ...allPackages(offer).flatMap((p) => [
      { label: `${p.name} (Afrique francophone)${p.from ? ", à partir de" : ""}${p.monthly ? ", par mois" : ""}`, usd: usd(p.africaUsd) },
      { label: `${p.name} (international)${p.from ? ", à partir de" : ""}${p.monthly ? ", par mois" : ""}`, usd: usd(p.intlUsd) },
    ]),
  ].filter((p) => p.usd > 0);
}

/** Everything the quality check needs about a site, with the other articles of that site. */
export async function checkContext(site: BlogSite, now = new Date()): Promise<CheckContext> {
  const [info, prices, others] = await Promise.all([
    siteInfo(site),
    verifiedPrices(site),
    prisma.blogPost.findMany({ where: { site }, select: { id: true, slug: true, title: true, keyword: true, status: true, publishAt: true }, take: 2000 }).catch(() => []),
  ]);
  return {
    others: others.map((o) => ({ id: o.id, slug: o.slug, title: o.title, keyword: o.keyword, online: isOnline(o, now) })),
    knownPaths: info.pages,
    hosts: info.hosts,
    ctaPaths: info.ctaPaths,
    // The ISC² exam fee is a public fact the CISSP articles may quote (lib/programs.ts).
    verifiedUsd: [...prices.map((p) => p.usd), ...(site === "cissp" ? [749, 750] : [])],
    disallow: info.disallow,
    origin: info.origin,
  };
}
