import { NextResponse } from "next/server";
import { z } from "zod";

import { lookAtFilm, verifyRenderToken } from "@/lib/marketing/motion/server";
import { CHAPTER_MAX_SCENES } from "@/lib/marketing/motion/storyboard";

export const dynamic = "force-dynamic";
// Claude looks at the pictures, then draws the faulty plans again.
export const maxDuration = 300;

const body = z.object({ t: z.string().max(200), stills: z.array(z.string().max(400_000)).min(1).max(CHAPTER_MAX_SCENES), broken: z.array(z.object({ plan: z.number().int().min(0), why: z.string().max(400) })).max(CHAPTER_MAX_SCENES).default([]) });

/** The real pictures of a film, one per plan, looked at before it is mounted. The render token only. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: "Animation introuvable." }, { status: 404 });
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Demande invalide." }, { status: 400 });
  if (!verifyRenderToken(id, parsed.data.t)) return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  return NextResponse.json(await lookAtFilm(id, parsed.data.stills, parsed.data.broken));
}
