import { UNREADABLE_SOURCE_NOTE, researchSource } from "@/lib/veille/topics";
import { cohortCampaign, recordTopicUse, topicBrandMismatch } from "@/lib/veille/usage";
import { createHmac } from "node:crypto";

import { Prisma } from "@prisma/client";

import { put } from "@vercel/blob";

import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { IA_JOURNEES } from "@/lib/ia-days";
import { iaDomain, iaUrl } from "@/lib/ia-domain";
import { cohortFacts, factsForModel } from "@/lib/marketing/data";
import { editorialForModel, loadEditorial } from "@/lib/marketing/editorial";
import { ALL_DESTINATIONS, type Destination, type MarketingKind, destinationsFor, marketingKind } from "@/lib/marketing/plan";
import { MEDIA_PRICES, speechCost } from "@/lib/studio/budget";
import { orderAddress, shownAddress, signsWithLogoOnly, videoKit } from "@/lib/studio/brand-rules";
import { brandOfAnimation, gateSpend } from "@/lib/studio/budget-server";
import { type VideoOrder, orderMatter, orderMission } from "@/lib/studio/orders";
import { orderOf } from "@/lib/studio/orders-store";
import { type VoiceChoice, generatePhoto, generateSpeech, minimaxEnabled, readBytes, startVideo, syncVideo } from "@/lib/minimax";
import { type FreeImage, commonsSearchUrl, creditLine, openverseSearchUrl, pickImage, readCommons, readOpenverse } from "@/lib/media/free-images";
import { fetchPublic } from "@/lib/production/safe-fetch";
import type { MediaBrand } from "@/lib/marketing/brand";
import { safeEquals } from "@/lib/tokens";

import { builtinBrandKit, isBuiltinBrand } from "@/lib/brand-kit/builtin";
import { motionProfileOf } from "@/lib/brands/charter";
import { activeCharter, brandFacts, charterByVersionId } from "@/lib/brands/server";
import { type BrandKit, brandKitSchema } from "@/lib/brand-kit/schema";
import { type MotionProfile, motionProfileSchema } from "@/lib/production/motion-profile";

import { PROGRESS_DOTS } from "../brand";
import { freeCodeProblems } from "./free-scene";
import { motionKitFromBrand } from "./kit";
import { type StoryboardInput, auditStoryboard, factsForBrand, writeProposals, writeStoryboard } from "./ai";
import { NOTES_MAX, type Research, type ResearchNote, notesAsFacts, notesForWriter, numberTokens } from "@/lib/research/research";
import { runResearch } from "@/lib/research/server";
import { getTopic } from "@/lib/topics/server";
import type { Orientation } from "@/lib/topics/topics";
import { type MissionFact, numbersOutsideFacts } from "@/lib/production/mission";
import { loadVideoArticle } from "./article";
import { FORMAT_RULES } from "./formats";
import type { AuditResult } from "./audit";
import type { MotionKit } from "./draw";
import { releaseMachine, sandboxRunnerEnabled, startOnSandbox } from "./runner";
import { distinctSeeds, newSeed, seedOf } from "./style";
import { fitPlansToLines, fitPlansToVoice, lengthenLastPlan, planLines, secondsFor, voiceDue, voiceEnd, voiceKey } from "./voice";
import { clipsStillComing, settleClips } from "./final";
import { chapterInput } from "./long";
import { PHOTO_TRIES, figuresLeft, isFilm, sceneOfShot, unclearStory, undrawn, unsourcedFigures } from "./film";
import { studioCut, treatmentsOf, type StoredTreatment, withTreatments } from "./staging";
import { CAMERA_MOVES, type CameraMove, MAX_SHOTS, MAX_TOTAL_SECONDS, MOTION_FORMATS, type MotionFormat, type Storyboard, clipIds, displayUrl, formatForChannel, storyboardSchema, hasProductScene } from "./storyboard";

/**
 * The motion engine's server side (Ben, 28/11), shared by the admin and the
 * MCP plug so an agent can do everything Ben can: write a storyboard from a
 * post or a brief, edit it, have it rendered, read the result. Rendering
 * happens in a browser (lib/marketing/motion/export.ts): Ben's, or the
 * headless Chrome of a Vercel Sandbox (./runner.ts), GitHub as a fallback.
 */

/**
 * The brand kit of a video of this platform's brands (content/brand-kits,
 * brand-kit.v1): signature, colours and faces from the kit; the address and
 * one dot per day of the programme from the platform.
 */
export function motionKit(kind: MarketingKind): MotionKit {
  if (kind === "ia") return motionKitFromBrand(builtinBrandKit("ia"), { domain: iaDomain() ?? displayUrl(env.NEXT_PUBLIC_APP_URL), dots: IA_JOURNEES });
  return motionKitFromBrand(builtinBrandKit("cert"), { domain: displayUrl(env.NEXT_PUBLIC_APP_URL), dots: PROGRESS_DOTS });
}

/**
 * The kit of a video of this platform's brands, from the charter stored for
 * the brand (Admin › Marques) when there is one, else the repository's
 * (motionKit): the address and the dots stay the platform's.
 */
export async function ownedMotionKit(kind: MarketingKind): Promise<MotionKit> {
  const charter = await activeCharter(kind === "ia" ? "ia" : "cissp").catch(() => null);
  if (!charter || charter.source === "code") return motionKit(kind);
  if (kind === "ia") return motionKitFromBrand(charter.kit, { domain: iaDomain() ?? displayUrl(env.NEXT_PUBLIC_APP_URL), dots: IA_JOURNEES });
  return motionKitFromBrand(charter.kit, { domain: displayUrl(env.NEXT_PUBLIC_APP_URL), dots: PROGRESS_DOTS });
}

/**
 * The charter of a video made for another brand: its mission's kit as
 * received, or, outside a mission, the stored version it was made with.
 * The motion profile is optional: without it (or unreadable), the kit alone.
 */
export async function externalCharter(id: number): Promise<{ kit: BrandKit; profile: MotionProfile | null; missionId: string | null; versionId: number | null } | null> {
  const mission = await prisma.productionMission.findUnique({ where: { animationId: id }, select: { brandKit: true, motionProfile: true, missionId: true } });
  if (mission) {
    const kit = brandKitSchema.safeParse(mission.brandKit);
    if (!kit.success) return null;
    const profile = mission.motionProfile ? motionProfileSchema.safeParse(mission.motionProfile) : null;
    return { kit: videoKit(kit.data), profile: profile?.success ? profile.data : null, missionId: mission.missionId, versionId: null };
  }
  const row = await prisma.marketingAnimation.findUnique({ where: { id }, select: { brandVersionId: true, createdBy: true } });
  const charter = row?.brandVersionId ? await charterByVersionId(row.brandVersionId) : null;
  return charter ? { kit: videoKit(charter.kit, (await orderOf(row?.createdBy))?.language), profile: motionProfileOf(charter.profile), missionId: null, versionId: charter.versionId } : null;
}

/**
 * The kit an animation is drawn with: its mission's brand kit when it was
 * made for another brand (production-mission.v1), never this platform's.
 */
export async function animationKit(view: AnimationView, renderToken?: string): Promise<MotionKit> {
  if (!view.external) return ownedMotionKit(view.kind);
  const brand = await externalCharter(view.id);
  if (!brand) throw new Error(`Charte de marque introuvable pour l'animation n°${view.id}.`);
  const own = motionKitFromBrand(brand.kit, { external: true, profile: brand.profile, domain: shownAddress(brand.kit) });
  // A brand that signs with its logo and its site alone has no signature text.
  const motion = signsWithLogoOnly(brand.kit.brand_id) ? { ...own, signature: "", ...(own.world ? { world: { ...own.world, signature: false } } : {}) } : own;
  // The brand's files come through this site (app/api/marketing/animations/[id]/marque): no other origin is needed.
  const relay = (asset: string) => `/api/marketing/animations/${view.id}/marque/${asset}${renderToken ? `?t=${encodeURIComponent(renderToken)}` : ""}`;
  const world = motion.world;
  return {
    ...motion,
    // A face the engine ships (no URL in the kit) stays on this site's own file; only the brand's files are relayed.
    fonts: { ...motion.fonts, displayUrl: brand.kit.typography.display.url ? relay("display") : motion.fonts.displayUrl, textUrl: brand.kit.typography.body.url ? relay("body") : motion.fonts.textUrl, ...(motion.fonts.monoUrl ? { monoUrl: relay("mono") } : {}) },
    ...(motion.logoUrl ? { logoUrl: relay("logo") } : {}),
    ...(world
      ? {
          world: {
            ...world,
            logoUrls: { ...(world.logoUrls.dark ? { dark: relay("logo_dark") } : {}), ...(world.logoUrls.light ? { light: relay("logo_light") } : {}) },
            ...(world.mascotUrl ? { mascotUrl: relay("mascot") } : {}),
          },
        }
      : {}),
  };
}

/** The full address a destination leads to (the IA pages live on their own domain once set). */
export function destinationUrl(destination: Destination): string {
  const path = ALL_DESTINATIONS[destination].path;
  return path.startsWith("/ia") ? iaUrl(path, env.NEXT_PUBLIC_APP_URL) : `${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}${path}`;
}

/** The kind of an animation made for another brand: its kit is its mission's (lib/production). */
export const EXTERNAL_KIND = "ext";
const EXTERNAL_REFUSED = "Vidéo d'une mission EBOS : ni plans MiniMax, ni voix off, ni copies tant que le coût de la mission ne les compte pas (la charte et les faits de la marque seuls).";
const COPIES_REFUSED = "Vidéo d'une autre marque : pas de copies ni de nouveau style hors de sa charte en service.";

/**
 * What MiniMax reads for a video (mission 2, piste 6): the stored charter of
 * its brand (pictures, film, voice), or the platform's own rules when
 * CISSP Bootcamp or Bâtisseur IA has no stored charter.
 */
export async function mediaFor(row: { id: number; kind: string; brandVersionId: number | null; createdBy?: string }): Promise<{ brand: MediaBrand; voice: VoiceChoice }> {
  const charter = row.kind === EXTERNAL_KIND ? (row.brandVersionId ? await charterByVersionId(row.brandVersionId) : null) : await activeCharter(row.kind === "ia" ? "ia" : "cissp").catch(() => null);
  if (!charter || charter.source === "code") return { brand: row.kind === "ia" ? "ia" : "cert", voice: {} };
  const v = charter.profile?.voice;
  const kit = row.kind === EXTERNAL_KIND ? videoKit(charter.kit, (await orderOf(row.createdBy))?.language) : charter.kit;
  return { brand: { kit, profile: charter.profile }, voice: { ...(v?.voice_id ? { voiceId: v.voice_id } : {}), ...(v?.speed ? { speed: v.speed } : {}), language: kit.voice.languages[0] ?? "fr" } };
}
/** A mission's video (EBOS): no MiniMax until the mission's cost counts it. */
const missionBound = (row: { kind: string; brandVersionId: number | null }) => row.kind === EXTERNAL_KIND && row.brandVersionId === null;

export type AnimationView = {
  id: number;
  postId: number | null;
  /** The blog article the short tells, when it tells one (piste 4). */
  blogPostId: number | null;
  kind: MarketingKind;
  format: MotionFormat;
  title: string;
  storyboard: Storyboard;
  status: string;
  error: string | null;
  ready: boolean;
  createdBy: string;
  createdAt: string;
  renderedAt: string | null;
  /** « Produire la vidéo finale »: the app mounts and renders on its own once the clips are ready. */
  auto: boolean;
  /** Made for another brand: drawn with its mission's kit (production-mission.v1) or its stored charter, never published here. */
  external: boolean;
  /** Made for another brand outside a mission: the stored charter version it was made with (Admin › Marques). */
  brandVersionId: number | null;
  /** « Les deux »: the MiniMax clips the scenes play, and those ready to pick (the post's and the animation's). */
  clips: ClipView[];
  available: ClipView[];
};

export type ClipView = { id: number; status: string; error: string | null; ready: boolean; prompt: string };

type Row = Awaited<ReturnType<typeof prisma.marketingAnimation.findFirstOrThrow>>;

export function toView(row: Row): AnimationView {
  return {
    id: row.id,
    postId: row.postId,
    blogPostId: row.blogPostId ?? null,
    kind: row.kind === "ia" ? "ia" : "cert",
    external: row.kind === EXTERNAL_KIND,
    brandVersionId: row.brandVersionId ?? null,
    format: (row.format in MOTION_FORMATS ? row.format : "vertical") as MotionFormat,
    title: row.title,
    storyboard: storyboardSchema.parse(JSON.parse(row.storyboard)),
    status: row.status,
    error: row.error,
    ready: Boolean(row.blobPathname) && row.status === "ready",
    createdBy: row.createdBy,
    createdAt: row.createdAt.toISOString(),
    renderedAt: row.renderedAt?.toISOString() ?? null,
    auto: Boolean(row.autoRender) && row.status === "draft",
    clips: [],
    available: [],
  };
}

const clipView = (v: { id: number; status: string; error: string | null; blobPathname: string | null; prompt: string }): ClipView => ({ id: v.id, status: v.status, error: v.error, ready: v.status === "done" && Boolean(v.blobPathname), prompt: v.prompt });

/** The view with its clips; pending clips are checked with MiniMax first (`sync`). */
async function withClips(row: Row, sync = false): Promise<AnimationView> {
  const view = toView(row);
  const where = { OR: [{ animationId: row.id }, ...(row.postId ? [{ postId: row.postId }] : [])] };
  if (sync && minimaxEnabled()) {
    const pending = await prisma.marketingVideo.findMany({ where: { ...where, status: { in: ["queued", "processing"] } }, select: { id: true }, take: 10 });
    for (const p of pending) await syncVideo(p.id);
  }
  const videos = await prisma.marketingVideo.findMany({ where, orderBy: { createdAt: "desc" }, take: 30, select: { id: true, status: true, error: true, blobPathname: true, prompt: true } });
  const used = new Set(clipIds(view.storyboard));
  return { ...view, clips: videos.filter((v) => used.has(v.id)).map(clipView), available: videos.filter((v) => v.status === "done" && v.blobPathname).map(clipView) };
}

export async function getAnimation(id: number, opts: { sync?: boolean } = {}): Promise<AnimationView | null> {
  const row = await prisma.marketingAnimation.findUnique({ where: { id } });
  return row ? withClips(row, opts.sync) : null;
}

export async function listAnimations(filter: { postId?: number; blogPostId?: number; take?: number } = {}): Promise<AnimationView[]> {
  const where = { ...(filter.postId ? { postId: filter.postId } : {}), ...(filter.blogPostId ? { blogPostId: filter.blogPostId } : {}) };
  const rows = await prisma.marketingAnimation.findMany({ where, orderBy: { createdAt: "desc" }, take: filter.take ?? 20 });
  return rows.map(toView);
}

export type CreateInput = {
  /** From a post (its text, subject, destination and cohort)… */
  postId?: number;
  /** …or from a published blog article (piste 4): the short tells it and leads to it; a cohort is then optional. */
  blogPostId?: number;
  /** …or from a brief, for a cohort. */
  cohortId?: number;
  brief?: string;
  destination?: Destination;
  format?: MotionFormat;
  /** « Les deux »: Claude also describes a MiniMax shot for 1 to 3 scenes, and the clips are launched. */
  footage?: boolean;
  /** …or a brief for another brand whose charter is stored (Admin › Marques): its charter and its facts, no cohort. */
  brand?: string;
  createdBy: string;
};

type Result<T> = ({ ok: true } & T) | { ok: false; error: string };

/** Writes the staged storyboard (idea of staging, voice line per plan) and keeps it as a draft. Nothing is published. */
export async function createAnimation(input: CreateInput): Promise<Result<{ animation: AnimationView; warning?: string }>> {
  if (input.brand && !isBuiltinBrand(input.brand)) return createForBrand({ ...input, brand: input.brand });
  if (input.blogPostId) return createFromArticle({ ...input, blogPostId: input.blogPostId });
  let cohortId = input.cohortId ?? null;
  let post: { id: number; text: string; topic: string | null; destination: string; channel: string; video: string | null } | null = null;
  if (input.postId) {
    const row = await prisma.marketingPost.findUnique({ where: { id: input.postId }, select: { id: true, text: true, topic: true, destination: true, channel: true, cohortId: true, video: true } });
    if (!row) return { ok: false, error: `Aucun post n°${input.postId}.` };
    post = row;
    cohortId = row.cohortId ?? cohortId;
  } else if (!input.brief?.trim()) {
    return { ok: false, error: "Donnez un post (postId) ou une consigne (brief) avec une cohorte." };
  }
  if (!cohortId) return { ok: false, error: "Une cohorte est nécessaire pour les faits (dates, prix) : donnez cohortId." };
  const facts = await cohortFacts(cohortId);
  if (!facts) return { ok: false, error: `Aucune cohorte n°${cohortId}.` };
  const kind = marketingKind(facts.program);
  const destination = (input.destination ?? post?.destination ?? (kind === "ia" ? "ia_page" : "cohorte")) as Destination;
  if (!(destination in destinationsFor(kind))) return { ok: false, error: "Cette destination ne correspond pas à ce programme." };
  const line = await loadEditorial(kind);
  const format = input.format ?? formatForChannel(post?.channel ?? "tiktok");
  const written = await writeStoryboard({
    kind,
    facts: factsForModel(facts),
    editorial: editorialForModel(line),
    post: post?.text,
    topic: post?.topic ?? undefined,
    brief: input.brief?.trim() || undefined,
    destination: { forModel: ALL_DESTINATIONS[destination].forModel, url: displayUrl(destinationUrl(destination)) },
    footage: Boolean(input.footage),
    format,
    // The post's TikTok cut, when the Studio wrote one: the animation follows it (it used to be ignored).
    cut: studioCut(post?.video) ?? undefined,
  });
  if (!written.ok) return written;
  const row = await prisma.marketingAnimation.create({
    data: {
      postId: post?.id ?? null,
      kind,
      format,
      title: written.title,
      // A fresh seed: this video's own look (style.ts); captions as the platform calls for (formats.ts).
      storyboard: JSON.stringify({ ...written.storyboard, seed: newSeed(), sfx: true, ...(FORMAT_RULES[format].subtitles ? { subtitles: true } : {}) }),
      createdBy: input.createdBy.slice(0, 80),
    },
  });
  return { ok: true, ...(await orderShots(row, input, written)) };
}

/**
 * The filmed plans of a new video. A film's are ordered last, by its
 * production, once its story is clear and its voice read: nothing is paid
 * here. The previous writer's are ordered at once, as before.
 */
async function orderShots(row: Row, input: { footage?: boolean; createdBy: string }, written: { storyboard: Storyboard }): Promise<{ animation: AnimationView; warning?: string }> {
  const shots = input.footage && !isFilm(written.storyboard) ? await generateShots(row.id, undefined, input.createdBy) : null;
  const notes = written.storyboard.notes?.length ?? 0;
  const said = notes ? `${notes} écart${notes > 1 ? "s" : ""} accepté${notes > 1 ? "s" : ""} ou corrigé${notes > 1 ? "s" : ""} dans le récit : le détail est sur la page de la vidéo.` : null;
  const warning = [said, unclearStory(written.storyboard), shots && !shots.ok ? shots.error : null].filter(Boolean).join(" ");
  return { animation: shots ? (await getAnimation(row.id))! : await withClips(row), ...(warning ? { warning } : {}) };
}

/**
 * A video for another brand, outside a mission (mission 2, piste 0): the
 * brand's stored charter (its active version), its stored facts as the only
 * figures, its address as the call to action. Kept to its charter like a
 * mission's video: product scenes only when its profile lists them, no
 * figure outside its facts. Its pictures, film and voice follow its charter
 * (piste 6). Nothing is rendered.
 */
async function createForBrand(input: CreateInput & { brand: string }): Promise<Result<{ animation: AnimationView; warning?: string }>> {
  const charter = await activeCharter(input.brand);
  if (!charter?.versionId) return { ok: false, error: `Pas de charte enregistrée pour « ${input.brand} » : importez-la dans Admin › Marques.` };
  if (!input.brief?.trim()) return { ok: false, error: "Donnez une consigne (brief) pour cette marque." };
  const kit = videoKit(charter.kit);
  const facts = (await brandFacts(input.brand)).map((f) => ({ ...f, source_product: input.brand, source_tool: "studio_brand" }));
  const format = input.format ?? "vertical";
  const written = await writeStoryboard({
    kind: "cert",
    facts: factsForBrand(facts),
    allowed: facts,
    brief: input.brief.trim(),
    destination: { forModel: `le site de ${kit.signature}`, url: shownAddress(kit) },
    footage: Boolean(input.footage),
    format,
    brand: { kit, profile: motionProfileOf(charter.profile), language: kit.voice.languages[0], missionId: `brand-${kit.brand_id}` },
  });
  if (!written.ok) return written;
  const row = await prisma.marketingAnimation.create({
    data: {
      postId: null,
      kind: EXTERNAL_KIND,
      format,
      brandVersionId: charter.versionId,
      title: `${kit.signature.slice(0, 40)} · ${written.title}`.slice(0, 120),
      // The brand's voice reads it (its charter's voice), its captions as the platform calls for.
      storyboard: JSON.stringify({ ...written.storyboard, seed: newSeed(), sfx: true, ...(FORMAT_RULES[format].subtitles ? { subtitles: true } : {}) }),
      createdBy: input.createdBy.slice(0, 80),
    },
  });
  return { ok: true, ...(await orderShots(row, input, written)) };
}

/**
 * Du blog au short (rapport studio vidéo, piste 4) : the story is built from
 * the article, not from a template, and its call to action shows the
 * article's address. A cohort, when given, adds its facts (dates, prices);
 * otherwise the article is the only source of figures.
 */
async function createFromArticle(input: CreateInput & { blogPostId: number }): Promise<Result<{ animation: AnimationView; warning?: string }>> {
  const article = await loadVideoArticle(input.blogPostId);
  if ("error" in article) return { ok: false, error: article.error };
  const facts = input.cohortId ? await cohortFacts(input.cohortId) : null;
  if (input.cohortId && !facts) return { ok: false, error: `Aucune cohorte n°${input.cohortId}.` };
  const format = input.format ?? "vertical";
  const written = await writeStoryboard({
    kind: article.kind,
    facts: facts ? factsForModel(facts) : "Aucune offre à présenter dans cette vidéo : les seuls chiffres permis sont ceux de l'article.",
    editorial: editorialForModel(await loadEditorial(article.kind)),
    article: { title: article.title, matter: article.matter },
    brief: input.brief?.trim() || undefined,
    destination: { forModel: `l'article « ${article.title} » sur le blog`, url: displayUrl(article.url) },
    footage: Boolean(input.footage),
    format,
  });
  if (!written.ok) return written;
  const row = await prisma.marketingAnimation.create({
    data: { postId: null, blogPostId: article.id, kind: article.kind, format, title: written.title, storyboard: JSON.stringify({ ...written.storyboard, seed: newSeed(), sfx: true, ...(FORMAT_RULES[format].subtitles ? { subtitles: true } : {}) }), createdBy: input.createdBy.slice(0, 80) },
  });
  return { ok: true, ...(await orderShots(row, input, written)) };
}

/** What a post's treatments need: the post, its facts and its destination. */
async function postContext(postId: number) {
  const post = await prisma.marketingPost.findUnique({ where: { id: postId }, select: { id: true, text: true, topic: true, destination: true, channel: true, cohortId: true, video: true } });
  if (!post) return { ok: false as const, error: `Aucun post n°${postId}.` };
  if (!post.cohortId) return { ok: false as const, error: "Ce post n'est lié à aucune cohorte : les faits manquent." };
  const facts = await cohortFacts(post.cohortId);
  if (!facts) return { ok: false as const, error: `Aucune cohorte n°${post.cohortId}.` };
  const kind = marketingKind(facts.program);
  const destination = post.destination as Destination;
  if (!(destination in destinationsFor(kind))) return { ok: false as const, error: "La destination du post ne correspond pas à ce programme." };
  return { ok: true as const, post, facts, kind, destination };
}

/**
 * The Studio's staging (Ben, 10/12): 1 to 3 treatments of a post, each an
 * idea of staging cut plan by plan, kept on the post. Nothing is created
 * in the library and nothing is published; Ben picks one and mounts it.
 */
export async function proposeTreatments(input: { postId: number; count?: number; brief?: string }): Promise<Result<{ treatments: StoredTreatment[] }>> {
  const ctx = await postContext(input.postId);
  if (!ctx.ok) return ctx;
  const line = await loadEditorial(ctx.kind);
  const written = await writeProposals({
    kind: ctx.kind,
    facts: factsForModel(ctx.facts),
    editorial: editorialForModel(line),
    post: ctx.post.text,
    topic: ctx.post.topic ?? undefined,
    brief: input.brief?.trim() || undefined,
    cut: studioCut(ctx.post.video) ?? undefined,
    destination: { forModel: ALL_DESTINATIONS[ctx.destination].forModel, url: displayUrl(destinationUrl(ctx.destination)) },
    // Written only: a filmed plan is ordered, and paid, by the production of the proposal Ben mounts.
    footage: minimaxEnabled(),
    format: formatForChannel(ctx.post.channel),
    count: input.count ?? 3,
  });
  if (!written.ok) return written;
  await prisma.marketingPost.update({ where: { id: ctx.post.id }, data: { video: withTreatments(ctx.post.video, written.treatments) } });
  return { ok: true, treatments: written.treatments };
}

/** The treatments kept on a post (Studio). */
export async function postTreatments(postId: number): Promise<StoredTreatment[]> {
  const post = await prisma.marketingPost.findUnique({ where: { id: postId }, select: { video: true } });
  return treatmentsOf(post?.video);
}

export const FORMER_CUT = "Ce découpage suit l'ancien modèle : il ne se monte plus. Demandez de nouvelles mises en scène, Claude les écrit et dessine chaque plan.";

/**
 * « Monter ce découpage » (Ben, 10/12): the chosen treatment becomes an
 * animation draft exactly as written, plan for plan, with its staging; no
 * new generation. It opens in the editor, where durations, cuts,
 * transitions and silences stay adjustable.
 */
export async function stageTreatment(input: { postId: number; index: number; format?: MotionFormat; createdBy: string }): Promise<Result<{ animation: AnimationView }>> {
  const post = await prisma.marketingPost.findUnique({ where: { id: input.postId }, select: { id: true, channel: true, cohortId: true, cohort: { select: { program: true } }, video: true } });
  if (!post) return { ok: false, error: `Aucun post n°${input.postId}.` };
  const chosen = treatmentsOf(post.video)[input.index];
  if (!chosen) return { ok: false, error: "Ce découpage n'existe plus : proposez de nouvelles mises en scène." };
  // Written before Claude drew every plan: kept to be read, never mounted any more (Ben, 26/12).
  if (!isFilm(chosen.storyboard)) return { ok: false, error: FORMER_CUT };
  const format = input.format ?? formatForChannel(post.channel);
  const row = await prisma.marketingAnimation.create({
    data: {
      postId: post.id,
      kind: marketingKind(post.cohort?.program ?? "cissp"),
      format,
      title: chosen.title,
      storyboard: JSON.stringify({ ...chosen.storyboard, seed: chosen.storyboard.seed ?? newSeed(), sfx: chosen.storyboard.sfx ?? true, ...(chosen.storyboard.subtitles ?? FORMAT_RULES[format].subtitles ? { subtitles: true } : {}) }),
      createdBy: input.createdBy.slice(0, 80),
    },
  });
  return { ok: true, animation: await withClips(row) };
}

/** A still of this video as the first frame of a clip, when it has one. */
async function firstFrameFor(imageId: number | null, animationId: number): Promise<{ bytes: Uint8Array; type: string } | null> {
  if (!imageId) return null;
  const img = await prisma.studioImage.findUnique({ where: { id: imageId }, select: { animationId: true, blobPathname: true, contentType: true } });
  if (!img || img.animationId !== animationId) return null;
  const bytes = await readBytes(img.blobPathname);
  return bytes ? { bytes, type: img.contentType } : null;
}

type ShotOwner = { id: number; longVideoId: number | null };

/**
 * The picture a filmed plan starts from, made before it is paid (Ben,
 * 24/12: « on ne paye que ce qu'on a vraiment l'intention d'utiliser »):
 * MiniMax photographs the scene for a fraction of a cent, Claude checks that
 * it shows what was asked, and only then may the plan be ordered. Refused
 * twice, or impossible to check: the plan is not ordered, and why is said.
 */
async function openingPhoto(row: ShotOwner, plan: number, shot: string, format: MotionFormat, brand: MediaBrand, brandId: string, by: string): Promise<{ ok: true; imageId: number; bytes: Uint8Array; type: string } | { ok: false; error: string }> {
  const [{ checkScenePhoto }, { attributionOf }] = await Promise.all([import("./film-server"), import("./free-code-server")]);
  const owner = await prisma.marketingAnimation.findUnique({ where: { id: row.id }, select: { kind: true, brandVersionId: true, createdBy: true } });
  const attribution = owner ? await attributionOf(row.id, owner) : undefined;
  const scene = sceneOfShot(shot);
  let asked = scene;
  let why = "";
  for (let attempt = 0; attempt < PHOTO_TRIES; attempt++) {
    const spend = await gateSpend({ brand: brandId, usd: MEDIA_PRICES.image, what: "photo d'essai d'un plan filmé", by, animationId: row.longVideoId ? null : row.id, longVideoId: row.longVideoId });
    if (!spend.ok) return spend;
    const photo = await generatePhoto(asked, IMAGE_ASPECT[format], brand);
    if (!photo.ok) return { ok: false, error: photo.error };
    const seen = await checkScenePhoto({ photo, scene, ...(attribution ? { attribution } : {}) });
    if (!seen.ok) return { ok: false, error: `photo d'essai non vérifiée (${seen.error})` };
    if (seen.value.fits) {
      const file = await put(`marketing/stills/animation-${row.id}-plan-${plan + 1}.${photo.type === "image/png" ? "png" : "jpg"}`, Buffer.from(photo.bytes), { access: "private", contentType: photo.type, addRandomSuffix: true });
      const image = await prisma.studioImage.create({ data: { animationId: row.id, brandId, origin: "minimax", title: scene.slice(0, 120), author: "MiniMax", licence: "Générée par IA", licenceUrl: null, sourceUrl: null, prompt: photo.prompt, blobPathname: file.pathname, contentType: photo.type } });
      return { ok: true, imageId: image.id, bytes: photo.bytes, type: photo.type };
    }
    why = seen.value.why;
    asked = seen.value.better.trim().slice(0, 600) || scene;
  }
  return { ok: false, error: `la photo d'essai ne montrait pas la scène demandée (${why.slice(0, 160)})` };
}

/**
 * « Les deux »: launches a MiniMax clip for each scene that describes a
 * shot and has no clip yet (or for the scenes given), and puts the clip
 * on the scene at once; it shows once MiniMax is done (2 to 5 minutes).
 * Each clip is billed by MiniMax: MAX_SHOTS at most per call, and only when
 * the photograph of its scene shows what was asked (openingPhoto). A plan
 * that is not ordered is drawn: its shot is taken off.
 */
export async function generateShots(id: number, sceneIndexes?: number[], by = "admin"): Promise<Result<{ started: number[]; message: string }>> {
  if (!minimaxEnabled()) return { ok: false, error: "MiniMax n'est pas configuré (MINIMAX_API_KEY) : les scènes restent sur le fond de la marque." };
  const row = await prisma.marketingAnimation.findUnique({ where: { id } });
  if (!row) return { ok: false, error: `Aucune animation n°${id}.` };
  if (missionBound(row)) return { ok: false, error: EXTERNAL_REFUSED };
  const media = await mediaFor(row);
  const view = toView(row);
  const unclear = unclearStory(view.storyboard);
  if (unclear) return { ok: false, error: unclear };
  const scenes = view.storyboard.scenes.map((sc) => ({ ...sc }));
  const wanted = scenes
    .map((sc, i) => ({ sc, i }))
    .filter(({ sc, i }) => (sceneIndexes ? sceneIndexes.includes(i) : !sc.clip) && sc.shot?.trim())
    .slice(0, MAX_SHOTS);
  if (!wanted.length) return { ok: false, error: sceneIndexes ? "Ces scènes n'ont pas de plan décrit (shot) : décrivez-le d'abord." : "Aucune scène sans clip n'a de plan décrit (shot)." };
  const brandId = await brandOfAnimation(row);
  const started: number[] = [];
  const errors: string[] = [];
  // A filmed plan in the foreground is a performance (a gesture, a reaction); behind text, a calm shot.
  // The same person or place from plan to plan (piste 6): the plan's own picture, else the video's character;
  // otherwise its scene is photographed and checked first, before the plan is paid.
  const { claudeReady } = await import("./film-server");
  const opened = await Promise.all(wanted.map(async ({ sc, i }) => {
    const own = await firstFrameFor(sc.image ?? (sc.type === "shot" ? view.storyboard.cast : null) ?? null, row.id);
    if (own || !claudeReady()) return { ok: true as const, first: own, imageId: null };
    const photo = await openingPhoto(row, i, sc.shot!, view.format, media.brand, brandId, by).catch((e: unknown) => ({ ok: false as const, error: e instanceof Error ? e.message : "photo d'essai interrompue" }));
    return photo.ok ? { ok: true as const, first: { bytes: photo.bytes, type: photo.type }, imageId: photo.imageId } : photo;
  }));
  const keep = () => prisma.marketingAnimation.update({ where: { id }, data: { storyboard: JSON.stringify({ ...view.storyboard, scenes }), status: "draft", error: null, blobPathname: null, renderedAt: null } });
  let dropped = false;
  for (const [n, { sc, i }] of wanted.entries()) {
    const o = opened[n]!;
    const drawnInstead = (why: string) => {
      errors.push(`plan ${i + 1} non commandé, ${why}`);
      if (sc.type === "shot") return;
      scenes[i] = { ...scenes[i]!, shot: undefined };
      dropped = true;
    };
    if (!o.ok) {
      drawnInstead(o.error);
      continue;
    }
    // The budget (piste 13): an agent spends within the brand's ceilings; Ben's own call is recorded.
    const spend = await gateSpend({ brand: brandId, usd: MEDIA_PRICES.clip, what: "1 plan MiniMax", by, animationId: row.longVideoId ? null : row.id, longVideoId: row.longVideoId });
    if (!spend.ok) {
      drawnInstead(spend.error);
      continue;
    }
    const r = await startVideo({ postId: row.postId, animationId: row.id }, sc.shot!, o.first, media.brand, sc.type === "shot" ? "performance" : "background");
    if (r.ok) {
      // A film's drawing is made around its clip: it is drawn again with it.
      const redraw = scenes[i]!.type === "free" && (scenes[i] as { full?: boolean }).full ? { code: "" } : {};
      scenes[i] = { ...scenes[i]!, ...redraw, clip: r.id, ...(o.imageId ? { image: o.imageId } : {}) } as (typeof scenes)[number];
      started.push(r.id);
      // Kept at once: a plan that is paid is never lost, nor ordered twice.
      await keep();
    } else errors.push(`scène ${i + 1} : ${r.error}`);
  }
  if (dropped) await keep();
  if (!started.length) return { ok: false, error: `${errors.join(" · ")}${dropped ? " : ces passages seront dessinés." : ""}` };
  return { ok: true, started, message: `${started.length} plan${started.length > 1 ? "s" : ""} MiniMax lancé${started.length > 1 ? "s" : ""} (2 à 5 minutes)${errors.length ? ` ; ${errors.join(" · ")}` : ""}.` };
}

/** « Changer de style » (Ben, 05/12): same words, a new seed, so a new look. A rendered MP4 goes stale. */
export async function restyleAnimation(id: number): Promise<Result<{ animation: AnimationView }>> {
  const row = await prisma.marketingAnimation.findUnique({ where: { id } });
  if (!row) return { ok: false, error: `Aucune animation n°${id}.` };
  const view = toView(row);
  const updated = await prisma.marketingAnimation.update({
    where: { id },
    data: { storyboard: JSON.stringify({ ...view.storyboard, seed: newSeed() }), status: "draft", error: null, blobPathname: null, renderedAt: null },
  });
  return { ok: true, animation: await withClips(updated) };
}

/**
 * « 3 versions » (Ben, 08/12): copies of an animation with the same words
 * and other styles, so Ben keeps the best one or posts each on a channel
 * without them looking alike. The copies are drafts on the same post.
 */
export async function animationVersions(id: number, count = 2): Promise<Result<{ animations: AnimationView[] }>> {
  const row = await prisma.marketingAnimation.findUnique({ where: { id } });
  if (!row) return { ok: false, error: `Aucune animation n°${id}.` };
  if (row.kind === EXTERNAL_KIND) return { ok: false, error: missionBound(row) ? EXTERNAL_REFUSED : COPIES_REFUSED };
  const view = toView(row);
  const types = view.storyboard.scenes.map((s) => s.type);
  const current = seedOf(view.storyboard);
  const seeds = distinctSeeds(types, Math.min(3, Math.max(1, count)), [current]);
  const base = view.title.replace(/ · style \d+$/, "").slice(0, 100);
  const made: AnimationView[] = [];
  for (const [i, seed] of seeds.entries()) {
    const copy = await prisma.marketingAnimation.create({
      data: { postId: row.postId, kind: row.kind, format: row.format, title: `${base} · style ${i + 2}`, storyboard: JSON.stringify({ ...view.storyboard, seed }), createdBy: row.createdBy },
    });
    made.push(await withClips(copy));
  }
  return { ok: true, animations: made };
}

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/**
 * A scene drawn as a still (Ben, 08/12) becomes a visual of the animation's
 * post, next to the generated photos: it can be scheduled or published on
 * LinkedIn the same way. model « scene » tells it apart from a photo.
 */
export async function saveSceneVisual(id: number, sceneIndex: number, png: Uint8Array): Promise<Result<{ imageId: number }>> {
  const row = await prisma.marketingAnimation.findUnique({ where: { id } });
  if (!row) return { ok: false, error: `Aucune animation n°${id}.` };
  if (!row.postId) return { ok: false, error: "Cette animation n'est liée à aucun post : le visuel n'a pas où aller." };
  const scene = toView(row).storyboard.scenes[sceneIndex];
  if (!scene) return { ok: false, error: `Pas de scène ${sceneIndex + 1}.` };
  if (png.length < 100 || png.length > 4_000_000 || !PNG.every((b, i) => png[i] === b)) return { ok: false, error: "Image PNG invalide ou trop lourde." };
  const headline = ("text" in scene ? scene.text : "title" in scene ? scene.title : "value" in scene ? `${scene.value} ${scene.label}` : "Schéma").slice(0, 120);
  const stored = await put(`marketing-images/post-${row.postId}-scene.png`, Buffer.from(png), { access: "private", contentType: "image/png", addRandomSuffix: true });
  const image = await prisma.marketingImage.create({
    data: { postId: row.postId, scene: `Scène ${sceneIndex + 1} (${scene.type}) de l'animation n°${id}`, headline, keyword: "", model: "scene", photoPathname: stored.pathname, imagePathname: stored.pathname },
  });
  return { ok: true, imageId: image.id };
}

const toldBy = (sc: Storyboard["scenes"][number]) => JSON.stringify([sc.type, "text" in sc ? sc.text : "", "keyword" in sc ? sc.keyword : "", sc.type === "cta" ? [sc.button, sc.url] : "", sc.audio?.line ?? "", sc.beat?.see ?? "", sc.clip ?? null]);

/** Whether a plan kept its drawing while what it tells changed. */
function redrawnFor(before: Storyboard["scenes"][number] | undefined, now: Storyboard["scenes"][number]): boolean {
  if (!before || !("code" in now) || !now.code || !("code" in before) || before.code !== now.code) return false;
  return toldBy(before) !== toldBy(now);
}

/** Replaces the storyboard (and optionally the title or format). A rendered MP4 goes stale: back to draft. */
export async function updateAnimation(id: number, patch: { storyboard?: unknown; title?: string; format?: MotionFormat }, by = "admin"): Promise<Result<{ animation: AnimationView }>> {
  const row = await prisma.marketingAnimation.findUnique({ where: { id } });
  if (!row) return { ok: false, error: `Aucune animation n°${id}.` };
  let storyboard: string | undefined;
  if (patch.storyboard !== undefined) {
    const parsed = storyboardSchema.safeParse(patch.storyboard);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      return { ok: false, error: `Scénario refusé : ${issue?.path.length ? `${issue.path.join(".")} : ` : ""}${issue?.message ?? "invalide"}` };
    }
    // A drawing that cannot run is said at once, never replaced in silence by a template.
    for (const [i, sc] of parsed.data.scenes.entries()) {
      const problems = (sc.type === "free" || sc.type === "cta") && sc.code ? freeCodeProblems(sc.code) : [];
      if (problems.length) return { ok: false, error: `Dessin du plan ${i + 1} : ${problems.join(" ")}` };
    }
    // The product scenes belong to the brands whose kit lists them (product-scenes.ts), never to this platform's videos.
    if (row.kind !== EXTERNAL_KIND && hasProductScene(parsed.data)) return { ok: false, error: "Scénario refusé : les scènes produit sont réservées aux vidéos d'une autre marque." };
    // A video for another brand keeps to its brand's facts, and its mission goes back to production.
    if (row.kind === EXTERNAL_KIND) {
      const refused = await (await import("@/lib/production/server")).onExternalAnimationEdited(id, parsed.data);
      if (refused) return { ok: false, error: `Scénario refusé : ${refused}` };
    }
    // An edit keeps the video's look unless it brings its own seed.
    const before = toView(row).storyboard;
    // A video drawn by Claude stays one, whoever edits it (Ben, 26/12): no plan of the former model comes back in. The former videos keep their own plans.
    if (isFilm(before) && !isFilm(parsed.data)) return { ok: false, error: "Cette vidéo est dessinée plan par plan par Claude : un plan de l'ancien modèle n'y entre plus. Un nouveau plan est de type free avec full: true ; dites dans beat.see ce qu'il montre." };
    const seed = parsed.data.seed ?? before.seed;
    // A film's drawing says the words of its plan: words changed under the same drawing, it is drawn again.
    if (isFilm(parsed.data)) parsed.data.scenes = parsed.data.scenes.map((sc, i) => (redrawnFor(before.scenes[i], sc) ? { ...sc, code: "" } : sc));
    // A figure without a source stays marked until it is no longer told: an edit elsewhere does not clear it.
    const figures = figuresLeft(parsed.data, before.figures ?? []);
    parsed.data.figures = figures.length ? figures : undefined;
    // « Sans voix off »: the old reading is dropped, so neither the preview nor the MP4 plays it.
    storyboard = JSON.stringify({ ...parsed.data, ...(seed !== undefined ? { seed } : {}), ...(parsed.data.noVoice ? { voice: undefined } : {}) });
  }
  const updated = await prisma.marketingAnimation.update({
    where: { id },
    data: {
      ...(storyboard ? { storyboard } : {}),
      ...(patch.title?.trim() ? { title: patch.title.trim().slice(0, 120) } : {}),
      ...(patch.format ? { format: patch.format } : {}),
      status: "draft",
      error: null,
      blobPathname: null,
      renderedAt: null,
    },
  });
  // Saved words are read aloud at once (Ben, 11/12): the preview plays the voice that the MP4 will carry.
  if (storyboard && (await ensureVoice(id, by)).state === "made") {
    const voiced = await prisma.marketingAnimation.findUnique({ where: { id } });
    if (voiced) return { ok: true, animation: await withClips(voiced) };
  }
  return { ok: true, animation: await withClips(updated) };
}

export async function deleteAnimation(id: number): Promise<void> {
  await prisma.marketingAnimation.deleteMany({ where: { id } });
}

/* ---------- Rendering ---------- */

/** A render link lasts this long: enough for the workflow to start and encode. */
export const RENDER_TOKEN_MINUTES = 45;

const sign = (id: number, exp: number) => createHmac("sha256", env.AUTH_SECRET).update(`motion-render:${id}:${exp}`).digest("base64url");

/** A short-lived token that lets a headless browser render one animation and upload its MP4. */
export function renderToken(id: number, now = new Date()): string {
  const exp = Math.floor(now.getTime() / 1000) + RENDER_TOKEN_MINUTES * 60;
  return `${exp}.${sign(id, exp)}`;
}

export function verifyRenderToken(id: number, token: string | null | undefined, now = new Date()): boolean {
  const [expText, sig] = (token ?? "").split(".");
  const exp = Number(expText);
  if (!Number.isInteger(exp) || !sig || exp < now.getTime() / 1000) return false;
  return safeEquals(sig, sign(id, exp));
}

export const renderPageUrl = (id: number, token: string) => `${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/rendu/animation/${id}?t=${encodeURIComponent(token)}`;

/** Blob pathnames of an animation's MP4s: the upload route only accepts these. */
export const blobPrefix = (id: number) => `marketing/animations/${id}-`;

function renderConfig() {
  const token = process.env.GITHUB_RENDER_TOKEN ?? "";
  const repo = process.env.GITHUB_RENDER_REPO || (process.env.VERCEL_GIT_REPO_OWNER && process.env.VERCEL_GIT_REPO_SLUG ? `${process.env.VERCEL_GIT_REPO_OWNER}/${process.env.VERCEL_GIT_REPO_SLUG}` : "");
  return { token, repo, ref: process.env.GITHUB_RENDER_REF || "main" };
}

/** Whether a render can run without a person (Vercel Sandbox, or the GitHub workflow is configured). */
export function headlessRenderEnabled(): boolean {
  if (sandboxRunnerEnabled()) return true;
  const c = renderConfig();
  return Boolean(c.token && c.repo);
}

/** A render left "rendering" longer than this is marked failed, so it can be asked again. */
export const RENDER_GIVE_UP_MINUTES = 30;

/**
 * Has the MP4 rendered in a headless Chrome: on a Vercel Sandbox, or by the
 * GitHub workflow when it is configured and the sandbox refuses. Without
 * either, says so: Ben (or a browser agent) opens the export page instead.
 * busy: every machine is taken, the same render may be asked again later.
 */
/** What a render needs before the browser opens: clips ready, the free plans' code, the voice. An error, or null. */
async function prepareRender(id: number, now: Date, by = "admin"): Promise<string | null> {
  const clipsNotReady = await pendingClips(id);
  if (clipsNotReady) return clipsNotReady;
  const row = await prisma.marketingAnimation.findUnique({ where: { id }, select: { storyboard: true } });
  const board = row?.storyboard ? storyboardSchema.safeParse(JSON.parse(row.storyboard)) : null;
  const unclear = board?.success ? unclearStory(board.data) : null;
  if (unclear) return unclear;
  // The voice-over is never forgotten: read now if missing or out of date, and first: the drawings follow its real length.
  await ensureVoice(id, by);
  // The free plans' drawing code (piste 12), written by Claude before the render.
  const code = await (await import("./free-code-server")).ensureFreeCode(id, now).catch(() => null);
  // A film has no template to hide behind: a plan that is not drawn is said, never replaced in silence.
  if (board?.success && isFilm(board.data) && (!code || code.failed.length)) return `Dessin à refaire : ${code?.failed.join(" ; ") || "Claude n'a pas répondu"}. Relancez le rendu.`;
  return null;
}

/** The workflow inputs of one render: the signed page (this animation only, RENDER_TOKEN_MINUTES). Pure but for the signature. */
export function renderJobInputs(id: number, now = new Date()): { workflow: "render-animation.yml"; inputs: { animation_id: string; render_url: string }; expiresAt: string } {
  return { workflow: "render-animation.yml", inputs: { animation_id: String(id), render_url: renderPageUrl(id, renderToken(id, now)) }, expiresAt: new Date(now.getTime() + RENDER_TOKEN_MINUTES * 60_000).toISOString() };
}

/**
 * A render the app cannot start itself (its GitHub token cannot dispatch the
 * workflow): the same job, handed to a runner that can (an agent with access
 * to the repository dispatches render-animation.yml with these inputs). The
 * page renders this one animation and uploads its MP4, for 45 minutes.
 */
export async function renderJob(id: number, now = new Date()): Promise<Result<ReturnType<typeof renderJobInputs>>> {
  const row = await prisma.marketingAnimation.findUnique({ where: { id }, select: { id: true } });
  if (!row) return { ok: false, error: `Aucune animation n°${id}.` };
  const notReady = await prepareRender(id, now);
  if (notReady) return { ok: false, error: notReady };
  await prisma.marketingAnimation.update({ where: { id }, data: { status: "rendering", error: null, renderRequestedAt: now } });
  return { ok: true, ...renderJobInputs(id, now) };
}

export async function requestRender(id: number, now = new Date(), by = "admin"): Promise<{ ok: true; message: string } | { ok: false; error: string; busy?: boolean }> {
  const row = await prisma.marketingAnimation.findUnique({ where: { id }, select: { id: true, status: true, renderRequestedAt: true } });
  if (!row) return { ok: false, error: `Aucune animation n°${id}.` };
  if (row.status === "rendering" && row.renderRequestedAt && now.getTime() - row.renderRequestedAt.getTime() < RENDER_GIVE_UP_MINUTES * 60_000) {
    return { ok: true, message: "Rendu déjà en cours : la vidéo sera prête dans quelques minutes." };
  }
  const notReady = await prepareRender(id, now, by);
  if (notReady) return { ok: false, error: notReady };
  const launched = async () => {
    await prisma.marketingAnimation.update({ where: { id }, data: { status: "rendering", error: null, renderRequestedAt: now } });
    return { ok: true as const, message: "Rendu lancé : la vidéo MP4 sera prête dans 2 à 5 minutes (get_animation pour suivre)." };
  };
  const c = renderConfig();
  if (sandboxRunnerEnabled()) {
    const token = renderToken(id, now);
    const started = await startOnSandbox({ kind: "animation", id, env: { RENDER_URL: renderPageUrl(id, token) }, report: { url: `${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/api/marketing/animations/${id}/rendu`, token } });
    if (started.ok) return launched();
    if (started.busy || !c.token || !c.repo) return started;
  }
  if (!c.token || !c.repo) {
    return { ok: false, error: `Rendu automatique non disponible : il tourne sur Vercel, ou sur GitHub avec GITHUB_RENDER_TOKEN. En attendant, ouvrez ${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/admin/marketing/animations/${id} et cliquez « Exporter en MP4 ».` };
  }
  const response = await fetch(`https://api.github.com/repos/${c.repo}/actions/workflows/render-animation.yml/dispatches`, {
    method: "POST",
    headers: { Authorization: `Bearer ${c.token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "Content-Type": "application/json" },
    body: JSON.stringify({ ref: c.ref, inputs: { animation_id: String(id), render_url: renderPageUrl(id, renderToken(id, now)) } }),
    signal: AbortSignal.timeout(15_000),
  }).catch((e: unknown) => ({ ok: false, status: 0, text: async () => String(e) }) as const);
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 160);
    console.error(`[motion] GitHub dispatch ${response.status}: ${detail}`);
    return { ok: false, error: response.status === 401 || response.status === 403 || response.status === 404 ? `GitHub a refusé le lancement du rendu (${response.status}) : vérifiez GITHUB_RENDER_TOKEN (droit Actions en écriture sur ${c.repo}). Un agent qui a accès au dépôt peut lancer ce rendu lui-même : animations render_job.` : `GitHub a répondu ${response.status}. Réessayez dans un instant.` };
  }
  return launched();
}

/** Why the MP4 cannot be made yet: a scene's clip still being generated, or failed. Null when all are ready. */
export async function pendingClips(id: number): Promise<string | null> {
  const view = await getAnimation(id, { sync: true });
  if (!view) return `Aucune animation n°${id}.`;
  const failed = view.clips.filter((c) => c.status === "failed");
  if (failed.length) return `Plan MiniMax en échec (n° ${failed.map((c) => c.id).join(", ")}) : relancez-le ou retirez-le de sa scène.`;
  const waiting = clipIds(view.storyboard).filter((cid) => !view.clips.some((c) => c.id === cid && c.ready));
  return waiting.length ? `Plans MiniMax pas encore prêts (n° ${waiting.join(", ")}) : réessayez dans quelques minutes.` : null;
}

/** Records the uploaded MP4 (from the admin export or the headless render). */
export async function attachRender(id: number, pathname: string, now = new Date()): Promise<Result<object>> {
  if (!pathname.startsWith(blobPrefix(id)) || !pathname.endsWith(".mp4")) return { ok: false, error: "Fichier inattendu." };
  const row = await prisma.marketingAnimation.findUnique({ where: { id }, select: { id: true, kind: true, longVideoId: true } });
  if (!row) return { ok: false, error: `Aucune animation n°${id}.` };
  await prisma.marketingAnimation.update({ where: { id }, data: { status: "ready", error: null, blobPathname: pathname, renderedAt: now } });
  // Its machine first: a chapter waiting for one can then start.
  await releaseMachine("animation", id);
  // A video for another brand waits for Ben's validation before it is delivered (lib/production).
  if (row.kind === EXTERNAL_KIND) await (await import("@/lib/production/server")).onMissionRendered(id, pathname, now);
  // A chapter of a long video: the last one rendered starts the assembly (piste 10).
  if (row.longVideoId) await (await import("./long-server")).advanceLongVideo(row.longVideoId, now).catch(() => null);
  // A studio video on autopilot: its publication is prepared and Ben's validation asked (piste 13).
  else await (await import("./autopilot")).onAutopilotRendered(id, now).catch(() => null);
  return { ok: true };
}

/** Records the carousel PDF the render made with the MP4 (lot 6). */
export async function attachCarousel(id: number, pathname: string): Promise<Result<object>> {
  if (!pathname.startsWith(blobPrefix(id)) || !pathname.endsWith(".pdf")) return { ok: false, error: "Fichier inattendu." };
  const row = await prisma.marketingAnimation.findUnique({ where: { id }, select: { id: true } });
  if (!row) return { ok: false, error: `Aucune animation n°${id}.` };
  await prisma.marketingAnimation.update({ where: { id }, data: { carouselPathname: pathname } });
  return { ok: true };
}

/**
 * A failure told by a render machine. Heard only about the render under way:
 * a machine thrown away once its MP4 is recorded, or replaced by a newer one,
 * sees its browser close and may still say it failed (23/12).
 */
export async function reportRenderFailure(id: number, error: string, token: string | null): Promise<void> {
  const row = await prisma.marketingAnimation.findUnique({ where: { id }, select: { status: true, renderRequestedAt: true } });
  if (row?.status !== "rendering") return;
  const askedAt = (Number(token?.split(".")[0]) - RENDER_TOKEN_MINUTES * 60) * 1000;
  if (row.renderRequestedAt && askedAt < row.renderRequestedAt.getTime() - 2_000) return;
  await failRender(id, error);
}

export async function failRender(id: number, error: string): Promise<void> {
  await prisma.marketingAnimation.updateMany({ where: { id }, data: { status: "failed", error: error.slice(0, 300) } });
  await releaseMachine("animation", id);
  await (await import("@/lib/production/server")).onMissionRenderFailed(id, error);
}

/** Renders asked long ago and never delivered are marked failed (called on reads). */
export async function expireStaleRenders(now = new Date()): Promise<void> {
  await prisma.marketingAnimation.updateMany({
    where: { status: "rendering", renderRequestedAt: { lt: new Date(now.getTime() - RENDER_GIVE_UP_MINUTES * 60_000) } },
    data: { status: "failed", error: "Le rendu n'a pas abouti : relancez-le." },
  });
  // Their missions say so too.
  await prisma.productionMission.updateMany({ where: { status: "requested", animation: { status: "failed" } }, data: { status: "failed", error: "Le rendu n'a pas abouti : relancez-le." } });
}

/**
 * Gives an animation its voice-over (lot 6; plan by plan since the rapport
 * studio vidéo, piste 2): each plan's line is read on its own by MiniMax, so
 * its real length is known; the plans are fitted to their lines (the
 * estimated fitting stays as the safety net) and each line starts with its
 * plan. MiniMax bills by character: the same words cost the same, in one
 * call or in several. A failure leaves the video without voice, never
 * without its picture.
 */
export async function addVoiceover(id: number, by = "admin"): Promise<Result<{ seconds: number }>> {
  const row = await prisma.marketingAnimation.findUnique({ where: { id }, select: { id: true, storyboard: true, kind: true, brandVersionId: true, longVideoId: true } });
  if (!row) return { ok: false, error: `Aucune animation n°${id}.` };
  if (missionBound(row)) return { ok: false, error: EXTERNAL_REFUSED };
  const { voice } = await mediaFor(row);
  const parsed = storyboardSchema.safeParse(JSON.parse(row.storyboard));
  if (!parsed.success) return { ok: false, error: "Storyboard illisible." };
  const unclear = unclearStory(parsed.data);
  if (unclear) return { ok: false, error: unclear };
  // The safety net first: plans too short for their estimated lines are lengthened (Ben, 11/12).
  const estimated = fitPlansToVoice(parsed.data);
  const lines = planLines(estimated);
  if (!lines.some(Boolean)) return { ok: false, error: "Rien à lire dans cette vidéo." };
  const spend = await gateSpend({ brand: await brandOfAnimation(row), usd: speechCost(lines.filter(Boolean).join(" ")), what: "voix off", by, animationId: row.longVideoId ? null : row.id, longVideoId: row.longVideoId });
  if (!spend.ok) return spend;
  const read: Array<{ pathname: string; seconds: number } | null> = [];
  for (const [i, line] of lines.entries()) {
    if (!line) {
      read.push(null);
      continue;
    }
    const speech = await generateSpeech(line, voice);
    if (!speech.ok) return { ok: false, error: `Voix off du plan ${i + 1} : ${speech.error}` };
    const file = await put(`marketing/voices/animation-${id}-plan-${i + 1}.mp3`, Buffer.from(speech.bytes), { access: "private", contentType: "audio/mpeg", addRandomSuffix: true });
    read.push({ pathname: file.pathname, seconds: speech.seconds ?? secondsFor(line) });
  }
  const said = read.map((r) => r?.seconds ?? 0);
  // Each plan as long as its line really lasts; the video ends after the last one.
  const fitted = fitPlansToLines(estimated, said);
  const end = voiceEnd(fitted, said);
  const last = lengthenLastPlan(fitted, end + 0.8);
  // The words it was read from: when they change, the voice is read again (ensureVoice).
  await prisma.marketingAnimation.update({ where: { id }, data: { storyboard: JSON.stringify({ ...last, voice: { pathname: "", seconds: Math.round(end * 10) / 10, text: voiceKey(last), lines: read } }) } });
  return { ok: true, seconds: Math.round(end * 10) / 10 };
}

/**
 * The voice-over without a button (Ben, 11/12): read by MiniMax as soon as
 * the words are saved, and again whenever they change; skipped with
 * « Sans voix off ». A failure leaves the video with its music.
 */
export async function ensureVoice(id: number, by = "admin"): Promise<{ state: "fresh" | "made" | "off" | "failed"; error?: string }> {
  if (!minimaxEnabled()) return { state: "off" };
  const row = await prisma.marketingAnimation.findUnique({ where: { id }, select: { storyboard: true } });
  const parsed = row ? storyboardSchema.safeParse(JSON.parse(row.storyboard)) : null;
  if (!parsed?.success) return { state: "failed", error: "Storyboard illisible." };
  if (parsed.data.noVoice || unclearStory(parsed.data)) return { state: "off" };
  if (!voiceDue(parsed.data)) return { state: "fresh" };
  const r = await addVoiceover(id, by).catch((e: unknown) => ({ ok: false as const, error: e instanceof Error ? e.message : "voix off interrompue" }));
  return r.ok ? { state: "made" } : { state: "failed", error: r.error };
}

/**
 * « Produire la vidéo finale » (Ben, 11/12): one click, the finished MP4.
 * The writing AI writes the storyboard (with 1 to 3 MiniMax shots when
 * MiniMax is configured), the clips are launched, and the app mounts the
 * video on its own once they are ready (advanceFinalVideo, from the page and
 * every 15 minutes): failed clips are left out, the voice-over is read, the
 * render is asked. Nothing is published.
 */
export async function produceFinalVideo(
  input: { postId?: number; blogPostId?: number; cohortId?: number; format?: MotionFormat; brief?: string; voice?: boolean; footage?: boolean; createdBy: string },
  now = new Date(),
): Promise<Result<{ animation: AnimationView; state: FinalState; message: string }>> {
  if (!headlessRenderEnabled()) return { ok: false, error: "Le montage automatique n'est pas disponible ici : il tourne sur Vercel (page Santé)." };
  if (!input.postId && !input.blogPostId) return { ok: false, error: "Donnez un post (postId) ou un article (blogPostId)." };
  const made = await createAnimation({ postId: input.postId, blogPostId: input.blogPostId, cohortId: input.cohortId, format: input.format, brief: input.brief, footage: input.footage ?? minimaxEnabled(), createdBy: input.createdBy });
  if (!made.ok) return made;
  await prisma.marketingAnimation.update({ where: { id: made.animation.id }, data: { autoRender: input.voice === false ? "silent" : "voice" } });
  // A film goes on by itself, one step per call: its story alone has already taken its time here.
  if (isFilm(made.animation.storyboard)) {
    await continueFilm(made.animation.id);
    return { ok: true, animation: (await getAnimation(made.animation.id))!, state: "writing", message: `Récit écrit. ${FILM_NEXT}` };
  }
  const step = await advanceFinalVideo(made.animation.id, now);
  return { ok: true, animation: (await getAnimation(made.animation.id))!, state: step.state, message: step.message };
}

export type FinalState = "writing" | "filming" | "drawing" | "rendering" | "failed" | "idle";

/** A step of a film gives its place back after this long without a sign of life (every server call ends within 5 minutes). */
const FILM_STEP_MINUTES = 6;
/** Plans drawn in one step: a chapter's many plans go in several, each one kept before the next. */
const DRAWINGS_PER_STEP = 10;
const FILM_WAITING = ["voice", "silent", "voice:busy", "silent:busy"];

/** What Claude is told about a video's brand when it takes its story again. */
async function filmContext(row: Row, storyboard: Storyboard): Promise<import("./film-server").FilmContext | null> {
  const { attributionOf } = await import("./free-code-server");
  const attribution = await attributionOf(row.id, row);
  const charter = row.kind === EXTERNAL_KIND ? await externalCharter(row.id) : null;
  if (row.kind === EXTERNAL_KIND && !charter) return null;
  const cta = storyboard.scenes.at(-1);
  // A chapter of a long video is taken again knowing the plan around it.
  const long = row.longVideoId && storyboard.chapter ? await prisma.longVideo.findUnique({ where: { id: row.longVideoId }, select: { plan: true } }) : null;
  const plan = long?.plan as unknown as import("./long-server").LongPlan | undefined;
  const chapter = plan?.chapters[storyboard.chapter!.index] ? chapterInput(plan, storyboard.chapter!.index) : null;
  return {
    format: (row.format in MOTION_FORMATS ? row.format : "vertical") as MotionFormat,
    seconds: chapter?.seconds ?? Math.min(MAX_TOTAL_SECONDS, (row.research as ResearchRecord | null)?.seconds ?? 30),
    ...(chapter ? { chapter } : {}),
    footage: storyboard.scenes.some((s) => Boolean(s.shot)),
    silent: Boolean(storyboard.noVoice),
    url: cta?.type === "cta" ? cta.url : "",
    kind: row.kind === "ia" ? "ia" : "cert",
    ...(charter ? { brand: { kit: charter.kit, profile: charter.profile, language: charter.kit.voice.languages[0], missionId: attribution?.mission ?? `brand-${charter.kit.brand_id}` } } : {}),
    ...(attribution ? { attribution } : {}),
  };
}

/**
 * The story of a film taken again by Claude, then read again by a fresh eye:
 * with its remarks, or with what the direction asks to change (`wish`).
 * `mission`: called by the mission itself (lib/production), which alone may
 * take the story of its video again.
 */
export async function rewriteFilm(id: number, wish = "", now = new Date(), { mission = false } = {}): Promise<Result<{ animation: AnimationView }>> {
  const row = await prisma.marketingAnimation.findUnique({ where: { id } });
  if (!row) return { ok: false, error: `Aucune animation n°${id}.` };
  if (!mission && missionBound(row)) return { ok: false, error: EXTERNAL_REFUSED };
  const { storyboard } = toView(row);
  if (!isFilm(storyboard)) return { ok: false, error: "Cette vidéo suit les anciens gabarits : modifiez ses plans dans l'éditeur, ou refaites-la à partir d'une demande." };
  const context = await filmContext(row, storyboard);
  if (!context) return { ok: false, error: "Charte de la marque introuvable." };
  const { improveFilm } = await import("./film-server");
  const r = await improveFilm(storyboard, context, wish.trim().slice(0, 1000), now);
  if (!r.ok) return r;
  const updated = await prisma.marketingAnimation.update({ where: { id }, data: { storyboard: JSON.stringify(r.storyboard), status: "draft", error: null, blobPathname: null, renderedAt: null } });
  return { ok: true, animation: await withClips(updated) };
}

/** One plan of a film drawn again by Claude, from what the direction says is wrong. Its words, its voice and its clip do not change. */
export async function redrawPlan(id: number, index: number, fault: string, now = new Date()): Promise<Result<{ animation: AnimationView }>> {
  const row = await prisma.marketingAnimation.findUnique({ where: { id } });
  if (!row) return { ok: false, error: `Aucune animation n°${id}.` };
  if (missionBound(row)) return { ok: false, error: EXTERNAL_REFUSED };
  const { storyboard, format } = toView(row);
  const scene = storyboard.scenes[index];
  if (!scene) return { ok: false, error: `Pas de plan ${index + 1}.` };
  if (!isFilm(storyboard) || (scene.type !== "free" && scene.type !== "cta")) return { ok: false, error: "Ce plan suit un ancien gabarit : modifiez-le dans l'éditeur." };
  if (!fault.trim()) return { ok: false, error: "Dites ce qui ne va pas dans ce plan." };
  const { attributionOf, brandName, codeFilmPlan } = await import("./free-code-server");
  const attribution = await attributionOf(id, row);
  const model = await (await import("./drawing-server")).drawingModelOf(row);
  const r = await codeFilmPlan({ storyboard, index, format, model, brand: brandName(row), previous: scene.code ?? "", fault: fault.trim().slice(0, 1000), ...(attribution ? { attribution } : {}) }, now);
  if (!r.ok) return { ok: false, error: `Plan ${index + 1} non refait : ${r.error}` };
  const scenes = storyboard.scenes.map((s, i) => (i === index ? { ...s, code: r.code } : s));
  const updated = await prisma.marketingAnimation.update({ where: { id }, data: { storyboard: JSON.stringify({ ...storyboard, scenes }), status: "draft", error: null, blobPathname: null, renderedAt: null } });
  return { ok: true, animation: await withClips(updated) };
}

/**
 * The real pictures of a film, looked at before it is mounted: the render's
 * page sends one still per plan, Claude says what is wrong, and only the
 * faulty plans are drawn again, once. The render goes on with the drawings
 * returned; a look that fails changes nothing.
 */
export async function lookAtFilm(id: number, rawStills: unknown, broken: Array<{ plan: number; why: string }> = [], now = new Date()): Promise<{ codes: Array<{ index: number; code: string }>; faults: string[]; lost: number[] }> {
  const none = { codes: [], faults: [], lost: [] as number[] };
  const row = await prisma.marketingAnimation.findUnique({ where: { id } });
  if (!row) return none;
  const { storyboard, format } = toView(row);
  const stills = validStills(rawStills, storyboard.scenes.length);
  if (!isFilm(storyboard) || stills.length !== storyboard.scenes.length) return none;
  const [{ claudeReady, lookAtStills }, { attributionOf, brandName, codeFilmPlan }] = await Promise.all([import("./film-server"), import("./free-code-server")]);
  if (!claudeReady()) return none;
  const attribution = await attributionOf(id, row);
  const seen = await lookAtStills({ storyboard, stills, ...(attribution ? { attribution } : {}) }, now);
  // A drawing that stops while it runs would stop the whole render: it is always made again.
  const stopped = broken.filter((b) => Number.isInteger(b.plan) && b.plan >= 0 && b.plan < storyboard.scenes.length).map((b) => ({ index: b.plan, what: `Le code s'arrête en cours de dessin : ${b.why.slice(0, 200)}` }));
  const faults = [...stopped, ...(seen.ok ? seen.value.filter((f) => !stopped.some((b) => b.index === f.index)) : [])];
  if (!faults.length) return none;
  const model = await (await import("./drawing-server")).drawingModelOf(row);
  const redone = await Promise.all(faults.map(async ({ index, what }) => {
    const scene = storyboard.scenes[index]!;
    const r = await codeFilmPlan({ storyboard, index, format, model, brand: brandName(row), previous: "code" in scene ? scene.code ?? "" : "", fault: what, ...(attribution ? { attribution } : {}) }, now);
    return r.ok ? { index, code: r.code } : null;
  }));
  const codes = redone.filter((c): c is { index: number; code: string } => c !== null);
  // A drawing that stops and could not be made again: the plan has none, and the next production makes it. No template takes its place.
  const lost = stopped.map((s) => s.index).filter((i) => !codes.some((c) => c.index === i));
  if (codes.length || lost.length) {
    const byIndex = new Map([...codes.map((c) => [c.index, c.code] as const), ...lost.map((i) => [i, ""] as const)]);
    await prisma.marketingAnimation.update({ where: { id }, data: { storyboard: JSON.stringify({ ...storyboard, scenes: storyboard.scenes.map((s, i) => (byIndex.has(i) ? { ...s, code: byIndex.get(i)! } : s)) }) } });
  }
  return { codes, faults: faults.map((f) => `plan ${f.index + 1} : ${f.what}`), lost };
}

/** Starts the next step of a film in a call of its own (each one may last minutes); the 15-minute tick takes over when it does not start. */
export async function continueFilm(id: number, now = new Date()): Promise<void> {
  const url = `${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/api/marketing/animations/${id}/suite`;
  await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ t: renderToken(id, now) }), signal: AbortSignal.timeout(8_000) }).catch((e: unknown) => console.warn("[film] étape suivante", id, e));
}

/**
 * One step of a film's production, in the order that never pays for
 * nothing: the story clear to a newcomer, then its voice, then the filmed
 * plans still wanted (each one photographed and checked first), then the
 * drawings, then the render. Each step runs in its own call.
 */
async function advanceFilm(row: Row, now: Date): Promise<{ state: FinalState; message: string }> {
  const id = row.id;
  const mode = row.autoRender!.startsWith("silent") ? "silent" : "voice";
  const claimed = await prisma.marketingAnimation.updateMany({
    where: { id, status: "draft", OR: [{ autoRender: mode }, { autoRender: `${mode}:busy`, updatedAt: { lt: new Date(now.getTime() - FILM_STEP_MINUTES * 60_000) } }] },
    data: { autoRender: `${mode}:busy` },
  });
  if (!claimed.count) return { state: "drawing", message: "Production en cours : la vidéo arrive ici toute seule." };
  // A chapter is paid for by whoever accepted the long video's quote.
  const long = row.longVideoId ? await prisma.longVideo.findUnique({ where: { id: row.longVideoId }, select: { acceptedBy: true } }) : null;
  const by = long?.acceptedBy ?? row.createdBy;
  /** The long video goes on: its next chapter starts, or its failure is said. */
  const tellLong = async () => {
    if (row.longVideoId) await (await import("./long-server")).advanceLongVideo(row.longVideoId, now).catch(() => null);
  };
  const next = async (state: FinalState, message: string) => {
    await prisma.marketingAnimation.update({ where: { id }, data: { autoRender: mode } });
    await continueFilm(id);
    return { state, message };
  };
  const stop = async (message: string) => {
    await prisma.marketingAnimation.update({ where: { id }, data: { autoRender: null } });
    await failRender(id, message);
    await tellLong();
    return { state: "failed" as const, message };
  };
  try {
    const view = await withClips((await prisma.marketingAnimation.findUnique({ where: { id } }))!, true);
    let board = view.storyboard;
    if (board.figures?.length) {
      // Only the sentences concerned are written again; a figure that resists stops here, it is never asked for ever.
      const again = await rewriteFilm(id, "", now);
      if (!again.ok) return stop(`Récit : ${again.error}`);
      const left = unsourcedFigures(again.animation.storyboard);
      return left ? stop(left) : next("writing", "Phrases aux chiffres sans source réécrites.");
    }
    if (unclearStory(board)) {
      const { FILM_ROUNDS } = await import("./film-server");
      if ((board.review?.rounds ?? 0) >= FILM_ROUNDS + 2) return stop(unclearStory(board)!);
      const again = await rewriteFilm(id, "", now);
      return again.ok ? next("writing", "Récit repris avec les remarques d'un regard neuf.") : stop(`Récit : ${again.error}`);
    }
    if (mode === "silent" && !board.noVoice) {
      board = { ...board, noVoice: true, voice: undefined };
      await prisma.marketingAnimation.update({ where: { id }, data: { storyboard: JSON.stringify(board) } });
    }
    if (!board.noVoice && minimaxEnabled() && voiceDue(board)) {
      const voice = await addVoiceover(id, by);
      return voice.ok ? next("filming", `Voix lue : ${voice.seconds} s.`) : stop(`Voix off : ${voice.error}`);
    }
    const wanted = board.scenes.some((s) => s.shot && !s.clip);
    if (wanted) {
      const shots = await generateShots(id, undefined, by);
      // Asked once only: a plan that was not ordered, whatever the reason, is drawn.
      const current = toView((await prisma.marketingAnimation.findUnique({ where: { id } }))!).storyboard;
      if (current.scenes.some((s) => s.shot && !s.clip)) {
        await prisma.marketingAnimation.update({ where: { id }, data: { storyboard: JSON.stringify({ ...current, scenes: current.scenes.map((s) => (s.shot && !s.clip ? { ...s, shot: undefined } : s)) }) } });
      }
      return next("filming", shots.ok ? shots.message : `Aucun plan filmé commandé : ${shots.error}`);
    }
    const coming = clipsStillComing(board, view.clips);
    if (coming.length) {
      await prisma.marketingAnimation.update({ where: { id }, data: { autoRender: mode } });
      return { state: "filming", message: `Plans filmés en préparation chez MiniMax (n° ${coming.join(", ")}) : la suite part toute seule dès qu'ils sont prêts.` };
    }
    const lost = board.scenes.some((s) => s.clip && !view.clips.some((c) => c.id === s.clip && c.ready));
    if (lost) {
      const settled = settleClips(board, new Set(view.clips.filter((c) => c.ready).map((c) => c.id)));
      if (!settled) return stop("Les plans filmés ont échoué et la vidéo ne tient plus sans eux : relancez la production.");
      board = settled;
      await prisma.marketingAnimation.update({ where: { id }, data: { storyboard: JSON.stringify(board) } });
    }
    if (row.longVideoId && (undrawn(board).length || (row.drawingBatch as { id?: string | null } | null)?.id)) {
      // A chapter is not waited for: its drawings are asked for in one batch, at half the price.
      const step = await (await import("./drawing-server")).drawInBatch(id, now);
      if (step.state === "stopped") return stop(step.message);
      if (step.state === "drawn") return next("drawing", step.message);
      await prisma.marketingAnimation.update({ where: { id }, data: { autoRender: mode } });
      // Its place goes to the next chapter while it waits.
      if (step.state === "sent") await tellLong();
      return { state: "drawing", message: step.message };
    }
    if (undrawn(board).length) {
      const code = await (await import("./free-code-server")).ensureFreeCode(id, now, DRAWINGS_PER_STEP);
      // Nothing drawn in a whole pass: another one would not do better.
      if (code.failed.length && !code.coded) return stop(`Dessin non fait : ${code.failed.join(" ; ")}`);
      return next("drawing", `${code.coded} plan${code.coded > 1 ? "s" : ""} dessiné${code.coded > 1 ? "s" : ""}.`);
    }
    const render = await requestRender(id, now, by);
    if (!render.ok && render.busy) {
      await prisma.marketingAnimation.update({ where: { id }, data: { autoRender: mode } });
      return { state: "drawing", message: "Toutes les machines de montage sont prises : le montage part dès qu'une se libère." };
    }
    if (!render.ok) return stop(render.error);
    await prisma.marketingAnimation.update({ where: { id }, data: { autoRender: "mounting" } });
    await tellLong();
    return { state: "rendering", message: "Montage final lancé : la vidéo MP4 sera prête dans quelques minutes." };
  } catch (e) {
    console.error("[film]", id, e);
    return stop(`Production interrompue : ${e instanceof Error ? e.message : "erreur inconnue"}`);
  }
}

/** What follows the story of a film, said to whoever asked for it. */
export const FILM_NEXT = "La suite part toute seule : la voix, les plans filmés utiles, le dessin de chaque plan, puis le montage (environ 10 minutes). Vous pouvez fermer la page.";

/** Has a written film made, up to its MP4: every step that is already done is kept. */
export async function produceFilm(id: number): Promise<Result<{ message: string }>> {
  const row = await prisma.marketingAnimation.findUnique({ where: { id } });
  if (!row) return { ok: false, error: `Aucune animation n°${id}.` };
  if (missionBound(row)) return { ok: false, error: EXTERNAL_REFUSED };
  if (row.status === "rendering") return { ok: true, message: "Montage déjà en cours." };
  const { storyboard } = toView(row);
  if (!isFilm(storyboard)) return { ok: false, error: "Cette vidéo suit les anciens gabarits : lancez son rendu depuis l'éditeur." };
  if (!headlessRenderEnabled()) return { ok: false, error: "Le montage automatique n'est pas disponible ici." };
  await prisma.marketingAnimation.update({ where: { id }, data: { status: "draft", error: null, autoRender: storyboard.noVoice ? "silent" : "voice" } });
  await continueFilm(id);
  return { ok: true, message: FILM_NEXT };
}

/** The MP4 asked for: a film that still misses a step goes through its own production, any other video is mounted at once. */
export async function launchRender(id: number, now = new Date(), by = "admin"): Promise<{ ok: true; message: string } | { ok: false; error: string; busy?: boolean }> {
  const row = await prisma.marketingAnimation.findUnique({ where: { id }, select: { status: true, storyboard: true } });
  const board = row ? storyboardSchema.safeParse(JSON.parse(row.storyboard)) : null;
  if (row && row.status !== "rendering" && board?.success && isFilm(board.data)) {
    const b = board.data;
    if (unclearStory(b) || voiceDue(b) || undrawn(b).length || b.scenes.some((s) => s.shot && !s.clip)) return produceFilm(id);
  }
  return requestRender(id, now, by);
}

/** The open page asks how a video is doing: a film's next step starts on its own (the page never waits for it), another video advances here. */
export async function tickVideo(id: number): Promise<void> {
  const row = await prisma.marketingAnimation.findUnique({ where: { id }, select: { status: true, autoRender: true, storyboard: true } });
  if (!row || row.status !== "draft" || !row.autoRender) return;
  const board = storyboardSchema.safeParse(JSON.parse(row.storyboard));
  if (!board.success || !isFilm(board.data)) await advanceFinalVideo(id);
  else if (row.autoRender === "voice" || row.autoRender === "silent") await continueFilm(id);
}

/** One step of a final video: waits for its clips, or settles the storyboard, reads the voice and asks the render. */
export async function advanceFinalVideo(id: number, now = new Date()): Promise<{ state: FinalState; message: string }> {
  const row = await prisma.marketingAnimation.findUnique({ where: { id } });
  if (!row || !FILM_WAITING.includes(row.autoRender ?? "") || row.status !== "draft") return { state: "idle", message: "" };
  if (isFilm(toView(row).storyboard)) return advanceFilm(row, now);
  const view = await withClips(row, true);
  const coming = clipsStillComing(view.storyboard, view.clips);
  if (coming.length) return { state: "filming", message: `Plans filmés en préparation chez MiniMax (n° ${coming.join(", ")}) : le montage final partira tout seul dès qu'ils seront prêts.` };
  // One caller mounts it (the page and the 15-minute tick may arrive together).
  const claimed = await prisma.marketingAnimation.updateMany({ where: { id, status: "draft", autoRender: row.autoRender }, data: { autoRender: "mounting" } });
  if (!claimed.count) return { state: "idle", message: "" };
  const settled = settleClips(view.storyboard, new Set(view.clips.filter((c) => c.ready).map((c) => c.id)));
  if (!settled) {
    await failRender(id, "Les plans filmés ont échoué et la vidéo ne tient plus sans eux : relancez « Produire la vidéo finale ».");
    return { state: "failed", message: "Les plans filmés ont échoué : relancez la production." };
  }
  const before = view.storyboard.scenes;
  const reshaped = settled.scenes.length !== before.length || settled.scenes.some((sc, i) => sc.type !== before[i]!.type || (sc.clip ?? null) !== (before[i]!.clip ?? null));
  if (reshaped) {
    // Scenes changed: a voice read on the old ones would no longer match.
    await prisma.marketingAnimation.update({ where: { id }, data: { storyboard: JSON.stringify({ ...settled, voice: undefined }) } });
  }
  // The render reads the voice-over (ensureVoice) unless the video was asked silent.
  if (row.autoRender === "silent") {
    const current = await prisma.marketingAnimation.findUnique({ where: { id }, select: { storyboard: true } });
    if (current) await prisma.marketingAnimation.update({ where: { id }, data: { storyboard: JSON.stringify({ ...JSON.parse(current.storyboard), noVoice: true, voice: undefined }) } });
  }
  const render = await requestRender(id, now);
  if (!render.ok) {
    await failRender(id, render.error);
    return { state: "failed", message: render.error };
  }
  return { state: "rendering", message: "Montage final lancé : la vidéo MP4 sera prête dans 2 à 5 minutes." };
}

/** Every 15 minutes: the final videos still waiting for their clips (the last 6 hours), and those whose drawings are being made (a day at most). */
export async function advancePendingFinalVideos(now = new Date()): Promise<number> {
  const rows = await prisma.marketingAnimation.findMany({ where: { autoRender: { in: FILM_WAITING }, status: "draft", OR: [{ createdAt: { gt: new Date(now.getTime() - 6 * 3_600_000) } }, { drawingBatch: { not: Prisma.DbNull } }] }, select: { id: true, storyboard: true }, take: 20 });
  for (const r of rows) {
    const board = storyboardSchema.safeParse(JSON.parse(r.storyboard ?? "null"));
    // A film's step may last minutes, longer than this tick: it runs in its own call.
    if (board.success && isFilm(board.data)) await continueFilm(r.id, now);
    else await advanceFinalVideo(r.id, now).catch((e: unknown) => console.error("[motion] vidéo finale", r.id, e));
  }
  return rows.length;
}

/**
 * « Audit et correction » (Ben, 11/12): the editor's current words (saved or
 * not) judged by ChatGPT against the brand's criteria, with a corrected
 * version. Nothing is saved: Ben keeps the correction or undoes it.
 */
/** Plans' images an audit may look at: small JPEG or PNG data URLs, one per plan at most. Pure, tested. */
export function validStills(stills: unknown, plans: number): string[] {
  if (!Array.isArray(stills)) return [];
  return stills.filter((s): s is string => typeof s === "string" && /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(s) && s.length <= STILL_DATA_MAX).slice(0, plans);
}
/** Largest image of a plan sent to the audit (a thumbnail, not the full frame). */
export const STILL_DATA_MAX = 400_000;

/**
 * The audit of a video made for another brand (rapport studio vidéo, piste 8,
 * on the #193 engine): its kit's rules, its facts only, billed to the
 * mission, while the mission is still in production; a correction that
 * would put a figure the facts do not supply on screen is not proposed.
 */
async function auditMissionAnimation(id: number, storyboard: Storyboard, stills?: unknown): Promise<Result<{ audit: AuditResult }>> {
  const mission = await prisma.productionMission.findUnique({ where: { animationId: id }, select: { status: true, brandKit: true, motionProfile: true, mission: true, missionId: true } });
  if (!mission) return { ok: false, error: "Mission de cette vidéo introuvable." };
  if (mission.status !== "requested") return { ok: false, error: "Mission en attente de validation ou close : sa vidéo ne se corrige plus." };
  const kit = brandKitSchema.safeParse(mission.brandKit);
  if (!kit.success) return { ok: false, error: "Charte de la marque illisible." };
  const profile = mission.motionProfile ? motionProfileSchema.safeParse(mission.motionProfile) : null;
  const body = mission.mission as { facts?: MissionFact[]; brief?: { language?: string } };
  const facts = body.facts ?? [];
  const images = validStills(stills, storyboard.scenes.length);
  const r = await auditStoryboard({
    kind: "cert",
    storyboard,
    ...(images.length === storyboard.scenes.length ? { stills: images } : {}),
    facts: factsForBrand(facts),
    destination: { forModel: `le site de ${kit.data.signature}`, url: displayUrl(kit.data.cta_url) },
    brand: { kit: kit.data, profile: profile?.success ? profile.data : null, language: body.brief?.language, missionId: mission.missionId },
  });
  if (!r.ok) return r;
  if (r.result.changed) {
    const { sceneTexts } = await import("@/lib/production/server");
    const outside = numbersOutsideFacts(sceneTexts(r.result.storyboard), facts);
    if (outside.length) return { ok: false, error: `La correction proposée affichait des chiffres absents des faits de la marque (${outside.slice(0, 4).join(", ")}) : rien n'est proposé. Relancez l'audit.` };
  }
  return { ok: true, audit: r.result };
}

export async function auditAnimation(id: number, draft: unknown, stills?: unknown): Promise<Result<{ audit: AuditResult }>> {
  const row = await prisma.marketingAnimation.findUnique({ where: { id }, select: { kind: true, postId: true } });
  if (!row) return { ok: false, error: `Aucune animation n°${id}.` };
  const parsed = storyboardSchema.safeParse(draft);
  if (!parsed.success) return { ok: false, error: `Scénario incomplet : ${parsed.error.issues[0]?.message ?? "corrigez les plans signalés"}.` };
  if (row.kind === EXTERNAL_KIND) return auditMissionAnimation(id, parsed.data, stills);
  const kind: MarketingKind = row.kind === "ia" ? "ia" : "cert";
  const ctx = row.postId ? await postContext(row.postId) : null;
  const editorial = editorialForModel(await loadEditorial(ctx?.ok ? ctx.kind : kind));
  const images = validStills(stills, parsed.data.scenes.length);
  const r = await auditStoryboard({
    kind: ctx?.ok ? ctx.kind : kind,
    storyboard: parsed.data,
    // The pictures too (piste 8), when the editor drew them: one per plan, or none.
    ...(images.length === parsed.data.scenes.length ? { stills: images } : {}),
    editorial,
    ...(ctx?.ok ? { facts: factsForModel(ctx.facts), post: ctx.post.text, destination: { forModel: ALL_DESTINATIONS[ctx.destination].forModel, url: displayUrl(destinationUrl(ctx.destination)) } } : {}),
  });
  return r.ok ? { ok: true, audit: r.result } : r;
}

/* Still pictures (mission 2, piste 6). */

/** MiniMax's aspect ratio for a video format (it has no 4:5: portrait is drawn in 3:4 and covered). */
const IMAGE_ASPECT: Record<MotionFormat, string> = { vertical: "9:16", square: "1:1", portrait: "3:4", landscape: "16:9" };
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
/** Largest picture taken from a free bank. */
export const FREE_IMAGE_MAX_BYTES = 8_000_000;

export type StudioImageView = { id: number; origin: string; title: string; author: string | null; licence: string; licenceUrl: string | null; sourceUrl: string | null; credit: string };

const imageView = (r: { id: number; origin: string; title: string; author: string | null; licence: string; licenceUrl: string | null; sourceUrl: string | null }): StudioImageView => ({ ...r, credit: creditLine(r) });

/** The pictures of a video, with their source and licence (the admin shows them; the publication credits them). */
export async function animationImages(id: number): Promise<StudioImageView[]> {
  const rows = await prisma.studioImage.findMany({ where: { animationId: id }, orderBy: { id: "asc" }, select: { id: true, origin: true, title: true, author: true, licence: true, licenceUrl: true, sourceUrl: true } });
  return rows.map(imageView);
}

/** A free picture for the query: Openverse first, then Wikimedia Commons; commercial licences only. */
async function findFreeImage(query: string, aspect: number): Promise<FreeImage | null> {
  for (const url of [openverseSearchUrl(query), commonsSearchUrl(query)]) {
    const res = await fetch(url, { headers: { accept: "application/json", "user-agent": "studio-video/1.0" }, signal: AbortSignal.timeout(10_000) }).catch(() => null);
    if (!res?.ok) continue;
    const json = await res.json().catch(() => null);
    const pick = pickImage(url.includes("openverse") ? readOpenverse(json) : readCommons(json), aspect);
    if (pick) return pick;
  }
  return null;
}

/**
 * Gives a plan a still picture, moved by the camera: generated by MiniMax
 * with the brand's charter (billed by MiniMax), or taken from a free bank
 * (Openverse, Wikimedia Commons) with its author and licence. With `cast`,
 * it is also the video's character or place: the first frame of its filmed
 * plans. A mission's video (EBOS) takes none until its cost counts them.
 */
export async function addSceneImage(id: number, sceneIndex: number, input: { source: "minimax"; prompt: string } | { source: "free"; query: string }, opts: { move?: CameraMove; cast?: boolean; veil?: "light"; by?: string } = {}): Promise<Result<{ image: StudioImageView; animation: AnimationView }>> {
  const row = await prisma.marketingAnimation.findUnique({ where: { id } });
  if (!row) return { ok: false, error: `Aucune animation n°${id}.` };
  if (missionBound(row)) return { ok: false, error: EXTERNAL_REFUSED };
  const view = toView(row);
  if (!view.storyboard.scenes[sceneIndex]) return { ok: false, error: `Pas de plan ${sceneIndex} (0 à ${view.storyboard.scenes.length - 1}).` };
  const { width, height } = MOTION_FORMATS[view.format];
  const media = await mediaFor(row);
  const brandId = typeof media.brand === "string" ? (media.brand === "ia" ? "ia" : "cissp") : (await externalCharter(id))?.kit.brand_id ?? "unknown";
  let bytes: Uint8Array;
  let type: string;
  let meta: { origin: string; title: string; author: string | null; licence: string; licenceUrl: string | null; sourceUrl: string | null; prompt: string | null };
  if (input.source === "minimax") {
    if (!minimaxEnabled()) return { ok: false, error: "MiniMax n'est pas configuré (MINIMAX_API_KEY)." };
    if (!input.prompt.trim()) return { ok: false, error: "Décrivez l'image (en anglais)." };
    const spend = await gateSpend({ brand: brandId, usd: MEDIA_PRICES.image, what: "image MiniMax", by: opts.by ?? "admin", animationId: row.longVideoId ? null : row.id, longVideoId: row.longVideoId });
    if (!spend.ok) return spend;
    const photo = await generatePhoto(input.prompt, IMAGE_ASPECT[view.format], media.brand);
    if (!photo.ok) return photo;
    bytes = photo.bytes;
    type = photo.type;
    meta = { origin: "minimax", title: input.prompt.trim().slice(0, 120), author: "MiniMax", licence: "Générée par IA", licenceUrl: null, sourceUrl: null, prompt: photo.prompt };
  } else {
    const found = await findFreeImage(input.query.trim(), width / height);
    if (!found) return { ok: false, error: `Aucune image libre de droits (usage commercial) pour « ${input.query} ».` };
    const got = await fetchPublic(found.fileUrl, { maxBytes: FREE_IMAGE_MAX_BYTES, timeoutMs: 15_000, deadlineMs: 25_000 });
    if (!got.ok) return { ok: false, error: `Image injoignable : ${got.error}` };
    if (!IMAGE_TYPES.has(got.type)) return { ok: false, error: "Ce fichier n'est pas une image JPEG, PNG ou WebP." };
    bytes = got.bytes;
    type = got.type;
    meta = { origin: found.origin, title: found.title, author: found.author, licence: found.licence, licenceUrl: found.licenceUrl, sourceUrl: found.sourceUrl, prompt: null };
  }
  const ext = type === "image/png" ? "png" : type === "image/webp" ? "webp" : "jpg";
  const file = await put(`marketing/stills/animation-${id}-plan-${sceneIndex + 1}.${ext}`, Buffer.from(bytes), { access: "private", contentType: type, addRandomSuffix: true });
  const image = await prisma.studioImage.create({ data: { animationId: id, brandId, ...meta, blobPathname: file.pathname, contentType: type } });
  const scenes = view.storyboard.scenes.map((sc, i) => (i === sceneIndex ? { ...sc, image: image.id, move: opts.move ?? sc.move ?? CAMERA_MOVES[(seedOf(view.storyboard) + i) % CAMERA_MOVES.length], ...(opts.veil ? { veil: opts.veil } : {}) } : sc));
  const updated = await prisma.marketingAnimation.update({ where: { id }, data: { storyboard: JSON.stringify({ ...view.storyboard, scenes, ...(opts.cast ? { cast: image.id } : {}) }), status: "draft", error: null, blobPathname: null, renderedAt: null } });
  return { ok: true, image: imageView(image), animation: await withClips(updated) };
}

/* From a simple request, with research (mission 2, piste 9). */

/** What a video made from a request keeps: the research, and how it was asked (so it can be written again from edited notes). */
export type ResearchRecord = Research & { orientation: Orientation; seconds: number; cohortId: number | null; /** What was ordered from the studio, when it was. */ order?: VideoOrder };

export type RequestInput = {
  /** A free sentence, or nothing when a topic of the bank is given. */
  request?: string;
  /** A page to start from (a news article, another brand's blog post…). */
  link?: string;
  /** A topic of the brand's bank: its title and angle are the request, its orientation the default. */
  topicId?: number;
  /** cissp, ia, or a stored brand; cissp by default (or the topic's). */
  brand?: string;
  /** This platform's brands: a cohort for the offer's facts (dates, prices). */
  cohortId?: number;
  format?: MotionFormat;
  /** Length aimed at, in seconds (a short: 15 to 40). */
  seconds?: number;
  orientation?: Orientation;
  footage?: boolean;
  /** The filmed plans are only written here: the production that follows orders them. */
  producing?: boolean;
  /** Made for an order (lib/studio/orders.ts): its texts are the matter, its language is the video's. */
  order?: VideoOrder;
  createdBy: string;
};

export type Writing = { kind: MarketingKind; facts: string; numberFacts: Array<{ value: string | number }>; destination: { forModel: string; url: string }; editorial?: string; brand?: StoryboardInput["brand"]; brandVersionId: number | null; signature: string; language: string; attribution?: { brand: string; mission: string } };

/**
 * The notes of an order: none are looked for when it brings its own text,
 * and a search that finds nothing does not stop it, its brief is enough.
 */
export async function researchFor(order: VideoOrder | undefined, input: Parameters<typeof runResearch>[0], now: Date): ReturnType<typeof runResearch> {
  const none = { ok: true as const, research: { request: input.request, link: input.link ?? null, notes: [], at: now.toISOString() } };
  if (order?.doc.source_text) return none;
  const found = await runResearch({ ...input, ...(order ? { ordered: true } : {}) }, now);
  return found.ok || !order ? found : none;
}

/** What the writer needs for a brand: its facts, its destination, its rules (its charter for another brand). */
export async function writingFor(brandId: string, cohortId: number | null, order?: VideoOrder): Promise<Result<{ w: Writing }>> {
  const billed = order ? { attribution: { brand: brandId, mission: orderMission(order.row) } } : {};
  if (brandId === "cissp" || brandId === "ia") {
    const kind: MarketingKind = brandId === "ia" ? "ia" : "cert";
    const cohort = cohortId ? await cohortFacts(cohortId) : null;
    if (cohortId && !cohort) return { ok: false, error: `Aucune cohorte n°${cohortId}.` };
    const facts = cohort ? factsForModel(cohort) : "Aucun fait sur l'offre fourni : n'affiche ni prix, ni date de cohorte, ni nombre de places.";
    const destination: Destination = kind === "ia" ? "ia_page" : "cohorte";
    return { ok: true, w: { kind, facts, numberFacts: numberTokens(facts).map((value) => ({ value })), destination: { forModel: ALL_DESTINATIONS[destination].forModel, url: displayUrl(destinationUrl(destination)) }, editorial: editorialForModel(await loadEditorial(kind)), brandVersionId: null, signature: kind === "ia" ? "Bâtisseur IA" : "CISSP Bootcamp", language: "fr", ...billed } };
  }
  const charter = await activeCharter(brandId);
  if (!charter?.versionId) return { ok: false, error: `Pas de charte enregistrée pour « ${brandId} » : importez-la dans Admin › Marques.` };
  const stored = (await brandFacts(brandId)).map((f) => ({ ...f, source_product: brandId, source_tool: "studio_brand" }));
  const kit = videoKit(charter.kit, order?.doc.language);
  const language = kit.voice.languages[0] ?? "fr";
  const attribution = billed.attribution ?? { brand: brandId, mission: `brand-${brandId}` };
  return {
    ok: true,
    w: { kind: "cert", facts: factsForBrand(stored), numberFacts: stored, destination: { forModel: `le site de ${kit.signature}`, url: order ? orderAddress(kit, order.doc.call_to_action.url) : shownAddress(kit) }, brand: { kit, profile: motionProfileOf(charter.profile), language, missionId: attribution.mission }, brandVersionId: charter.versionId, signature: kit.signature, language, attribution },
  };
}

/** Writes the script from the notes, kept to the notes' and the offer's figures, at the length asked. */
export async function scriptFromResearch(w: Writing, record: ResearchRecord, format: MotionFormat, footage: boolean, chapter?: StoryboardInput["chapter"]): Promise<Result<{ title: string; storyboard: Storyboard }>> {
  const seconds = chapter?.seconds ?? record.seconds;
  const order = record.order ? orderMatter(record.order.doc) : null;
  const allowed = [...w.numberFacts, ...notesAsFacts(record.notes), ...numberTokens(order ?? "").map((value) => ({ value }))] as unknown as MissionFact[];
  const written = await writeStoryboard({
    ...(chapter ? { chapter } : {}),
    kind: w.kind,
    facts: w.facts,
    allowed,
    editorial: w.editorial,
    destination: w.destination,
    footage,
    format,
    ...(w.brand ? { brand: w.brand } : {}),
    ...(w.attribution ? { attribution: w.attribution } : {}),
    ...(order ? { order } : {}),
    research: { request: record.request, notes: notesForWriter(record.notes), orientation: record.orientation, seconds },
  });
  if (!written.ok) return written;
  // Claude's story is kept: its sentences are put right one by one (film-server.ts). A chapter keeps its own length.
  if (chapter) return written;
  const { fitDuration } = await import("@/lib/production/server");
  return { ok: true, title: written.title, storyboard: fitDuration(written.storyboard, seconds) };
}

/**
 * A video from a simple request (mission 2, piste 9): a sentence, a link or
 * a topic of the bank; the research first (sourced notes kept with the
 * video), then the story written by Claude from the notes only, with the
 * product orientation asked. Nothing is rendered.
 */
export async function createFromRequest(input: RequestInput, now = new Date()): Promise<Result<{ animation: AnimationView; research: ResearchRecord; warning?: string }>> {
  const topic = input.topicId ? await getTopic(input.topicId) : null;
  if (input.topicId && !topic) return { ok: false, error: `Aucun sujet n°${input.topicId}.` };
  const mismatch = topic ? await topicBrandMismatch(topic.brandId, { brand: input.brand, cohortId: input.cohortId }) : null;
  if (mismatch) return { ok: false, error: mismatch };
  const brandId = input.brand ?? topic?.brandId ?? "cissp";
  const request = (input.request?.trim() || (topic ? `${topic.title}. ${topic.angle}` : "")).slice(0, 1200);
  if (!request && !input.link) return { ok: false, error: "Donnez une phrase, un lien ou un sujet de la banque." };
  const prepared = await writingFor(brandId, input.cohortId ?? null, input.order);
  if (!prepared.ok) return prepared;
  const w = prepared.w;
  const format = input.format ?? "vertical";
  const seconds = Math.min(MAX_TOTAL_SECONDS, Math.max(15, Math.round(input.seconds ?? 30)));
  // A topic's source page goes to the research too (EBOS Veille, 18/12), when the page reader can take it.
  const source = !input.link && topic ? researchSource(topic.sources) : { link: null, mention: null, note: null };
  const asked = [request, source.mention].filter(Boolean).join(" ").slice(0, 1200);
  const research = (link: string | null) => researchFor(input.order, { request: asked || `Le sujet de la page ${link}`, link, language: w.language, brand: w.signature, ...(w.attribution ? { attribution: w.attribution } : {}) }, now);
  let researched = await research(input.link ?? source.link);
  let sourceNote = source.note;
  if (!researched.ok && source.link) {
    researched = await research(null);
    sourceNote = UNREADABLE_SOURCE_NOTE;
  }
  if (!researched.ok) return researched;
  const record: ResearchRecord = { ...researched.research, orientation: input.orientation ?? topic?.orientation ?? "light", seconds, cohortId: input.cohortId ?? null, ...(input.order ? { order: input.order } : {}) };
  const script = await scriptFromResearch(w, record, format, Boolean(input.footage));
  if (!script.ok) return script;
  const row = await prisma.marketingAnimation.create({
    data: {
      postId: null,
      kind: w.brand ? EXTERNAL_KIND : w.kind,
      format,
      brandVersionId: w.brandVersionId,
      title: `${w.brand ? `${w.signature.slice(0, 40)} · ` : ""}${script.title}`.slice(0, 120),
      storyboard: JSON.stringify({ ...script.storyboard, seed: newSeed(), sfx: true, ...(FORMAT_RULES[format].subtitles ? { subtitles: true } : {}) }),
      research: record as unknown as Prisma.InputJsonValue,
      createdBy: input.createdBy.slice(0, 80),
    },
  });
  if (topic) await recordTopicUse({ topicId: topic.id, brandId: topic.brandId, format: "video", campaign: cohortCampaign(input.cohortId), kind: "video", refId: row.id }, now).catch(() => undefined);
  // Asked by the whole production (autopilot), the previous writer's plans are ordered by it, in its own order.
  const made = await orderShots(row, input.producing ? { ...input, footage: false } : input, script);
  const warning = [sourceNote, made.warning].filter(Boolean).join(" ");
  return { ok: true, animation: made.animation, research: record, ...(warning ? { warning } : {}) };
}

export async function animationResearch(id: number): Promise<ResearchRecord | null> {
  const row = await prisma.marketingAnimation.findUnique({ where: { id }, select: { research: true } });
  return (row?.research as ResearchRecord | null) ?? null;
}

/** Ben (or an agent) corrects the notes before the render; with `rewrite`, the script is written again from them. */
export async function updateResearch(id: number, notes: ResearchNote[], opts: { rewrite?: boolean } = {}): Promise<Result<{ research: ResearchRecord; animation?: AnimationView }>> {
  const row = await prisma.marketingAnimation.findUnique({ where: { id } });
  if (!row) return { ok: false, error: `Aucune animation n°${id}.` };
  const current = row.research as ResearchRecord | null;
  if (!current) return { ok: false, error: "Cette vidéo n'a pas été faite à partir d'une recherche." };
  if (!notes.length) return { ok: false, error: "Au moins une note sourcée." };
  const research: ResearchRecord = { ...current, notes: notes.slice(0, NOTES_MAX) };
  if (!opts.rewrite) {
    await prisma.marketingAnimation.update({ where: { id }, data: { research: research as unknown as Prisma.InputJsonValue } });
    return { ok: true, research };
  }
  const brandId = row.kind === EXTERNAL_KIND ? (await externalCharter(id))?.kit.brand_id : row.kind === "ia" ? "ia" : "cissp";
  if (!brandId) return { ok: false, error: "Charte de la marque introuvable." };
  const prepared = await writingFor(brandId, research.cohortId, research.order);
  if (!prepared.ok) return prepared;
  const view = toView(row);
  const script = await scriptFromResearch(prepared.w, research, view.format, view.storyboard.scenes.some((sc) => sc.shot));
  if (!script.ok) return script;
  const updated = await prisma.marketingAnimation.update({
    where: { id },
    data: { research: research as unknown as Prisma.InputJsonValue, storyboard: JSON.stringify({ ...script.storyboard, seed: view.storyboard.seed ?? newSeed(), sfx: true, ...(view.storyboard.subtitles ? { subtitles: true } : {}) }), status: "draft", error: null, blobPathname: null, renderedAt: null },
  });
  return { ok: true, research, animation: await withClips(updated) };
}
