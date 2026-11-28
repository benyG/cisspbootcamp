import { NextResponse, type NextRequest } from "next/server";

import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { readStored } from "@/lib/minimax";

export const dynamic = "force-dynamic";

/** An animation's MP4, for the admin only: the files sit in private storage. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.email) return NextResponse.redirect(new URL("/admin/connexion", request.nextUrl.origin));
  const { id } = await params;
  const row = await prisma.marketingAnimation.findUnique({ where: { id: Number(id) || 0 }, select: { id: true, kind: true, blobPathname: true } });
  if (!row?.blobPathname) return new NextResponse("Vidéo introuvable", { status: 404 });
  const stream = await readStored(row.blobPathname);
  if (!stream) return new NextResponse("Vidéo introuvable", { status: 404 });
  const download = request.nextUrl.searchParams.has("telecharger");
  const name = row.kind === "ia" ? "batisseur-ia" : "cisspbootcamp";
  return new NextResponse(stream, {
    headers: {
      "Content-Type": "video/mp4",
      "Cache-Control": "private, max-age=3600",
      ...(download ? { "Content-Disposition": `attachment; filename="${name}-animation-${row.id}.mp4"` } : {}),
    },
  });
}
