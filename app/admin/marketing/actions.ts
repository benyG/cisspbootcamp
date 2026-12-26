"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { auth } from "@/auth";
import { loadWriterSettings, saveWriterSettings } from "@/lib/ai/writer";
import { writerSettingsSchema } from "@/lib/ai/writer-settings";
import { loadImageGenerator, saveImageGenerator } from "@/lib/media/image-generator";
import { DEFAULT_OPENAI_IMAGE_MODEL, imageGeneratorSchema } from "@/lib/media/image-generator-settings";
import { prisma } from "@/lib/db";
import { MEDIA_KEYS } from "@/lib/marketing/attribution";
import { type ImageRow, type VideoRow, deletePostCore, generatePostVisual, refreshPostVideos, setPostMedia, setPostPublished, setTestThreshold, startPostVideo } from "@/lib/admin-ops/content";
import { MAX_IMAGE_BYTES } from "@/lib/linkedin";
import { publishPostNow, sendLeadEmail } from "@/lib/admin-ops/sensitive";
import { planPost, rewritePost, scheduleDay } from "@/lib/marketing/schedule";
import { draftLeadFollowup, generateStudioPosts, saveStudioPost, topicIdeas } from "@/lib/marketing/studio";

async function requireAdmin() {
  const session = await auth();
  if (!session?.user?.email) throw new Error("Non autorisé");
}

const id = z.coerce.number().int().positive();

export type { StudioVariant } from "@/lib/marketing/studio";

/** Claude or ChatGPT writes the Studio's texts (Ben, 30/11). */
export async function saveWriter(input: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  await requireAdmin();
  const parsed = writerSettingsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Choix invalide : vérifiez le nom du modèle." };
  const before = await loadWriterSettings();
  await saveWriterSettings(parsed.data);
  await prisma.actionLog.create({ data: { type: "ai_writer_changed", payload: { from: before.provider, to: parsed.data.provider, model: parsed.data.provider === "openai" ? parsed.data.openaiModel : parsed.data.claudeModel } } }).catch(() => undefined);
  revalidatePath("/admin/marketing");
  return { ok: true };
}

/** MiniMax or OpenAI draws the visuals' photographs; Ben types the OpenAI model himself (Ben, 19/12/2026). */
export async function saveImageGeneratorChoice(input: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  await requireAdmin();
  const parsed = imageGeneratorSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Choix invalide : vérifiez le nom du modèle (lettres, chiffres, point, tiret)." };
  const before = await loadImageGenerator();
  await saveImageGenerator(parsed.data);
  await prisma.actionLog.create({ data: { type: "image_generator_changed", payload: { from: before.provider, to: parsed.data.provider, model: parsed.data.provider === "openai" ? parsed.data.openaiModel || DEFAULT_OPENAI_IMAGE_MODEL : null } } }).catch(() => undefined);
  revalidatePath("/admin/marketing");
  return { ok: true };
}

/** Ten subject ideas (Ben, 29/09). */
export async function suggestTopicIdeas(input: { cohortId: number; withNews: boolean }) {
  await requireAdmin();
  return topicIdeas(input);
}

/** Three variants for a channel, a pillar, a format and a subject, each with its own tracked link. */
export async function generatePosts(input: Parameters<typeof generateStudioPosts>[0]) {
  await requireAdmin();
  return generateStudioPosts(input);
}

/** Keeps a variant (as Ben edited it) in the cohort's library. */
export async function savePost(input: Parameters<typeof saveStudioPost>[0]) {
  await requireAdmin();
  const result = await saveStudioPost(input);
  revalidatePath("/admin/marketing");
  return result;
}

/** Edit an unpublished library post, retaining its tracked link. */
export async function editLibraryPost(input: { postId: number; text: string }): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  await requireAdmin();
  const parsed = z.object({ postId: id, text: z.string().trim().min(10).max(6000) }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "Le texte doit contenir entre 10 et 6 000 caractères." };
  const { postId, text } = parsed.data;
  const post = await prisma.marketingPost.findUnique({ where: { id: postId }, select: { code: true, publishedAt: true, linkedinUrn: true } });
  if (!post) return { ok: false, error: "Publication introuvable." };
  if (post.publishedAt || post.linkedinUrn) return { ok: false, error: "Cette publication est déjà publiée." };
  if (!text.includes(post.code)) return { ok: false, error: `Conservez le lien suivi contenant « ${post.code} ».` };
  const result = await rewritePost(postId, text);
  revalidatePath("/admin/marketing");
  return result;
}

/** A personal follow-up for one consenting prospect. Nothing is sent here. */
export async function draftFollowupFor(input: Parameters<typeof draftLeadFollowup>[0]) {
  await requireAdmin();
  return draftLeadFollowup(input);
}

/** Back to the publications with what was not done, and why (a post EBOS already holds, for example). */
async function explain(postId: number, result: { ok: boolean; error?: string }): Promise<void> {
  if (result.ok) return;
  const post = await prisma.marketingPost.findUnique({ where: { id: postId }, select: { cohortId: true } });
  redirect(`/admin/marketing?onglet=publications${post?.cohortId ? `&cohorte=${post.cohortId}` : ""}&erreur=${encodeURIComponent(result.error ?? "Rien n’a changé.")}`);
}

export async function togglePublished(formData: FormData): Promise<void> {
  await requireAdmin();
  const postId = id.parse(formData.get("postId"));
  const result = await setPostPublished(postId);
  revalidatePath("/admin/marketing");
  await explain(postId, result);
}

/** « Publié avec »: what the post went out with. */
export async function savePostMedia(input: { postId: number; media: string | null }): Promise<void> {
  await requireAdmin();
  const parsed = z.object({ postId: id, media: z.enum(MEDIA_KEYS).nullable() }).safeParse(input);
  if (!parsed.success) return;
  await setPostMedia(parsed.data.postId, parsed.data.media);
  revalidatePath("/admin/marketing");
}

export async function deletePost(formData: FormData): Promise<void> {
  await requireAdmin();
  const postId = id.parse(formData.get("postId"));
  const result = await deletePostCore(postId).catch(() => ({ ok: true as const }));
  revalidatePath("/admin/marketing");
  await explain(postId, result);
}

/** Ben's score threshold for the "test réussi" and "test à consolider" segments. */
export async function saveTestThreshold(formData: FormData): Promise<void> {
  await requireAdmin();
  await setTestThreshold(formData.get("testThreshold"));
  revalidatePath("/admin/marketing");
}

/** Sends one follow-up e-mail Ben has read, with the unsubscribe link. */
export async function sendFollowupEmail(input: { leadId: number; subject: string; text: string }): Promise<{ ok: boolean; error?: string }> {
  await requireAdmin();
  const parsed = z.object({ leadId: id, subject: z.string().trim().min(3).max(160), text: z.string().trim().min(20).max(5000) }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "Objet et message requis." };
  const result = await sendLeadEmail(parsed.data.leadId, parsed.data.subject, parsed.data.text);
  revalidatePath("/admin/marketing");
  return result.ok ? { ok: true } : result;
}

/** WhatsApp leaves from Ben's phone: he marks it sent once he has. */
export async function markFollowupSent(input: { leadId: number }): Promise<void> {
  await requireAdmin();
  const leadId = id.parse(input.leadId);
  await prisma.actionLog.create({ data: { leadId, type: "marketing_followup_sent", channel: "whatsapp" } });
  revalidatePath("/admin/marketing");
}

/**
 * Publishes a kept LinkedIn post now (Ben, 03/10), with an optional image
 * (the visual made from the brief): through EBOS, or on Ben's profile when
 * this site is the backup. The post keeps its tracked link.
 */
export async function publishPostOnLinkedin(formData: FormData): Promise<{ ok: true; url: string; message: string } | { ok: false; error: string }> {
  await requireAdmin();
  const postId = id.safeParse(formData.get("postId"));
  if (!postId.success) return { ok: false, error: "Post introuvable." };
  const file = formData.get("image");
  const generated = id.safeParse(formData.get("imageId"));
  let image: Parameters<typeof publishPostNow>[1] = null;
  if (file instanceof File && file.size > 0) {
    if (!["image/jpeg", "image/png"].includes(file.type)) return { ok: false, error: "Image en JPG ou PNG seulement." };
    if (file.size > MAX_IMAGE_BYTES) return { ok: false, error: "Image trop lourde : 4 Mo au plus." };
    image = { upload: { bytes: new Uint8Array(await file.arrayBuffer()), type: file.type } };
  } else if (generated.success) image = { imageId: generated.data };
  const result = await publishPostNow(postId.data, image);
  revalidatePath("/admin/marketing");
  return result;
}

export type { ImageRow, VideoRow } from "@/lib/admin-ops/content";

/**
 * Starts one 6-second MiniMax clip for a TikTok post (Ben, 03/10),
 * optionally opening on one of the post's generated photographs.
 */
export async function generateVideo(input: { postId: number; prompt: string; imageId?: number | null }): Promise<{ ok: true; videos: VideoRow[] } | { ok: false; error: string }> {
  await requireAdmin();
  return startPostVideo(input);
}

/** Checks the pending clips of a post; the page calls it while a clip is being made. */
export async function refreshVideos(input: { postId: number }): Promise<VideoRow[]> {
  await requireAdmin();
  return refreshPostVideos(id.parse(input.postId));
}

/** One brand visual for a post (Ben, 03/10): see generatePostVisual. */
export async function generateVisual(input: { postId: number; scene: string; headline: string; keyword: string; template?: string }): Promise<{ ok: true; images: ImageRow[]; notice?: string } | { ok: false; error: string }> {
  await requireAdmin();
  const result = await generatePostVisual(input);
  if (result.ok) revalidatePath("/admin/marketing");
  return result;
}

/**
 * Lot 7: Ben validates a post by giving it a day (and an image). EBOS gets
 * it at once; with this site as the backup, the cron publishes it. Also
 * clears a previous failure.
 */
export async function schedulePost(formData: FormData): Promise<void> {
  await requireAdmin();
  const postId = id.parse(formData.get("postId"));
  const day = scheduleDay(String(formData.get("day") ?? ""), new Date());
  const imageId = id.safeParse(formData.get("imageId"));
  if (!day) return;
  const result = await planPost(postId, day, imageId.success ? imageId.data : null);
  revalidatePath("/admin/marketing");
  revalidatePath("/admin");
  await explain(postId, result);
}

export async function unschedulePost(formData: FormData): Promise<void> {
  await requireAdmin();
  const postId = id.parse(formData.get("postId"));
  const result = await planPost(postId, null).catch(() => ({ ok: true as const }));
  revalidatePath("/admin/marketing");
  await explain(postId, result);
}
