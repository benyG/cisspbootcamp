import { del } from "@vercel/blob";

import { prisma } from "@/lib/db";
import { type Publication, pendingNetworks } from "@/lib/studio/publication";

import { parseMediaRef } from "./spg-post";

/**
 * The life of a file handed to the SPG. The SPG keeps its own copy 72 hours,
 * then, once every publication naming the file is over, orders its producer
 * to remove it (DELETE on app/api/spg/media, the reading token). A video
 * declared for another brand and never published gets the same order.
 *
 * A reference outlives its file: formations:animation/42 stays the same when
 * the video is rendered again. Each handover therefore notes the exact file
 * (its Blob pathname, unique per render), and an order removes the files
 * handed over, never a newer render the SPG has not seen.
 */
const HANDED = "spg_media_handed";
/** A handover this recent may not be known to the SPG yet: the order waits, the SPG sends it again. */
export const HANDOVER_GRACE_MINUTES = 10;
/** lib/studio/publish-server.ts: a failed network is tried three times at most. */
export const MAX_PUBLICATION_ATTEMPTS = 3;

/** Noted before the SPG is told of the file: without this note, nothing is ever removed. */
export async function noteHandover(assetRef: string, pathname: string): Promise<void> {
  await prisma.actionLog.create({ data: { type: HANDED, payload: { assetRef, pathname } } });
}

/** Whether the studio still has to send this video to a network itself. Pure. */
export function stillToSend(p: Publication | null): boolean {
  if (!p) return false;
  if (p.state === "validated" || p.state === "publishing") return true;
  return (p.state === "partial" || p.state === "failed") && (p.attempts ?? 1) < MAX_PUBLICATION_ATTEMPTS && pendingNetworks(p).length > 0;
}

/** A post still to be published from here with this visual. */
const duePost = (visual: { scheduledImageId: number } | { scheduledAnimationId: number }) =>
  prisma.marketingPost.findFirst({ where: { ...visual, scheduledFor: { not: null }, publishedAt: null, publishError: null, spgMissionId: null }, select: { id: true } });

/**
 * Carries out the SPG's order. removed: the files handed over are deleted and
 * the record says so; absent: nothing was handed over under this reference,
 * or it is already gone; busy: still needed here, the SPG will ask again.
 * Throws when the storage or the database fails: the next order finishes.
 */
export async function removeHandedMedia(assetRef: string, now = new Date()): Promise<"removed" | "absent" | "busy"> {
  const ref = parseMediaRef(assetRef);
  if (!ref) return "absent";
  const notes = await prisma.actionLog.findMany({ where: { type: HANDED, payload: { path: "$.assetRef", equals: assetRef } }, select: { payload: true, createdAt: true } });
  const handed = new Set(notes.map((n) => (n.payload as { pathname: string }).pathname));
  if (!handed.size) return "absent";
  if (notes.some((n) => now.getTime() - n.createdAt.getTime() < HANDOVER_GRACE_MINUTES * 60_000)) return "busy";

  let current: string | null = null;
  if (ref.kind === "image") {
    const image = await prisma.marketingImage.findUnique({ where: { id: ref.id }, select: { imagePathname: true, photoPathname: true } });
    if (image && (await duePost({ scheduledImageId: ref.id }))) return "busy";
    current = image?.imagePathname ?? null;
    if (image) handed.add(image.photoPathname);
  } else if (ref.kind === "still") {
    current = (await prisma.studioImage.findUnique({ where: { id: ref.id }, select: { blobPathname: true } }))?.blobPathname ?? null;
  } else if (ref.kind === "long") {
    const video = await prisma.longVideo.findUnique({ where: { id: ref.id }, select: { blobPathname: true, publication: true } });
    current = video?.blobPathname ?? null;
    if (current && handed.has(current) && stillToSend(video!.publication as Publication | null)) return "busy";
  } else {
    const video = await prisma.marketingAnimation.findUnique({ where: { id: ref.id }, select: { blobPathname: true, carouselPathname: true, publication: true, longVideo: { select: { status: true } } } });
    current = (ref.kind === "carousel" ? video?.carouselPathname : video?.blobPathname) ?? null;
    if (current && handed.has(current)) {
      const assembling = ref.kind === "animation" && video!.longVideo && video!.longVideo.status !== "ready";
      if (assembling || (ref.kind === "animation" && stillToSend(video!.publication as Publication | null)) || (await duePost({ scheduledAnimationId: ref.id }))) return "busy";
    }
  }
  const live = current !== null && handed.has(current);
  // The files first (deleting an absent one is no error), then the record: an order cut half way is finished by the next.
  await del([...handed]);
  if (!live) return "absent";
  if (ref.kind === "image") await prisma.marketingImage.deleteMany({ where: { id: ref.id } });
  else if (ref.kind === "still") await prisma.studioImage.deleteMany({ where: { id: ref.id } });
  else if (ref.kind === "long") await prisma.longVideo.updateMany({ where: { id: ref.id, blobPathname: current }, data: { blobPathname: null, error: `MP4 supprimé le ${now.toISOString().slice(0, 10)}, à la demande d'EBOS.` } });
  else if (ref.kind === "carousel") await prisma.marketingAnimation.updateMany({ where: { id: ref.id, carouselPathname: current }, data: { carouselPathname: null } });
  // As an edited video: no longer rendered, its storyboard kept; it can be rendered again.
  else await prisma.marketingAnimation.updateMany({ where: { id: ref.id, blobPathname: current }, data: { status: "draft", error: null, blobPathname: null, renderedAt: null, autoRender: null } });
  await prisma.actionLog.create({ data: { type: "spg_media_removed", payload: { assetRef, at: now.toISOString() } } }).catch(() => undefined);
  return "removed";
}
