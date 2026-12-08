"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { auth } from "@/auth";
import { MOTION_FORMAT_KEYS } from "@/lib/marketing/motion/storyboard";
import { type AnimationView, animationVersions, createAnimation, deleteAnimation, generateShots, getAnimation, listAnimations, requestRender, updateAnimation } from "@/lib/marketing/motion/server";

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
  return getAnimation(id.parse(input.id), { sync: true });
}

/** « Les deux »: MiniMax clips for the scenes given (their described shot), put on the scenes at once. */
export async function generateSceneShots(input: { id: number; scenes: number[] }): Promise<{ ok: true; message: string; animation: AnimationView | null } | { ok: false; error: string }> {
  await requireAdmin();
  const parsed = z.object({ id, scenes: z.array(z.number().int().min(0).max(7)).min(1).max(3) }).safeParse(input);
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
