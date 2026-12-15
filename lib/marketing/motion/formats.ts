import type { MotionFormat } from "./storyboard";

/**
 * Each platform's rules of the game (rapport studio vidéo, piste 5), kept in
 * one place the tool reads instead of written into the code: the longest
 * video, the zone its interface leaves free, whether captions are burned in
 * by default, and what the writer should know of how people watch there.
 * Durations and recommendations change from one platform and one year to
 * the next: change them here.
 */
export type FormatRules = {
  /** Where the video is watched. */
  platforms: string;
  /** Longest video, in seconds (the storyboard's own limit still applies). */
  maxSeconds: number;
  /** The share of the frame the platform's interface may cover, from each edge: text stays inside. */
  safe: { top: number; right: number; bottom: number; left: number };
  /** Burned-in captions on a new video (many watch without sound). */
  subtitles: boolean;
  /** For the writer: how people watch there. */
  advice: string;
};

export const FORMAT_RULES: Record<MotionFormat, FormatRules> = {
  vertical: {
    platforms: "TikTok, YouTube Shorts, Reels, statuts WhatsApp",
    maxSeconds: 40,
    safe: { top: 0.08, right: 0.12, bottom: 0.18, left: 0.04 },
    subtitles: true,
    advice: "L'accroche se joue dans les deux premières secondes, le rythme est rapide, beaucoup regardent sans le son : le texte à l'écran et les sous-titres portent le message. Le bas et le bord droit de l'écran sont couverts par l'application.",
  },
  square: {
    platforms: "groupes WhatsApp, fils Facebook",
    maxSeconds: 40,
    safe: { top: 0.04, right: 0.04, bottom: 0.06, left: 0.04 },
    subtitles: true,
    advice: "Lue dans un fil, souvent sans le son, entre deux messages : une idée claire tout de suite, les sous-titres portent la voix.",
  },
  portrait: {
    platforms: "LinkedIn, Facebook",
    maxSeconds: 40,
    safe: { top: 0.04, right: 0.04, bottom: 0.06, left: 0.04 },
    subtitles: true,
    advice: "Lue dans un fil professionnel, souvent sans le son au départ : un propos posé, des schémas lisibles, les sous-titres portent la voix.",
  },
  landscape: {
    platforms: "YouTube, sites, présentations",
    maxSeconds: 40,
    safe: { top: 0.05, right: 0.05, bottom: 0.1, left: 0.05 },
    subtitles: false,
    advice: "Regardée avec le son, sur un écran large : un rythme plus posé, des plans qui respirent, la place pour des schémas en largeur.",
  },
};
