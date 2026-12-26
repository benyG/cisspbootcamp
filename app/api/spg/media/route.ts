import { type NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/db";
import { readStoredSized } from "@/lib/minimax";
import { removeHandedMedia } from "@/lib/publishing/spg-media-server";
import { mediaTokenOk, parseMediaRef, storedImageType } from "@/lib/publishing/spg-post";

export const dynamic = "force-dynamic";

/**
 * The media of a post handed to the SPG (EBOS media_sources, prerequisite M1):
 * the SPG fetches it here with its own read token, checks its sha256 against
 * the mission and publishes it. No signed link, no public address: without
 * the token (SPG_MEDIA_TOKEN_SHA256 holds its sha256) nothing is served, and
 * the answer never says whether the file exists. The file is streamed: a
 * Vercel function cannot answer more than 4.5 MB in one piece, and a short
 * video weighs far more (19.5 MB for video n° 10, 23/12).
 */
export async function GET(request: NextRequest) {
  if (!mediaTokenOk(request.headers.get("authorization"), process.env.SPG_MEDIA_TOKEN_SHA256)) return new NextResponse("Non autorisé", { status: 401 });
  const ref = parseMediaRef(request.nextUrl.searchParams.get("ref") ?? "");
  if (!ref) return new NextResponse("Introuvable", { status: 404 });
  let pathname: string | null = null;
  let type = "image/png";
  if (ref.kind === "image") {
    pathname = (await prisma.marketingImage.findUnique({ where: { id: ref.id }, select: { imagePathname: true } }))?.imagePathname ?? null;
    if (pathname) type = storedImageType(pathname);
  } else if (ref.kind === "still") {
    const still = await prisma.studioImage.findUnique({ where: { id: ref.id }, select: { blobPathname: true, contentType: true } });
    pathname = still?.blobPathname ?? null;
    type = still?.contentType ?? type;
  } else if (ref.kind === "long") {
    pathname = (await prisma.longVideo.findUnique({ where: { id: ref.id }, select: { blobPathname: true } }))?.blobPathname ?? null;
    type = "video/mp4";
  } else {
    const anim = await prisma.marketingAnimation.findUnique({ where: { id: ref.id }, select: { blobPathname: true, carouselPathname: true } });
    pathname = (ref.kind === "carousel" ? anim?.carouselPathname : anim?.blobPathname) ?? null;
    type = ref.kind === "carousel" ? "application/pdf" : "video/mp4";
  }
  const file = pathname ? await readStoredSized(pathname) : null;
  if (!file) return new NextResponse("Introuvable", { status: 404 });
  return new NextResponse(file.stream, { headers: { "Content-Type": type, ...(file.size ? { "Content-Length": String(file.size) } : {}), "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}

/**
 * The SPG's order to remove a file whose publications are over
 * (lib/publishing/spg-media-server.ts). 204 once done; 404 tells the SPG
 * there is nothing left to remove; any other answer makes it ask again later.
 */
export async function DELETE(request: NextRequest) {
  if (!mediaTokenOk(request.headers.get("authorization"), process.env.SPG_MEDIA_TOKEN_SHA256)) return new NextResponse("Non autorisé", { status: 401 });
  try {
    const outcome = await removeHandedMedia(request.nextUrl.searchParams.get("ref") ?? "");
    if (outcome === "removed") return new NextResponse(null, { status: 204 });
    return outcome === "busy" ? new NextResponse("Encore utilisé", { status: 409 }) : new NextResponse("Introuvable", { status: 404 });
  } catch (e) {
    console.error("[spg] retrait d'un média", e);
    return new NextResponse("Retrait impossible pour le moment", { status: 503 });
  }
}
