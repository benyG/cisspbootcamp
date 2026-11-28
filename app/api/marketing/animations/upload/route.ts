import { type HandleUploadBody, handleUpload } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/auth";
import { blobPrefix, verifyRenderToken } from "@/lib/marketing/motion/server";

export const dynamic = "force-dynamic";

const payload = z.object({ id: z.number().int().positive(), t: z.string().max(200).nullable() });

/**
 * Upload tokens for an animation's MP4 (Ben, 28/11): the browser sends the
 * file straight to private Blob storage. Allowed for the signed-in admin, or
 * with the render token of one animation (the headless render).
 */
export async function POST(request: Request) {
  const body = (await request.json()) as HandleUploadBody;
  try {
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const parsed = payload.safeParse(JSON.parse(clientPayload ?? "null"));
        if (!parsed.success) throw new Error("Demande invalide.");
        const { id, t } = parsed.data;
        const session = await auth();
        if (!session?.user?.email && !verifyRenderToken(id, t)) throw new Error("Non autorisé.");
        if (!pathname.startsWith(blobPrefix(id)) || !pathname.endsWith(".mp4")) throw new Error("Fichier inattendu.");
        return { allowedContentTypes: ["video/mp4"], maximumSizeInBytes: 120 * 1024 * 1024, addRandomSuffix: true };
      },
    });
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Envoi refusé." }, { status: 400 });
  }
}
