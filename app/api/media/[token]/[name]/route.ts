import { NextResponse, type NextRequest } from "next/server";

import { env } from "@/lib/env";
import { readMediaToken } from "@/lib/media-link";
import { readBytes } from "@/lib/minimax";

export const dynamic = "force-dynamic";

/**
 * A stored file behind a signed, short-lived link (lot 8): what Facebook
 * and Instagram fetch to publish an image or a video. Only the file the
 * token names, only until it expires.
 */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ token: string; name: string }> }) {
  const { token } = await params;
  const file = readMediaToken(token, env.AUTH_SECRET);
  if (!file) return new NextResponse("Lien expiré ou invalide", { status: 404 });
  const bytes = await readBytes(file.pathname);
  if (!bytes) return new NextResponse("Introuvable", { status: 404 });
  return new NextResponse(Buffer.from(bytes), { headers: { "Content-Type": file.type, "Content-Length": String(bytes.length), "Cache-Control": "private, max-age=600" } });
}
