import type { Prisma } from "@prisma/client";
import { del, list } from "@vercel/blob";

import type { AutoReview } from "@/lib/cycle/publish";
import { prisma } from "@/lib/db";
import { stillToSend } from "@/lib/publishing/spg-media-server";
import { SPG_RELAUNCH_DAYS } from "@/lib/publishing/spg-post";

import { type Clock, IDLE, type MediaUse, RETENTION_DEFAULTS, type RetentionSettings, deadline, isStudioFile, mergeUses, nextClock, packClock, retentionSchema, storyboardMedia, unpackClock, withoutMedia } from "./media-retention";
import type { Publication } from "./publication";
import { spgFollowed } from "./spg-video";

/**
 * The daily pass that applies the direction's retention rule
 * (media-retention.ts) to the studio's files on Vercel Blob, called by
 * app/api/cron/media. It starts from the files really stored, not from the
 * database: a video edited after its render leaves an MP4 no record names,
 * and that one costs as much as the others.
 *
 * The storage, the articles, the posts and the clock are all read before
 * anything is deleted: if one cannot be, the pass throws and nothing goes.
 * What a file served is kept, as removeHandedMedia does: the storyboard, the
 * plan, the texts.
 */
export const RETENTION_KEY = "media-retention";
export const CLOCK_KEY = "media-retention-clock";
/** Files deleted between two readings of the database, and in one pass: the rest goes the next day. */
const BATCH = 20;
export const MAX_PER_PASS = 400;
/** A render or a final video older than this is no longer under way, whatever its record says. */
const UNDER_WAY_MS = 24 * 3_600_000;

export async function loadRetention(): Promise<RetentionSettings> {
  const row = await prisma.siteSetting.findUnique({ where: { key: RETENTION_KEY } });
  return row ? retentionSchema.parse(row.value) : RETENTION_DEFAULTS;
}

export async function saveRetention(input: unknown): Promise<{ ok: true; settings: RetentionSettings } | { ok: false; error: string }> {
  const parsed = retentionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Durées de conservation : un nombre entier de jours, de 1 à 90." };
  await prisma.siteSetting.upsert({ where: { key: RETENTION_KEY }, create: { key: RETENTION_KEY, value: parsed.data }, update: { value: parsed.data } });
  return { ok: true, settings: parsed.data };
}

async function loadClock(): Promise<Clock | null> {
  const row = await prisma.siteSetting.findUnique({ where: { key: CLOCK_KEY } });
  return row ? unpackClock(row.value) : null;
}

/** What names a stored file. */
type Owner =
  | { kind: "video" | "carousel"; id: number; updatedAt: Date }
  | { kind: "long"; id: number; updatedAt: Date }
  | { kind: "image"; id: number }
  | { kind: "clip"; id: number; animations: number[] }
  | { kind: "still"; id: number; animations: number[] }
  | { kind: "voice"; id: number };
export type MediaState = { stateOf: (pathname: string) => MediaUse; ownersOf: (pathname: string) => Owner[] };

const underWay = (since: Date | null, now: Date) => since !== null && now.getTime() - since.getTime() < UNDER_WAY_MS;
const kept = (why: string): MediaUse => ({ state: "kept", why });

const RELAUNCHABLE = "envoi échoué, encore relançable dans EBOS";

/** What the studio's own publication of a video says of its file. */
function publicationUse(p: Publication | null, now: Date): MediaUse | null {
  if (!p) return null;
  if (stillToSend(p)) return kept("publication en cours");
  if (p.results?.some((r) => r.spg?.pending)) return kept("demande en cours à la SPG");
  // Failed there, the direction may still relaunch it in EBOS.
  if (p.results?.some((r) => spgFollowed(r, p.at, now))) return kept(RELAUNCHABLE);
  // An uncertain send may have been published: it counts as such.
  if (p.at && p.results?.some((r) => r.ok || r.uncertain)) return { state: "posted", at: new Date(p.at) };
  return null;
}

/** Reads, once, everything that can need a studio file. Throws when any of it cannot be read. */
export async function mediaState(now = new Date()): Promise<MediaState> {
  const [animations, longs, images, clips, stills, posts, requests, articles, handed, declared, failures] = await Promise.all([
    prisma.marketingAnimation.findMany({ select: { id: true, postId: true, status: true, storyboard: true, blobPathname: true, carouselPathname: true, autoRender: true, renderRequestedAt: true, publication: true, longVideoId: true, updatedAt: true, mission: { select: { status: true } } } }),
    prisma.longVideo.findMany({ select: { id: true, status: true, blobPathname: true, publication: true, updatedAt: true } }),
    prisma.marketingImage.findMany({ select: { id: true, postId: true, imagePathname: true, photoPathname: true } }),
    prisma.marketingVideo.findMany({ where: { blobPathname: { not: null } }, select: { id: true, postId: true, blobPathname: true } }),
    prisma.studioImage.findMany({ select: { id: true, blobPathname: true } }),
    prisma.marketingPost.findMany({ select: { id: true, publishedAt: true, linkedinUrn: true, scheduledFor: true, scheduledImageId: true, scheduledAnimationId: true, publishError: true, spgMissionId: true, autoReview: true } }),
    prisma.mcpRequest.findMany({ where: { OR: [{ status: "pending", expiresAt: { gt: now } }, { status: "running" }] }, select: { payload: true } }),
    prisma.blogPost.findMany({ select: { imagePathname: true, imageUrl: true, body: true } }),
    prisma.actionLog.findMany({ where: { type: "spg_media_handed" }, select: { payload: true } }),
    prisma.actionLog.findMany({ where: { type: "spg_production_declared" }, select: { payload: true } }),
    prisma.actionLog.findMany({ where: { type: "spg_post_failed", createdAt: { gte: new Date(now.getTime() - SPG_RELAUNCH_DAYS * 86_400_000) } }, select: { payload: true } }),
  ]);

  // The uses of each post's visuals, of each video and of each long video.
  const byImage = new Map<number, MediaUse[]>();
  const byAnimation = new Map<number, MediaUse[]>();
  const byPost = new Map<number, MediaUse[]>();
  const byLong = new Map<number, MediaUse[]>();
  const add = (map: Map<number, MediaUse[]>, id: number, use: MediaUse) => void map.set(id, [...(map.get(id) ?? []), use]);
  const today = now.toISOString().slice(0, 10);
  const relaunchable = new Set(failures.map((f) => (f.payload as { postId: number }).postId));
  for (const p of posts) {
    // The visual chosen for the publication; without one (sent or marked by hand), any of the post's may have gone out.
    const chosen = (use: MediaUse) => {
      if (p.scheduledFor && p.scheduledAnimationId) add(byAnimation, p.scheduledAnimationId, use);
      else if (p.scheduledFor && p.scheduledImageId) add(byImage, p.scheduledImageId, use);
      else add(byPost, p.id, use);
    };
    if (p.publishedAt) {
      chosen({ state: "posted", at: p.publishedAt });
      continue;
    }
    // EBOS may hold the still of a video (its first page, or another visual of the post): the post's images stay as well.
    if (p.spgMissionId && !p.publishError && p.scheduledAnimationId) add(byPost, p.id, kept("demande en cours à la SPG"));
    if (p.spgMissionId && !p.publishError) chosen(kept("demande en cours à la SPG"));
    else if (p.spgMissionId && relaunchable.has(p.id)) chosen(kept(RELAUNCHABLE));
    else if (p.scheduledFor && !p.linkedinUrn && !p.publishError) chosen(kept("post programmé"));
    // The week's cycle: its video is being made, or the complete post waits for Ben to publish it by hand on its day.
    const review = p.autoReview as AutoReview | null;
    if (review && (review.decision === "producing" || review.decision === "ready") && review.day && review.day >= today) {
      if (review.animationId) add(byAnimation, review.animationId, kept("post de la semaine à publier"));
      else add(byPost, p.id, kept("post de la semaine à publier"));
    }
  }
  for (const r of requests) {
    const target = (r.payload ?? {}) as { animationId?: number; longVideoId?: number; imageId?: number; postId?: number };
    const waiting = kept("demande en attente de validation");
    if (target.animationId) add(byAnimation, target.animationId, waiting);
    if (target.longVideoId) add(byLong, target.longVideoId, waiting);
    if (target.imageId) add(byImage, target.imageId, waiting);
    if (target.postId) add(byPost, target.postId, waiting);
  }

  const uses = new Map<string, MediaUse[]>();
  const owners = new Map<string, Owner[]>();
  const own = (pathname: string | null, use: MediaUse, owner?: Owner) => {
    if (!pathname) return;
    uses.set(pathname, [...(uses.get(pathname) ?? []), use]);
    if (owner) owners.set(pathname, [...(owners.get(pathname) ?? []), owner]);
  };

  // A video declared to the SPG for another brand: its product may cite it at any time, and only the SPG knows. It orders the removal itself.
  const declaredRefs = new Set(declared.map((d) => (d.payload as { assetRef?: string }).assetRef));
  const declaredFiles = new Set(handed.flatMap((h) => { const n = h.payload as { assetRef: string; pathname: string }; return declaredRefs.has(n.assetRef) ? [`${n.assetRef} ${n.pathname}`] : []; }));
  const declaredUse = (ref: string, pathname: string | null): MediaUse => (pathname && declaredFiles.has(`${ref} ${pathname}`) ? kept("déclarée à la SPG, qui dira quand la retirer") : IDLE);

  const longStatus = new Map(longs.map((l) => [l.id, l.status]));
  const clipIn = new Map<number, Array<{ id: number; use: MediaUse }>>();
  const stillIn = new Map<number, Array<{ id: number; use: MediaUse }>>();
  for (const a of animations) {
    const list: MediaUse[] = [{ state: "idle", at: a.updatedAt }, ...(byAnimation.get(a.id) ?? []), ...(a.postId ? (byPost.get(a.postId) ?? []) : [])];
    if (a.status === "rendering" && underWay(a.renderRequestedAt, now)) list.push(kept("rendu en cours"));
    if (a.autoRender && a.status === "draft" && underWay(a.updatedAt, now)) list.push(kept("montage en cours"));
    if (a.longVideoId && longStatus.get(a.longVideoId) !== "ready") list.push(kept("chapitre d'une vidéo longue pas encore assemblée"));
    if (a.mission && ["requested", "awaiting_validation"].includes(a.mission.status)) list.push(kept("mission de production en cours"));
    const published = publicationUse(a.publication as Publication | null, now);
    if (published) list.push(published);
    const use = mergeUses(list);
    own(a.blobPathname, mergeUses([use, declaredUse(`formations:animation/${a.id}`, a.blobPathname)]), { kind: "video", id: a.id, updatedAt: a.updatedAt });
    own(a.carouselPathname, use, { kind: "carousel", id: a.id, updatedAt: a.updatedAt });
    // What it is made of follows it: its clips, its pictures, its voice (a copy in another style shares them).
    const made = storyboardMedia(a.storyboard);
    for (const v of new Set(made.voices)) own(v, use, { kind: "voice", id: a.id });
    for (const id of new Set(made.clips)) clipIn.set(id, [...(clipIn.get(id) ?? []), { id: a.id, use }]);
    for (const id of new Set(made.images)) stillIn.set(id, [...(stillIn.get(id) ?? []), { id: a.id, use }]);
  }
  for (const l of longs) {
    const list: MediaUse[] = [{ state: "idle", at: l.updatedAt }, declaredUse(`formations:long/${l.id}`, l.blobPathname), ...(byLong.get(l.id) ?? [])];
    if (l.status !== "ready" && underWay(l.updatedAt, now)) list.push(kept("montage en cours"));
    const published = publicationUse(l.publication as Publication | null, now);
    if (published) list.push(published);
    own(l.blobPathname, mergeUses(list), { kind: "long", id: l.id, updatedAt: l.updatedAt });
  }
  for (const i of images) {
    const use = mergeUses([IDLE, ...(byImage.get(i.id) ?? []), ...(byPost.get(i.postId) ?? [])]);
    for (const p of new Set([i.imagePathname, i.photoPathname])) own(p, use, { kind: "image", id: i.id });
  }
  for (const c of clips) {
    const played = clipIn.get(c.id) ?? [];
    own(c.blobPathname, mergeUses([IDLE, ...played.map((p) => p.use), ...(c.postId ? (byPost.get(c.postId) ?? []) : [])]), { kind: "clip", id: c.id, animations: played.map((p) => p.id) });
  }
  for (const s of stills) {
    const shown = stillIn.get(s.id) ?? [];
    own(s.blobPathname, mergeUses([IDLE, declaredUse(`formations:still/${s.id}`, s.blobPathname), ...shown.map((p) => p.use)]), { kind: "still", id: s.id, animations: shown.map((p) => p.id) });
  }

  // An article, even a draft, keeps the picture it shows, however it names it.
  const blog = articles.flatMap((a) => [a.imagePathname, a.imageUrl, a.body]).filter(Boolean).join("\n");
  const shownImages = new Set([...blog.matchAll(/marketing\/images\/(\d+)|formations:image\/(\d+)/g)].map((m) => Number(m[1] ?? m[2])));
  const inArticle = (pathname: string) => blog.includes(pathname) || (owners.get(pathname) ?? []).some((o) => o.kind === "image" && shownImages.has(o.id));
  return {
    stateOf: (pathname) => (inArticle(pathname) ? kept("image d'un article") : mergeUses(uses.get(pathname) ?? [IDLE])),
    ownersOf: (pathname) => owners.get(pathname) ?? [],
  };
}

/** The studio's files as stored. Throws when the storage does not answer. */
async function storedFiles(): Promise<Array<{ pathname: string; uploadedAt: Date; size: number }>> {
  const files: Array<{ pathname: string; uploadedAt: Date; size: number }> = [];
  let cursor: string | undefined;
  do {
    const page = await list({ prefix: "marketing", limit: 1000, ...(cursor ? { cursor } : {}) });
    files.push(...page.blobs.filter((b) => isStudioFile(b.pathname)).map((b) => ({ pathname: b.pathname, uploadedAt: new Date(b.uploadedAt), size: b.size })));
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  return files;
}

class NeededAgain extends Error {}

/** The records stop naming the file, with a last look at what may have changed since they were read. */
async function release(tx: Prisma.TransactionClient, pathname: string, owner: Owner, now: Date): Promise<void> {
  const day = now.toISOString().slice(0, 10);
  const changed = (r: { count: number }) => {
    if (r.count !== 1) throw new NeededAgain();
  };
  const awaited = async (visual: { scheduledImageId: number } | { scheduledAnimationId: number }) => {
    if (await tx.marketingPost.findFirst({ where: { ...visual, scheduledFor: { not: null }, publishedAt: null, publishError: null }, select: { id: true } })) throw new NeededAgain();
  };
  if (owner.kind === "video" || owner.kind === "carousel") {
    await awaited({ scheduledAnimationId: owner.id });
    // updatedAt stays: the pass is not work on the video. updatedAt in the filter: any change since it was read keeps the file.
    const data = owner.kind === "carousel" ? { carouselPathname: null } : { status: "draft", error: null, blobPathname: null, renderedAt: null, autoRender: null };
    changed(await tx.marketingAnimation.updateMany({ where: { id: owner.id, updatedAt: owner.updatedAt, [owner.kind === "carousel" ? "carouselPathname" : "blobPathname"]: pathname }, data: { ...data, updatedAt: owner.updatedAt } }));
  } else if (owner.kind === "long") {
    changed(await tx.longVideo.updateMany({ where: { id: owner.id, updatedAt: owner.updatedAt, blobPathname: pathname }, data: { blobPathname: null, error: `MP4 supprimé le ${day} : durée de conservation atteinte.`, updatedAt: owner.updatedAt } }));
  } else if (owner.kind === "image") {
    await awaited({ scheduledImageId: owner.id });
    // The visual and its photograph go together: the record names both.
    await tx.marketingImage.deleteMany({ where: { id: owner.id } });
  } else if (owner.kind === "clip") {
    for (const id of owner.animations) await rewrite(tx, id, { clip: owner.id });
    await tx.marketingVideo.updateMany({ where: { id: owner.id, blobPathname: pathname }, data: { blobPathname: null, status: "failed", error: `Plan supprimé le ${day} : durée de conservation atteinte.` } });
  } else if (owner.kind === "still") {
    for (const id of owner.animations) await rewrite(tx, id, { image: owner.id });
    await tx.studioImage.deleteMany({ where: { id: owner.id } });
  } else await rewrite(tx, owner.id, { voice: pathname });
}

async function rewrite(tx: Prisma.TransactionClient, animationId: number, gone: Parameters<typeof withoutMedia>[1]): Promise<void> {
  const row = await tx.marketingAnimation.findUnique({ where: { id: animationId }, select: { storyboard: true, updatedAt: true, status: true } });
  if (!row) return;
  if (row.status === "rendering") throw new NeededAgain();
  const r = await tx.marketingAnimation.updateMany({ where: { id: animationId, updatedAt: row.updatedAt }, data: { storyboard: withoutMedia(row.storyboard, gone), updatedAt: row.updatedAt } });
  if (r.count !== 1) throw new NeededAgain();
}

export type PassReport = { files: number; waiting: number; deleted: number; bytes: number; left: number };

/**
 * One pass: the clock of every stored file, then the files whose time has
 * come. Each deletion is logged with its reason in the transaction that
 * releases the records, then the file goes; if the storage fails there, the
 * pass stops; the next ones find the file named by nothing, its clock still
 * running, and delete it at the latest when its unused delay ends.
 */
export async function purgeExpiredMedia(now = new Date()): Promise<PassReport> {
  const [files, settings, before, first] = await Promise.all([storedFiles(), loadRetention(), loadClock(), mediaState(now)]);
  const clock = nextClock(before, files, first.stateOf, now);
  const value = packClock(clock) as Prisma.InputJsonValue;
  await prisma.siteSetting.upsert({ where: { key: CLOCK_KEY }, create: { key: CLOCK_KEY, value }, update: { value } });

  const dueNow = (state: MediaState, pathname: string) => {
    const entry = clock.files.get(pathname);
    const end = entry && deadline(state.stateOf(pathname), entry, settings, clock.launchedAt);
    return end && end.at <= now ? { ...end, since: entry.since } : null;
  };
  const due = files.filter((f) => dueNow(first, f.pathname));
  const report: PassReport = { files: files.length, waiting: clock.files.size - due.length, deleted: 0, bytes: 0, left: Math.max(0, due.length - MAX_PER_PASS) };
  for (let i = 0; i < Math.min(due.length, MAX_PER_PASS); i += BATCH) {
    // Read again before each batch: a post may have been scheduled since.
    const state = await mediaState(now);
    for (const f of due.slice(i, Math.min(i + BATCH, MAX_PER_PASS))) {
      const end = dueNow(state, f.pathname);
      if (!end) continue;
      const owners = state.ownersOf(f.pathname);
      try {
        await prisma.$transaction(async (tx) => {
          for (const o of owners) await release(tx, f.pathname, o, now);
          await tx.actionLog.create({ data: { type: "studio_media_expired", payload: { pathname: f.pathname, bytes: f.size, reason: end.posted ? "posted" : "unused", since: end.since.toISOString(), owners: owners.map((o) => `${o.kind}/${o.id}`), at: now.toISOString() } } });
        }, { timeout: 20_000 });
      } catch (e) {
        if (e instanceof NeededAgain) continue;
        throw e;
      }
      await del(f.pathname);
      report.deleted++;
      report.bytes += f.size;
    }
  }
  return report;
}

const frDay = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/**
 * What the admin reads beside a media: when it goes, or why it stays. Null
 * when it cannot be told (nothing stored, database unreachable).
 */
export async function expiryNotes(now = new Date()): Promise<(pathname: string | null | undefined) => string | null> {
  try {
    const [settings, clock, state] = await Promise.all([loadRetention(), loadClock(), mediaState(now)]);
    return (pathname) => {
      if (!pathname) return null;
      const use = state.stateOf(pathname);
      if (use.state === "kept") return `Fichier gardé : ${use.why}.`;
      const entry = clock?.files.get(pathname);
      const end = clock && entry ? deadline(use, entry, settings, clock.launchedAt) : null;
      if (!end) return "Date de suppression fixée au prochain passage quotidien.";
      return `Suppression du fichier prévue le ${frDay.format(end.at)} : ${end.posted ? "publié sur les réseaux" : "utilisé nulle part"}.`;
    };
  } catch (e) {
    console.error("[media] date de suppression", e instanceof Error ? e.message : e);
    return () => null;
  }
}
