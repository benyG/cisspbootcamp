import { createHash } from "node:crypto";

import { del, put } from "@vercel/blob";
import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";

import { prisma } from "@/lib/db";
import { CANVAS, HEADLINE_MAX, defaultKeyword } from "@/lib/marketing/brand";
import { composeTemplate } from "@/lib/marketing/compose-templates";
import { pickTemplate, templateOf, zoneOf } from "@/lib/marketing/templates";
import { MEDIA, type Media } from "@/lib/marketing/attribution";
import { planImage } from "@/lib/marketing/image-look";
import { newSeed } from "@/lib/marketing/motion/style";
import { type EditorialLine, loadEditorial, resetEditorial, saveEditorial } from "@/lib/marketing/editorial";
import { type MarketingKind, marketingKind } from "@/lib/marketing/plan";
import { saveMarketingSettings } from "@/lib/marketing/settings";
import { generateBrandPhoto } from "@/lib/media/image-generator";
import { splitHeadline } from "@/lib/marketing/headline";
import { readBytes, startVideo, syncVideo } from "@/lib/minimax";
import { SITE_CACHE_TAG, SITE_DEFAULTS, type SiteSectionKey, type SiteSettings, saveSiteSection, siteSettingsSchema } from "@/lib/site-settings";

import { changePost } from "@/lib/marketing/schedule";

import type { OpResult } from "./leads";

/**
 * Marketing and site content, once, for the admin buttons and the MCP plug
 * (docs/MCP.md): posts, generated media, the editorial line, the landing
 * copy, message templates and participant documents. No session check here:
 * the callers own that.
 */

// --- Posts -------------------------------------------------------------------

/** "Marquer publié": Ben published the post himself. `published` omitted flips it, as the admin button does. */
export async function setPostPublished(postId: number, published?: boolean, now = new Date(), media?: Media | null): Promise<OpResult> {
  const post = await prisma.marketingPost.findUnique({ where: { id: postId }, select: { publishedAt: true, spgMissionId: true } });
  if (!post) return { ok: false, error: `Aucun post n°${postId}.` };
  const next = published ?? !post.publishedAt;
  // Published by hand: EBOS must not publish it as well.
  if (next && !post.publishedAt && post.spgMissionId) {
    const withdrawn = await changePost(postId);
    if (!withdrawn.ok) return withdrawn;
  }
  await prisma.marketingPost.update({ where: { id: postId }, data: { publishedAt: next ? post.publishedAt ?? now : null, ...(media !== undefined ? { media } : {}) } });
  return { ok: true, message: next ? "Post marqué publié." : "Post remis en non publié." };
}

/** « Publié avec » (Ben, 07/12): what the post went out with, so the results say which support brings prospects. */
export async function setPostMedia(postId: number, media: Media | null): Promise<OpResult> {
  const post = await prisma.marketingPost.findUnique({ where: { id: postId }, select: { id: true } });
  if (!post) return { ok: false, error: `Aucun post n°${postId}.` };
  await prisma.marketingPost.update({ where: { id: postId }, data: { media } });
  return { ok: true, message: media ? `Support enregistré : ${MEDIA[media]}.` : "Support effacé." };
}

export async function deletePostCore(postId: number): Promise<OpResult> {
  const post = await prisma.marketingPost.findUnique({ where: { id: postId }, select: { id: true, publishedAt: true, linkedinUrn: true, spgMissionId: true } });
  if (!post) return { ok: false, error: `Aucun post n°${postId}.` };
  // Deleted here, it must not go out from EBOS.
  if (post.spgMissionId && !post.publishedAt && !post.linkedinUrn) {
    const withdrawn = await changePost(postId);
    if (!withdrawn.ok) return withdrawn;
  }
  await prisma.marketingPost.delete({ where: { id: postId } });
  return { ok: true, message: `Post n°${postId} supprimé, avec ses visuels et clips.` };
}

export const testThresholdSchema = z.coerce.number().int().min(20).max(100);

/** Ben's score threshold for the "test réussi" and "test à consolider" segments. */
export async function setTestThreshold(value: unknown): Promise<OpResult> {
  const parsed = testThresholdSchema.safeParse(value);
  if (!parsed.success) return { ok: false, error: "Seuil entre 20 et 100 %." };
  await saveMarketingSettings({ testThreshold: parsed.data });
  return { ok: true, message: `Seuil du test réussi : ${parsed.data} %.` };
}

// --- Generated media (MiniMax, billed) ------------------------------------------

/** expiry: when the file goes, or why it stays (lib/studio/media-retention-server.ts). */
export type ImageRow = { id: number; headline: string; createdAt: string; expiry?: string | null };
export type VideoRow = { id: number; status: string; error: string | null; prompt: string; ready: boolean; createdAt: string; expiry?: string | null };

export async function postImages(postId: number): Promise<ImageRow[]> {
  const rows = await prisma.marketingImage.findMany({ where: { postId }, orderBy: { createdAt: "desc" }, take: 12 });
  return rows.map((i) => ({ id: i.id, headline: i.headline, createdAt: i.createdAt.toISOString() }));
}

export async function postVideos(postId: number): Promise<VideoRow[]> {
  const rows = await prisma.marketingVideo.findMany({ where: { postId }, orderBy: { createdAt: "desc" }, take: 12 });
  return rows.map((v) => ({ id: v.id, status: v.status, error: v.error, prompt: v.prompt, ready: Boolean(v.blobPathname), createdAt: v.createdAt.toISOString() }));
}

export const visualSchema = z.object({
  postId: z.coerce.number().int().positive(),
  scene: z.string().trim().min(15, "Décrivez la scène en une ou deux phrases.").max(650, "Scène trop longue : 650 caractères au plus."),
  headline: z.string().trim().max(HEADLINE_MAX, `Titre trop long : ${HEADLINE_MAX} caractères au plus.`),
  keyword: z.string().trim().max(60),
  /** One of the brand's templates (Ben in the Studio); absent: drawn at random (agents, Ben 13/12/2026). */
  template: z.string().max(16).optional(),
});

/**
 * One brand visual for a post (Ben, 03/10): the image generator chosen in
 * the admin (MiniMax by default, or OpenAI) draws the photograph from the
 * scene, inside the brand's photography rules and without any text; the app
 * adds the headline, the green keyword and the signature with the site's
 * fonts and colours, at the channel's size. A colour instruction written
 * into the headline (« … — « arbitrage » en vert. ») is taken out and becomes
 * the keyword: it is never printed (Ben, 19/12/2026). Both files go to
 * private storage.
 */
export async function generatePostVisual(input: z.input<typeof visualSchema>): Promise<{ ok: true; images: ImageRow[]; notice?: string } | { ok: false; error: string }> {
  const parsed = visualSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Demande invalide." };
  const { headline, keyword } = splitHeadline(parsed.data.headline, parsed.data.keyword);
  const post = await prisma.marketingPost.findUnique({ where: { id: parsed.data.postId }, select: { id: true, channel: true, cohort: { select: { program: true } } } });
  if (!post) return { ok: false, error: "Post introuvable." };
  const channel = (post.channel in CANVAS ? post.channel : "linkedin") as keyof typeof CANVAS;
  const kind = marketingKind(post.cohort?.program ?? "cissp");
  // Each visual draws its own look: where the headline sits, the framing and the light (Ben, 05/12).
  const seed = newSeed();
  const template = templateOf(kind, parsed.data.template) ?? pickTemplate(kind, seed);
  const look = { ...planImage(seed), layout: zoneOf(template) };
  const photo = await generateBrandPhoto(parsed.data.scene, CANVAS[channel].aspectRatio, kind, look);
  if (!photo.ok) return photo;
  try {
    const visual = await composeTemplate({ photo: photo.bytes, photoType: photo.type, width: CANVAS[channel].width, height: CANVAS[channel].height, kind, template, headline, keyword: keyword || defaultKeyword(headline) });
    const ext = photo.type === "image/png" ? "png" : "jpg";
    const [raw, final] = await Promise.all([
      put(`marketing-images/post-${post.id}-photo.${ext}`, Buffer.from(photo.bytes), { access: "private", contentType: photo.type, addRandomSuffix: true }),
      put(`marketing-images/post-${post.id}-visuel.png`, Buffer.from(visual), { access: "private", contentType: "image/png", addRandomSuffix: true }),
    ]);
    await prisma.marketingImage.create({
      data: { postId: post.id, scene: parsed.data.scene, headline, keyword, model: photo.model, photoPathname: raw.pathname, imagePathname: final.pathname },
    });
  } catch (error) {
    console.error("[marketing] visuel", error);
    return { ok: false, error: "La photo est faite, mais la mise en page ou l'enregistrement a échoué : réessayez." };
  }
  return { ok: true, images: await postImages(post.id), ...(photo.notice ? { notice: photo.notice } : {}) };
}

export const videoSchema = z.object({ postId: z.coerce.number().int().positive(), prompt: z.string().trim().min(20, "Prompt trop court.").max(1200), imageId: z.coerce.number().int().positive().nullish() });

/**
 * Starts one 6-second MiniMax clip for a TikTok post (Ben, 03/10),
 * optionally opening on one of the post's generated photographs.
 */
export async function startPostVideo(input: z.input<typeof videoSchema>): Promise<{ ok: true; videos: VideoRow[] } | { ok: false; error: string }> {
  const parsed = videoSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Prompt invalide." };
  const post = await prisma.marketingPost.findUnique({ where: { id: parsed.data.postId }, select: { id: true, cohort: { select: { program: true } } } });
  if (!post) return { ok: false, error: "Post introuvable." };
  let firstFrame: { bytes: Uint8Array; type: string } | null = null;
  if (parsed.data.imageId) {
    const image = await prisma.marketingImage.findFirst({ where: { id: parsed.data.imageId, postId: post.id } });
    const bytes = image ? await readBytes(image.photoPathname) : null;
    if (!bytes) return { ok: false, error: "Image de départ introuvable." };
    firstFrame = { bytes, type: bytes[0] === 0x89 ? "image/png" : "image/jpeg" };
  }
  const started = await startVideo({ postId: post.id }, parsed.data.prompt, firstFrame, marketingKind(post.cohort?.program ?? "cissp"));
  if (!started.ok) return started;
  return { ok: true, videos: await postVideos(post.id) };
}

/** Checks the pending clips of a post with MiniMax, then lists them. */
export async function refreshPostVideos(postId: number): Promise<VideoRow[]> {
  const pending = await prisma.marketingVideo.findMany({ where: { postId, status: { in: ["queued", "processing"] } }, select: { id: true } });
  for (const v of pending) await syncVideo(v.id);
  return postVideos(postId);
}

// --- Editorial line, restorable --------------------------------------------------

const previousKey = (kind: MarketingKind) => `editorial-line-previous:${kind}`;
type EditorialBackup = { before: EditorialLine | null; after: EditorialLine | null };

async function storedEditorial(kind: MarketingKind): Promise<EditorialLine | null> {
  const row = await prisma.siteSetting.findUnique({ where: { key: `editorial-line:${kind}` } });
  return row ? await loadEditorial(kind) : null;
}

async function keepBackup(kind: MarketingKind, backup: EditorialBackup) {
  const value = JSON.parse(JSON.stringify(backup)) as object;
  await prisma.siteSetting.upsert({ where: { key: previousKey(kind) }, create: { key: previousKey(kind), value }, update: { value } });
}

/**
 * Saves the line through the admin's own validation, keeping the value it
 * replaces so restoreEditorialLine can put it back (MCP: write level only
 * because it can be undone).
 */
export async function saveEditorialLineWithBackup(kind: MarketingKind, value: unknown): Promise<OpResult> {
  const before = await storedEditorial(kind);
  const result = await saveEditorial(kind, value);
  if (!result.ok) return result;
  await keepBackup(kind, { before, after: await loadEditorial(kind) });
  return { ok: true, message: "Ligne éditoriale enregistrée. L'ancienne version est gardée (restore_previous la remet)." };
}

export async function resetEditorialLineWithBackup(kind: MarketingKind): Promise<OpResult> {
  const before = await storedEditorial(kind);
  await resetEditorial(kind);
  await keepBackup(kind, { before, after: null });
  return { ok: true, message: "Ligne éditoriale remise aux valeurs par défaut. L'ancienne version est gardée (restore_previous la remet)." };
}

/** Puts back the line replaced by the last MCP change, unless Ben changed it since. */
export async function restoreEditorialLine(kind: MarketingKind): Promise<OpResult> {
  const row = await prisma.siteSetting.findUnique({ where: { key: previousKey(kind) } });
  if (!row) return { ok: false, error: "Aucune version précédente gardée pour ce public." };
  const backup = row.value as EditorialBackup;
  const current = await storedEditorial(kind);
  if (JSON.stringify(current) !== JSON.stringify(backup.after)) return { ok: false, error: "La ligne éditoriale a changé depuis (dans l'admin ?) : rien n'a été remis. Modifiez-la avec save." };
  if (backup.before) {
    const saved = await saveEditorial(kind, backup.before);
    if (!saved.ok) return saved;
  } else await resetEditorial(kind);
  await prisma.siteSetting.delete({ where: { key: previousKey(kind) } });
  return { ok: true, message: "Version précédente de la ligne éditoriale remise." };
}

// --- Landing copy (public at once) ----------------------------------------------

export const SITE_SECTIONS = Object.keys(SITE_DEFAULTS) as [SiteSectionKey, ...SiteSectionKey[]];
/** The copy sections "Tout remettre" resets; contact, video and company are kept. */
export const COPY_SECTIONS = ["hero", "proof", "method", "coach", "offer", "faq"] as const satisfies readonly SiteSectionKey[];

/** A section as the landing shows it now, read past the cache (default when unset or invalid). */
export async function currentSiteSection<K extends SiteSectionKey>(key: K): Promise<SiteSettings[K]> {
  const row = await prisma.siteSetting.findUnique({ where: { key } });
  const parsed = siteSettingsSchema.shape[key].safeParse(row?.value);
  return (parsed.success ? parsed.data : SITE_DEFAULTS[key]) as SiteSettings[K];
}

/** What Ben read when he validates: a change made in between makes the request fail. */
export const fingerprint = (value: unknown) => createHash("sha256").update(JSON.stringify(value ?? null), "utf8").digest("hex");

function revalidateSite() {
  revalidateTag(SITE_CACHE_TAG);
  revalidatePath("/");
}

/** Validates and stores one section; the landing shows it at once. */
export async function saveSiteSectionCore(key: SiteSectionKey, payload: unknown): Promise<OpResult> {
  try {
    await saveSiteSection(key, payload);
  } catch (error) {
    if (error instanceof z.ZodError) {
      const issue = error.issues[0];
      return { ok: false, error: `${issue?.path.join(".") || key} : ${issue?.message ?? "valeur invalide"}` };
    }
    throw error;
  }
  revalidateSite();
  return { ok: true, message: `Section « ${key} » du site enregistrée et en ligne.` };
}

/** Back to the copy shipped with the code. */
export async function resetSiteSectionCore(key: SiteSectionKey): Promise<OpResult> {
  await saveSiteSection(key, SITE_DEFAULTS[key]);
  revalidateSite();
  return { ok: true, message: `Section « ${key} » remise au texte par défaut.` };
}

/** Every copy section at once (docs/LANDING.md). Contact, video and company are kept. */
export async function resetAllCopyCore(): Promise<OpResult> {
  for (const key of COPY_SECTIONS) await saveSiteSection(key, SITE_DEFAULTS[key]);
  revalidateSite();
  return { ok: true, message: "Tous les textes de la page d'accueil sont remis par défaut (contact, vidéo et société gardés)." };
}

// --- Message templates ---------------------------------------------------------

export const TEMPLATE_LABELS: Record<string, string> = {
  scanner_result: "Résultat du scanner (e-mail)", booking_confirmation: "Confirmation d'appel", booking_reminder_24h: "Rappel 24 h", booking_reminder_1h: "Rappel 1 h",
  payment_confirmation: "Paiement confirmé", followup_scanner_j2: "Relance J+2 après le scanner", followup_scanner_j7: "Relance J+7 après le scanner",
  followup_after_call_j3: "Relance J+3 après l'appel", unpaid_reminder_j1: "Place non payée, J+1", unpaid_reminder_j3: "Place non payée, J+3", invite_to_book: "Invitation à réserver", onboarding_documents: "Onboarding : documents de préparation (e-mail, pièces jointes)",
};

export const templateSchema = z.object({ key: z.string().min(1).max(64), subject: z.string().max(255).optional().or(z.literal("")), body: z.string().min(1).max(5000) });

export async function updateTemplateCore(input: z.input<typeof templateSchema>): Promise<OpResult> {
  const parsed = templateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Gabarit invalide : texte requis (5 000 caractères au plus)." };
  const exists = await prisma.messageTemplate.findUnique({ where: { key: parsed.data.key }, select: { key: true } });
  if (!exists) return { ok: false, error: `Aucun gabarit « ${parsed.data.key} ».` };
  await prisma.messageTemplate.update({ where: { key: parsed.data.key }, data: { subject: parsed.data.subject || null, body: parsed.data.body } });
  return { ok: true, message: `Gabarit « ${TEMPLATE_LABELS[parsed.data.key] ?? parsed.data.key} » enregistré.` };
}

// --- Participant documents ----------------------------------------------------------

/** On: sent with the onboarding e-mail (participants). `active` omitted flips it, as the admin button does. */
export async function setDocumentActive(documentId: number, active?: boolean): Promise<OpResult> {
  const current = await prisma.document.findUnique({ where: { id: documentId }, select: { active: true } });
  if (!current) return { ok: false, error: `Aucun document n°${documentId}.` };
  const next = active ?? !current.active;
  await prisma.document.update({ where: { id: documentId }, data: { active: next } });
  return { ok: true, message: next ? "Document activé : il part avec les prochains envois." : "Document désactivé : il ne part plus." };
}

/** Deletes the record and the stored file. */
export async function deleteDocumentCore(documentId: number): Promise<OpResult> {
  const document = await prisma.document.findUnique({ where: { id: documentId }, select: { blobPathname: true, name: true } });
  if (!document) return { ok: false, error: `Aucun document n°${documentId}.` };
  if (document.blobPathname) await del(document.blobPathname).catch((error) => console.error("[documents] suppression du fichier", error));
  await prisma.document.delete({ where: { id: documentId } });
  return { ok: true, message: `Document « ${document.name} » supprimé, fichier compris.` };
}
