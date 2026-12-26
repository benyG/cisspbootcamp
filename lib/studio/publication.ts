import { z } from "zod/v4";

import type { Network } from "@/lib/brands/charter";
import { FORMAT_RULES } from "@/lib/marketing/motion/formats";
import { type MotionFormat, type Storyboard, totalSeconds } from "@/lib/marketing/motion/storyboard";
import type { SpgTargetState } from "@/lib/publishing/spg-post-state";

/**
 * The publication the studio prepares for a finished video (mission 2,
 * piste 13): the texts of each network (written by ChatGPT, the words being
 * its), the credits of the pictures, the free checks it passed; then Ben's
 * validation, which is the publication (piste 14). Pure. Tested.
 */
export type PublicationTexts = { youtube: { title: string; description: string }; instagram: { caption: string }; tiktok: { caption: string }; hashtags: string[] };
export type PublicationState = "producing" | "awaiting" | "validated" | "publishing" | "handed" | "published" | "partial" | "failed";
export const PUBLICATION_STATE_LABEL: Record<PublicationState, string> = { producing: "en production", awaiting: "prête à valider", validated: "validée", publishing: "publication en cours", handed: "confiée à la SPG", published: "publiée", partial: "publiée en partie", failed: "échec" };
/** uncertain: the video may have reached the network (cut, timeout, server error): never sent again by itself (recette 16/12). */
/**
 * spg: the network was handed to the central gateway (EBOS SPG) as a
 * publication mission; pending until the SPG says published or failed.
 * Never handed again by itself: the SPG holds it (idempotent mission).
 * failedAt: when the SPG said it failed; the direction may relaunch it there,
 * so it is read again for a while (lib/studio/spg-video.ts, spgFollowed).
 * unansweredAt: the submission got no answer; the SPG may hold it or not.
 * accounts: each account it was handed for. ok as soon as one published it;
 * pending then says that others are still to come.
 * waiting: nothing was handed over yet (EBOS does not answer, general stop);
 * the cron tries again, without counting an attempt.
 */
export type NetworkResult = { network: Network; ok: boolean; id?: string; url?: string; error?: string; uncertain?: boolean; waiting?: boolean; spg?: { missionId: string; pending: boolean; failedAt?: string; unansweredAt?: string; accounts?: SpgTargetState[] } };
export type Publication = {
  state: PublicationState;
  /** Who asked the studio for it (an agent, or Ben). */
  by: string;
  networks: Network[];
  texts?: PublicationTexts;
  /** The final text per network, credits and chapters added. */
  final?: Record<Network, string> & { youtubeTitle: string };
  credits?: string[];
  checks?: { fixed: string[]; notes: string[] };
  requestId?: number;
  results?: NetworkResult[];
  /** The network being sent to, while a run is under way: if the run is cut, its outcome is uncertain. */
  inflight?: Network | null;
  /** Publication runs so far (piste 14); a failed network is tried three times at most. */
  attempts?: number;
  /** Published on every network, but EBOS still has accounts to come: read until they answer. */
  open?: boolean;
  at?: string;
};

/**
 * After a publication run (piste 14): the latest result of each network
 * (a success is never overwritten), and the state it leaves: published when
 * every network took the video, partial when some did, failed otherwise. Pure.
 */
export function publicationOutcome(networks: readonly Network[], previous: readonly NetworkResult[], fresh: readonly NetworkResult[]): { results: NetworkResult[]; state: "published" | "handed" | "partial" | "failed" } {
  const results = networks.map((n) => previous.find((r) => r.network === n && (r.ok || r.uncertain || r.spg)) ?? fresh.find((r) => r.network === n) ?? previous.find((r) => r.network === n) ?? { network: n, ok: false, error: "Pas encore publié." });
  const ok = results.filter((r) => r.ok).length;
  const waiting = results.filter((r) => !r.ok && r.spg?.pending).length;
  if (ok === networks.length && ok > 0) return { results, state: "published" };
  // Every network either published or still with the SPG: nothing failed, the SPG has the rest.
  if (waiting > 0 && ok + waiting === networks.length) return { results, state: "handed" };
  return { results, state: ok > 0 || waiting > 0 ? "partial" : "failed" };
}

/** The networks still to publish on: those without a success, without a send whose outcome is uncertain, and not handed to the SPG. Pure. */
export function pendingNetworks(p: Pick<Publication, "networks" | "results">): Network[] {
  return p.networks.filter((n) => !(p.results ?? []).some((r) => r.network === n && (r.ok || r.uncertain || r.spg)));
}

/** What a send cut half way leaves: the network it was on, uncertain. Pure. */
export function interruptedResult(network: Network): NetworkResult {
  return { network, ok: false, uncertain: true, error: "Envoi interrompu : vérifiez sur le réseau avant de republier, l'application ne le renvoie pas d'elle-même." };
}

export const PUBLICATION_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["youtube_title", "youtube_description", "instagram_caption", "tiktok_caption", "hashtags"],
  properties: {
    youtube_title: { type: "string", description: "Titre YouTube : clair, concret, 70 caractères au plus, pas de majuscules criardes." },
    youtube_description: { type: "string", description: "Description YouTube : deux ou trois phrases qui disent ce que la vidéo apporte, puis l'adresse de la marque." },
    instagram_caption: { type: "string", description: "Légende Instagram : une première ligne qui accroche, deux ou trois lignes, l'appel à l'action." },
    tiktok_caption: { type: "string", description: "Légende TikTok : une ou deux lignes, directe." },
    hashtags: { type: "array", items: { type: "string" }, description: "3 à 6 hashtags pertinents, sans #." },
  },
} as const;

const textsSchema = z.object({ youtube_title: z.string().trim().min(5), youtube_description: z.string().trim().min(10), instagram_caption: z.string().trim().min(5), tiktok_caption: z.string().trim().min(3), hashtags: z.array(z.string()) });

/** The model's texts, held to each network's limits. Null when they do not hold. Pure. */
export function checkTexts(raw: unknown): PublicationTexts | null {
  const t = textsSchema.safeParse(raw);
  if (!t.success) return null;
  const tags = [...new Set(t.data.hashtags.map((h) => h.replace(/^#/, "").replace(/[^\p{L}\p{N}_]/gu, "")).filter((h) => h.length >= 2))].slice(0, 6);
  return { youtube: { title: t.data.youtube_title.slice(0, 100), description: t.data.youtube_description.slice(0, 4000) }, instagram: { caption: t.data.instagram_caption.slice(0, 1800) }, tiktok: { caption: t.data.tiktok_caption.slice(0, 1800) }, hashtags: tags };
}

/**
 * Each network's final text: YouTube with its chapters and credits, the
 * others with their hashtags and a short credit line. Within each
 * network's limit (YouTube description 5000, Instagram 2200, TikTok 2200). Pure.
 */
export function finalTexts(texts: PublicationTexts, extra: { credits: string[]; chapters?: string | null }): Record<Network, string> & { youtubeTitle: string } {
  const tags = texts.hashtags.map((h) => `#${h}`).join(" ");
  const credits = extra.credits.length ? `Crédits images : ${extra.credits.join(" ; ")}` : "";
  const cut = (s: string, max: number) => (s.length <= max ? s : `${s.slice(0, max - 1).trimEnd()}…`);
  return {
    youtubeTitle: texts.youtube.title,
    youtube: cut([texts.youtube.description, extra.chapters ? `Chapitres :\n${extra.chapters}` : "", credits, tags].filter(Boolean).join("\n\n"), 5000),
    instagram: cut([texts.instagram.caption, tags, credits].filter(Boolean).join("\n\n"), 2200),
    tiktok: cut([texts.tiktok.caption, tags, credits].filter(Boolean).join("\n\n"), 2200),
  };
}

/**
 * The free checks before the render (no model, no cost): what is fixed on
 * the way (captions where the platform needs them), what blocks (no call to
 * action, a voice expected but missing, a plan with nothing to show), and
 * notes. Pure.
 */
export function qualityChecks(storyboard: Storyboard, format: MotionFormat, opts: { voiceExpected: boolean }): { storyboard: Storyboard; fixed: string[]; blocking: string[]; notes: string[] } {
  const fixed: string[] = [];
  const blocking: string[] = [];
  const notes: string[] = [];
  let board = storyboard;
  if (FORMAT_RULES[format].subtitles && !board.subtitles && !board.noVoice) {
    board = { ...board, subtitles: true };
    fixed.push("Sous-titres incrustés activés (le format les demande).");
  }
  if (!board.chapter && board.scenes.at(-1)?.type !== "cta") blocking.push("Pas d'appel à l'action en fin de vidéo.");
  if (opts.voiceExpected && !board.noVoice && !board.voice) blocking.push("La voix off attendue manque.");
  const empty = board.scenes.findIndex((s) => s.type === "shot" && !s.clip && !s.image);
  if (empty >= 0) blocking.push(`Le plan ${empty + 1} est un plan filmé sans image ni clip.`);
  const free = board.scenes.filter((s) => s.type === "free" && !s.code).length;
  if (free) notes.push(`${free} scène(s) libre(s) sans code : dessinée(s) par leur gabarit.`);
  if (totalSeconds(board) < 6) blocking.push("Vidéo trop courte (moins de 6 secondes).");
  return { storyboard: board, fixed, blocking, notes };
}

export const PUBLICATION_SYSTEM = [
  "Tu écris les textes de publication d'une vidéo pour YouTube, Instagram et TikTok, dans la langue de la vidéo, au ton de la marque.",
  "Chaque légende doit permettre à quelqu’un qui découvre la marque de comprendre le sujet et son intérêt avant de regarder la vidéo. Varie les formulations selon le canal. Quand la vidéo présente une offre, explique naturellement ce qu’elle apporte et termine par une action cohérente avec l’adresse fournie. Respecte l’orientation éditoriale de la vidéo lorsque celle-ci traite uniquement d’un sujet de fond.",
  "Seulement ce que la vidéo dit : aucun chiffre, aucune promesse ni aucun fait qui n'y est pas. Pas d'emoji en série, pas de majuscules criardes, pas de « lien en bio » inventé.",
].join("\n");
