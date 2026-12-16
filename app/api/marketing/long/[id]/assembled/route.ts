import { NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/auth";
import { attachAssembled, verifyAssemblyToken } from "@/lib/marketing/motion/long-server";

export const dynamic = "force-dynamic";

const body = z.union([
  z.object({ pathname: z.string().min(1).max(255).regex(/^marketing\/long\//), t: z.string().max(200).nullable() }),
  z.object({ error: z.string().trim().min(1).max(300), t: z.string().max(200).nullable() }),
]);

/** Records the assembled MP4 of a long video, or the assembly's failure. Admin, or the assembly token. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: "Vidéo introuvable." }, { status: 404 });
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Demande invalide." }, { status: 400 });
  const session = await auth();
  if (!session?.user?.email && !verifyAssemblyToken(id, parsed.data.t)) return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  const r = await attachAssembled(id, "error" in parsed.data ? { error: parsed.data.error } : { pathname: parsed.data.pathname });
  return r.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: r.error }, { status: 400 });
}
