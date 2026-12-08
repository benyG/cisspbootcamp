import { NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/auth";
import { saveSceneVisual } from "@/lib/marketing/motion/server";

export const dynamic = "force-dynamic";

const sceneIndex = z.coerce.number().int().min(0).max(7);

/** Keeps a scene drawn in the browser as a visual of the animation's post (Ben, 08/12). Admin only. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.email) return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: "Animation introuvable." }, { status: 404 });
  const index = sceneIndex.safeParse(new URL(request.url).searchParams.get("scene"));
  if (!index.success) return NextResponse.json({ error: "Scène invalide." }, { status: 400 });
  if (Number(request.headers.get("content-length") ?? 0) > 4_000_000) return NextResponse.json({ error: "Image trop lourde." }, { status: 413 });
  const bytes = new Uint8Array(await request.arrayBuffer());
  const result = await saveSceneVisual(id, index.data, bytes);
  return result.ok ? NextResponse.json({ imageId: result.imageId }) : NextResponse.json({ error: result.error }, { status: 400 });
}
