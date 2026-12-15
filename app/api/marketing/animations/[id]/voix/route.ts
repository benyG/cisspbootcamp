import { NextResponse, type NextRequest } from "next/server";

import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { verifyRenderToken } from "@/lib/marketing/motion/server";
import { storyboardSchema } from "@/lib/marketing/motion/storyboard";
import { readBytes } from "@/lib/minimax";

export const dynamic = "force-dynamic";

/** An animation's voice-over (lot 6), for the admin or the headless render (render token). */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) return new NextResponse("Introuvable", { status: 404 });
  const session = await auth();
  if (!session?.user?.email && !verifyRenderToken(id, request.nextUrl.searchParams.get("t"))) return new NextResponse("Non autorisé", { status: 401 });
  const row = await prisma.marketingAnimation.findUnique({ where: { id }, select: { storyboard: true } });
  const parsed = row ? storyboardSchema.safeParse(JSON.parse(row.storyboard)) : null;
  // A voice read plan by plan serves one plan's line (?plan=), the older one-block voice its single file.
  const asked = request.nextUrl.searchParams.get("plan");
  const plan = asked === null ? -1 : Number(asked);
  const voice = parsed?.success ? parsed.data.voice : undefined;
  const pathname = voice?.lines ? (Number.isInteger(plan) && plan >= 0 ? voice.lines[plan]?.pathname : undefined) : voice?.pathname || undefined;
  const bytes = pathname ? await readBytes(pathname) : null;
  if (!bytes) return new NextResponse("Pas de voix off", { status: 404 });
  return new NextResponse(Buffer.from(bytes), { headers: { "Content-Type": "audio/mpeg", "Content-Length": String(bytes.length), "Cache-Control": "private, max-age=3600" } });
}
