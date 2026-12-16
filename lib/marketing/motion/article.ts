import { type BlogSite, blogPath } from "@/lib/blog";
import { siteInfo } from "@/lib/blog-site-server";
import { prisma } from "@/lib/db";
import type { MarketingKind } from "@/lib/marketing/plan";

/**
 * Du blog au short (rapport studio vidéo, piste 4) : a published article is
 * the matter of a short that tells it as a story and ends by inviting the
 * viewer to read it. What the writer reads of the article, and where the
 * call to action leads.
 */

export type VideoArticle = {
  id: number;
  site: BlogSite;
  kind: MarketingKind;
  slug: string;
  title: string;
  /** The article's public address, on its own domain. */
  url: string;
  /** The same address tagged so the cockpit credits the short. */
  link: string;
  /** Title, question, description and body, as the writer reads them. */
  matter: string;
};

/** How much of an article the writer reads (its whole argument, not every word of a long one). */
export const ARTICLE_MAX = 7000;

/** An article as the writer reads it: title, question, summary, then the body without images or link syntax, cut on a paragraph. Pure, tested. */
export function articleMatter(post: { title: string; description: string; question?: string | null; body: string }, max = ARTICLE_MAX): string {
  const body = post.body
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  const head = [`Titre : ${post.title}`, post.question ? `Question : ${post.question}` : null, `Résumé : ${post.description}`, ""].filter((l): l is string => l !== null).join("\n");
  const room = Math.max(0, max - head.length);
  if (body.length <= room) return `${head}\n${body}`;
  const cut = body.slice(0, room);
  const end = cut.lastIndexOf("\n\n");
  return `${head}\n${(end > room / 2 ? cut.slice(0, end) : cut).trim()}\n[…]`;
}

/** The article's address tagged for the short, so a visit is credited to it. Pure, tested. */
export function shortLink(url: string, slug: string): string {
  const params = new URLSearchParams({ utm_source: "short", utm_medium: "video", utm_campaign: "blog", utm_content: slug.slice(0, 60) });
  return `${url}${url.includes("?") ? "&" : "?"}${params.toString()}`;
}

/** An article a short can tell: online or programmed, so its address exists. */
export async function loadVideoArticle(id: number): Promise<VideoArticle | { error: string }> {
  const post = await prisma.blogPost.findUnique({ where: { id }, select: { id: true, site: true, slug: true, title: true, description: true, question: true, body: true, status: true } });
  if (!post) return { error: `Aucun article n°${id}.` };
  if (post.status !== "published" && post.status !== "scheduled") return { error: "Publiez ou programmez l'article d'abord : le short mène à son adresse." };
  const site = post.site === "ia" ? "ia" : "cissp";
  const { origin } = await siteInfo(site);
  const url = `${origin}${blogPath(site, post.slug)}`;
  return { id: post.id, site, kind: site === "ia" ? "ia" : "cert", slug: post.slug, title: post.title, url, link: shortLink(url, post.slug), matter: articleMatter(post) };
}
