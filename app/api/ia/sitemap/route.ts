import { blogPath } from "@/lib/blog";
import { sitemapEntries } from "@/lib/blog-server";
import { env } from "@/lib/env";
import { iaOrigin, iaPath } from "@/lib/ia-domain";

/** Rebuilt every hour: a newly published article joins it without a deploy. */
export const revalidate = 3600;

const xmlEscape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

/** sitemap.xml of the IA domain (lib/ia-domain.ts rewrites /sitemap.xml here). */
export async function GET() {
  const origin = iaOrigin(env.NEXT_PUBLIC_APP_URL);
  const pages: Array<{ loc: string; priority: string; freq: string; lastmod?: Date }> = [
    { loc: iaPath("/ia"), priority: "1.0", freq: "weekly" },
    { loc: iaPath("/ia/diagnostic"), priority: "0.9", freq: "monthly" },
    { loc: iaPath("/ia/entreprises"), priority: "0.8", freq: "monthly" },
    { loc: blogPath("ia"), priority: "0.7", freq: "weekly" },
    ...(await sitemapEntries("ia")).map((a) => ({ loc: blogPath("ia", a.slug), priority: "0.6", freq: "monthly", lastmod: a.updatedAt })),
  ];
  const urls = pages.map((p) => `  <url><loc>${xmlEscape(`${origin}${p.loc}`)}</loc>${p.lastmod ? `<lastmod>${p.lastmod.toISOString()}</lastmod>` : ""}<changefreq>${p.freq}</changefreq><priority>${p.priority}</priority></url>`).join("\n");
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
}
