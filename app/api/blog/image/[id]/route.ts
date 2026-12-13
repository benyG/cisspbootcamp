import { NextResponse } from "next/server";

import { prisma } from "@/lib/db";
import { readStored } from "@/lib/minimax";

export const dynamic = "force-dynamic";

/**
 * An article's cover (Ben, 13/12/2026), public: it is shown on the article,
 * in its share card and in search results. Served on both domains (/api is
 * shared), from private storage.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const post = await prisma.blogPost.findUnique({ where: { id: Number(id) || 0 }, select: { imagePathname: true } });
  if (!post?.imagePathname) return new NextResponse("Image introuvable", { status: 404 });
  const stream = await readStored(post.imagePathname);
  if (!stream) return new NextResponse("Image introuvable", { status: 404 });
  return new NextResponse(stream, { headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=86400, s-maxage=604800" } });
}
