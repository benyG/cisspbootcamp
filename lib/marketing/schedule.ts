import { createHash } from "node:crypto";

import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { publishOnLinkedin } from "@/lib/linkedin";
import { type MetaMedia, publishOnFacebook, publishOnInstagram } from "@/lib/meta";
import { sendEmail } from "@/lib/messaging/email";
import { readBytes } from "@/lib/minimax";
import { publishingRoute } from "@/lib/publishing/gate";
import { postBrandId } from "@/lib/publishing/port";
import { SpgError, spgClient } from "@/lib/publishing/spg";
import { noteHandover } from "@/lib/publishing/spg-media-server";
import { type PostMedia, SPG_RELAUNCH_DAYS, handPostToSpg, postOutcome, readSpgConfig } from "@/lib/publishing/spg-post";

/**
 * Planned LinkedIn publication (lot 7 of docs/PILOTAGE.md): Ben validates a
 * post by giving it a day; the daily cron publishes it that day, with the
 * generated image he chose. A refusal is kept on the post and e-mailed to
 * Ben once; the post then waits for him (nothing is retried blindly).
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

/** Publishes the posts whose day has come. Returns how many went out. */
export async function publishDuePosts(now = new Date()): Promise<number> {
  const posts = await prisma.marketingPost.findMany({
    where: { channel: { in: [...SCHEDULABLE_CHANNELS] }, scheduledFor: { lte: now }, publishedAt: null, linkedinUrn: null, publishError: null, spgMissionId: null },
    orderBy: { scheduledFor: "asc" },
    take: 5,
  });
  let done = 0;
  // Handed over without an answer in this pass: read at the next one, when the SPG has settled what it received.
  const unanswered: number[] = [];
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
      const program = post.cohortId ? await Promise.resolve().then(() => prisma.cohort.findUnique({ where: { id: post.cohortId! }, select: { program: true } })).then((c) => c?.program ?? null, () => null) : null;
      const gate = await publishingRoute({ network: channel, brandId: postBrandId(post, program) });
      // Only the local route runs our connector: the SPG route (delegated, hybrid) never runs it here as well.
      if (gate.route === "delegated") {
        // Handed to the SPG as a publication mission (18/12): it publishes after the direction's authorisation.
        const handed = await handToSpg(post, postBrandId(post, program), channel, now);
        if (handed.unanswered) {
          unanswered.push(post.id);
          console.warn("[spg] envoi sans réponse, suivi par sa mission", handed.missionId, handed.unanswered);
        }
        await prisma.marketingPost.update({ where: { id: post.id }, data: { publishError: null, spgMissionId: handed.missionId } });
        done++;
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
        if (row && bytes) image = { bytes, type: "image/png", alt: row.headline || "Visuel" };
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
  await syncSpgPosts(now, unanswered).catch((e: unknown) => console.error("[spg] sync", e));
  return done;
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

/** A post's media as the SPG fetches it from this site (app/api/spg/media), with its fingerprint. */
async function postMedia(post: { id: number; channel: string; media: string | null; scheduledAnimationId: number | null; scheduledImageId: number | null }): Promise<(NonNullable<PostMedia> & { pathname: string }) | null> {
  const sha = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");
  if (post.scheduledAnimationId) {
    const anim = await prisma.marketingAnimation.findFirst({ where: { id: post.scheduledAnimationId, postId: post.id }, select: { title: true, blobPathname: true, carouselPathname: true } });
    if (post.channel === "linkedin" && post.media === "carousel" && anim?.carouselPathname) {
      const pdf = await readBytes(anim.carouselPathname);
      if (pdf) return { pathname: anim.carouselPathname, kind: "document", ref: `formations:animation/${post.scheduledAnimationId}/carousel`, sha256: sha(pdf), mediaType: "application/pdf", alt: null };
    }
    const bytes = anim?.blobPathname ? await readBytes(anim.blobPathname) : null;
    if (!bytes) throw new Error("La vidéo prévue est introuvable.");
    return { pathname: anim!.blobPathname!, kind: "video", ref: `formations:animation/${post.scheduledAnimationId}`, sha256: sha(bytes), mediaType: "video/mp4", alt: null };
  }
  if (post.scheduledImageId) {
    const row = await prisma.marketingImage.findFirst({ where: { id: post.scheduledImageId, postId: post.id } });
    const bytes = row ? await readBytes(row.imagePathname) : null;
    if (row && bytes) return { pathname: row.imagePathname, kind: "image", ref: `formations:image/${row.id}`, sha256: sha(bytes), mediaType: "image/png", alt: row.headline || "Visuel" };
  }
  return null;
}

async function handToSpg(post: { id: number; text: string; scheduledFor: Date | null; channel: string; media: string | null; scheduledAnimationId: number | null; scheduledImageId: number | null }, brandId: string, network: (typeof SCHEDULABLE_CHANNELS)[number], now: Date): Promise<{ missionId: string; unanswered?: string }> {
  const client = spgClient();
  if (!client) throw new Error("Compte confié à la SPG, mais la SPG n'est pas activée (SPG_URL, SPG_TOKEN) : rien n'est parti.");
  const config = await readSpgConfig(client, brandId, now);
  if (!config.ok) throw new Error(config.error);
  const media = await postMedia(post);
  if (media) await noteHandover(media.ref, media.pathname);
  const r = await handPostToSpg(client, { post, brandId, network, media, config: config.config, now });
  if (!r.ok) throw new Error(r.error);
  return r;
}

const NEVER_RECEIVED = "EBOS n'a pas reçu cette publication : rien n'est parti. Reprogrammez-la.";

/** Noted when the SPG fails a post: until when it is still read (a post has no failure date of its own). */
const SPG_POST_FAILED = "spg_post_failed";

/**
 * Posts handed to the SPG: published when it says so, an explicit failure
 * otherwise; others wait. A failed one is read for SPG_RELAUNCH_DAYS more:
 * relaunched by the direction in EBOS, it waits again, then is published.
 * A post whose submission got no answer and that the SPG does not hold went
 * nowhere: it says so and can be scheduled again. Only reads the SPG:
 * nothing is submitted again. skip: posts to leave for the next pass.
 */
export async function syncSpgPosts(now = new Date(), skip: readonly number[] = []): Promise<number> {
  const client = spgClient();
  if (!client) return 0;
  const select = { id: true, spgMissionId: true, publishError: true, channel: true, text: true, cohortId: true } as const;
  const pending = await prisma.marketingPost.findMany({ where: { spgMissionId: { not: null }, publishedAt: null, publishError: null }, select, take: 10 });
  const notes = await prisma.actionLog.findMany({ where: { type: SPG_POST_FAILED, createdAt: { gte: new Date(now.getTime() - SPG_RELAUNCH_DAYS * DAY_MS) } }, select: { payload: true } });
  const failedIds = [...new Set(notes.map((n) => (n.payload as { postId: number }).postId))];
  const failed = failedIds.length ? await prisma.marketingPost.findMany({ where: { id: { in: failedIds }, spgMissionId: { not: null }, publishedAt: null, publishError: { not: null } }, select, orderBy: { id: "desc" }, take: 10 }) : [];
  let changed = 0;
  for (const p of [...pending, ...failed]) {
    if (skip.includes(p.id)) continue;
    try {
      const [mission, results] = await Promise.all([client.mission(p.spgMissionId!), client.results(p.spgMissionId!)]);
      const outcome = postOutcome(results, mission.status);
      // Nothing new: still on its way, or still failed.
      if (outcome.state === (p.publishError ? "failed" : "pending")) continue;
      if (outcome.state === "failed") await prisma.actionLog.create({ data: { type: SPG_POST_FAILED, payload: { postId: p.id } } });
      const data = outcome.state === "published" ? { publishedAt: now, linkedinUrn: outcome.ref?.slice(0, 120) ?? null, publishError: null } : { publishError: outcome.state === "failed" ? outcome.why.slice(0, 300) : null };
      await prisma.marketingPost.update({ where: { id: p.id }, data });
      changed++;
    } catch (e) {
      if (e instanceof SpgError && e.status === 404 && !p.publishError) {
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
 * Plans a LinkedIn post for a day (lot 7), or takes it off the plan (day
 * null). Planning validates a proposed draft; the daily cron publishes it.
 */
export async function planPost(postId: number, day: Date | null, imageId: number | null = null, animationId: number | null = null): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  const post = await prisma.marketingPost.findUnique({ where: { id: postId }, select: { channel: true, linkedinUrn: true, publishedAt: true } });
  if (!post) return { ok: false, error: `Aucun post n°${postId}.` };
  if (!day) {
    await prisma.marketingPost.update({ where: { id: postId }, data: { scheduledFor: null, scheduledImageId: null, scheduledAnimationId: null, publishError: null } });
    return { ok: true, message: "Post retiré du planning." };
  }
  if (!(SCHEDULABLE_CHANNELS as readonly string[]).includes(post.channel)) return { ok: false, error: "Seuls les posts LinkedIn, Facebook et Instagram se programment." };
  if (post.linkedinUrn || post.publishedAt) return { ok: false, error: "Ce post est déjà publié." };
  if (imageId !== null && !(await prisma.marketingImage.findFirst({ where: { id: imageId, postId }, select: { id: true } }))) return { ok: false, error: "Ce visuel n’appartient pas à ce post." };
  if (animationId !== null && !(await prisma.marketingAnimation.findFirst({ where: { id: animationId, postId, status: "ready", blobPathname: { not: null } }, select: { id: true } }))) return { ok: false, error: "Cette vidéo n’appartient pas à ce post ou n’est pas prête." };
  await prisma.marketingPost.update({ where: { id: postId }, data: { scheduledFor: day, scheduledImageId: animationId !== null ? null : imageId, scheduledAnimationId: animationId, publishError: null, autoDraft: false } });
  return { ok: true, message: `Post programmé pour le ${day.toISOString().slice(0, 10)}.` };
}
