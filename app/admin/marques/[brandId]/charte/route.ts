import { NextResponse } from "next/server";

import { auth } from "@/auth";
import { charterFile } from "@/lib/brands/charter";
import { activeCharter } from "@/lib/brands/server";

export const dynamic = "force-dynamic";

/** The charter in service, as the file Ben edits and imports again (studio-charter.v1). */
export async function GET(_request: Request, { params }: { params: Promise<{ brandId: string }> }) {
  const session = await auth();
  if (!session?.user?.email) return new NextResponse("Non autorisé", { status: 401 });
  const { brandId } = await params;
  if (!/^[a-z][a-z0-9_]{1,31}$/.test(brandId)) return new NextResponse("Introuvable", { status: 404 });
  const charter = await activeCharter(brandId);
  if (!charter) return new NextResponse("Aucune charte pour cette marque", { status: 404 });
  return new NextResponse(JSON.stringify(charterFile(charter.rawKit, charter.profile), null, 2), {
    headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="charte-${brandId}-${charter.version}.json"`, "Cache-Control": "no-store" },
  });
}
