import { NextResponse, after } from "next/server";
import { z } from "zod";

import { verifyAssemblyToken, writeLongChapters } from "@/lib/marketing/motion/long-server";

export const dynamic = "force-dynamic";
// Claude writes every missing chapter side by side: minutes, more than the 15-minute tick has.
export const maxDuration = 300;

const body = z.object({ t: z.string().max(200) });

/** Writes the chapters a long video on autopilot still misses, in a call of its own. The video's own token only; answers at once. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: "Vidéo introuvable." }, { status: 404 });
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success || !verifyAssemblyToken(id, parsed.data.t)) return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  after(async () => {
    await writeLongChapters(id).catch((e: unknown) => console.error("[vidéo longue] chapitres", id, e));
  });
  return NextResponse.json({ ok: true }, { status: 202 });
}
