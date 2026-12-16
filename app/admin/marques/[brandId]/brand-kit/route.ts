import { NextResponse } from "next/server";

import { auth } from "@/auth";
import { brandKitDownload, downloadHeaders } from "@/lib/brands/download";
import { activeCharter, charterByVersionId } from "@/lib/brands/server";

export const dynamic = "force-dynamic";

/**
 * The brand kit in service (or one version, ?version=<id>), as its canonical
 * JSON: sha256 of the file = the kit's fingerprint (X-Brand-Kit-Sha256).
 * Admin session only.
 */
export async function GET(request: Request, { params }: { params: Promise<{ brandId: string }> }) {
  const session = await auth();
  if (!session?.user?.email) return new NextResponse("Non autorisé", { status: 401 });
  const { brandId } = await params;
  if (!/^[a-z][a-z0-9_]{1,31}$/.test(brandId)) return new NextResponse("Introuvable", { status: 404 });
  const asked = new URL(request.url).searchParams.get("version");
  const versionId = asked && /^\d{1,9}$/.test(asked) ? Number(asked) : null;
  const charter = versionId ? await charterByVersionId(versionId) : await activeCharter(brandId);
  if (!charter || charter.brandId !== brandId) return new NextResponse("Aucune charte pour cette marque", { status: 404 });
  try {
    const d = brandKitDownload(charter);
    return new NextResponse(d.body, { headers: downloadHeaders(d) });
  } catch (error) {
    console.error("[brands] brand kit", error instanceof Error ? error.message : error);
    return new NextResponse("Empreinte différente de celle enregistrée : rien n'est servi.", { status: 500 });
  }
}
