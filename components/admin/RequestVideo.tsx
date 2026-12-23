import Link from "next/link";

import { prisma } from "@/lib/db";
import type { Publication } from "@/lib/studio/publication";

/** The kinds of request whose decision is about a video: Ben sees it before he decides (23/12). */
const VIDEO_KINDS = new Set(["content_video_publish", "content_spg_declare", "content_brand_delivery"]);

function targetOf(kind: string, payload: unknown): { animationId: number } | { longVideoId: number } | null {
  if (!VIDEO_KINDS.has(kind) || !payload || typeof payload !== "object") return null;
  const p = payload as { animationId?: unknown; longVideoId?: unknown };
  if (typeof p.animationId === "number" && p.animationId > 0) return { animationId: p.animationId };
  if (typeof p.longVideoId === "number" && p.longVideoId > 0) return { longVideoId: p.longVideoId };
  return null;
}

const NETWORK: Record<string, string> = { youtube: "YouTube", instagram: "Instagram", tiktok: "TikTok" };

/**
 * The video a request is about, on the request itself (Ben, 23/12: « je
 * n'arrive même pas à retrouver cette vidéo pour la regarder »): the player,
 * the texts each network will receive, and the video's page to correct them.
 */
export async function RequestVideo({ kind, payload }: { kind: string; payload: unknown }) {
  const target = targetOf(kind, payload);
  if (!target) return null;
  const long = "longVideoId" in target;
  const id = long ? target.longVideoId : target.animationId;
  const row = long
    ? await prisma.longVideo.findUnique({ where: { id }, select: { title: true, blobPathname: true, publication: true } })
    : await prisma.marketingAnimation.findUnique({ where: { id }, select: { title: true, blobPathname: true, publication: true, format: true } });
  if (!row) return <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">Vidéo n°{id} introuvable : ne validez pas.</p>;
  const page = long ? `/admin/marketing/longues/${id}` : `/admin/marketing/animations/${id}`;
  const vertical = !long && "format" in row && row.format === "vertical";
  const publication = row.publication as Publication | null;
  const final = publication?.final;

  return (
    <div className="mt-3 rounded-lg border border-line p-3">
      {row.blobPathname ? (
        <video controls preload="metadata" playsInline src={`${page}/mp4`} className={`mx-auto w-full rounded-lg bg-black ${vertical ? "max-w-[240px]" : ""}`} />
      ) : (
        <p className="text-sm text-red-800">Pas encore de MP4 : la vidéo n’est pas rendue.</p>
      )}
      <p className="mt-2 text-sm">
        <span className="font-semibold">{row.title}</span> · <Link href={page} className="text-accent underline">ouvrir la vidéo</Link>
        {row.blobPathname && <> · <a href={`${page}/mp4?telecharger`} className="text-accent underline">télécharger</a></>}
      </p>
      {final && kind === "content_video_publish" && (
        <details className="mt-2 text-sm">
          <summary className="cursor-pointer font-semibold">Textes publiés sur {publication.networks.map((n) => NETWORK[n] ?? n).join(", ")}</summary>
          <dl className="mt-2 grid gap-2">
            {publication.networks.includes("youtube") && (
              <div><dt className="font-semibold">YouTube</dt><dd className="whitespace-pre-line break-words">{final.youtubeTitle}{"\n"}{final.youtube}</dd></div>
            )}
            {publication.networks.includes("instagram") && <div><dt className="font-semibold">Instagram</dt><dd className="whitespace-pre-line break-words">{final.instagram}</dd></div>}
            {publication.networks.includes("tiktok") && <div><dt className="font-semibold">TikTok</dt><dd className="whitespace-pre-line break-words">{final.tiktok}</dd></div>}
          </dl>
          <p className="mt-2 text-xs text-muted">Pour les corriger avant de valider : <Link href={page} className="underline">page de la vidéo</Link>, « Enregistrer les textes ».</p>
        </details>
      )}
    </div>
  );
}
