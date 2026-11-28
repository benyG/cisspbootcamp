import { NextResponse, type NextRequest } from "next/server";

import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { verifyRenderToken } from "@/lib/marketing/motion/server";
import { readBytes } from "@/lib/minimax";

export const dynamic = "force-dynamic";

/**
 * A background clip of an animation (« Les deux »), for the admin or the
 * headless render (render token). Only a clip of this animation or of its
 * post. Served whole, with ranges, so the browser can seek frame by frame.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string; clipId: string }> }) {
  const { id: rawId, clipId: rawClip } = await params;
  const id = Number(rawId);
  const clipId = Number(rawClip);
  if (!Number.isInteger(id) || !Number.isInteger(clipId)) return new NextResponse("Introuvable", { status: 404 });
  const session = await auth();
  if (!session?.user?.email && !verifyRenderToken(id, request.nextUrl.searchParams.get("t"))) return new NextResponse("Non autorisé", { status: 401 });
  const [animation, clip] = await Promise.all([
    prisma.marketingAnimation.findUnique({ where: { id }, select: { postId: true } }),
    prisma.marketingVideo.findUnique({ where: { id: clipId }, select: { postId: true, animationId: true, blobPathname: true } }),
  ]);
  const owned = animation && clip && (clip.animationId === id || (clip.postId !== null && clip.postId === animation.postId));
  if (!owned || !clip.blobPathname) return new NextResponse("Plan introuvable", { status: 404 });
  const bytes = await readBytes(clip.blobPathname);
  if (!bytes) return new NextResponse("Plan introuvable", { status: 404 });

  const headers: Record<string, string> = { "Content-Type": "video/mp4", "Accept-Ranges": "bytes", "Cache-Control": "private, max-age=3600" };
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("range") ?? "");
  if (range && (range[1] || range[2])) {
    const size = bytes.length;
    const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
    const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    if (start >= size || start > end) return new NextResponse(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    return new NextResponse(Buffer.from(bytes.subarray(start, end + 1)), { status: 206, headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(end - start + 1) } });
  }
  return new NextResponse(Buffer.from(bytes), { headers: { ...headers, "Content-Length": String(bytes.length) } });
}
