import { type HandleUploadBody, handleUpload } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/auth";
import { verifyAssemblyToken } from "@/lib/marketing/motion/long-server";

export const dynamic = "force-dynamic";

const payload = z.object({ id: z.number().int().positive(), t: z.string().max(200).nullable() });

/** Upload tokens for a long video's assembled MP4: the assembly workflow sends it straight to private Blob storage. */
export async function POST(request: Request) {
  const body = (await request.json()) as HandleUploadBody;
  try {
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const parsed = payload.safeParse(JSON.parse(clientPayload ?? "null"));
        if (!parsed.success) throw new Error("Demande invalide.");
        const session = await auth();
        if (!session?.user?.email && !verifyAssemblyToken(parsed.data.id, parsed.data.t)) throw new Error("Non autorisé.");
        if (!pathname.startsWith(`marketing/long/${parsed.data.id}-`) || !pathname.endsWith(".mp4")) throw new Error("Fichier inattendu.");
        return { allowedContentTypes: ["video/mp4"], maximumSizeInBytes: 2 * 1024 * 1024 * 1024, addRandomSuffix: true };
      },
    });
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Envoi refusé." }, { status: 400 });
  }
}
