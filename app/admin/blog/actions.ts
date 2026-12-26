"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { auth } from "@/auth";
import { postSchema } from "@/lib/blog";
import { BlogAgentError } from "@/lib/blog-agent-server";
import { generateBlogCover } from "@/lib/blog-image-server";
import { BEN, deleteBlogPost, saveBlogPost } from "@/lib/blog-server";
import { createAnimation } from "@/lib/marketing/motion/server";
import { MOTION_FORMAT_KEYS } from "@/lib/marketing/motion/storyboard";

async function requireAdmin() {
  const session = await auth();
  if (!session?.user?.email) throw new Error("Non autorisé");
}

export type EditorState = { error: string | null; values: Record<string, string> };

const FIELDS = ["site", "title", "slug", "description", "question", "keyword", "body", "imageUrl", "imageAlt", "status", "publishDay"] as const;

/** Every page an article touches: its own, its blog, the sitemaps, the calendar. */
function refresh(site: "cissp" | "ia", slug?: string) {
  revalidatePath("/admin/blog");
  revalidatePath("/admin/marketing/calendrier");
  const base = site === "ia" ? "/ia/blog" : "/blog";
  revalidatePath(base);
  if (slug) revalidatePath(`${base}/${slug}`);
  revalidatePath(site === "ia" ? "/api/ia/sitemap" : "/sitemap.xml");
}

export async function saveArticle(_prev: EditorState, formData: FormData): Promise<EditorState> {
  await requireAdmin();
  const values = Object.fromEntries(FIELDS.map((f) => [f, String(formData.get(f) ?? "")]));
  const id = z.coerce.number().int().positive().optional().safeParse(formData.get("id") || undefined);
  const parsed = postSchema.safeParse(values);
  if (!parsed.success || !id.success) return { error: parsed.error?.issues[0]?.message ?? "Formulaire incomplet.", values };
  const result = await saveBlogPost(parsed.data, { id: id.data });
  if (!result.ok) return { error: result.error, values };
  refresh(result.post.site as "cissp" | "ia", result.post.slug);
  redirect(`/admin/blog/${result.post.id}?ok=1`);
}

export async function removeArticle(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = z.coerce.number().int().positive().safeParse(formData.get("id"));
  const site = formData.get("site") === "ia" ? "ia" : "cissp";
  if (!id.success) return;
  await deleteBlogPost(id.data);
  refresh(site);
  redirect("/admin/blog");
}


/** « Générer l’image » in the editor (Ben, 13/12/2026): the same cover an agent makes with blog_image. */
export async function generateCoverAction(formData: FormData) {
  await requireAdmin();
  const parsed = z.object({ id: z.coerce.number().int().positive(), scene: z.string().trim().min(15, "Décrivez la scène en une ou deux phrases.").max(650), alt: z.string().trim().min(10, "Texte alternatif : 10 caractères au moins.").max(200), headline: z.string().trim().max(70).optional().transform((v) => v || undefined), template: z.string().max(16).optional().transform((v) => v || undefined) }).safeParse(Object.fromEntries(formData));
  const id = Number(formData.get("id")) || 0;
  if (!parsed.success) redirect(`/admin/blog/${id}?image=${encodeURIComponent(parsed.error.issues[0]?.message ?? "Formulaire incomplet.")}`);
  try {
    const out = await generateBlogCover(BEN, parsed.data.id, parsed.data, new Date(), { admin: true });
    refresh(out.site, undefined);
  } catch (e) {
    redirect(`/admin/blog/${id}?image=${encodeURIComponent(e instanceof BlogAgentError ? e.message : "La génération a échoué : réessayez.")}`);
  }
  redirect(`/admin/blog/${id}?ok=1`);
}

/**
 * « Créer le short » (rapport studio vidéo, piste 4) : the short that tells
 * this article, written from it, its call to action leading to it. It opens
 * as a draft in the studio; nothing is rendered or published here. Plans
 * filmed by MiniMax only when asked (they are billed).
 */
export async function createShortAction(formData: FormData) {
  await requireAdmin();
  const parsed = z.object({ id: z.coerce.number().int().positive(), format: z.enum(MOTION_FORMAT_KEYS).catch("vertical"), footage: z.literal("on").optional(), brief: z.string().trim().max(1200).optional() }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/admin/blog");
  const r = await createAnimation({ blogPostId: parsed.data.id, format: parsed.data.format, footage: parsed.data.footage === "on", brief: parsed.data.brief || undefined, createdBy: "admin" });
  if (!r.ok) redirect(`/admin/blog/${parsed.data.id}?short=${encodeURIComponent(r.error)}`);
  redirect(`/admin/marketing/animations/${r.animation.id}?ok=${encodeURIComponent("Récit écrit par Claude. Relisez-le, puis cliquez sur « Produire la vidéo » : Claude dessine alors les plans.")}`);
}
