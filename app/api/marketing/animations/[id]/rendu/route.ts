import { NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/auth";
import { attachCarousel, attachRender, reportRenderFailure, verifyRenderToken } from "@/lib/marketing/motion/server";

export const dynamic = "force-dynamic";

const body = z.union([
  z.object({ carousel: z.string().min(1).max(255), t: z.string().max(200).nullable() }),
  z.object({ pathname: z.string().min(1).max(255), t: z.string().max(200).nullable() }),
  z.object({ error: z.string().trim().min(1).max(300), t: z.string().max(200).nullable() }),
]);

/** Records an animation's uploaded MP4 or carousel PDF (lot 6), or the failure of a headless render. Admin, or the render token. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: "Animation introuvable." }, { status: 404 });
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Demande invalide." }, { status: 400 });
  const session = await auth();
  if (!session?.user?.email && !verifyRenderToken(id, parsed.data.t)) return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  if ("error" in parsed.data) {
    await reportRenderFailure(id, parsed.data.error, parsed.data.t);
    return NextResponse.json({ ok: true });
  }
  const result = "carousel" in parsed.data ? await attachCarousel(id, parsed.data.carousel) : await attachRender(id, parsed.data.pathname);
  return result.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: result.error }, { status: 400 });
}
