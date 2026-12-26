"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { auth } from "@/auth";
import { CAMERA_MOVES, type CameraMove, CHAPTER_MAX_SCENES, MOTION_FORMAT_KEYS } from "@/lib/marketing/motion/storyboard";
import type { SettingResult } from "@/components/admin/Setting";
import { DRAWING_MODELS } from "@/lib/marketing/motion/drawing";
import { loadDrawing, saveDrawing } from "@/lib/marketing/motion/drawing-server";
import { type AnimationView, addSceneImage, createFromRequest, updateResearch, animationVersions, auditAnimation, ensureVoice, createAnimation, deleteAnimation, produceFinalVideo, generateShots, getAnimation, listAnimations, proposeTreatments, produceFilm, redrawPlan, launchRender, rewriteFilm, tickVideo, stageTreatment, updateAnimation } from "@/lib/marketing/motion/server";
import type { StoredTreatment } from "@/lib/marketing/motion/staging";
import { parseNoteLines } from "@/lib/research/research";
import { planLongVideo, renderLongVideo, updateLongPlan, writeLongChapters } from "@/lib/marketing/motion/long-server";
import { produceVideo } from "@/lib/marketing/motion/autopilot";
import { saveRetention } from "@/lib/studio/media-retention-server";
import { editPublication } from "@/lib/studio/publication-server";

async function requireAdmin() {
  const session = await auth();
  if (!session?.user?.email) throw new Error("Non autorisé");
}

const id = z.coerce.number().int().positive();
const format = z.enum(MOTION_FORMAT_KEYS);

/** How long the studio's files stay once unused, and once published (applied by the daily pass). */
export async function saveRetentionAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const r = await saveRetention({ unusedDays: formData.get("unusedDays"), postedDays: formData.get("postedDays") });
  redirect(`/admin/marketing/animations?${r.ok ? `ok=${encodeURIComponent("Durées de conservation enregistrées.")}` : `erreur=${encodeURIComponent(r.error)}`}#conservation`);
}

/** Who draws the plans of the short and the long videos (Ben, 26/12): one of the two changes at a time, the next drawings follow. */
export async function saveDrawingAction(formData: FormData): Promise<SettingResult> {
  await requireAdmin();
  const next = z.object({ short: z.enum(DRAWING_MODELS), long: z.enum(DRAWING_MODELS) }).partial().safeParse(Object.fromEntries(formData));
  if (!next.success) return { ok: false, message: "Choix inconnu : rechargez la page." };
  await saveDrawing({ ...(await loadDrawing()), ...next.data });
  revalidatePath("/admin/marketing/animations");
  return { ok: true, message: "Enregistré" };
}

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
  return launchRender(id.parse(input.id));
}

export async function refreshAnimation(input: { id: number }): Promise<AnimationView | null> {
  await requireAdmin();
  const animationId = id.parse(input.id);
  // A final video mounts itself as soon as its clips are ready, page open or not.
  await tickVideo(animationId).catch(() => undefined);
  return getAnimation(animationId, { sync: true });
}

/** « Les deux »: MiniMax clips for the scenes given (their described shot), put on the scenes at once. */
export async function generateSceneShots(input: { id: number; scenes: number[] }): Promise<{ ok: true; message: string; animation: AnimationView | null } | { ok: false; error: string }> {
  await requireAdmin();
  const parsed = z.object({ id, scenes: z.array(z.number().int().min(0).max(CHAPTER_MAX_SCENES - 1)).min(1).max(3) }).safeParse(input);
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

/** Gives a plan a still picture (piste 6): generated by MiniMax with the charter, or from a free bank with its licence. */
export async function addSceneImageAction(formData: FormData): Promise<void> {
  const session = await auth();
  if (!session?.user?.email) throw new Error("Non autorisé");
  const id = Number(formData.get("id"));
  const plan = Number(formData.get("plan")) - 1;
  const source = formData.get("source") === "minimax" ? "minimax" : "free";
  const text = String(formData.get("text") ?? "").trim().slice(0, 600);
  const moveRaw = String(formData.get("move") ?? "");
  const move = (CAMERA_MOVES as readonly string[]).includes(moveRaw) ? (moveRaw as CameraMove) : undefined;
  const r = await addSceneImage(id, plan, source === "minimax" ? { source, prompt: text } : { source, query: text }, { move, cast: formData.get("cast") === "yes", veil: formData.get("veil") === "light" ? "light" : undefined });
  revalidatePath(`/admin/marketing/animations/${id}`);
  redirect(`/admin/marketing/animations/${id}?${r.ok ? "ok" : "erreur"}=${encodeURIComponent(r.ok ? `Image ajoutée au plan ${plan + 1}.` : r.error)}`);
}

/** A video from a simple request (piste 9): research first, then the script; Ben lands on the new video. */
export async function createFromRequestAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const num = (k: string) => (formData.get(k) ? Number(formData.get(k)) : undefined);
  const fmt = format.safeParse(String(formData.get("format") ?? "vertical"));
  const orientation = String(formData.get("orientation") ?? "light");
  const link = String(formData.get("link") ?? "").trim();
  const r = await createFromRequest({
    request: String(formData.get("request") ?? ""),
    link: link || undefined,
    topicId: num("topicId"),
    brand: String(formData.get("brand") ?? "") || undefined,
    cohortId: num("cohortId"),
    format: fmt.success ? fmt.data : "vertical",
    seconds: num("seconds"),
    orientation: orientation === "none" || orientation === "strong" ? orientation : "light",
    // The filmed plans are written in the story; none is ordered before the production.
    footage: formData.get("footage") === "yes",
    producing: true,
    createdBy: "admin",
  });
  if (!r.ok) redirect(`/admin/marketing/animations?erreur=${encodeURIComponent(r.error)}`);
  redirect(`/admin/marketing/animations/${r.animation.id}?ok=${encodeURIComponent(`${r.research.notes.length} notes sourcées, récit écrit.${r.warning ? ` ${r.warning}` : ""} Relisez-le avant de lancer la production.`)}`);
}

/** Ben's corrected notes; with « Réécrire », the script is written again from them. */
export async function updateResearchAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = Number(formData.get("id"));
  const parsed = parseNoteLines(String(formData.get("notes") ?? ""));
  if (!parsed.ok) redirect(`/admin/marketing/animations/${id}?erreur=${encodeURIComponent(parsed.problems.slice(0, 3).join(" "))}`);
  const r = await updateResearch(id, parsed.notes, { rewrite: formData.get("rewrite") === "yes" });
  revalidatePath(`/admin/marketing/animations/${id}`);
  redirect(`/admin/marketing/animations/${id}?${r.ok ? "ok" : "erreur"}=${encodeURIComponent(r.ok ? (r.animation ? "Notes enregistrées, scénario réécrit." : "Notes enregistrées.") : r.error)}`);
}

/* Long videos (piste 10). */

export async function planLongAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const num = (k: string) => (formData.get(k) ? Number(formData.get(k)) : undefined);
  const orientation = String(formData.get("orientation") ?? "light");
  const link = String(formData.get("link") ?? "").trim();
  const r = await planLongVideo({
    request: String(formData.get("request") ?? ""),
    link: link || undefined,
    topicId: num("topicId"),
    brand: String(formData.get("brand") ?? "") || undefined,
    cohortId: num("cohortId"),
    minutes: num("minutes") ?? 8,
    orientation: orientation === "none" || orientation === "strong" ? orientation : "light",
    clips: num("clips") ?? 0,
    createdBy: "admin",
  });
  if (!r.ok) redirect(`/admin/marketing/animations?erreur=${encodeURIComponent(r.error)}`);
  redirect(`/admin/marketing/longues/${r.video.id}?ok=${encodeURIComponent("Recherche faite et plan des chapitres écrit. Relisez-le, puis écrivez les chapitres.")}`);
}

export async function longStepAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = Number(formData.get("id"));
  const step = String(formData.get("step") ?? "");
  let r: { ok: true; message?: string } | { ok: false; error: string };
  if (step === "plan") {
    const chapters = String(formData.get("chapters") ?? "").split(/\r?\n/).map((l) => l.split("|").map((p) => p.trim())).filter((p) => p.length >= 3 && p[0]).map(([title, seconds, ...summary]) => ({ title: title!, seconds: Number(seconds), summary: summary.join(" | ") }));
    r = await updateLongPlan(id, chapters);
  } else if (step === "write") r = await writeLongChapters(id);
  else r = await renderLongVideo(id, { acceptCost: true, by: "admin" });
  revalidatePath(`/admin/marketing/longues/${id}`);
  redirect(`/admin/marketing/longues/${id}?${r.ok ? "ok" : "erreur"}=${encodeURIComponent(r.ok ? ("message" in r && r.message ? r.message : "Fait.") : r.error)}`);
}

/** « Tout seul jusqu'à la validation » (piste 13): one instruction, the whole chain; Ben's validation request follows the render. */
export async function produceAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const num = (k: string) => (formData.get(k) ? Number(formData.get(k)) : undefined);
  const fmt = format.safeParse(String(formData.get("format") ?? "vertical"));
  const orientation = String(formData.get("orientation") ?? "light");
  const link = String(formData.get("link") ?? "").trim();
  const r = await produceVideo({
    request: String(formData.get("request") ?? ""),
    link: link || undefined,
    topicId: num("topicId"),
    brand: String(formData.get("brand") ?? "") || undefined,
    cohortId: num("cohortId"),
    format: fmt.success ? fmt.data : "vertical",
    seconds: num("seconds"),
    orientation: orientation === "none" || orientation === "strong" ? orientation : "light",
    footage: formData.get("footage") === "yes",
    by: "admin",
  });
  if (!r.ok) redirect(`/admin/marketing/animations?erreur=${encodeURIComponent(r.error)}`);
  redirect(`/admin/marketing/animations/${r.animation.id}?ok=${encodeURIComponent(r.steps.join(" "))}`);
}

const back = (id: number, r: { ok: true; message: string } | { ok: false; error: string }): never => {
  revalidatePath(`/admin/marketing/animations/${id}`);
  redirect(`/admin/marketing/animations/${id}?${r.ok ? "ok" : "erreur"}=${encodeURIComponent(r.ok ? r.message : r.error)}`);
};

/** A written video made up to its MP4: voice, useful filmed plans, drawings, render. */
export async function produceFilmAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const animationId = id.parse(formData.get("id"));
  back(animationId, await produceFilm(animationId));
}

/** « Dites ce qui ne va pas » : Claude takes the whole story again (plan empty), or draws one plan again. */
export async function correctFilmAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const animationId = id.parse(formData.get("id"));
  const wish = String(formData.get("wish") ?? "").trim().slice(0, 1000);
  const plan = Number(formData.get("plan") ?? 0);
  if (Number.isInteger(plan) && plan > 0) {
    const r = await redrawPlan(animationId, plan - 1, wish);
    return back(animationId, r.ok ? { ok: true, message: `Plan ${plan} redessiné. Regardez l'aperçu, puis relancez la production.` } : r);
  }
  const r = await rewriteFilm(animationId, wish);
  return back(animationId, r.ok ? { ok: true, message: "Récit réécrit et relu par un regard neuf. Rien n'est commandé tant que vous ne lancez pas la production." } : r);
}

/** Ben corrects a publication's texts before he validates it in Demandes. */
/** Ben declares a video made for another brand to the EBOS SPG: that brand's product publishes it (nothing is published here). */
export async function declareSpgAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = Number(formData.get("id"));
  const long = formData.get("kind") === "long";
  if (!Number.isInteger(id) || id <= 0) redirect("/admin/marketing?erreur=" + encodeURIComponent("Vidéo inconnue."));
  const { declareVideoToSpg } = await import("@/lib/studio/publish-server");
  const r = await declareVideoToSpg(long ? { longVideoId: id } : { animationId: id });
  const page = long ? `/admin/marketing/longues/${id}` : `/admin/marketing/animations/${id}`;
  revalidatePath(page);
  redirect(`${page}?${r.ok ? "ok" : "erreur"}=${encodeURIComponent(r.ok ? r.message : r.error)}`);
}

export async function editPublicationAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = Number(formData.get("id"));
  const r = await editPublication({ animationId: id }, { youtubeTitle: String(formData.get("youtubeTitle") ?? ""), youtube: String(formData.get("youtube") ?? ""), instagram: String(formData.get("instagram") ?? ""), tiktok: String(formData.get("tiktok") ?? "") });
  revalidatePath(`/admin/marketing/animations/${id}`);
  redirect(`/admin/marketing/animations/${id}?${r.ok ? "ok" : "erreur"}=${encodeURIComponent(r.ok ? "Textes de publication enregistrés." : r.error)}`);
}
