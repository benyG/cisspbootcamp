"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { auth } from "@/auth";
import { postSchema } from "@/lib/blog";
import { deleteBlogPost, saveBlogPost } from "@/lib/blog-server";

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
  const result = await saveBlogPost(parsed.data, { id: id.data, origin: "ben" });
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

