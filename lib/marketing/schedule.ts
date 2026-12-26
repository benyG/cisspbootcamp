import { createHash } from "node:crypto";

import { type MarketingPost, Prisma } from "@prisma/client";
import { put } from "@vercel/blob";

import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { automationState } from "@/lib/guardrails";
import { loadGuardrails } from "@/lib/guardrails-server";
import { publishOnLinkedin } from "@/lib/linkedin";
import { type MetaMedia, publishOnFacebook, publishOnInstagram } from "@/lib/meta";
import { sendEmail } from "@/lib/messaging/email";
import { readBytes } from "@/lib/minimax";
import { publishingRoute } from "@/lib/publishing/gate";
import { postBrandId } from "@/lib/publishing/port";
import { type PublisherSettings, loadPublisher, publicationTime } from "@/lib/publishing/publisher";
import { type SpgAccount, type SpgClient, SpgError, type SpgFormat, spgClient } from "@/lib/publishing/spg";
import { noteHandover } from "@/lib/publishing/spg-media-server";
import { type PostMedia, SPG_RELAUNCH_DAYS, cancelSpgMission, firstPageJpeg, handPostToSpg, pickSpgAccounts, postOutcome, readSpgConfig, scheduleDecisionRef, spgPostMissionId, spgUnreachable, storedImageType } from "@/lib/publishing/spg-post";
import { MISSION_OVER, RESCHEDULE_PREFIX, type SpgPostState, readSpgState, targetStates } from "@/lib/publishing/spg-post-state";

/**
 * Planned publication (lot 7 of docs/PILOTAGE.md): Ben, or the cycle,
 * validates a post by giving it a day. Who publishes it is the site's one
 * switch (lib/publishing/publisher.ts):
 *
 * - EBOS (Ben, 26/12/2026): the post is handed to its gateway at once, so
 *   EBOS's calendar shows it days ahead; the cron hands over the ones not
 *   there yet, a few per pass, and reads their results. Changing the date,
 *   the text or the visual withdraws the mission and hands a new one. When
 *   EBOS does not answer, the post waits and says why; never a way out from
 *   here. Nothing is handed over during the general stop.
 * - This site, the backup: the cron publishes it that day with its own
 *   connectors. A refusal is kept on the post and e-mailed to Ben once; the
 *   post then waits for him (nothing is retried blindly).
 */

const DAY_MS = 86_400_000;

/** "2026-11-12" → that day at 00:00 UTC; null when not a date or before today. */
export function scheduleDay(value: string, now: Date): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const day = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(day.getTime())) return null;
  const today = Math.floor(now.getTime() / DAY_MS) * DAY_MS;
  return day.getTime() < today ? null : day;
}

/** Due: its day has come, not published, no failure waiting for Ben. */
export function isDue(post: { scheduledFor: Date | null; publishedAt: Date | null; linkedinUrn: string | null; publishError: string | null; spgMissionId?: string | null }, now: Date): boolean {
  return !!post.scheduledFor && post.scheduledFor.getTime() <= now.getTime() && !post.publishedAt && !post.linkedinUrn && !post.publishError && !post.spgMissionId;
}

/** Channels a post can be scheduled on: the daily cron publishes them by API (lot 7, lot 8). */
export const SCHEDULABLE_CHANNELS = ["linkedin", "facebook", "instagram"] as const;
const CHANNEL_NAME: Record<(typeof SCHEDULABLE_CHANNELS)[number], string> = { linkedin: "LinkedIn", facebook: "Facebook", instagram: "Instagram" };

/** The claim note of a post being published; it stays if the outcome is unknown. */
export const UNCERTAIN_PREFIX = "Issue incertaine : publication commencée le";

/** The cron's pass: hands the planned posts to EBOS, or publishes the due ones from here. Returns how many went out. */
export async function publishDuePosts(now = new Date()): Promise<number> {
  const settings = await loadPublisher();
  if (settings.publisher === "site") {
    const done = await publishFromHere(now);
    // What EBOS received before the switch is still read, never published here as well.
    await syncSpgPosts(now).catch((e: unknown) => console.error("[spg] sync", e));
    return done;
  }
  const { handed, unanswered } = await handPlannedPosts(settings, now);
  await syncSpgPosts(now, unanswered).catch((e: unknown) => console.error("[spg] sync", e));
  return handed;
}

/** The backup: the due posts, through this site's connectors. */
async function publishFromHere(now: Date): Promise<number> {
  const posts = await prisma.marketingPost.findMany({
    where: { channel: { in: [...SCHEDULABLE_CHANNELS] }, scheduledFor: { lte: now }, publishedAt: null, linkedinUrn: null, publishError: null, spgMissionId: null },
    orderBy: { scheduledFor: "asc" },
    take: 5,
  });
  let done = 0;
  for (const post of posts) {
    if (!isDue(post, now)) continue;
    const channel = post.channel as (typeof SCHEDULABLE_CHANNELS)[number];
    // Claimed before publishing (EBOS P0-1): two overlapping ticks never publish it twice. If the function dies
    // mid-way, the post keeps this note and is not retried blindly: Ben checks the network first (unknown outcome).
    const claimed = await prisma.marketingPost.updateMany({
      where: { id: post.id, publishedAt: null, linkedinUrn: null, publishError: null, spgMissionId: null },
      data: { publishError: `${UNCERTAIN_PREFIX} ${now.toISOString().slice(0, 16).replace("T", " ")} UTC sans confirmation : vérifiez sur ${CHANNEL_NAME[channel]} avant de la relancer.` },
    });
    if (!claimed.count) continue;
    try {
      // The publishing port (step 2): the account this post goes out on, and whether its brand may emit there.
      const gate = await publishingRoute({ network: channel, brandId: await brandOf(post) });
      // Switched to EBOS during this pass: nothing was sent, the next pass hands it over.
      if (gate.route === "delegated") {
        await prisma.marketingPost.update({ where: { id: post.id }, data: { publishError: null } });
        continue;
      }
      if (gate.route !== "local") throw new Error(gate.message!);
      let image: { bytes: Uint8Array; type: string; alt: string } | null = null;
      let video: { bytes: Uint8Array; title: string; pathname: string } | null = null;
      let document: { bytes: Uint8Array; title: string } | null = null;
      let visual: "photo" | "scheme" | "animation" | "carousel" = "photo";
      if (post.scheduledAnimationId) {
        const anim = await prisma.marketingAnimation.findFirst({ where: { id: post.scheduledAnimationId, postId: post.id }, select: { title: true, blobPathname: true, carouselPathname: true } });
        // A carousel (lot 6) goes out as a LinkedIn document; elsewhere, and otherwise, the video.
        const pdf = channel === "linkedin" && post.media === "carousel" && anim?.carouselPathname ? await readBytes(anim.carouselPathname) : null;
        if (anim && pdf) {
          document = { bytes: pdf, title: anim.title };
          visual = "carousel";
        } else {
          const bytes = anim?.blobPathname ? await readBytes(anim.blobPathname) : null;
          if (!anim?.blobPathname || !bytes) throw new Error("La vidéo prévue est introuvable.");
          video = { bytes, title: anim.title, pathname: anim.blobPathname };
          visual = "animation";
        }
      } else if (post.scheduledImageId) {
        const row = await prisma.marketingImage.findFirst({ where: { id: post.scheduledImageId, postId: post.id } });
        const bytes = row ? await readBytes(row.imagePathname) : null;
        if (row && bytes) image = { bytes, type: storedImageType(row.imagePathname), alt: row.headline || "Visuel" };
        if (row?.model === "scene") visual = "scheme";
      }
      let urn: string | null = null;
      if (channel === "linkedin") {
        urn = (await publishOnLinkedin({ text: post.text, image, video, document })).urn || null;
      } else {
        // Facebook and Instagram fetch the media from a signed public link (lib/meta.ts).
        const media: MetaMedia = video ? { kind: "video", pathname: video.pathname } : image ? { kind: "image", bytes: image.bytes } : null;
        await (channel === "facebook" ? publishOnFacebook : publishOnInstagram)({ text: post.text, media }, now);
      }
      await prisma.marketingPost.update({ where: { id: post.id }, data: { publishError: null, linkedinUrn: urn, publishedAt: new Date(), autoDraft: false, media: document || video ? visual : post.media ?? (image ? visual : "text") } });
      done++;
    } catch (error) {
      const reason = (error instanceof Error ? error.message : `Publication refusée par ${CHANNEL_NAME[channel]}.`).slice(0, 300);
      await prisma.marketingPost.update({ where: { id: post.id }, data: { publishError: reason } });
      await tellNotSent(post, reason);
    }
  }
  return done;
}

/** The brand a post speaks for, from its pillar and its cohort's programme. */
export async function brandOf(post: { pillar: string | null; cohortId: number | null }): Promise<"cissp" | "ia"> {
  const program = post.cohortId ? await Promise.resolve().then(() => prisma.cohort.findUnique({ where: { id: post.cohortId! }, select: { program: true } })).then((c) => c?.program ?? null, () => null) : null;
  return postBrandId(post, program);
}

/** Tells Ben, once, that a post did not go out, and why. */
async function tellNotSent(post: { channel: string; text: string; cohortId: number | null }, reason: string): Promise<void> {
  const name = CHANNEL_NAME[post.channel as (typeof SCHEDULABLE_CHANNELS)[number]];
  await sendEmail({
    to: env.ADMIN_EMAIL,
    subject: `Publication ${name} programmée : échec`,
    text: ["Bonjour Ben,", "", `La publication prévue aujourd’hui sur ${name} n’est pas partie : ${reason}`, "", `« ${post.text.split("\n")[0]!.slice(0, 120)} »`, "", `Pour la reprogrammer ou la publier à la main : ${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/admin/marketing${post.cohortId ? `?cohorte=${post.cohortId}` : ""}`].join("\n"),
  }).catch(() => undefined);
}

// ---------------------------------------------------------------------------
// Handing posts to EBOS

type StoredMedia = NonNullable<PostMedia> & { pathname: string };
/** A way to publish a post: the format asked of EBOS, and the file read only once an account takes it. */
type MediaChoice = { format: SpgFormat; load: () => Promise<StoredMedia | null> };

/**
 * What a post can go out with, best first. EBOS publishes no PDF: a carousel
 * goes as its video where an account takes one, otherwise as an image (its
 * first page, or the post's own visual), like any video.
 */
async function mediaChoices(post: MarketingPost): Promise<MediaChoice[]> {
  const stored = async (pathname: string, media: Pick<StoredMedia, "kind" | "ref" | "mediaType" | "alt">): Promise<StoredMedia | null> => {
    const bytes = await readBytes(pathname);
    return bytes ? { ...media, pathname, sha256: createHash("sha256").update(bytes).digest("hex") } : null;
  };
  const image = (row: { id: number; imagePathname: string; headline: string }): MediaChoice => ({ format: "image", load: () => stored(row.imagePathname, { kind: "image", ref: `formations:image/${row.id}`, mediaType: storedImageType(row.imagePathname), alt: row.headline || "Visuel" }) });
  if (post.scheduledAnimationId) {
    const id = post.scheduledAnimationId;
    const anim = await prisma.marketingAnimation.findFirst({ where: { id, postId: post.id }, select: { title: true, blobPathname: true, carouselPathname: true } });
    const own = await prisma.marketingImage.findFirst({ where: { postId: post.id }, orderBy: { id: "desc" } });
    const choices: MediaChoice[] = [];
    if (anim?.blobPathname) choices.push({ format: "short_video", load: () => stored(anim.blobPathname!, { kind: "video", ref: `formations:animation/${id}`, mediaType: "video/mp4", alt: null }) });
    if (anim?.carouselPathname) choices.push({ format: "image", load: async () => { const cover = await carouselCover(post.id, id, anim.title, anim.carouselPathname!); return cover ? image(cover).load() : own ? image(own).load() : null; } });
    else if (own) choices.push(image(own));
    return choices;
  }
  if (post.scheduledImageId) {
    const row = await prisma.marketingImage.findFirst({ where: { id: post.scheduledImageId, postId: post.id } });
    return row ? [image(row)] : [];
  }
  return [{ format: "text", load: async () => null }];
}

/** A carousel's first page as an image of its post, made once from the PDF. */
async function carouselCover(postId: number, animationId: number, title: string, carouselPathname: string): Promise<{ id: number; imagePathname: string; headline: string } | null> {
  const scene = `carrousel:${carouselPathname}`;
  const known = await prisma.marketingImage.findFirst({ where: { postId, model: "carousel", scene: { equals: scene } } });
  if (known) return known;
  const pdf = await readBytes(carouselPathname);
  const page = pdf ? firstPageJpeg(pdf) : null;
  if (!page) return null;
  const file = await put(`marketing-images/post-${postId}-carrousel-${animationId}.jpg`, Buffer.from(page), { access: "private", contentType: "image/jpeg", addRandomSuffix: true });
  return prisma.marketingImage.create({ data: { postId, scene, headline: title.slice(0, 120), keyword: "", model: "carousel", photoPathname: file.pathname, imagePathname: file.pathname } });
}

const NO_EBOS = "EBOS n'est pas relié à ce site (SPG_URL et SPG_TOKEN) : la publication attend.";
/** Overdue by more than this, a post is not sent any more: it waits for a new day (Ben, 26/12/2026: no old post in a burst). */
const LATE_MS = DAY_MS;

/** The instant a post is asked for: its day at the set hour; « maintenant » when it is published at once. */
const askedFor = (post: { scheduledFor: Date | null; spgState: unknown }, hour: number): Date | null => (post.scheduledFor && !readSpgState(post.spgState).immediate ? publicationTime(post.scheduledFor, hour) : null);
const isLate = (post: { scheduledFor: Date | null }, hour: number, now: Date) => post.scheduledFor !== null && now.getTime() - publicationTime(post.scheduledFor, hour).getTime() > LATE_MS;

/** What one pass reads from EBOS once: its accounts, then each brand's policy and campaign. */
type HandRun = { client: SpgClient | null; accounts?: SpgAccount[]; configs: Map<string, Awaited<ReturnType<typeof readSpgConfig>>> };
/** down: EBOS itself does not answer, the other posts of the pass would fail the same way. */
type Handed = { ok: true; unanswered: boolean } | { ok: false; why: string; down?: boolean };

const saying = (e: unknown) => (e instanceof Error ? e.message : "erreur inconnue").slice(0, 280);

/**
 * Hands one post to EBOS. Its mission is written on the post before it is
 * sent, on the revision just read: two passes never send it twice, a post
 * changed meanwhile is not sent, and a run cut half way leaves a mission
 * that the next reading finds, or not, at EBOS.
 */
async function handOver(post: MarketingPost, hour: number, now: Date, run: HandRun): Promise<Handed> {
  const network = post.channel as (typeof SCHEDULABLE_CHANNELS)[number];
  const free = { id: post.id, spgMissionId: null, spgRevision: post.spgRevision, publishedAt: null, linkedinUrn: null, publishError: null } as const;
  const { immediate } = readSpgState(post.spgState);
  const kept: SpgPostState = immediate ? { immediate } : {};
  const wait = async (why: string, down = false): Promise<Handed> => {
    await prisma.marketingPost.updateMany({ where: free, data: { spgState: { ...kept, waiting: why, triedAt: now.toISOString() } } });
    return { ok: false, why, down };
  };
  const brandId = await brandOf(post);
  const gate = await publishingRoute({ network, brandId });
  if (gate.route !== "delegated") return wait(gate.route === "refused" ? gate.why : "Ce site publie lui-même.");
  if (!run.client) return wait(NO_EBOS, true);
  const client = run.client;
  let sent: { missionId: string; state: SpgPostState; mission: Parameters<typeof handPostToSpg>[1] };
  try {
    run.accounts ??= await client.accounts();
    if (!run.configs.has(brandId)) run.configs.set(brandId, await readSpgConfig(client, brandId, now));
    const config = run.configs.get(brandId)!;
    if (!config.ok) return wait(config.error);
    const choices = await mediaChoices(post);
    if (!choices.length) return wait("Le visuel prévu est introuvable : choisissez-en un autre.");
    const pick = pickSpgAccounts(run.accounts, network, brandId, choices.map((c) => c.format));
    if (!pick.ok) return wait(pick.error);
    const media = await choices.find((c) => c.format === pick.format)!.load();
    if (!media && pick.format !== "text") return wait("Le visuel prévu est introuvable : choisissez-en un autre.");
    if (media) await noteHandover(media.ref, media.pathname);
    const missionId = spgPostMissionId(post.id, post.spgRevision);
    sent = {
      missionId,
      state: { ...kept, at: now.toISOString(), unanswered: true, format: pick.format, targets: pick.accounts.map((a, i) => ({ id: `tgt-${i + 1}`, account: a.account_id, label: a.label, state: "waiting" })), ...(pick.left.length ? { left: pick.left } : {}) },
      mission: { missionId, post: { id: post.id, text: post.text, scheduledFor: askedFor(post, hour) }, brandId, network, accountIds: pick.accounts.map((a) => a.account_id), media, config: config.config, now },
    };
  } catch (e) {
    return wait(`EBOS n'a pas pu recevoir la publication : ${saying(e)}`, spgUnreachable(e));
  }
  const claimed = await prisma.marketingPost.updateMany({ where: free, data: { spgMissionId: sent.missionId, spgState: sent.state, autoDraft: false } });
  if (!claimed.count) return { ok: false, why: "Le post a changé entre-temps." };
  const mine = { id: post.id, spgMissionId: sent.missionId, spgRevision: post.spgRevision } as const;
  try {
    const held = await handPostToSpg(client, sent.mission);
    if (held.unanswered) {
      console.warn("[spg] envoi sans réponse, suivi par sa mission", held.missionId, held.unanswered);
      return { ok: true, unanswered: true };
    }
    const still = await prisma.marketingPost.updateMany({ where: mine, data: { spgState: { ...sent.state, unanswered: false, status: held.status } } });
    // Changed while it was being sent: this version is withdrawn, the new one has its own mission.
    if (!still.count) await cancelSpgMission(client, sent.missionId, scheduleDecisionRef(post.id));
    return still.count ? { ok: true, unanswered: false } : { ok: false, why: "Le post a changé entre-temps." };
  } catch (e) {
    // Refused: EBOS holds nothing of it, except an earlier version kept under this id, withdrawn before the next try.
    let why = `EBOS n'a pas pris la publication : ${saying(e)}`;
    let next = {};
    if (e instanceof SpgError && e.status === 409) {
      const old = await cancelSpgMission(client, sent.missionId, scheduleDecisionRef(post.id)).catch((x: unknown) => ({ ok: false as const, error: saying(x) }));
      if (old.ok) next = { spgRevision: { increment: 1 } };
      else why = old.error;
    }
    await prisma.marketingPost.updateMany({ where: mine, data: { spgMissionId: null, spgState: { ...kept, waiting: why.slice(0, 300), triedAt: now.toISOString() }, ...next } });
    return { ok: false, why, down: spgUnreachable(e) };
  }
}

/** Handed over in one pass, and tried: each one reads its file and calls EBOS a few times. */
const HANDED_PER_PASS = 5;
const TRIED_PER_PASS = 10;

/** Every planned post EBOS does not hold yet, whatever its day, the ones never tried first. */
async function handPlannedPosts(settings: PublisherSettings, now: Date): Promise<{ handed: number; unanswered: number[] }> {
  const planned = await prisma.marketingPost.findMany({
    where: { channel: { in: [...SCHEDULABLE_CHANNELS] }, scheduledFor: { not: null }, publishedAt: null, linkedinUrn: null, publishError: null, spgMissionId: null },
    orderBy: { scheduledFor: "asc" },
    take: 200,
  });
  await setAside(planned.filter((p) => isLate(p, settings.hour, now)));
  const tried = (p: MarketingPost) => readSpgState(p.spgState).triedAt ?? "";
  const queue = planned.filter((p) => !isLate(p, settings.hour, now)).sort((a, b) => tried(a).localeCompare(tried(b)));
  const run: HandRun = { client: spgClient(), configs: new Map() };
  const unanswered: number[] = [];
  let handed = 0;
  for (const post of queue.slice(0, TRIED_PER_PASS)) {
    if (handed >= HANDED_PER_PASS) break;
    const r = await handOver(post, settings.hour, now, run).catch((e: unknown): Handed => (console.error("[spg] post", post.id, e), { ok: false, why: saying(e) }));
    if (r.ok) handed++;
    if (r.ok && r.unanswered) unanswered.push(post.id);
    if (!r.ok && r.down) break;
  }
  return { handed, unanswered };
}

/** Posts too old to go out: they wait for a new day, and Ben gets one e-mail for all of them. */
async function setAside(posts: MarketingPost[]): Promise<void> {
  const aside: MarketingPost[] = [];
  for (const p of posts) {
    const why = readSpgState(p.spgState).waiting;
    const note = `${RESCHEDULE_PREFIX} : prévu le ${p.scheduledFor!.toISOString().slice(0, 10)}, il n'est pas parti ce jour-là${why ? ` (${why.replace(/[.\s]+$/, "")})` : ""}. Donnez-lui un nouveau jour.`;
    const r = await prisma.marketingPost.updateMany({ where: { id: p.id, publishedAt: null, linkedinUrn: null, publishError: null, spgMissionId: null }, data: { publishError: note.length > 300 ? `${note.slice(0, 299)}…` : note } });
    if (r.count) aside.push(p);
  }
  if (!aside.length) return;
  await sendEmail({
    to: env.ADMIN_EMAIL,
    subject: `${aside.length} publication${aside.length > 1 ? "s" : ""} à reprogrammer`,
    text: ["Bonjour Ben,", "", "Le jour prévu est passé depuis plus d’une journée : rien n’est parti, pour ne pas publier d’anciens posts d’un coup.", "", ...aside.slice(0, 20).map((p) => `- ${p.scheduledFor!.toISOString().slice(0, 10)}, ${CHANNEL_NAME[p.channel as (typeof SCHEDULABLE_CHANNELS)[number]]} : ${p.text.split("\n")[0]!.slice(0, 100)}`), ...(aside.length > 20 ? [`- et ${aside.length - 20} autres`] : []), "", `Pour leur donner un nouveau jour : ${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/admin/marketing?onglet=publications`].join("\n"),
  }).catch(() => undefined);
}

/**
 * Hands a post to EBOS right after it was planned or changed, and says in a
 * sentence what happened. Never fails: the cron takes over what is not
 * handed now.
 */
export async function handNow(postId: number, now = new Date()): Promise<string> {
  try {
    const settings = await loadPublisher();
    if (settings.publisher === "site") return "";
    const post = await prisma.marketingPost.findUnique({ where: { id: postId } });
    if (!post?.scheduledFor || post.spgMissionId || post.publishedAt || post.linkedinUrn || post.publishError || !(SCHEDULABLE_CHANNELS as readonly string[]).includes(post.channel) || isLate(post, settings.hour, now)) return "";
    const state = automationState(await loadGuardrails(), "scheduledPosts");
    if (state === "stopped") return " L'arrêt général est en place : EBOS le recevra quand vous le lèverez.";
    if (state === "off") return " Les publications programmées sont arrêtées dans les garde-fous : EBOS le recevra quand vous les rallumerez.";
    const r = await handOver(post, settings.hour, now, { client: spgClient(), configs: new Map() });
    if (r.ok) return r.unanswered ? " Envoyé à EBOS, confirmation au prochain passage." : " Remis à EBOS, où il attend votre autorisation.";
    return ` En attente d'EBOS : ${r.why}`;
  } catch (e) {
    console.error("[spg] remise", postId, e instanceof Error ? e.message : e);
    return " EBOS le recevra au prochain passage.";
  }
}

/**
 * Changes an unpublished post, withdrawing first the mission EBOS may hold:
 * what was handed over never goes out beside the new version. Nothing
 * changes when EBOS cannot withdraw it. The changed post goes under a new
 * revision (handNow, or the cron). Text, day, visual, deletion and « marked
 * published » all come through here.
 */
export async function changePost(postId: number, data: Prisma.MarketingPostUpdateManyMutationInput = {}): Promise<{ ok: true } | { ok: false; error: string }> {
  const post = await prisma.marketingPost.findUnique({ where: { id: postId }, select: { spgMissionId: true, spgRevision: true, scheduledFor: true, publishedAt: true, linkedinUrn: true } });
  if (!post) return { ok: false, error: `Aucun post n°${postId}.` };
  if (post.publishedAt || post.linkedinUrn) return { ok: false, error: "Ce post est déjà publié." };
  if (post.spgMissionId) {
    const client = spgClient();
    if (!client) return { ok: false, error: "EBOS tient déjà ce post, et ce site n'y est plus relié : rien n'a changé." };
    const withdrawn = await cancelSpgMission(client, post.spgMissionId, scheduleDecisionRef(postId));
    if (!withdrawn.ok) return withdrawn;
  }
  const planned = post.spgMissionId !== null || post.scheduledFor !== null;
  if (!planned && !Object.keys(data).length) return { ok: true };
  const r = await prisma.marketingPost.updateMany({
    where: { id: postId, spgMissionId: post.spgMissionId, spgRevision: post.spgRevision, publishedAt: null, linkedinUrn: null },
    data: { ...(planned ? { spgMissionId: null, spgState: Prisma.DbNull, spgRevision: { increment: 1 } } : {}), ...data },
  });
  return r.count ? { ok: true } : { ok: false, error: "Le post vient de changer : relisez-le et recommencez." };
}

/** A new text for an unpublished post; EBOS gets the new version of a planned one. */
export async function rewritePost(postId: number, text: string, now = new Date()): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  const r = await changePost(postId, { text });
  return r.ok ? { ok: true, message: `Texte du post mis à jour.${await handNow(postId, now)}` } : r;
}

/** « Publier maintenant » while EBOS publishes: today, without an hour. */
export async function publishNowByEbos(postId: number, imageId: number | null, now = new Date()): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  const today = new Date(Math.floor(now.getTime() / DAY_MS) * DAY_MS);
  const r = await changePost(postId, { scheduledFor: today, scheduledImageId: imageId, scheduledAnimationId: null, publishError: null, autoDraft: false, spgState: { immediate: true } });
  return r.ok ? { ok: true, message: `EBOS publie ce post.${await handNow(postId, now)}` } : r;
}

const NEVER_RECEIVED = "EBOS n'a pas reçu cette publication : rien n'est parti. Reprogrammez-la.";

/** Noted when the SPG fails a post: until when it is still read (a post has no failure date of its own). */
const SPG_POST_FAILED = "spg_post_failed";

/** A submission without an answer is given this long to appear at EBOS before it is sent again, under the same id. */
const UNANSWERED_MS = 10 * 60_000;

/** What the post went out with, for the results per support (lib/marketing/attribution.ts). Pure. */
const sentMedia = (format: SpgFormat | undefined, media: string | null) => (format === "short_video" ? "animation" : format === "text" ? "text" : format === "image" ? (media && !["carousel", "animation", "video", "text"].includes(media) ? media : "photo") : media);

/**
 * Posts handed to the SPG: published as soon as one of its accounts is, the
 * others read until each has answered; an explicit failure when none is;
 * others wait. A failed one is read for SPG_RELAUNCH_DAYS more: relaunched by
 * the direction in EBOS, it waits again, then is published. A post whose
 * submission got no answer and that the SPG does not hold is sent again by
 * the next pass, under the same id. Only reads the SPG. skip: posts to leave
 * for the next pass. Returns how many posts changed outcome.
 */
export async function syncSpgPosts(now = new Date(), skip: readonly number[] = []): Promise<number> {
  const client = spgClient();
  if (!client) return 0;
  const select = { id: true, spgMissionId: true, spgState: true, publishError: true, publishedAt: true, scheduledFor: true, media: true, channel: true, text: true, cohortId: true } as const;
  // Handed over days ahead: the nearest first, so that a due one is never left behind the later ones.
  const pending = await prisma.marketingPost.findMany({ where: { spgMissionId: { not: null }, publishedAt: null, publishError: null }, select, orderBy: { scheduledFor: "asc" }, take: 40 });
  const notes = await prisma.actionLog.findMany({ where: { type: SPG_POST_FAILED, createdAt: { gte: new Date(now.getTime() - SPG_RELAUNCH_DAYS * DAY_MS) } }, select: { payload: true } });
  const failedIds = [...new Set(notes.map((n) => (n.payload as { postId: number }).postId))];
  const failed = failedIds.length ? await prisma.marketingPost.findMany({ where: { id: { in: failedIds }, spgMissionId: { not: null }, publishedAt: null, publishError: { not: null } }, select, orderBy: { id: "desc" }, take: 10 }) : [];
  // Out on one account, still to come on others.
  const partly = await prisma.marketingPost.findMany({ where: { spgMissionId: { not: null }, publishedAt: { gte: new Date(now.getTime() - SPG_RELAUNCH_DAYS * DAY_MS) }, spgState: { path: "$.open", equals: true } }, select, take: 10 });
  let changed = 0;
  for (const p of [...pending, ...failed, ...partly]) {
    if (skip.includes(p.id)) continue;
    const before = readSpgState(p.spgState);
    try {
      const [mission, results] = await Promise.all([client.mission(p.spgMissionId!), client.results(p.spgMissionId!)]);
      const outcome = postOutcome(results, mission.status);
      const targets = targetStates(before.targets ?? (mission.targets ?? []).map((t) => ({ id: t.target_id, account: t.account_id, label: t.account_id, state: "waiting" as const })), results, mission.status);
      const open = outcome.state === "published" && !MISSION_OVER.includes(mission.status) && targets.some((t) => t.state === "waiting");
      const state: SpgPostState = { ...before, unanswered: false, status: mission.status, targets, open };
      const mine = { id: p.id, spgMissionId: p.spgMissionId };
      // Nothing new for the post (still on its way, still failed, already out): only what EBOS says of each account.
      if (p.publishedAt || outcome.state === (p.publishError ? "failed" : "pending")) {
        if (JSON.stringify([before.unanswered ?? false, before.status, before.targets ?? [], before.open ?? false]) !== JSON.stringify([false, state.status, targets, open])) await prisma.marketingPost.updateMany({ where: mine, data: { spgState: state } });
        continue;
      }
      if (outcome.state === "failed") await prisma.actionLog.create({ data: { type: SPG_POST_FAILED, payload: { postId: p.id } } });
      const data = outcome.state === "published" ? { publishedAt: now, linkedinUrn: outcome.ref?.slice(0, 120) ?? null, publishError: null, media: sentMedia(before.format, p.media) } : { publishError: outcome.state === "failed" ? outcome.why.slice(0, 300) : null };
      await prisma.marketingPost.updateMany({ where: mine, data: { ...data, spgState: state } });
      changed++;
    } catch (e) {
      if (e instanceof SpgError && e.status === 404 && !p.publishError && !p.publishedAt) {
        if (before.unanswered) {
          if (now.getTime() - Date.parse(before.at ?? "") < UNANSWERED_MS) continue;
          await prisma.marketingPost.updateMany({ where: { id: p.id, spgMissionId: p.spgMissionId }, data: { spgMissionId: null, spgState: { ...(before.immediate ? { immediate: true } : {}), waiting: "Le premier envoi ne lui est pas parvenu : nouvel envoi au prochain passage." } } });
          changed++;
          continue;
        }
        await prisma.marketingPost.update({ where: { id: p.id }, data: { publishError: NEVER_RECEIVED, spgMissionId: null } });
        await tellNotSent(p, NEVER_RECEIVED);
        changed++;
        continue;
      }
      console.error("[spg] post", p.id, e instanceof Error ? e.message : e);
    }
  }
  return changed;
}

/**
 * Plans a post for a day, or takes it off the plan (day null). Planning
 * validates a proposed draft. EBOS gets it at once when it publishes; the
 * cron does otherwise.
 */
export async function planPost(postId: number, day: Date | null, imageId: number | null = null, animationId: number | null = null, now = new Date()): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  const post = await prisma.marketingPost.findUnique({ where: { id: postId }, select: { channel: true, linkedinUrn: true, publishedAt: true, spgMissionId: true, publishError: true, scheduledFor: true, scheduledImageId: true, scheduledAnimationId: true } });
  if (!post) return { ok: false, error: `Aucun post n°${postId}.` };
  if (!day) {
    const data = { scheduledFor: null, scheduledImageId: null, scheduledAnimationId: null, publishError: null };
    if (post.publishedAt || post.linkedinUrn) await prisma.marketingPost.update({ where: { id: postId }, data });
    else {
      const r = await changePost(postId, data);
      if (!r.ok) return r;
    }
    return { ok: true, message: "Post retiré du planning." };
  }
  if (!(SCHEDULABLE_CHANNELS as readonly string[]).includes(post.channel)) return { ok: false, error: "Seuls les posts LinkedIn, Facebook et Instagram se programment." };
  if (post.linkedinUrn || post.publishedAt) return { ok: false, error: "Ce post est déjà publié." };
  if (imageId !== null && !(await prisma.marketingImage.findFirst({ where: { id: imageId, postId }, select: { id: true } }))) return { ok: false, error: "Ce visuel n’appartient pas à ce post." };
  if (animationId !== null && !(await prisma.marketingAnimation.findFirst({ where: { id: animationId, postId, status: "ready", blobPathname: { not: null } }, select: { id: true } }))) return { ok: false, error: "Cette vidéo n’appartient pas à ce post ou n’est pas prête." };
  const planned = `Post programmé pour le ${day.toISOString().slice(0, 10)}.`;
  const visual = { scheduledImageId: animationId !== null ? null : imageId, scheduledAnimationId: animationId };
  // The same plan again: EBOS keeps the mission it already holds.
  if (post.spgMissionId && !post.publishError && post.scheduledFor?.getTime() === day.getTime() && post.scheduledImageId === visual.scheduledImageId && post.scheduledAnimationId === visual.scheduledAnimationId) return { ok: true, message: planned };
  const r = await changePost(postId, { scheduledFor: day, ...visual, publishError: null, autoDraft: false });
  if (!r.ok) return r;
  return { ok: true, message: `${planned}${await handNow(postId, now)}` };
}
