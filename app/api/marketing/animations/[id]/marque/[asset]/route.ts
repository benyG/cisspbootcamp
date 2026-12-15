import { NextResponse, type NextRequest } from "next/server";

import { auth } from "@/auth";
import { brandKitSchema } from "@/lib/brand-kit/schema";
import { prisma } from "@/lib/db";
import { verifyRenderToken } from "@/lib/marketing/motion/server";
import { ASSET_MAX_BYTES, BRAND_ASSETS, type BrandAsset, acceptedType, isPublicAssetUrl, kitAssetUrl } from "@/lib/production/assets";

export const dynamic = "force-dynamic";

/**
 * A file of the brand a mission's video is made for (logo, faces), relayed
 * for the admin preview or the headless render (render token), so the brand
 * need not allow other origins. Only the files its kit names (lib/production/assets.ts).
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string; asset: string }> }) {
  const { id: rawId, asset } = await params;
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0 || !(BRAND_ASSETS as readonly string[]).includes(asset)) return new NextResponse("Introuvable", { status: 404 });
  const session = await auth();
  if (!session?.user?.email && !verifyRenderToken(id, request.nextUrl.searchParams.get("t"))) return new NextResponse("Non autorisé", { status: 401 });
  const mission = await prisma.productionMission.findUnique({ where: { animationId: id }, select: { brandKit: true } });
  const kit = brandKitSchema.safeParse(mission?.brandKit);
  const url = kit.success ? kitAssetUrl(kit.data, asset as BrandAsset) : null;
  if (!url || !isPublicAssetUrl(url)) return new NextResponse("Pas de fichier pour cette marque", { status: 404 });
  const upstream = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(10_000) }).catch(() => null);
  if (!upstream?.ok) return new NextResponse(`Fichier de la marque injoignable (${upstream?.status ?? "réseau"})`, { status: 502 });
  const type = upstream.headers.get("content-type");
  if (!acceptedType(asset as BrandAsset, type)) return new NextResponse("Type de fichier inattendu", { status: 502 });
  const bytes = new Uint8Array(await upstream.arrayBuffer());
  if (bytes.length === 0 || bytes.length > ASSET_MAX_BYTES) return new NextResponse("Fichier vide ou trop lourd", { status: 502 });
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "Content-Type": type!.split(";")[0]!.trim(),
      "Content-Length": String(bytes.length),
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
      // Drawn as an image or a face, never run as a page.
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
    },
  });
}
