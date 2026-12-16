import { NextResponse, type NextRequest } from "next/server";

import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { verifyRenderToken } from "@/lib/marketing/motion/server";
import { readBytes } from "@/lib/minimax";

export const dynamic = "force-dynamic";

/**
 * A still picture of an animation (mission 2, piste 6), for the admin or the
 * headless render (render token). Only a picture of this animation.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string; imageId: string }> }) {
  const { id: rawId, imageId: rawImage } = await params;
  const id = Number(rawId);
  const imageId = Number(rawImage);
  if (!Number.isInteger(id) || !Number.isInteger(imageId)) return new NextResponse("Introuvable", { status: 404 });
  const session = await auth();
  if (!session?.user?.email && !verifyRenderToken(id, request.nextUrl.searchParams.get("t"))) return new NextResponse("Non autorisé", { status: 401 });
  const image = await prisma.studioImage.findUnique({ where: { id: imageId }, select: { animationId: true, blobPathname: true, contentType: true } });
  if (!image || image.animationId !== id) return new NextResponse("Image introuvable", { status: 404 });
  const bytes = await readBytes(image.blobPathname);
  if (!bytes) return new NextResponse("Image introuvable", { status: 404 });
  return new NextResponse(Buffer.from(bytes), { headers: { "Content-Type": image.contentType, "Content-Length": String(bytes.length), "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff" } });
}
