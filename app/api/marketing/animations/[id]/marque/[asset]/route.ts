import type { Prisma } from "@prisma/client";
import { NextResponse, type NextRequest } from "next/server";

import { auth } from "@/auth";
import { brandKitSchema } from "@/lib/brand-kit/schema";
import { prisma } from "@/lib/db";
import { verifyRenderToken } from "@/lib/marketing/motion/server";
import { ASSET_MAX_BYTES, BRAND_ASSETS, type BrandAsset, acceptedBytes, acceptedType, kitAssetUrl, pinVerdict } from "@/lib/production/assets";
import { motionProfileSchema } from "@/lib/production/motion-profile";
import { fetchPublic } from "@/lib/production/safe-fetch";

export const dynamic = "force-dynamic";

/**
 * A file of the brand a mission's video is made for (logo, faces, mascot),
 * relayed for the admin preview or the headless render (render token), so
 * the brand need not allow other origins. Only the files the mission names,
 * fetched without following a redirect nor reaching a private address, of
 * the expected kind by their bytes, within 2 MB; the first bytes relayed are
 * pinned (sha256 on the mission), and a file changed since is refused.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string; asset: string }> }) {
  const { id: rawId, asset } = await params;
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0 || !(BRAND_ASSETS as readonly string[]).includes(asset)) return new NextResponse("Introuvable", { status: 404 });
  const session = await auth();
  if (!session?.user?.email && !verifyRenderToken(id, request.nextUrl.searchParams.get("t"))) return new NextResponse("Non autorisé", { status: 401 });
  const mission = await prisma.productionMission.findUnique({ where: { animationId: id }, select: { id: true, brandKit: true, motionProfile: true, assetsSha256: true } });
  const kit = brandKitSchema.safeParse(mission?.brandKit);
  const profile = mission?.motionProfile ? motionProfileSchema.safeParse(mission.motionProfile) : null;
  const url = kit.success ? kitAssetUrl(kit.data, asset as BrandAsset, profile?.success ? profile.data : null) : null;
  if (!mission || !url) return new NextResponse("Pas de fichier pour cette marque", { status: 404 });
  const got = await fetchPublic(url, { maxBytes: ASSET_MAX_BYTES, timeoutMs: 10_000, deadlineMs: 15_000 });
  if (!got.ok) return new NextResponse(`Fichier de la marque refusé : ${got.error}`, { status: 502 });
  if (!acceptedType(asset as BrandAsset, got.type) || !acceptedBytes(asset as BrandAsset, got.bytes)) return new NextResponse("Type de fichier inattendu", { status: 502 });
  const pin = pinVerdict(mission.assetsSha256, asset as BrandAsset, url, got.sha256);
  if (pin.verdict === "changed") return new NextResponse("Fichier de la marque modifié depuis la mission : rendu refusé.", { status: 409 });
  if (pin.verdict === "new") await prisma.productionMission.update({ where: { id: mission.id }, data: { assetsSha256: { ...pin.pins, [pin.key]: got.sha256 } as Prisma.InputJsonValue } });
  return new NextResponse(Buffer.from(got.bytes), {
    headers: {
      "Content-Type": got.type,
      "Content-Length": String(got.bytes.length),
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
      // Drawn as an image or a face, never run as a page.
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
    },
  });
}
