import { NextResponse, type NextRequest } from "next/server";

import { auth } from "@/auth";
import { chapterParts, verifyAssemblyToken } from "@/lib/marketing/motion/long-server";
import { readStored } from "@/lib/minimax";

export const dynamic = "force-dynamic";

/** One rendered chapter's MP4, streamed for the assembly (assembly token) or the admin. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string; index: string }> }) {
  const { id: rawId, index: rawIndex } = await params;
  const id = Number(rawId);
  const index = Number(rawIndex);
  if (!Number.isInteger(id) || !Number.isInteger(index)) return new NextResponse("Introuvable", { status: 404 });
  const session = await auth();
  if (!session?.user?.email && !verifyAssemblyToken(id, request.nextUrl.searchParams.get("t"))) return new NextResponse("Non autorisé", { status: 401 });
  const part = (await chapterParts(id))?.find((p) => p.index === index);
  if (!part) return new NextResponse("Chapitre introuvable", { status: 404 });
  const stream = await readStored(part.pathname);
  if (!stream) return new NextResponse("Chapitre introuvable", { status: 404 });
  return new NextResponse(stream, { headers: { "Content-Type": "video/mp4", "Cache-Control": "private, no-store" } });
}
