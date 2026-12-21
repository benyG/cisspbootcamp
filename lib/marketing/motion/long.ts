import { z } from "zod/v4";

import { CHAPTER_MAX_SECONDS } from "./storyboard";

/**
 * Long videos (mission 2, piste 10): 5 to 15 minutes in 16:9 for YouTube.
 * The chapter plan comes first, then a script per chapter (each a storyboard
 * of its own, rendered on its own), then the chapters are put end to end
 * without re-encoding. Pure: the plan, the YouTube chapters, the estimate
 * said before anything is launched, the variety check. Tested.
 */
export const LONG_MIN_SECONDS = 300;
export const LONG_MAX_SECONDS = 900;
export const CHAPTERS_MIN = 3;
export const CHAPTERS_MAX = 12;
/** A chapter's length, so each one renders within the headless render's time. */
export const CHAPTER_MIN_SECONDS = 45;

export const LONG_STATES = ["planned", "written", "rendering", "assembling", "ready", "failed"] as const;
export type LongState = (typeof LONG_STATES)[number];
export const LONG_STATE_LABEL: Record<LongState, string> = { planned: "Plan des chapitres prêt", written: "Chapitres écrits", rendering: "Rendu des chapitres", assembling: "Assemblage", ready: "Prête", failed: "Échec" };

export type ChapterPlan = { title: string; summary: string; seconds: number };

export const PLAN_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["title", "chapters"],
  properties: {
    title: { type: "string", description: "Le titre de la vidéo (YouTube), 70 caractères au plus." },
    chapters: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["title", "summary", "seconds"],
        properties: {
          title: { type: "string", description: "Titre du chapitre (affiché dans les chapitres YouTube), 60 caractères au plus." },
          summary: { type: "string", description: "Ce que le chapitre raconte et ce que le spectateur en retient, en deux ou trois phrases." },
          seconds: { type: "integer", description: "Durée du chapitre en secondes." },
        },
      },
    },
  },
} as const;

const planSchema = z.object({ title: z.string().trim().min(5).max(100), chapters: z.array(z.object({ title: z.string().trim().min(3).max(80), summary: z.string().trim().min(20).max(800), seconds: z.number() })).min(CHAPTERS_MIN).max(CHAPTERS_MAX) });

/**
 * The model's plan, made to hold: each chapter between 45 s and the
 * chapter limit, the whole scaled to the length asked. Null when it does
 * not hold (too few chapters, missing words). Pure.
 */
export function checkPlan(raw: unknown, seconds: number): { title: string; chapters: ChapterPlan[] } | null {
  const p = planSchema.safeParse(raw);
  if (!p.success) return null;
  const total = p.data.chapters.reduce((s, c) => s + Math.max(1, c.seconds), 0);
  const scale = seconds / total;
  const chapters = p.data.chapters.map((c) => ({ title: c.title.slice(0, 60), summary: c.summary, seconds: Math.round(Math.min(CHAPTER_MAX_SECONDS, Math.max(CHAPTER_MIN_SECONDS, Math.max(1, c.seconds) * scale))) }));
  return { title: p.data.title.slice(0, 100), chapters };
}

const clock = (s: number) => {
  const t = Math.max(0, Math.floor(s));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const sec = t % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}` : `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
};

/**
 * The chapters for the YouTube description: « 00:00 Title », from the
 * chapters' real lengths. YouTube asks for the first at 00:00, at least three,
 * each at least 10 s long. Pure.
 */
export function youtubeChapters(chapters: Array<{ title: string; seconds: number }>): string {
  let t = 0;
  return chapters
    .map((c) => {
      const line = `${clock(t)} ${c.title}`;
      t += c.seconds;
      return line;
    })
    .join("\n");
}

/** What a long video may cost, said before anything is launched (Ben's rule): each part, unknown ones said unknown, never zero. */
export type EstimatePart = { what: string; usd: number | null };
export type LongEstimate = { parts: EstimatePart[]; knownUsd: number; complete: boolean };

/** MiniMax prices (pay as you go, MiniMax's public grid): a 6 s 768P plan, a picture, a million characters read. */
export const PRICES = { clip: 0.28, image: 0.0035, speechPerMillionChars: 100, writingPerChapter: 0.03, research: 0.15 } as const;
/** Characters read per second of French voice-over (about 2.3 words a second). */
const CHARS_PER_SECOND = 14;

export function estimateLong(input: { seconds: number; chapters: number; clips: number; images: number; voice: boolean; research: boolean }): LongEstimate {
  const parts: EstimatePart[] = [
    ...(input.research ? [{ what: "Recherche sourcée (Claude, recherche web)", usd: PRICES.research }] : []),
    { what: `Plan et scénarios de ${input.chapters} chapitres (ChatGPT)`, usd: Math.round(PRICES.writingPerChapter * (input.chapters + 1) * 100) / 100 },
    ...(input.voice ? [{ what: `Voix off (MiniMax, environ ${Math.round((input.seconds * CHARS_PER_SECOND) / 100) * 100} caractères)`, usd: Math.round(((input.seconds * CHARS_PER_SECOND) / 1_000_000) * PRICES.speechPerMillionChars * 100) / 100 }] : []),
    ...(input.clips ? [{ what: `${input.clips} plans filmés MiniMax (6 s, 768P)`, usd: Math.round(input.clips * PRICES.clip * 100) / 100 }] : []),
    ...(input.images ? [{ what: `${input.images} images MiniMax`, usd: Math.round(input.images * PRICES.image * 100) / 100 }] : []),
    { what: `Rendu de ${input.chapters} chapitres et assemblage (minutes GitHub Actions : gratuites pour un dépôt public)`, usd: null },
    { what: "Stockage du MP4 (Vercel Blob), non mesuré", usd: null },
  ];
  const knownUsd = Math.round(parts.reduce((s, p) => s + (p.usd ?? 0), 0) * 100) / 100;
  return { parts, knownUsd, complete: parts.every((p) => p.usd !== null) };
}

/** Plans that repeat the previous plan's type: the rhythm rule (never twice the same type in a row). Pure. */
export function repeatedTypes(scenes: ReadonlyArray<{ type: string }>): number[] {
  return scenes.flatMap((s, i) => (i > 0 && scenes[i - 1]!.type === s.type ? [i] : []));
}

/** The plan's chapters' lengths add up to the whole, said as minutes for the admin. Pure. */
export function minutes(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return s ? `${m} min ${String(s).padStart(2, "0")}` : `${m} min`;
}

export const PLAN_SYSTEM = [
  "Tu es réalisateur de vidéos YouTube pédagogiques. À partir de la demande et des notes de recherche, tu écris le plan des chapitres d'une vidéo longue en 16:9.",
  "Choisis une progression qui sert le sujet et donne de la valeur à chaque chapitre. Une explication, une analyse, une mise en perspective ou une démonstration peut porter la vidéo. Une histoire ou une décision métier n’est pas obligatoire. Respecte l’orientation produit demandée et ne force pas une transition commerciale dépourvue de lien avec les éléments de recherche.",
  `Entre ${CHAPTERS_MIN} et ${CHAPTERS_MAX} chapitres, chacun avec une idée claire ; ensemble ils forment une progression (une accroche, le contexte, le cœur du sujet en plusieurs temps, une conclusion qui ouvre). Les durées des chapitres s'additionnent à la durée demandée ; ${CHAPTER_MIN_SECONDS} à ${CHAPTER_MAX_SECONDS} secondes chacun.`,
  "Le plan ne contient que ce que les notes permettent d'affirmer. Les titres de chapitres sont courts et concrets (ils s'affichent dans la barre de lecture de YouTube).",
].join("\n");
