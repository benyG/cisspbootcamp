import type { Prisma } from "@prisma/client";

import { generatePostVisual } from "@/lib/admin-ops/content";
import { splitHeadline } from "@/lib/marketing/headline";
import { imageGeneratorReady } from "@/lib/media/image-generator";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { ensureReview } from "@/lib/agents/review-server";
import { OPEN_SUBS } from "@/lib/agents/submissions";
import { linkedinStatus } from "@/lib/linkedin";
import { metaStatus } from "@/lib/meta";
import { loadPublisher } from "@/lib/publishing/publisher";
import { counted, resultsBy } from "@/lib/marketing/attribution";
import { CHANNELS, type Channel } from "@/lib/marketing/plan";
import { HEADLINE_MAX } from "@/lib/marketing/brand";
import { postResults } from "@/lib/marketing/data";
import { planPost } from "@/lib/marketing/schedule";
import { RENDER_GIVE_UP_MINUTES, headlessRenderEnabled, produceFinalVideo } from "@/lib/marketing/motion/server";
import { formatForChannel } from "@/lib/marketing/motion/storyboard";
import { minimaxEnabled } from "@/lib/minimax";
import { sendEmail } from "@/lib/messaging/email";

import { type AutoMedia, MEDIA_WORD, type MediaPick, chooseMedia } from "./media";
import { type AutoReview, AUTO_PUBLISH_CHANNELS, PUBLISH_KEY, type PublishSettings, planDate, publishCandidates, publishSettingsSchema, resolvePublishSettings, screenPost } from "./publish";
import { type PlanItem, cycleDay, cycleWeekKey } from "./rules";
import { type CycleView, getCycle } from "./server";

/**
 * Autonomous publication (lot 5a), server side. Every hour: the plan's
 * written posts due later this week pass the fixed checks, then the review
 * of that exact text (lib/agents/review-server.ts, already done for a post
 * of the team's circuit); approved, they are scheduled for their day
 * through planPost, the single door. Ben gets one e-mail listing them and can
 * take any off the plan until its day. A post it looked at once is never
 * looked at again: Ben's « Déprogrammer » stays his decision.
 */

export async function loadPublishSettings(): Promise<PublishSettings> {
  const row = await prisma.siteSetting.findUnique({ where: { key: PUBLISH_KEY } }).catch(() => null);
  return resolvePublishSettings(row?.value);
}

export async function savePublishSettings(value: unknown): Promise<PublishSettings> {
  const parsed = publishSettingsSchema.parse(value);
  await prisma.siteSetting.upsert({ where: { key: PUBLISH_KEY }, create: { key: PUBLISH_KEY, value: parsed }, update: { value: parsed } });
  return parsed;
}

const dayFmt = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

export type PublishRun = { ok: true; skipped?: string; scheduled: number; ready?: number; producing?: number; escalated: number } | { ok: false; error: string };

/**
 * The networks a post can go out on now. While EBOS publishes, all of them:
 * this site's own connections are only its backup (lib/publishing/publisher.ts).
 */
export async function connectedChannels(now: Date): Promise<Record<string, boolean>> {
  if ((await loadPublisher()).publisher === "ebos") return { linkedin: true, facebook: true, instagram: true };
  const [li, meta] = await Promise.all([linkedinStatus(now), metaStatus()]);
  return { linkedin: li.state === "connected", facebook: meta.state === "connected", instagram: meta.state === "connected" && Boolean(meta.instagram) };
}

/** A video ordered for a post is waited for this long; past it, the post goes with a photo. */
const VIDEO_WAIT_MS = 3 * 86_400_000;
/** The parts (item « t12 ») whose post still waits for the video its author ordered. */
async function waitingForVideo(items: readonly PlanItem[], now: Date): Promise<Set<string>> {
  const ids = items.flatMap((i) => (/^t\d+$/.test(i.id) ? [Number(i.id.slice(1))] : []));
  if (!ids.length) return new Set();
  const open = await prisma.agentTask.findMany({ where: { parentId: { in: ids }, assignee: "videographer", status: { in: [...OPEN_SUBS] }, createdAt: { gte: new Date(now.getTime() - VIDEO_WAIT_MS) } }, select: { parentId: true } });
  return new Set(open.map((o) => `t${o.parentId}`));
}

export async function runAutoPublish(now = new Date()): Promise<PublishRun> {
  const settings = await loadPublishSettings();
  if (settings.mode !== "on") return { ok: true, skipped: "Publication autonome arrêtée.", scheduled: 0, escalated: 0 };
  const weekKey = cycleWeekKey(now);
  const cycle = await getCycle(weekKey);
  if (!cycle) return { ok: true, skipped: "Pas de cycle cette semaine.", scheduled: 0, escalated: 0 };
  if (cycle.mode !== "on") return { ok: true, skipped: "Cycle en essai : rien ne se publie seul.", scheduled: 0, escalated: 0 };
  const up = await connectedChannels(now);

  const scheduledThisWeek = (await autoPublished(weekKey, cycle)).filter((p) => p.review.decision !== "escalated").length;
  const candidates = publishCandidates(cycle.plan, cycleDay(now), settings, scheduledThisWeek);
  const waiting = await waitingForVideo(candidates, now);

  const notes = new Map<string, string>();
  const scheduled: Array<{ day: Date; text: string; media: AutoMedia; channel: string }> = [];
  const ready: Array<{ day: Date; text: string; media: AutoMedia; channel: string }> = [];
  const rowsCache = new Map<"cert" | "ia", Awaited<ReturnType<typeof mediaRows>>>();
  let escalated = 0;
  let producing = 0;
  const today = cycleDay(now);

  /** The last step, once the visual exists: LinkedIn schedules it; WhatsApp gets it ready for Ben. */
  const finish = async (item: PlanItem, post: { id: number; text: string; channel: string }, decide: (r: AutoReview) => Promise<void>, reason: string, pick: MediaPick, visual: { imageId: number | null; animationId: number | null }) => {
    const day = planDate(weekKey, item.day);
    const base = { reason, at: now.toISOString(), day: day.toISOString().slice(0, 10), media: pick.media, mediaWhy: pick.why, test: pick.test, ...(visual.animationId ? { animationId: visual.animationId } : {}) };
    const what = ({ photo: "sa photo", animation: "sa vidéo", carousel: "son carrousel" } as const)[pick.media];
    if (!(AUTO_PUBLISH_CHANNELS as readonly string[]).includes(post.channel)) {
      await prisma.marketingPost.update({ where: { id: post.id }, data: { media: pick.media } });
      ready.push({ day, text: post.text, media: pick.media, channel: post.channel });
      notes.set(item.id, `Prêt à publier par vous sur ${CHANNELS[post.channel as Channel]?.label ?? post.channel} le ${dayFmt.format(day)}, avec ${what} : dans votre file (relu : ${reason})`);
      await decide({ decision: "ready", ...base });
      return;
    }
    // The text as it reads now: changed since it was approved, it is read again.
    const review = await ensureReview("post", post.id, { now });
    if (!review.ok) return;
    if (!review.approved) {
      escalated++;
      notes.set(item.id, `À relire par vous : ${review.reason}`);
      await decide({ decision: "escalated", reason: review.reason, at: now.toISOString() });
      return;
    }
    const planned = await planPost(post.id, day, visual.imageId, visual.animationId);
    if (!planned.ok) {
      escalated++;
      notes.set(item.id, `Non programmé : ${planned.error}`);
      await decide({ decision: "escalated", reason: planned.error, at: now.toISOString() });
      return;
    }
    await prisma.marketingPost.update({ where: { id: post.id }, data: { media: pick.media } });
    scheduled.push({ day, text: post.text, media: pick.media, channel: post.channel });
    notes.set(item.id, `Programmé par le système pour ${dayFmt.format(day)}, avec ${what} (relu : ${reason})`);
    await decide({ decision: "scheduled", ...base });
  };
  const decider = (item: PlanItem, postId: number) => async (review: AutoReview) => {
    await prisma.marketingPost.update({ where: { id: postId }, data: { autoReview: review as unknown as Prisma.InputJsonValue } });
    await prisma.actionLog.create({ data: { type: "cycle_autopublish", payload: { weekKey, itemId: item.id, postId, ...review } } });
  };
  const select = { id: true, text: true, channel: true, publishedAt: true, linkedinUrn: true, scheduledFor: true, publishError: true, autoReview: true, visualBrief: true } as const;

  // 1. Videos under way (lot 6): finish those whose render is done; a failed or late render falls back to a photo.
  for (const item of cycle.plan) {
    const postId = item.postIds?.at(-1);
    if (!postId) continue;
    const post = await prisma.marketingPost.findUnique({ where: { id: postId }, select });
    const r = post?.autoReview as AutoReview | null;
    if (!post || r?.decision !== "producing" || !r.animationId) continue;
    const decide = decider(item, post.id);
    const anim = await prisma.marketingAnimation.findUnique({ where: { id: r.animationId }, select: { status: true, blobPathname: true, carouselPathname: true, renderRequestedAt: true } });
    if (anim?.status === "ready" && anim.blobPathname) {
      // A carousel needs its PDF; if the render made only the video, the video goes out (still complete).
      const media: AutoMedia = r.media === "carousel" && !anim.carouselPathname ? "animation" : (r.media ?? "animation");
      const why = media !== r.media ? "Le carrousel n’a pas pu être fait : la vidéo du même rendu à la place." : (r.mediaWhy ?? "");
      await finish(item, post, decide, r.reason, { media, why, test: media === r.media && Boolean(r.test) }, { imageId: null, animationId: r.animationId });
      continue;
    }
    const late = !anim || anim.status === "failed" || (anim.status !== "rendering" && anim.status !== "draft") || item.day <= today || (anim.renderRequestedAt && now.getTime() - anim.renderRequestedAt.getTime() > RENDER_GIVE_UP_MINUTES * 60_000);
    if (!late) { producing++; continue; }
    const photo = await pickVisual(post.id, post.visualBrief, item, post.channel, 0, rowsCache, { photoOnly: true });
    if (!photo.ok || photo.kind !== "photo") {
      escalated++;
      notes.set(item.id, `À vous : la vidéo n’a pas pu être faite et ${photo.ok ? "aucune photo non plus" : photo.error} ; jamais de post sans visuel.`);
      await decide({ decision: "escalated", reason: "Vidéo non produite, et pas de photo de repli : jamais de post sans visuel.", at: now.toISOString() });
      continue;
    }
    await finish(item, post, decide, r.reason, { media: "photo", why: "La vidéo n’a pas pu être produite à temps : photo de marque à la place.", test: false }, { imageId: photo.imageId, animationId: null });
  }

  // 2. New posts of the plan: checks, the review of their text, then the visual.
  for (const item of candidates) {
    const postId = item.postIds!.at(-1)!;
    const post = await prisma.marketingPost.findUnique({ where: { id: postId }, select });
    // Already handled by Ben or by an earlier run: his decision stays.
    if (!post || post.publishedAt || post.linkedinUrn || post.scheduledFor || post.publishError || post.autoReview) continue;
    const day = planDate(weekKey, item.day);
    const auto = (AUTO_PUBLISH_CHANNELS as readonly string[]).includes(post.channel);
    // A channel disconnected: its posts wait (the integration alert tells Ben); WhatsApp ones are still made.
    if (auto && !up[post.channel]) continue;
    if (waiting.has(item.id)) continue;
    const decide = decider(item, post.id);

    const stops = screenPost(post.text, item.audience);
    if (stops.length) {
      escalated++;
      notes.set(item.id, `À relire par vous : ${stops.join(" ")}`);
      await decide({ decision: "escalated", reason: stops.join(" "), at: now.toISOString() });
      continue;
    }
    const review = await ensureReview("post", post.id, { now });
    // The reviewer cannot answer (budget, outage): read again at the next pass.
    if (!review.ok) continue;
    if (!review.approved) {
      escalated++;
      notes.set(item.id, `À relire par vous : ${review.reason}`);
      await decide({ decision: "escalated", reason: review.reason, at: now.toISOString() });
      continue;
    }
    const visual = await pickVisual(post.id, post.visualBrief, item, post.channel, scheduledThisWeek + scheduled.length + ready.length + producing, rowsCache, { voice: settings.voice });
    if (!visual.ok) {
      escalated++;
      notes.set(item.id, `À vous : ${visual.error} ; jamais de post sans visuel.`);
      await decide({ decision: "escalated", reason: `${visual.error} : jamais de post sans visuel.`, at: now.toISOString() });
      continue;
    }
    if (visual.kind === "rendering") {
      producing++;
      notes.set(item.id, visual.pick.media === "carousel" ? "Carrousel en production (pages écrites et dessinées par Claude, rendu en quelques minutes) ; le post suivra seul." : `Vidéo en production (écrite et dessinée par Claude${settings.voice ? ", voix off" : ""}, musique ; le rendu prend quelques minutes) ; le post suivra seul.`);
      await decide({ decision: "producing", reason: review.reason, at: now.toISOString(), day: day.toISOString().slice(0, 10), media: visual.pick.media, mediaWhy: visual.pick.why, test: visual.pick.test, animationId: visual.animationId });
      continue;
    }
    await finish(item, post, decide, review.reason, visual.pick, visual.kind === "photo" ? { imageId: visual.imageId, animationId: null } : { imageId: null, animationId: visual.animationId });
  }

  // The plan's notes say what happened; the plan item stays « drafted » until the post goes out (measureCycle marks it done).
  if (notes.size) {
    const row = await prisma.weeklyCycle.findUnique({ where: { weekKey }, select: { plan: true } });
    const plan = ((row?.plan as unknown as PlanItem[]) ?? []).map((p) => (notes.has(p.id) ? { ...p, note: notes.get(p.id)!.slice(0, 300) } : p));
    await prisma.weeklyCycle.update({ where: { weekKey }, data: { plan: plan as unknown as Prisma.InputJsonValue } });
  }
  if (scheduled.length || ready.length) {
    const base = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
    const line = (s: { day: Date; text: string; media: AutoMedia }) => `• ${dayFmt.format(s.day)}, avec ${MEDIA_WORD[s.media]} : « ${s.text.split("\n")[0]!.slice(0, 120)} »`;
    await sendEmail({
      to: env.ADMIN_EMAIL,
      subject: [scheduled.length ? `${scheduled.length} post(s) programmé(s)` : "", ready.length ? `${ready.length} prêt(s) à publier par vous` : ""].filter(Boolean).join(", "),
      text: [
        "Bonjour Ben,",
        "",
        "Ces posts du plan de la semaine ont passé les contrôles et la relecture ; chacun a son visuel.",
        ...(scheduled.length ? ["", "Programmés (ils partent seuls) :", ...scheduled.map((r) => `${line(r)} (${CHANNELS[r.channel as Channel]?.label ?? r.channel})`), `Pour en retirer un avant son jour : ${base}/admin/marketing (« Déprogrammer »).`] : []),
        ...(ready.length ? ["", "Prêts à publier par vous (WhatsApp n’a pas de publication automatique) :", ...ready.map((r) => `${line(r)} (${CHANNELS[r.channel as Channel]?.label ?? r.channel})`), `Ils sont dans votre file d’actions : ${base}/admin`] : []),
        "",
        `Pour arrêter la publication autonome : ${base}/admin/cycle#publication`,
      ].join("\n"),
    }).catch(() => undefined);
  }
  return { ok: true, scheduled: scheduled.length, ready: ready.length, producing, escalated };
}

/** The 90-day results by medium of an audience (what the choice of visual reads). */
async function mediaRows(audience: "cert" | "ia", now = new Date()) {
  return resultsBy((await postResults(audience, now)).filter(counted), "media");
}

export type Visual =
  | { ok: true; kind: "photo"; pick: MediaPick; imageId: number }
  | { ok: true; kind: "animation"; pick: MediaPick; animationId: number }
  | { ok: true; kind: "rendering"; pick: MediaPick; animationId: number }
  | { ok: false; error: string };

/**
 * The visual a post goes out with (lot 5b, lot 6): the one Ben already
 * made if any; otherwise the plan's editorial choice, or the medium that
 * brings more prospects, or the week's test. A photo is drawn at once by
 * MiniMax from the scene ChatGPT described; a video is written
 * and drawn by Claude, then rendered by the headless browser (a few
 * minutes: « rendering », the next run finishes it). Never text alone.
 */
export async function pickVisual(postId: number, brief: string, item: Pick<PlanItem, "audience" | "media">, channel: string, index: number, cache: Map<"cert" | "ia", Awaited<ReturnType<typeof mediaRows>>>, opts: { photoOnly?: boolean; voice?: boolean } = {}): Promise<Visual> {
  const voice = opts.voice ?? true;
  if (!opts.photoOnly) {
    const video = await prisma.marketingAnimation.findFirst({ where: { postId, status: "ready", blobPathname: { not: null } }, orderBy: { id: "desc" }, select: { id: true, carouselPathname: true } });
    if (video) return { ok: true, kind: "animation", pick: { media: item.media === "carousel" && channel === "linkedin" && video.carouselPathname ? "carousel" : "animation", why: "Vidéo déjà préparée pour ce post.", test: false }, animationId: video.id };
  }
  const existing = await prisma.marketingImage.findFirst({ where: { postId }, orderBy: { id: "desc" }, select: { id: true } });
  if (existing) return { ok: true, kind: "photo", pick: { media: "photo", why: "Visuel déjà préparé pour ce post.", test: false }, imageId: existing.id };
  let scene = "";
  let headline = "";
  let keyword = "";
  try {
    // The photograph alone, in English (imagePrompt), rather than the French description of the whole visual, which
    // also names the on-screen text; the headline freed of its colour instruction (Ben, 19/12/2026).
    const v = JSON.parse(brief) as { scene?: string; onScreenText?: string; imagePrompt?: string; keyword?: string };
    scene = (v.imagePrompt?.trim() || v.scene || "").trim().slice(0, 650);
    const split = splitHeadline(v.onScreenText ?? "", v.keyword ?? "");
    headline = split.headline.slice(0, HEADLINE_MAX);
    keyword = split.keyword;
  } catch { /* no brief */ }
  if (!cache.has(item.audience)) cache.set(item.audience, await mediaRows(item.audience).catch(() => []));
  const rendered = !opts.photoOnly && headlessRenderEnabled();
  // A carousel is a LinkedIn document: only there.
  const available: AutoMedia[] = [...(imageGeneratorReady() && scene.length >= 15 ? (["photo"] as const) : []), ...(rendered ? (["animation"] as const) : []), ...(rendered && channel === "linkedin" ? (["carousel"] as const) : [])];
  const pick = chooseMedia(cache.get(item.audience)!, index, available, item.media);
  // Never a post without its visual (Ben, 08/12): nothing to make, it waits for him.
  if (!pick) return { ok: false, error: imageGeneratorReady() ? "Pas de scène décrite pour la photo, et pas de rendu vidéo automatique" : "Ni générateur d'images (MiniMax ou OpenAI) ni rendu vidéo automatique configurés : aucun visuel possible" };
  if (pick.media === "animation" || pick.media === "carousel") {
    // One storyboard, one render: the video and the carousel's pages come out together. The same chain as
    // « Produire la vidéo finale » (11/12): a video gets its MiniMax shots and its voice, then mounts itself.
    const made = await produceFinalVideo({ postId, format: formatForChannel(channel), voice: Boolean(voice) && pick.media === "animation", footage: pick.media === "animation" && minimaxEnabled(), createdBy: "Cycle de la semaine" }).catch(() => ({ ok: false as const, error: "storyboard interrompu" }));
    if (made.ok && made.state !== "failed") return { ok: true, kind: "rendering", pick, animationId: made.animation.id };
    // The video could not start: a photo, if one can be made, rather than nothing.
    if (!available.includes("photo")) return { ok: false, error: `Vidéo impossible (${made.ok ? made.message : made.error})` };
    return pickPhoto(postId, scene, headline, keyword, { media: "photo", why: "La vidéo n’a pas pu être lancée : photo de marque à la place.", test: false });
  }
  return pickPhoto(postId, scene, headline, keyword, pick);
}

async function pickPhoto(postId: number, scene: string, headline: string, keyword: string, pick: MediaPick): Promise<Visual> {
  const made = await generatePostVisual({ postId, scene, headline, keyword }).catch(() => ({ ok: false as const, error: "génération interrompue" }));
  if (!made.ok || !made.images[0]) return { ok: false, error: `Visuel non produit (${made.ok ? "aucune image" : made.error})` };
  return { ok: true, kind: "photo", pick, imageId: made.images[0].id };
}

/** Complete posts waiting for Ben to post them by hand (no API on their channel), for his queue. */
export async function readyPosts(now = new Date()): Promise<Array<{ postId: number; cohortId: number | null; channel: string; day: string; firstLine: string; media: string }>> {
  const weekKey = cycleWeekKey(now);
  const rows = await autoPublished(weekKey);
  const ids = rows.filter((r) => r.review.decision === "ready" && !r.publishedAt).map((r) => r.postId);
  if (!ids.length) return [];
  const posts = await prisma.marketingPost.findMany({ where: { id: { in: ids } }, select: { id: true, cohortId: true, channel: true, text: true, autoReview: true } });
  return posts.map((p) => { const r = p.autoReview as unknown as AutoReview; return { postId: p.id, cohortId: p.cohortId, channel: p.channel, day: r.day ?? "", firstLine: p.text.split("\n")[0]!.slice(0, 120), media: r.media ?? "photo" }; }).sort((a, b) => a.day.localeCompare(b.day));
}

/** The posts the system scheduled or left to Ben this week, for the cycle page. */
export async function autoPublished(weekKey: string, known?: CycleView | null): Promise<Array<{ postId: number; review: AutoReview; publishedAt: Date | null; scheduledFor: Date | null }>> {
  const cycle = known ?? (await getCycle(weekKey));
  const ids = cycle?.plan.flatMap((p) => p.postIds ?? []) ?? [];
  if (!ids.length) return [];
  const rows = await prisma.marketingPost.findMany({ where: { id: { in: ids } }, select: { id: true, autoReview: true, publishedAt: true, scheduledFor: true } });
  return rows.filter((r) => r.autoReview).map((r) => ({ postId: r.id, review: r.autoReview as unknown as AutoReview, publishedAt: r.publishedAt, scheduledFor: r.scheduledFor }));
}
