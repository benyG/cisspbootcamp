import { z } from "zod/v4";

import type { Network } from "@/lib/brands/charter";
import { FORMAT_RULES } from "@/lib/marketing/motion/formats";
import { type MotionFormat, type Storyboard, totalSeconds } from "@/lib/marketing/motion/storyboard";

/**
 * The publication the studio prepares for a finished video (mission 2,
 * piste 13): the texts of each network (written by ChatGPT, the words being
 * its), the credits of the pictures, the free checks it passed; then Ben's
 * validation, which is the publication (piste 14). Pure. Tested.
 */
export type PublicationTexts = { youtube: { title: string; description: string }; instagram: { caption: string }; tiktok: { caption: string }; hashtags: string[] };
export type PublicationState = "producing" | "awaiting" | "validated" | "published" | "partial" | "failed";
export type NetworkResult = { network: Network; ok: boolean; id?: string; url?: string; error?: string };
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
  at?: string;
};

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
  "Seulement ce que la vidéo dit : aucun chiffre, aucune promesse ni aucun fait qui n'y est pas. Pas d'emoji en série, pas de majuscules criardes, pas de « lien en bio » inventé.",
].join("\n");
