import { z } from "zod/v4";

import { SITES, SITE_KEYS, STATUSES, type BlogSite, type BlogStatus, blogPath, isOnline } from "@/lib/blog";
import { BlogAgentError, type DraftFields, draftAsAgent, loadGrants, publishAsAgent, requireScope, restoreAsAgent, unpublishAsAgent, updateAsAgent } from "@/lib/blog-agent-server";
import { can } from "@/lib/blog-permissions";
import { generateBlogCover } from "@/lib/blog-image-server";
import { blogPerformance, editorialGuide, seoAudit, seoOverview } from "@/lib/blog-seo-server";
import { HEADLINE_MAX } from "@/lib/marketing/brand";
import { type Actor, checkPost, revisionsOf, verifyOnline } from "@/lib/blog-server";
import { siteInfo } from "@/lib/blog-site-server";
import { prisma } from "@/lib/db";
import { recordTopicUse } from "@/lib/veille/usage";
import { env } from "@/lib/env";

import { type ToolContext, type ToolDef, ToolError, defineTool } from "./protocol";

/**
 * The blogs for agents (Ben, 11/12/2026): an agent reads the guide, studies
 * the sites' SEO, writes, checks, fixes and — when Ben granted it —
 * publishes on its own and reports the address. Every call is checked
 * against the agent's permissions on that site (lib/blog-permissions.ts,
 * granted in Réglages › Prise MCP), so a revocation acts at once. The rules
 * live in lib/blog-agent-server.ts; these tools only translate.
 */

const actorOf = (ctx: ToolContext): Actor => ({ id: ctx.clientId, name: ctx.clientName });

/** An agent-readable refusal, with the quality report when there is one. */
async function guard<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof BlogAgentError) throw new ToolError(e.report ? `${e.message}\n\nRapport du contrôle : ${JSON.stringify(e.report)}` : e.message);
    throw e;
  }
}

const site = z.enum(SITE_KEYS).describe("cissp : www.cisspbootcamp.online/blog (CISSP, CC d’ISC²) ; ia : batisseur-ia.com/blog (Bâtisseur IA, IA en entreprise)");
const id = z.number().int().positive();

const content = {
  title: z.string().trim().min(10).max(120).describe("Le titre (H1 de la page et balise title) ; 65 caractères au plus idéalement"),
  description: z.string().trim().min(50).max(160).describe("La meta description, 50 à 160 caractères"),
  slug: z.string().trim().max(120).optional().describe("L’adresse (lettres minuscules, chiffres, tirets) ; absente : tirée du titre. Ignorée une fois l’article en ligne"),
  question: z.string().trim().max(240).optional().describe("L’intention de recherche : la question à laquelle l’article répond"),
  keyword: z.string().trim().max(120).optional().describe("Le mot-clé principal, distinct de ceux des articles en ligne"),
  body: z.string().trim().max(60_000).optional().describe("Le texte en Markdown (## et ###, jamais #), voir blog_guide"),
  imageUrl: z.string().trim().max(500).optional().describe("Image d’illustration, adresse https ; préférez blog_image, qui la génère aux couleurs de la marque"),
  imageAlt: z.string().trim().max(200).optional().describe("Description de l’image (obligatoire avec une image)"),
};

const post = (p: { id: number; site: string; slug: string }) => ({ admin: `${env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "")}/admin/blog/${p.id}` });

export const blogGuide = defineTool({
  name: "blog_guide",
  title: "Blog : guide éditorial",
  description:
    "À lire avant d’écrire pour un blog : positionnement, publics, offres et prix vérifiés, prochaines cohortes, piliers éditoriaux, ton, méthode d’écriture d’un article, témoignages citables, pages internes et articles en ligne (pour les liens), appels à l’action permis, format Markdown, règles SEO, règles de publication et vos permissions sur ce blog. Tout vient de l’application : n’ajoutez aucun prix, date, témoignage ou résultat sur l’offre qui n’y figure pas ; un chiffre public se cite avec sa source.",
  level: "read",
  input: z.object({ site }),
  run: ({ site }, ctx) =>
    guard(async () => {
      await requireScope(actorOf(ctx), "blog:read", site);
      return editorialGuide(site, actorOf(ctx));
    }),
});

export const blogPosts = defineTool({
  name: "blog_posts",
  title: "Blog : articles",
  description:
    "Les articles des blogs : état (draft brouillon, review à relire, scheduled programmé, published publié), en ligne ou non, date, mot-clé, qui l’a publié. search filtre sur le titre ou le mot-clé. Avec id : l’article complet (texte Markdown), son rapport de contrôle, son historique de versions (pour blog_update restoreRevision) et, avec verify, la vérification que la page et le sitemap le servent.",
  level: "read",
  input: z.object({
    site: site.optional().describe("cissp ou ia ; absent : les blogs que vous pouvez lire"),
    status: z.enum(["draft", "review", "scheduled", "published"]).optional(),
    search: z.string().trim().max(80).optional(),
    id: id.optional().describe("Un article, en entier"),
    verify: z.boolean().optional().describe("Avec id : vérifier en direct que la page répond et figure au sitemap"),
  }),
  run: ({ site: only, status, search, id: postId, verify }, ctx) =>
    guard(async () => {
      const actor = actorOf(ctx);
      const grants = await loadGrants();
      if (postId) {
        const p = await prisma.blogPost.findUnique({ where: { id: postId } });
        if (!p) throw new BlogAgentError(`Aucun article n°${postId}.`);
        await requireScope(actor, "blog:read", p.site as BlogSite, grants);
        const s = p.site as BlogSite;
        const [report, revisions, info] = await Promise.all([checkPost({ ...p, site: s }, ctx.now), revisionsOf(p.id), siteInfo(s)]);
        const online = isOnline(p, ctx.now);
        return {
          ...p,
          blog: SITES[s],
          etat: STATUSES[p.status as BlogStatus],
          online,
          url: `${info.origin}${blogPath(s, p.slug)}`,
          ...post(p),
          report,
          revisions: revisions.map((r) => ({ id: r.id, action: r.action, by: r.actorName ?? r.actor, at: r.createdAt.toISOString(), title: (r.snapshot as { title?: string }).title })),
          ...(verify && online ? { verification: await verifyOnline(s, p.slug) } : {}),
        };
      }
      const sites = (only ? [only] : SITE_KEYS).filter((s) => can(grants, actor.id, "blog:read", s));
      if (only && !sites.length) await requireScope(actor, "blog:read", only, grants);
      const rows = await prisma.blogPost.findMany({
        where: { site: { in: sites }, ...(status ? { status } : {}), ...(search ? { OR: [{ title: { contains: search } }, { keyword: { contains: search } }] } : {}) },
        orderBy: [{ publishAt: "desc" }, { updatedAt: "desc" }],
        select: { id: true, site: true, slug: true, title: true, status: true, publishAt: true, question: true, keyword: true, origin: true, publishedBy: true, updatedAt: true },
        take: 200,
      });
      return rows.map((p) => ({ ...p, path: blogPath(p.site as BlogSite, p.slug), etat: STATUSES[p.status as BlogStatus], online: isOnline(p, ctx.now) }));
    }),
});

export const blogCheck = defineTool({
  name: "blog_check",
  title: "Blog : contrôle qualité et SEO",
  description:
    "Le contrôle de publication, déterministe : errors (bloquent la publication : lien interne cassé, titre en double, H1 dans le texte, texte trop court, image sans description, prix ou nom interdit…), warnings (à corriger de préférence : mot-clé absent du titre, cannibalisation, liens internes manquants, chiffre sans source…) et recommendations. Avec id : l’article enregistré ; sinon les champs donnés (rien n’est enregistré). Corrigez avec blog_draft (ou blog_update s’il est en ligne) et relancez jusqu’à 0 erreur.",
  level: "read",
  input: z.object({ id: id.optional(), site: site.optional(), ...content, title: content.title.optional(), description: content.description.optional() }),
  run: (args, ctx) =>
    guard(async () => {
      const actor = actorOf(ctx);
      if (args.id) {
        const p = await prisma.blogPost.findUnique({ where: { id: args.id } });
        if (!p) throw new BlogAgentError(`Aucun article n°${args.id}.`);
        await requireScope(actor, "blog:read", p.site as BlogSite);
        return checkPost({ ...p, site: p.site as BlogSite }, ctx.now);
      }
      if (!args.site || !args.title || !args.description) throw new BlogAgentError("Donnez id, ou site, title, description et body.");
      await requireScope(actor, "blog:read", args.site);
      return checkPost({ site: args.site, title: args.title, description: args.description, slug: args.slug, question: args.question ?? null, keyword: args.keyword ?? null, body: args.body ?? "", imageUrl: args.imageUrl ?? null, imageAlt: args.imageAlt ?? null }, ctx.now);
    }),
});

export const blogDraft = defineTool({
  name: "blog_draft",
  title: "Blog : écrire un brouillon",
  description:
    "Crée (sans id) ou modifie (id) un article qui n’est pas en ligne, en brouillon (draft) ou à relire (review). Ne publie jamais. Renvoie l’article et son rapport de contrôle. idempotencyKey (conseillé à la création) : en cas de nouvel essai, l’article déjà créé est renvoyé au lieu d’un doublon. publishDay (AAAA-MM-JJ) : le jour prévu, visible dans le calendrier de communication. Permission blog:write.",
  level: "write",
  input: z.object({
    id: id.optional(),
    site,
    idempotencyKey: z.string().trim().min(8).max(80).optional(),
    status: z.enum(["draft", "review"]).default("draft"),
    ...content,
    publishDay: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    topicId: id.optional().describe("Le sujet de la Veille (veille_topics) dont l’article s’inspire : l’article reste alors à relire par Ben, et le sujet n’est plus proposé pour un article"),
  }),
  run: ({ id: postId, site, idempotencyKey, topicId, ...fields }, ctx) =>
    guard(async () => {
      const topic = topicId ? await prisma.topic.findUnique({ where: { id: topicId }, select: { id: true, brandId: true } }) : null;
      if (topicId && (!topic || topic.brandId !== site)) throw new BlogAgentError(`Aucun sujet n°${topicId} pour ce blog.`);
      const r = await draftAsAgent(actorOf(ctx), { id: postId, site, idempotencyKey, ...(fields as DraftFields) }, ctx.now);
      if (topic) {
        await prisma.blogPost.update({ where: { id: r.id }, data: { topicId: topic.id } });
        await recordTopicUse({ topicId: topic.id, brandId: site, format: "article", kind: "article", refId: r.id }, ctx.now);
      }
      return r;
    }),
});

export const blogImage = defineTool({
  name: "blog_image",
  title: "Blog : image d’accompagnement",
  description: `Génère l’image d’un article (obligatoire avant toute publication) : une photographie réaliste décrite par scene, dans les règles et les couleurs de la marque du blog, mise en page dans un des trois modèles validés de cette marque, tiré au hasard (CISSP Bootcamp : panneau nuit, carte blanche, fond vert clair ; Bâtisseur IA : plan de nuit, fiche de plan, photo et ruban), avec le titre (headline, ${HEADLINE_MAX} caractères au plus, le titre de l’article par défaut), un mot en couleur (keyword) et la signature, au format 1200×630. L’image est servie sur le domaine du blog et posée sur l’article avec son texte alternatif (alt). Une à deux minutes. Permission blog:write (blog:update_published si l’article est en ligne).`,
  level: "write",
  input: z.object({
    id,
    scene: z.string().trim().min(15).max(650).describe("La photo en une ou deux phrases : qui, où, quelle action ; ni texte, ni logo, ni cliché (cadenas, hacker, robot)"),
    alt: z.string().trim().min(10).max(200).describe("Le texte alternatif : ce que montre l’image, pour les lecteurs d’écran et Google"),
    headline: z.string().trim().min(3).max(HEADLINE_MAX).optional(),
    keyword: z.string().trim().max(60).optional().describe("Le mot du titre à mettre en couleur"),
  }),
  run: ({ id: postId, scene, alt, headline, keyword }, ctx) => guard(() => generateBlogCover(actorOf(ctx), postId, { scene, alt, headline, keyword }, ctx.now)),
});

export const blogPublish = defineTool({
  name: "blog_publish",
  title: "Blog : publier ou programmer",
  description:
    "Met un article en ligne maintenant (permission blog:publish) ou le programme à la date at (ISO 8601, permission blog:schedule). Refusé si le contrôle a des erreurs (le rapport est joint), si la limite de publications d’agent est atteinte ou si Ben a arrêté la publication par les agents. Republier un article déjà en ligne ne fait rien (already: true). Renvoie id, titre, état, adresse publique, date, lien admin, rapport, auteur et, pour une mise en ligne immédiate, la vérification de la page et du sitemap (si verification n’est pas ok, le cache se met à jour : revérifiez avec blog_posts id + verify).",
  level: "write",
  input: z.object({ id, at: z.iso.datetime({ offset: true }).optional().describe("Date de mise en ligne future ; absente : maintenant") }),
  run: ({ id: postId, at }, ctx) =>
    guard(async () => {
      const r = await publishAsAgent(actorOf(ctx), postId, { at: at ? new Date(at) : undefined, now: ctx.now });
      // Du blog au short (rapport studio vidéo, piste 4) : the short is proposed, never launched on its own.
      return { ...r, short: `Pour le short qui raconte cet article : animations create avec blogPostId ${postId} (render: true pour la vidéo finale).` };
    }),
});

export const blogUpdate = defineTool({
  name: "blog_update",
  title: "Blog : modifier un article",
  description:
    "Modifie un article, y compris en ligne ou programmé (permission blog:update_published ; il garde son adresse et doit passer le contrôle, sinon il reste inchangé). Seuls les champs donnés changent. restoreRevision : remet le contenu d’une version de l’historique (blog_posts id), sans changer l’état. Chaque modification crée une version.",
  level: "write",
  input: z.object({
    id,
    restoreRevision: z.number().int().positive().optional(),
    title: content.title.optional(),
    description: content.description.optional(),
    question: content.question,
    keyword: content.keyword,
    body: content.body,
    imageUrl: content.imageUrl,
    imageAlt: content.imageAlt,
  }),
  run: ({ id: postId, restoreRevision, ...fields }, ctx) =>
    guard(() => {
      const changes = Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined)) as Partial<DraftFields>;
      if (restoreRevision) return restoreAsAgent(actorOf(ctx), postId, restoreRevision, ctx.now);
      if (!Object.keys(changes).length) throw new BlogAgentError("Rien à modifier : donnez au moins un champ, ou restoreRevision.");
      return updateAsAgent(actorOf(ctx), postId, changes, ctx.now);
    }),
});

export const blogUnpublish = defineTool({
  name: "blog_unpublish",
  title: "Blog : retirer de la publication",
  description: "Retire un article en ligne ou programmé (il redevient brouillon, avec son historique ; rien n’est supprimé). Permission blog:unpublish. La suppression définitive reste réservée à Ben dans l’admin.",
  level: "write",
  input: z.object({ id }),
  run: ({ id: postId }, ctx) => guard(() => unpublishAsAgent(actorOf(ctx), postId, ctx.now)),
});

export const blogPerformanceTool = defineTool({
  name: "blog_performance",
  title: "Blog : performances des articles",
  description:
    "Ce que rapportent les articles en ligne (ou un seul, id) sur days jours : vues et visiteurs, clics vers l’appel à l’action, diagnostics commencés et terminés, prospects, inscriptions payées et chiffre d’affaires, en direct (clic sur l’article) et en assisté (prospect d’une autre origine qui avait lu l’article), plus impressions, clics, taux de clic, position et requêtes Google quand la Search Console est connectée (sinon available: false et la raison, jamais de zéros inventés). Permission analytics:read.",
  level: "read",
  input: z.object({ site, id: id.optional(), days: z.number().int().min(1).max(180).default(28) }),
  run: ({ site, id: postId, days }, ctx) =>
    guard(async () => {
      await requireScope(actorOf(ctx), "analytics:read", site);
      return blogPerformance(site, { id: postId, days, now: ctx.now });
    }),
});

export const seoOverviewTool = defineTool({
  name: "seo_overview",
  title: "SEO : état d’un site",
  description:
    "L’état SEO d’un site : pages publiques (sitemap), règles robots, articles en ligne et non, mots-clés visés et ceux qui se concurrencent, données Search Console (impressions, clics, taux de clic, position, requêtes ; sinon la raison de l’indisponibilité), mesures du service SEO d’EBOS pour ce blog (ebos : date du relevé, mots-clés suivis, positions par marché, opportunités ; state dit si elles sont prêtes, et une valeur null n’est pas mesurée : ne l’estimez pas), Bing (indisponible) et historique des changements du blog. Pour la relecture page par page (balises, canoniques, données structurées, liens cassés, pages orphelines, liens à ajouter) : seo_audit. Permission seo:read.",
  level: "read",
  input: z.object({ site }),
  run: ({ site }, ctx) =>
    guard(async () => {
      await requireScope(actorOf(ctx), "seo:read", site);
      return seoOverview(site, ctx.now);
    }),
});

export const seoAuditTool = defineTool({
  name: "seo_audit",
  title: "SEO : audit des pages",
  description:
    "Relit les pages du sitemap sur le site en ligne comme un moteur : statut, title, description, canonique, noindex, H1, données structurées, liens internes. Renvoie les problèmes (errors, warnings, recommendations), les articles orphelins, les liens internes à ajouter entre articles (opportunités) et la fiche de chaque page. Une à trois dizaines de secondes. Permission seo:read.",
  level: "read",
  input: z.object({ site, limit: z.number().int().min(1).max(120).default(60).describe("Nombre maximal de pages relues") }),
  run: ({ site, limit }, ctx) =>
    guard(async () => {
      await requireScope(actorOf(ctx), "seo:read", site);
      return seoAudit(site, { limit, now: ctx.now });
    }),
});

export const BLOG_TOOLS: readonly ToolDef[] = [blogGuide, blogPosts, blogCheck, blogDraft, blogImage, blogPublish, blogUpdate, blogUnpublish, blogPerformanceTool, seoOverviewTool, seoAuditTool];
