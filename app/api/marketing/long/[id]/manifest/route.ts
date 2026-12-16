import { NextResponse, type NextRequest } from "next/server";

import { auth } from "@/auth";
import { env } from "@/lib/env";
import { chapterParts, verifyAssemblyToken } from "@/lib/marketing/motion/long-server";

export const dynamic = "force-dynamic";

/** The chapters to put end to end, in order (mission 2, piste 10), for the assembly workflow (assembly token) or the admin. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const t = request.nextUrl.searchParams.get("t");
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: "Introuvable." }, { status: 404 });
  const session = await auth();
  if (!session?.user?.email && !verifyAssemblyToken(id, t)) return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  const parts = await chapterParts(id);
  if (!parts) return NextResponse.json({ error: "Tous les chapitres ne sont pas rendus." }, { status: 409 });
  const base = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  return NextResponse.json({ parts: parts.map((p) => ({ index: p.index, url: `${base}/api/marketing/long/${id}/part/${p.index}${t ? `?t=${encodeURIComponent(t)}` : ""}` })) });
}
