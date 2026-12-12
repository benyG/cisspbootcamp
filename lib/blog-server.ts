import type { BlogPost, Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";

import { type BlogSite, type PostInput, blogPath, isOnline, onlineWhere, publishMoment, slugify } from "@/lib/blog";
import { type CheckReport, checkArticle } from "@/lib/blog-check";
import { checkContext, siteInfo } from "@/lib/blog-site-server";
import { prisma } from "@/lib/db";

/**
 * The blog's reads and writes (Ben, 11/12/2026). The public pages only ever
 * see what is online. Every write goes through here, whoever makes it (the
 * admin, an MCP agent, the pilot): the quality check, a revision of the
 * article, the pages refreshed, the journal. The agents' permissions and
 * pace are added on top by lib/blog-agent-server.ts.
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
export async function freeSlug(site: BlogSite, wanted: string, id?: number): Promise<string> {
  const base = wanted || "article";
  for (let n = 1; n < 50; n++) {
    const slug = n === 1 ? base : `${base}-${n}`;
    const taken = await prisma.blogPost.findUnique({ where: { site_slug: { site, slug } }, select: { id: true } });
    if (!taken || taken.id === id) return slug;
  }
  return `${base}-${Date.now()}`;
}

// ── Check, revisions, refresh ────────────────────────────────────────────────

/** The quality check of an article as it would be saved (its own site's context). */
export async function checkPost(input: Omit<PostInput, "status" | "publishDay"> & { id?: number | null }, now = new Date()): Promise<CheckReport> {
  return checkArticle({ ...input, id: input.id ?? null }, await checkContext(input.site, now));
}

export type Actor = { id: string; name: string };
export const BEN: Actor = { id: "ben", name: "Ben (admin)" };

export type RevisionAction = "create" | "update" | "publish" | "schedule" | "unpublish" | "restore";

export function snapshotOf(post: Pick<BlogPost, "title" | "slug" | "description" | "question" | "keyword" | "body" | "imageUrl" | "imageAlt" | "status" | "publishAt">): Prisma.InputJsonObject {
  return { title: post.title, slug: post.slug, description: post.description, question: post.question, keyword: post.keyword, body: post.body, imageUrl: post.imageUrl, imageAlt: post.imageAlt, status: post.status, publishAt: post.publishAt?.toISOString() ?? null };
}

export async function recordRevision(post: BlogPost, action: RevisionAction, actor: Actor): Promise<void> {
  await prisma.blogPostRevision.create({ data: { postId: post.id, action, actor: actor.id, actorName: actor.name, snapshot: snapshotOf(post) } }).catch(() => undefined);
  await prisma.actionLog.create({ data: { type: `blog_${action}`, payload: { id: post.id, site: post.site, slug: post.slug, status: post.status, by: actor.id, byName: actor.name } } }).catch(() => undefined);
}

/** Every page an article touches: its own, its blog, the sitemap, the admin list and the calendar. */
export function refreshBlog(site: BlogSite, slug?: string): void {
  try {
    const base = site === "ia" ? "/ia/blog" : "/blog";
    revalidatePath(base);
    if (slug) revalidatePath(`${base}/${slug}`);
    revalidatePath(site === "ia" ? "/api/ia/sitemap" : "/sitemap.xml");
    revalidatePath("/admin/blog");
    revalidatePath("/admin/marketing/calendrier");
  } catch {
    // Outside a request (tests, scripts): nothing is cached there.
  }
}

/** After a publication: is the page really served, and is it in the sitemap? Reports, never pretends. */
export async function verifyOnline(site: BlogSite, slug: string, fetchImpl: typeof fetch = fetch): Promise<{ page: "ok" | "absent" | "unreachable"; status: number | null; sitemap: "ok" | "absent" | "unreachable" }> {
  const info = await siteInfo(site);
  const url = `${info.origin}${blogPath(site, slug)}`;
  const get = async (u: string) => fetchImpl(u, { cache: "no-store", redirect: "follow", signal: AbortSignal.timeout(15_000) });
  let page: "ok" | "absent" | "unreachable" = "unreachable";
  let status: number | null = null;
  try {
    const res = await get(url);
    status = res.status;
    page = res.ok ? "ok" : "absent";
  } catch {
    page = "unreachable";
  }
  let inSitemap: "ok" | "absent" | "unreachable" = "unreachable";
  try {
    const res = await get(`${info.origin}/sitemap.xml`);
    inSitemap = res.ok ? ((await res.text()).includes(url) ? "ok" : "absent") : "unreachable";
  } catch {
    inSitemap = "unreachable";
  }
  return { page, status, sitemap: inSitemap };
}

// ── Saving ───────────────────────────────────────────────────────────────────

export type SaveResult = { ok: true; post: BlogPost; report: CheckReport | null } | { ok: false; error: string; report?: CheckReport };

/**
 * Creates or updates an article from the admin form (Ben). A programmed or
 * published article passes the quality check first: its errors block, as
 * for an agent. An online article keeps its address.
 */
export async function saveBlogPost(input: PostInput, options: { id?: number; actor?: Actor; now?: Date }): Promise<SaveResult> {
  const now = options.now ?? new Date();
  const actor = options.actor ?? BEN;
  const current = options.id ? await prisma.blogPost.findUnique({ where: { id: options.id } }) : null;
  if (options.id && !current) return { ok: false, error: `Aucun article n°${options.id}.` };
  const going = input.status === "scheduled" || input.status === "published";
  const moment = publishMoment(input, now);
  if (moment.error) return { ok: false, error: moment.error };

  const keepAddress = current && isOnline(current, now) ? current.slug : null;
  const site = (current?.site as BlogSite | undefined) ?? input.site;
  const slug = keepAddress ?? (await freeSlug(site, input.slug ?? slugify(input.title), current?.id));
  const report = going ? await checkPost({ ...input, site, slug, id: current?.id ?? null }, now) : null;
  if (report && !report.ok) return { ok: false, error: `Contrôle qualité : ${report.errors.map((e) => e.message).join(" ")}`, report };

  const data = {
    site,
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
    ...(going && current?.status !== input.status ? { publishedBy: actor.id } : {}),
  };
  const post = current ? await prisma.blogPost.update({ where: { id: current.id }, data }) : await prisma.blogPost.create({ data: { ...data, origin: actor.id === "ben" ? "ben" : "agent" } });
  const action: RevisionAction = !current ? "create" : going && current.status !== input.status ? (input.status === "published" ? "publish" : "schedule") : "update";
  await recordRevision(post, action, actor);
  refreshBlog(site, post.slug);
  return { ok: true, post, report };
}

/** Deletion is an admin operation only (no agent scope covers it); revisions go with the article. */
export async function deleteBlogPost(id: number): Promise<void> {
  const post = await prisma.blogPost.delete({ where: { id } });
  await prisma.actionLog.create({ data: { type: "blog_deleted", payload: { id, site: post.site, slug: post.slug, by: "ben" } } }).catch(() => undefined);
  refreshBlog(post.site as BlogSite, post.slug);
}

/** The admin list: every article of a site (or both), the most recent work first. */
export async function listForAdmin(site?: BlogSite) {
  return prisma.blogPost.findMany({
    where: site ? { site } : {},
    orderBy: [{ updatedAt: "desc" }],
    select: { id: true, site: true, slug: true, title: true, status: true, publishAt: true, origin: true, keyword: true, updatedAt: true, publishedBy: true },
    take: 300,
  });
}

export async function revisionsOf(postId: number, take = 30) {
  return prisma.blogPostRevision.findMany({ where: { postId }, orderBy: { createdAt: "desc" }, take, select: { id: true, action: true, actor: true, actorName: true, createdAt: true, snapshot: true } });
}
