import type { BlogPost } from "@prisma/client";

import { type BlogSite, type PostInput, blogPath, isOnline, postSchema, slugify } from "@/lib/blog";
import type { CheckReport } from "@/lib/blog-check";
import { GRANTS_KEY, type Grants, type Scope, can, paceProblem, refusal, resolveGrants, scopesOf } from "@/lib/blog-permissions";
import { type Actor, checkPost, freeSlug, recordRevision, refreshBlog, verifyOnline } from "@/lib/blog-server";
import { siteInfo } from "@/lib/blog-site-server";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { automationRuns } from "@/lib/guardrails";
import { loadGuardrails } from "@/lib/guardrails-server";

/**
 * The blog for agents (Ben, 11/12/2026: « l'intervention humaine doit rester
 * possible, mais ne doit pas constituer une dépendance opérationnelle »).
 * An agent with the right permission publishes on its own; every action is
 * checked against its grants on that site, the guardrails' switch, the
 * publication pace and the quality check, and leaves a revision and a
 * journal line under the agent's name.
 */

export class BlogAgentError extends Error {
  constructor(message: string, readonly report?: CheckReport) {
    super(message);
  }
}

/** postSchema reads optional strings: stored nulls become absent. */
const noNulls = <T extends Record<string, unknown>>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined)) as T;

export async function loadGrants(): Promise<Grants> {
  const row = await prisma.siteSetting.findUnique({ where: { key: GRANTS_KEY } }).catch(() => null);
  return resolveGrants(row?.value);
}

export async function saveGrants(grants: Grants): Promise<void> {
  const value = JSON.parse(JSON.stringify(grants));
  await prisma.siteSetting.upsert({ where: { key: GRANTS_KEY }, create: { key: GRANTS_KEY, value }, update: { value } });
}

/** Throws the agent-readable refusal when the scope is missing. */
export async function requireScope(actor: Actor, scope: Scope, site: BlogSite, grants?: Grants): Promise<Grants> {
  const g = grants ?? (await loadGrants());
  if (!can(g, actor.id, scope, site)) throw new BlogAgentError(refusal(scope, site));
  return g;
}

/** Publishing actions stop when Ben stops them in the guardrails (general stop or the blog switch). */
async function requireRunning(): Promise<void> {
  const g = await loadGuardrails().catch(() => null);
  if (g && !automationRuns(g, "blogAgents")) throw new BlogAgentError("Publication par les agents arrêtée par Ben (Garde-fous). Les brouillons restent possibles.");
}

export async function grantsFor(actor: Actor) {
  return scopesOf(await loadGrants(), actor.id);
}

type Origin = { origin: string };
const originOf = async (site: BlogSite): Promise<Origin> => ({ origin: (await siteInfo(site)).origin });

/** What every write tool returns: enough for the agent to report without another call. */
export type AgentResult = {
  id: number;
  site: BlogSite;
  title: string;
  status: string;
  online: boolean;
  url: string;
  publishAt: string | null;
  admin: string;
  by: string;
  report: CheckReport | null;
  verification?: Awaited<ReturnType<typeof verifyOnline>>;
  already?: boolean;
};

/** `now` is the caller's clock, never the machine's: « online » is judged at the same instant as the rest of the call. */
async function resultOf(post: BlogPost, actor: Actor, report: CheckReport | null, extra: Partial<AgentResult> = {}, now = new Date()): Promise<AgentResult> {
  const { origin } = await originOf(post.site as BlogSite);
  return {
    id: post.id,
    site: post.site as BlogSite,
    title: post.title,
    status: post.status,
    online: isOnline(post, now),
    url: `${origin}${blogPath(post.site as BlogSite, post.slug)}`,
    publishAt: post.publishAt?.toISOString() ?? null,
    admin: `${env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "")}/admin/blog/${post.id}`,
    by: `${actor.name} (${actor.id})`,
    report,
    ...extra,
  };
}

async function load(id: number): Promise<BlogPost> {
  const post = await prisma.blogPost.findUnique({ where: { id } });
  if (!post) throw new BlogAgentError(`Aucun article n°${id}.`);
  return post;
}

// ── Drafts ───────────────────────────────────────────────────────────────────

export type DraftFields = Omit<PostInput, "status" | "publishDay" | "site"> & { status?: "draft" | "review"; publishDay?: string };

/**
 * Creates or updates an article that is not online. With an idempotency key,
 * a retried creation returns the article already created.
 */
export async function draftAsAgent(actor: Actor, input: { id?: number; site: BlogSite; idempotencyKey?: string } & DraftFields, now = new Date()): Promise<AgentResult> {
  await requireScope(actor, "blog:write", input.site);
  if (input.idempotencyKey) {
    const existing = await prisma.blogPost.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
    if (existing && !input.id) return resultOf(existing, actor, null, { already: true }, now);
  }
  const current = input.id ? await load(input.id) : null;
  if (current && current.site !== input.site) throw new BlogAgentError(`L’article n°${current.id} appartient au blog ${current.site}, pas ${input.site} : les deux blogs restent séparés.`);
  if (current && isOnline(current, now)) throw new BlogAgentError("Cet article est en ligne : utilisez blog_update (permission blog:update_published).");
  const parsed = postSchema.safeParse(noNulls({ ...input, status: input.status ?? "draft", body: input.body ?? current?.body ?? "" }));
  if (!parsed.success) throw new BlogAgentError(parsed.error.issues.map((i) => `${i.path.join(".")} : ${i.message}`).join(" ; "));
  const p = parsed.data;
  const slug = await freeSlug(input.site, p.slug ?? current?.slug ?? slugify(p.title), current?.id);
  const day = p.publishDay ? new Date(`${p.publishDay}T07:00:00Z`) : (current?.publishAt ?? null);
  const data = { site: input.site, slug, title: p.title, description: p.description, question: p.question, keyword: p.keyword, body: p.body, imageUrl: p.imageUrl, imageAlt: p.imageAlt, status: p.status, publishAt: day };
  const post = current
    ? await prisma.blogPost.update({ where: { id: current.id }, data })
    : await prisma.blogPost.create({ data: { ...data, origin: "agent", idempotencyKey: input.idempotencyKey ?? null } });
  await recordRevision(post, current ? "update" : "create", actor);
  refreshBlog(input.site);
  const report = await checkPost({ ...p, site: input.site, slug, id: post.id }, now);
  return resultOf(post, actor, report, {}, now);
}

// ── Publication ──────────────────────────────────────────────────────────────

/** Agent publications of a site around a moment: how many that UTC day, and the closest one. */
async function pace(site: BlogSite, at: Date, excludeId: number) {
  const dayStart = new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate()));
  const dayEnd = new Date(dayStart.getTime() + 86_400_000);
  const rows = await prisma.blogPost.findMany({
    where: { site, id: { not: excludeId }, status: { in: ["scheduled", "published"] }, publishedBy: { not: null }, NOT: { publishedBy: "ben" }, publishAt: { not: null } },
    select: { publishAt: true },
    orderBy: { publishAt: "desc" },
    take: 500,
  });
  const times = rows.map((r) => r.publishAt!.getTime());
  const sameDay = times.filter((t) => t >= dayStart.getTime() && t < dayEnd.getTime()).length;
  const closest = times.sort((a, b) => Math.abs(a - at.getTime()) - Math.abs(b - at.getTime()))[0];
  return { publishedToday: sameDay, lastAt: closest !== undefined ? new Date(closest) : null };
}

/**
 * Publishes now, or programs for `at`. Runs the quality check (errors
 * block), the pace limits and the guardrails, then refreshes the pages and,
 * for an immediate publication, checks that the page and the sitemap serve it.
 * Publishing an article already online is a no-op (idempotent).
 */
export async function publishAsAgent(actor: Actor, id: number, options: { at?: Date; now?: Date; verify?: boolean } = {}): Promise<AgentResult> {
  const now = options.now ?? new Date();
  const post = await load(id);
  const site = post.site as BlogSite;
  const scheduling = Boolean(options.at && options.at.getTime() > now.getTime() + 60_000);
  const grants = await requireScope(actor, scheduling ? "blog:schedule" : "blog:publish", site);
  await requireRunning();
  if (!scheduling && isOnline(post, now)) return resultOf(post, actor, null, { already: true }, now);
  // Written from a topic of the Veille (18/12): Ben reads it before it goes out, whatever the agent may do.
  if (post.topicId) throw new BlogAgentError("Cet article vient d’un sujet de la Veille : il reste à relire. Ben le relit et le publie depuis l’admin (Blog).");
  if (scheduling && post.status === "scheduled" && post.publishAt?.getTime() === options.at!.getTime()) return resultOf(post, actor, null, { already: true }, now);

  const report = await checkPost({ site, title: post.title, slug: post.slug, description: post.description, question: post.question, keyword: post.keyword, body: post.body, imageUrl: post.imageUrl, imageAlt: post.imageAlt, id: post.id }, now);
  if (!report.ok) throw new BlogAgentError(`Publication refusée par le contrôle qualité (${report.errors.length} erreur(s)) : corrigez avec blog_draft puis relancez blog_check.`, report);

  const at = scheduling ? options.at! : now;
  const tooFast = paceProblem({ ...(await pace(site, at, post.id)), now: at }, grants);
  if (tooFast) throw new BlogAgentError(tooFast, report);

  const updated = await prisma.blogPost.update({ where: { id: post.id }, data: { status: scheduling ? "scheduled" : "published", publishAt: at, publishedBy: actor.id } });
  await recordRevision(updated, scheduling ? "schedule" : "publish", actor);
  refreshBlog(site, updated.slug);
  const verification = !scheduling && options.verify !== false ? await verifyOnline(site, updated.slug) : undefined;
  return resultOf(updated, actor, report, { verification }, now);
}

/** Changes an article, online or not. Online, it needs blog:update_published and passes the check; it keeps its address. */
export async function updateAsAgent(actor: Actor, id: number, fields: Partial<DraftFields>, now = new Date()): Promise<AgentResult> {
  const post = await load(id);
  const site = post.site as BlogSite;
  const online = isOnline(post, now) || post.status === "scheduled";
  if (!online) return draftAsAgent(actor, { id, site, ...currentFields(post), ...fields }, now);
  await requireScope(actor, "blog:update_published", site);
  await requireRunning();
  const merged = { ...currentFields(post), ...fields };
  const parsed = postSchema.safeParse(noNulls({ ...merged, site, status: post.status, publishDay: post.publishAt?.toISOString().slice(0, 10) }));
  if (!parsed.success) throw new BlogAgentError(parsed.error.issues.map((i) => `${i.path.join(".")} : ${i.message}`).join(" ; "));
  const p = parsed.data;
  const report = await checkPost({ ...p, site, slug: post.slug, id: post.id }, now);
  if (!report.ok) throw new BlogAgentError("Modification refusée par le contrôle qualité : l’article en ligne reste inchangé.", report);
  const updated = await prisma.blogPost.update({ where: { id }, data: { title: p.title, description: p.description, question: p.question, keyword: p.keyword, body: p.body, imageUrl: p.imageUrl, imageAlt: p.imageAlt } });
  await recordRevision(updated, "update", actor);
  refreshBlog(site, updated.slug);
  return resultOf(updated, actor, report, {}, now);
}

/** Takes an article offline, keeping it (back to draft, with its revisions). */
export async function unpublishAsAgent(actor: Actor, id: number, now = new Date()): Promise<AgentResult> {
  const post = await load(id);
  const site = post.site as BlogSite;
  await requireScope(actor, "blog:unpublish", site);
  await requireRunning();
  if (post.status !== "scheduled" && post.status !== "published") return resultOf(post, actor, null, { already: true }, now);
  const updated = await prisma.blogPost.update({ where: { id }, data: { status: "draft", publishAt: null } });
  await recordRevision(updated, "unpublish", actor);
  refreshBlog(site, updated.slug);
  return resultOf(updated, actor, null, {}, now);
}

/** Puts back the content of an earlier revision (not its status). On an online article, the same rules as an update. */
export async function restoreAsAgent(actor: Actor, id: number, revisionId: number, now = new Date()): Promise<AgentResult> {
  const revision = await prisma.blogPostRevision.findFirst({ where: { id: revisionId, postId: id } });
  if (!revision) throw new BlogAgentError(`Aucune version n°${revisionId} pour l’article n°${id}.`);
  const s = revision.snapshot as Record<string, string | null>;
  const fields: Partial<DraftFields> = { title: s.title ?? undefined, description: s.description ?? undefined, question: s.question, keyword: s.keyword, body: s.body ?? "", imageUrl: s.imageUrl, imageAlt: s.imageAlt };
  const result = await updateAsAgent(actor, id, fields, now);
  const post = await load(id);
  await recordRevision(post, "restore", actor);
  return result;
}

function currentFields(post: BlogPost): DraftFields {
  return { title: post.title, slug: post.slug, description: post.description, question: post.question, keyword: post.keyword, body: post.body, imageUrl: post.imageUrl, imageAlt: post.imageAlt, status: post.status === "review" ? "review" : "draft" };
}
