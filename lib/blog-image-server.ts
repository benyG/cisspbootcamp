import { put } from "@vercel/blob";

import { type BlogSite, isOnline } from "@/lib/blog";
import { BlogAgentError, requireScope } from "@/lib/blog-agent-server";
import { type Actor, recordRevision, refreshBlog } from "@/lib/blog-server";
import { siteInfo } from "@/lib/blog-site-server";
import { prisma } from "@/lib/db";
import { HEADLINE_MAX, defaultKeyword } from "@/lib/marketing/brand";
import { composeTemplate } from "@/lib/marketing/compose-templates";
import { pickTemplate, templateOf, zoneOf } from "@/lib/marketing/templates";
import { planImage } from "@/lib/marketing/image-look";
import { newSeed } from "@/lib/marketing/motion/style";
import { generateBrandPhoto } from "@/lib/media/image-generator";
import { splitHeadline } from "@/lib/marketing/headline";

/**
 * Every article has its image (Ben, 13/12/2026). An agent makes it itself:
 * the image generator chosen in the admin (MiniMax by default, or OpenAI)
 * draws the photograph inside the brand's rules, the application
 * lays the headline and the signature on it in the brand's colours, at the
 * size of a share card (1200 × 630). The file sits in private storage and is
 * served by /api/blog/image/<id> on the blog's own domain.
 */

export const COVER = { width: 1200, height: 630, aspectRatio: "16:9" } as const;

/** The public address of an article's cover; the version busts caches when it changes. */
export const coverUrl = (origin: string, id: number, version: number) => `${origin}/api/blog/image/${id}?v=${version}`;

export async function generateBlogCover(actor: Actor, id: number, input: { scene: string; alt: string; headline?: string; keyword?: string; template?: string }, now = new Date(), options: { admin?: boolean } = {}) {
  const post = await prisma.blogPost.findUnique({ where: { id } });
  if (!post) throw new BlogAgentError(`Aucun article n°${id}.`);
  const site = post.site as BlogSite;
  // Ben, from the admin, is not an agent: his permissions are not the agents' grants.
  if (!options.admin) await requireScope(actor, isOnline(post, now) || post.status === "scheduled" ? "blog:update_published" : "blog:write", site);
  // A colour instruction in the headline is never printed: it becomes the keyword (Ben, 19/12/2026).
  const split = splitHeadline(input.headline ?? post.title, input.keyword ?? "");
  const headline = split.headline;
  if (headline.length > HEADLINE_MAX) throw new BlogAgentError(`Titre de l’image trop long (${headline.length} caractères) : donnez headline, ${HEADLINE_MAX} caractères au plus.`);
  const keyword = split.keyword || defaultKeyword(headline);
  const kind = site === "ia" ? "ia" : "cert";

  // An agent's cover takes one of the brand's three templates at random; Ben picks his in the editor (13/12/2026).
  const seed = newSeed();
  const template = templateOf(kind, input.template) ?? pickTemplate(kind, seed);
  const photo = await generateBrandPhoto(input.scene, COVER.aspectRatio, kind, { ...planImage(seed), layout: zoneOf(template) });
  if (!photo.ok) throw new BlogAgentError(`Image non générée : ${photo.error}`);
  const png = await composeTemplate({ photo: photo.bytes, photoType: photo.type, width: COVER.width, height: COVER.height, kind, template, headline, keyword, label: "Blog" });
  const blob = await put(`blog-images/${site}-${post.id}.png`, Buffer.from(png), { access: "private", contentType: "image/png", addRandomSuffix: true });

  const { origin } = await siteInfo(site);
  const updated = await prisma.blogPost.update({
    where: { id: post.id },
    data: { imagePathname: blob.pathname, imageUrl: coverUrl(origin, post.id, now.getTime()), imageAlt: input.alt.trim() },
  });
  await recordRevision(updated, "update", actor);
  refreshBlog(site, updated.slug);
  return { id: updated.id, site, imageUrl: updated.imageUrl, imageAlt: updated.imageAlt, headline, keyword, template, size: `${COVER.width}×${COVER.height}`, ...(photo.notice ? { notice: photo.notice } : {}) };
}
