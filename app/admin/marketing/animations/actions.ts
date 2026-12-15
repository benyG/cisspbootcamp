"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { auth } from "@/auth";
import { MAX_SCENES, MOTION_FORMAT_KEYS } from "@/lib/marketing/motion/storyboard";
import { type AnimationView, advanceFinalVideo, animationVersions, auditAnimation, ensureVoice, createAnimation, deleteAnimation, produceFinalVideo, generateShots, getAnimation, listAnimations, proposeTreatments, requestRender, stageTreatment, updateAnimation } from "@/lib/marketing/motion/server";
import type { StoredTreatment } from "@/lib/marketing/motion/staging";

async function requireAdmin() {
  const session = await auth();
  if (!session?.user?.email) throw new Error("Non autorisé");
}

const id = z.coerce.number().int().positive();
const format = z.enum(MOTION_FORMAT_KEYS);

/** Claude writes the storyboard of a post's animation; it opens as a draft. */
export async function createPostAnimation(input: { postId: number; format?: string; brief?: string; footage?: boolean }): Promise<{ ok: true; id: number } | { ok: false; error: string }> {
  await requireAdmin();
  const parsed = z.object({ postId: id, format: format.optional(), brief: z.string().trim().max(1200).optional(), footage: z.boolean().optional() }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "Demande invalide." };
  const r = await createAnimation({ ...parsed.data, createdBy: "admin" });
  if (!r.ok) return r;
  revalidatePath("/admin/marketing");
  return { ok: true, id: r.animation.id };
}

/** « Produire la vidéo finale »: storyboard, clips, voice and render in one click. */
export async function produceFinalPostVideo(input: { postId: number; format?: string; brief?: string }): Promise<{ ok: true; id: number } | { ok: false; error: string }> {
  await requireAdmin();
  const parsed = z.object({ postId: id, format: format.optional(), brief: z.string().trim().max(1200).optional() }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "Demande invalide." };
  const r = await produceFinalVideo({ ...parsed.data, createdBy: "admin" });
  if (!r.ok) return r;
  revalidatePath("/admin/marketing");
  return { ok: true, id: r.animation.id };
}

/** « Audit et correction »: ChatGPT judges the editor's words and proposes corrected ones; nothing is saved. */
export async function auditAnimationAction(input: { id: number; storyboard: unknown; stills?: unknown }) {
  await requireAdmin();
  return auditAnimation(id.parse(input.id), input.storyboard, input.stills);
}

/** The voice-over, read again now (when the automatic reading failed). */
export async function voiceAnimation(input: { id: number }): Promise<{ ok: true; animation: AnimationView | null } | { ok: false; error: string }> {
  await requireAdmin();
  const animationId = id.parse(input.id);
  const r = await ensureVoice(animationId);
  if (r.state === "failed") return { ok: false, error: `Voix off non produite : ${r.error ?? "réessayez"}` };
  return { ok: true, animation: await getAnimation(animationId) };
}

export async function saveAnimation(input: { id: number; title: string; format: string; storyboard: unknown }): Promise<{ ok: true; animation: AnimationView } | { ok: false; error: string }> {
  await requireAdmin();
  const parsed = z.object({ id, title: z.string().trim().min(1).max(120), format }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "Titre ou format invalide." };
  return updateAnimation(parsed.data.id, { title: parsed.data.title, format: parsed.data.format, storyboard: input.storyboard });
}

/** The headless render (GitHub workflow), for when Ben does not want to wait on the page. */
export async function renderAnimation(input: { id: number }): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  await requireAdmin();
  return requestRender(id.parse(input.id));
}

export async function refreshAnimation(input: { id: number }): Promise<AnimationView | null> {
  await requireAdmin();
  const animationId = id.parse(input.id);
  // A final video mounts itself as soon as its clips are ready, page open or not.
  await advanceFinalVideo(animationId).catch(() => undefined);
  return getAnimation(animationId, { sync: true });
}

/** « Les deux »: MiniMax clips for the scenes given (their described shot), put on the scenes at once. */
export async function generateSceneShots(input: { id: number; scenes: number[] }): Promise<{ ok: true; message: string; animation: AnimationView | null } | { ok: false; error: string }> {
  await requireAdmin();
  const parsed = z.object({ id, scenes: z.array(z.number().int().min(0).max(MAX_SCENES - 1)).min(1).max(3) }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "Demande invalide." };
  const r = await generateShots(parsed.data.id, parsed.data.scenes);
  if (!r.ok) return r;
  return { ok: true, message: r.message, animation: await getAnimation(parsed.data.id) };
}

export async function removeAnimation(formData: FormData): Promise<void> {
  await requireAdmin();
  const animationId = id.parse(formData.get("id"));
  await deleteAnimation(animationId);
  revalidatePath("/admin/marketing");
  redirect("/admin/marketing");
}

export async function postAnimations(input: { postId: number }): Promise<AnimationView[]> {
  await requireAdmin();
  return listAnimations({ postId: id.parse(input.postId) });
}

/** « 3 versions »: two copies with the same words and other styles. */
export async function makeAnimationVersions(input: { id: number }): Promise<{ ok: true; ids: number[] } | { ok: false; error: string }> {
  await requireAdmin();
  const r = await animationVersions(id.parse(input.id), 2);
  if (!r.ok) return r;
  revalidatePath("/admin/marketing");
  return { ok: true, ids: r.animations.map((a) => a.id) };
}

/** The Studio's staging: 1 to 3 treatments of a post, kept on the post (one AI call, nothing published). */
export async function proposePostTreatments(input: { postId: number; count?: number; brief?: string }): Promise<{ ok: true; treatments: StoredTreatment[] } | { ok: false; error: string }> {
  await requireAdmin();
  const parsed = z.object({ postId: id, count: z.number().int().min(1).max(3).optional(), brief: z.string().trim().max(1200).optional() }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "Demande invalide." };
  const r = await proposeTreatments(parsed.data);
  if (!r.ok) return r;
  revalidatePath("/admin/marketing");
  return { ok: true, treatments: r.treatments };
}

/** « Monter ce découpage »: the chosen treatment becomes an animation draft as written. */
export async function mountTreatment(input: { postId: number; index: number; format?: string }): Promise<{ ok: true; id: number } | { ok: false; error: string }> {
  await requireAdmin();
  const parsed = z.object({ postId: id, index: z.number().int().min(0).max(2), format: format.optional() }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "Demande invalide." };
  const r = await stageTreatment({ ...parsed.data, createdBy: "admin" });
  if (!r.ok) return r;
  revalidatePath("/admin/marketing");
  return { ok: true, id: r.animation.id };
}
