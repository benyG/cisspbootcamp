import { NextResponse, after } from "next/server";
import { z } from "zod";

import { advanceFinalVideo, verifyRenderToken } from "@/lib/marketing/motion/server";

export const dynamic = "force-dynamic";
// One step of a film (a story taken again, its voice, its photographs, its drawings) may last minutes.
export const maxDuration = 300;

const body = z.object({ t: z.string().max(200) });

/** The next step of a film's production, in a call of its own (server.ts continueFilm). The render token only; answers at once. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: "Animation introuvable." }, { status: 404 });
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success || !verifyRenderToken(id, parsed.data.t)) return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  after(async () => {
    await advanceFinalVideo(id).catch((e: unknown) => console.error("[film] étape", id, e));
  });
  return NextResponse.json({ ok: true }, { status: 202 });
}
