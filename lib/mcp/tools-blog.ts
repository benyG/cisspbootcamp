import { z } from "zod/v4";

import { SITES, SITE_KEYS, STATUSES, type BlogSite, type BlogStatus, blogPath, isOnline, postSchema } from "@/lib/blog";
import { saveBlogPost } from "@/lib/blog-server";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { iaOrigin } from "@/lib/ia-domain";

import { type ToolDef, ToolError, defineTool } from "./protocol";

/**
 * The blog for the agent (Ben, 11/12/2026): it is part of the communication
 * plan, so the agent can see what is planned and prepare articles. It drafts
 * (draft or review, with a planned day that shows in the calendar); only Ben
 * programs or publishes, from the admin. Same rules as the admin
 * (lib/blog-server.ts saveBlogPost).
 */

const origin = (site: string) => (site === "ia" ? iaOrigin(env.NEXT_PUBLIC_APP_URL) : env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, ""));

export const blogPosts = defineTool({
  name: "blog_posts",
  title: "Blog : articles",
  description: "Les articles des deux blogs (cissp : www.cisspbootcamp.online/blog, CISSP et CC ; ia : batisseur-ia.com/blog) : état (draft brouillon, review à relire, scheduled programmé, published publié), jour de publication, question et mot-clé visés. Avec id : l'article complet, texte Markdown compris. Les articles programmés et publiés figurent aussi dans le calendrier de communication (communication_calendar).",
  level: "read",
  input: z.object({
    site: z.enum(SITE_KEYS).optional().describe("cissp ou ia ; absent : les deux"),
    status: z.enum(["draft", "review", "scheduled", "published"]).optional(),
    id: z.number().int().positive().optional().describe("Un article, avec son texte"),
  }),
  run: async ({ site, status, id }, ctx) => {
    if (id) {
      const p = await prisma.blogPost.findUnique({ where: { id } });
      if (!p) throw new ToolError(`Aucun article n°${id}.`);
      return { ...p, blog: SITES[p.site as BlogSite], etat: STATUSES[p.status as BlogStatus], enLigne: isOnline(p, ctx.now), adresse: `${origin(p.site)}${blogPath(p.site as BlogSite, p.slug)}`, admin: `${origin("cissp")}/admin/blog/${p.id}` };
    }
    const rows = await prisma.blogPost.findMany({
      where: { ...(site ? { site } : {}), ...(status ? { status } : {}) },
      orderBy: [{ publishAt: "desc" }, { updatedAt: "desc" }],
      select: { id: true, site: true, slug: true, title: true, status: true, publishAt: true, question: true, keyword: true, origin: true, updatedAt: true },
      take: 200,
    });
    return rows.map((p) => ({ ...p, blog: SITES[p.site as BlogSite], etat: STATUSES[p.status as BlogStatus], enLigne: isOnline(p, ctx.now) }));
  },
});

export const blogDraft = defineTool({
  name: "blog_draft",
  title: "Blog : préparer un article",
  description: "Crée (sans id) ou modifie (id) un article en brouillon (draft) ou à relire (review) : il n'est jamais mis en ligne par cet outil. publishDay (AAAA-MM-JJ) : le jour prévu, visible dans le calendrier de communication ; Ben programme ou publie depuis l'admin après relecture. Refusé sur un article en ligne. Pour un plan de contenu : un article répond à une seule question, la réponse dans les deux premières phrases ; description de 50 à 160 caractères ; texte en Markdown (## intertitres) d'au moins 300 mots pour être publiable. Le texte des articles est rédigé avec ChatGPT (règle de Ben : la production de contenu passe par l'API ChatGPT).",
  level: "write",
  input: z.object({
    id: z.number().int().positive().optional(),
    site: z.enum(SITE_KEYS),
    status: z.enum(["draft", "review"]).default("draft"),
    title: z.string().trim().min(10).max(120),
    description: z.string().trim().min(50).max(160),
    question: z.string().trim().max(240).optional(),
    keyword: z.string().trim().max(120).optional(),
    body: z.string().trim().max(60_000).optional().describe("Markdown ; vide pour un simple sujet planifié"),
    publishDay: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  }),
  run: async ({ id, ...args }) => {
    const current = id ? await prisma.blogPost.findUnique({ where: { id } }) : null;
    const parsed = postSchema.safeParse({ ...args, body: args.body ?? current?.body ?? "", imageUrl: current?.imageUrl ?? undefined, imageAlt: current?.imageAlt ?? undefined });
    if (!parsed.success) throw new ToolError(parsed.error.issues[0]?.message ?? "Article incomplet.");
    const result = await saveBlogPost(parsed.data, { id, origin: "agent" });
    if (!result.ok) throw new ToolError(result.error);
    const p = result.post;
    return { ok: true, id: p.id, etat: STATUSES[p.status as BlogStatus], jour: p.publishAt?.toISOString().slice(0, 10) ?? null, admin: `${origin("cissp")}/admin/blog/${p.id}` };
  },
});

export const BLOG_TOOLS: readonly ToolDef[] = [blogPosts, blogDraft];
