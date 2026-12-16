import { NextResponse } from "next/server";

import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { readStored } from "@/lib/minimax";

export const dynamic = "force-dynamic";

/** The assembled MP4 of a long video, for Ben to watch or upload to YouTube. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.email) return new NextResponse("Non autorisé", { status: 401 });
  const id = Number((await params).id);
  const row = Number.isInteger(id) ? await prisma.longVideo.findUnique({ where: { id }, select: { blobPathname: true } }) : null;
  const stream = row?.blobPathname ? await readStored(row.blobPathname) : null;
  if (!stream) return new NextResponse("Vidéo introuvable", { status: 404 });
  return new NextResponse(stream, { headers: { "Content-Type": "video/mp4", "Content-Disposition": `inline; filename="video-longue-${id}.mp4"`, "Cache-Control": "private, no-store" } });
}
