import type { BlogPost } from "@prisma/client";

import { type BlogSite, type PostInput, isOnline, onlineWhere, publishMoment, publishProblem, slugify } from "@/lib/blog";
import { prisma } from "@/lib/db";

/**
 * The blog's reads and writes (Ben, 11/12/2026). The public pages only ever
 * see what is online; the admin and the agent see everything. Shared by the
 * admin's server actions and the MCP tools, so both follow the same rules.
 */

export type BlogCard = Pick<BlogPost, "id" | "slug" | "title" | "description" | "imageUrl" | "imageAlt" | "publishAt" | "updatedAt">;
const CARD = { id: true, slug: true, title: true, description: true, imageUrl: true, imageAlt: true, publishAt: true, updatedAt: true } as const;

/** The articles online on one site, newest first. Never throws: a database blink shows an empty blog. */
export async function listOnline(site: BlogSite, now = new Date(), take = 60): Promise<BlogCard[]> {
  return prisma.blogPost.findMany({ where: onlineWhere(site, now), orderBy: { publishAt: "desc" }, select: CARD, take }).catch(() => []);
}

/** One article if it is online on that site, else null (the page answers 404). */
export async function getOnline(site: BlogSite, slug: string, now = new Date()): Promise<BlogPost | null> {
  const post = await prisma.blogPost.findUnique({ where: { site_slug: { site, slug } } }).catch(() => null);
  return post && isOnline(post, now) ? post : null;
}

/** For the sitemaps: path and last change of every online article. */
export async function sitemapEntries(site: BlogSite, now = new Date()): Promise<Array<{ slug: string; updatedAt: Date }>> {
  return prisma.blogPost.findMany({ where: onlineWhere(site, now), select: { slug: true, updatedAt: true }, orderBy: { publishAt: "desc" }, take: 5000 }).catch(() => []);
}

/** A free address on that site: the wanted one, or with -2, -3… */
async function freeSlug(site: BlogSite, wanted: string, id?: number): Promise<string> {
  const base = wanted || "article";
  for (let n = 1; n < 50; n++) {
    const slug = n === 1 ? base : `${base}-${n}`;
    const taken = await prisma.blogPost.findUnique({ where: { site_slug: { site, slug } }, select: { id: true } });
    if (!taken || taken.id === id) return slug;
  }
  return `${base}-${Date.now()}`;
}

export type SaveResult = { ok: true; post: BlogPost } | { ok: false; error: string };

/**
 * Creates or updates an article. An online article keeps its address (links
 * and Google already know it); the agent can never put one online.
 */
export async function saveBlogPost(input: PostInput, options: { id?: number; origin: "ben" | "agent"; now?: Date }): Promise<SaveResult> {
  const now = options.now ?? new Date();
  const current = options.id ? await prisma.blogPost.findUnique({ where: { id: options.id } }) : null;
  if (options.id && !current) return { ok: false, error: `Aucun article n°${options.id}.` };
  if (options.origin === "agent") {
    if (current && isOnline(current, now)) return { ok: false, error: "Cet article est en ligne : seul Ben le modifie, depuis l’admin." };
    if (input.status === "scheduled" || input.status === "published") return { ok: false, error: "L’agent prépare des brouillons ou des articles à relire ; seul Ben programme ou publie." };
  }
  const problem = publishProblem(input);
  if (problem) return { ok: false, error: problem };
  const moment = publishMoment(input, now);
  if (moment.error) return { ok: false, error: moment.error };

  const keepAddress = current && isOnline(current, now) ? current.slug : null;
  const slug = keepAddress ?? (await freeSlug(input.site, input.slug ?? slugify(input.title), current?.id));
  const data = {
    site: current?.site ?? input.site,
    slug,
    title: input.title,
    description: input.description,
    question: input.question,
    keyword: input.keyword,
    body: input.body,
    imageUrl: input.imageUrl,
    imageAlt: input.imageAlt,
    status: input.status,
    publishAt: moment.publishAt,
  };
  const post = current
    ? await prisma.blogPost.update({ where: { id: current.id }, data })
    : await prisma.blogPost.create({ data: { ...data, origin: options.origin } });
  await prisma.actionLog.create({ data: { type: "blog_saved", payload: { id: post.id, site: post.site, status: post.status, by: options.origin } } }).catch(() => undefined);
  return { ok: true, post };
}

export async function deleteBlogPost(id: number): Promise<void> {
  await prisma.blogPost.delete({ where: { id } });
}

/** The admin list: every article of a site (or both), the most recent work first. */
export async function listForAdmin(site?: BlogSite) {
  return prisma.blogPost.findMany({
    where: site ? { site } : {},
    orderBy: [{ updatedAt: "desc" }],
    select: { id: true, site: true, slug: true, title: true, status: true, publishAt: true, origin: true, keyword: true, updatedAt: true },
    take: 300,
  });
}
