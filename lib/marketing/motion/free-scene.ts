/**
 * Scenes invented by the AI (mission 2, piste 12): when no template shows
 * the idea, Claude writes the drawing code of the plan itself, in a narrow
 * frame: it draws on the canvas it is given, with the brand's colours and
 * faces, from the time only (the same frame at the same time), and makes
 * each element appear when the voice names it. The code never reaches the
 * page, the network or a timer; if it fails or is too slow, the plan falls
 * back on a template. Pure where it can be; tested.
 */

import { freeLoopGuard, freeScope, guardFreeCode } from "./free-guard";

/** Longest code a plan may carry. */
export const FREE_CODE_MAX = 8000;
/** A frame drawn slower than this, twice, sends the plan back to its template. */
export const FREE_FRAME_BUDGET_MS = 40;

/** Why a piece of code is refused before it ever runs. Pure. */
export function freeCodeProblems(code: string): string[] {
  const problems: string[] = [];
  if (!code.trim()) problems.push("Code vide.");
  if (code.length > FREE_CODE_MAX) problems.push(`Code trop long (${FREE_CODE_MAX} caractères au plus).`);
  const guarded = guardFreeCode(code);
  if (!guarded.ok) problems.push(...guarded.problems);
  return problems;
}

/** A word of the voice's line and when it is said, in seconds from the start of the plan. */
export type WordTime = { word: string; at: number };

/**
 * When each word of a plan's line is said: the line starts `delay` after
 * the plan and lasts `seconds`; each word gets its share by its length
 * (MiniMax gives the line's length, not each word's). Pure.
 */
export function wordTimes(line: string, seconds: number, delay = 0.3): WordTime[] {
  const words = line.split(/\s+/).filter(Boolean);
  if (!words.length || seconds <= 0) return [];
  const weights = words.map((w) => Math.max(1, w.replace(/[^\p{L}\p{N}]/gu, "").length) + 1);
  const total = weights.reduce((a, b) => a + b, 0);
  let at = delay;
  return words.map((word, i) => {
    const out = { word, at: Math.round(at * 100) / 100 };
    at += (weights[i]! / total) * seconds;
    return out;
  });
}

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");

/** When a word (or the start of a phrase) is said, in seconds from the plan's start; `fallback` when it is not in the line. Pure. */
export function whenSaid(words: WordTime[], target: string, fallback = 0): number {
  const first = fold(target.split(/\s+/)[0] ?? "");
  const hit = first ? words.find((w) => fold(w.word).startsWith(first)) : undefined;
  return hit ? hit.at : fallback;
}

/** The drawing contract a plan's code is given. */
export type FreeApi = {
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
  /** The frame's size, and the unit every size is a multiple of (1 = 1 px at 1080 wide). */
  w: number;
  h: number;
  u: number;
  /** Seconds since the plan started, its length, and the progress 0 to 1. */
  t: number;
  duration: number;
  p: number;
  palette: { background: string; surface: string; text: string; muted: string; accent: string; accentAlt: string };
  fonts: { display: string; text: string; mono: string };
  /** Draws the plan's filmed clip (or still) to cover a box, rounded and zoomed if asked; false while there is none. */
  footage: (x: number, y: number, w: number, h: number, o?: { radius?: number; zoom?: number; alpha?: number }) => boolean;
  /** Draws the brand's logo, `h` high (`onLight`: the one for a light ground), and gives its width; 0 without a logo. */
  logo: (x: number, y: number, h: number, onLight?: boolean) => number;
  /** The plan's words on screen, and its highlighted word. */
  text: string;
  keyword: string;
  /** The voice's words and when each is said; at("mot") = when it is said (0 without voice). */
  words: WordTime[];
  at: (word: string, fallback?: number) => number;
  ease: (x: number) => number;
  clamp: (x: number, lo?: number, hi?: number) => number;
};

type Compiled = ((api: FreeApi, loopGuard: () => void) => void) | null;
const cache = new Map<string, { fn: Compiled; slow: number; error?: string }>();

/** Why a plan's code was given up while drawing, or null. The export says it instead of delivering a template in silence. */
export function freeFailure(code: string): string | null {
  const hit = cache.get(code);
  if (!hit) return null;
  return hit.error ?? (hit.fn ? null : "code illisible");
}

let budgetMs = FREE_FRAME_BUDGET_MS;
/** The export is not played live: its frames may take longer to draw. */
export function setFreeFrameBudget(ms: number): void {
  budgetMs = ms;
}

/** The plan's code as a function, or null when it is refused or does not compile. Cached by its text. */
export function compileFree(code: string): Compiled {
  const hit = cache.get(code);
  if (hit) return hit.fn;
  let fn: Compiled = null;
  const guarded = code.length <= FREE_CODE_MAX ? guardFreeCode(code) : null;
  if (guarded?.ok) {
    try {
      // Strict mode, inside a closed scope: any name the code does not declare resolves to undefined,
      // except the few globals it may use and the index check of its rewriting.
      const make = new Function("__scope", `with (__scope) { return function (api, __g) { "use strict";\n${guarded.code}\n}; }`) as (scope: object) => (api: FreeApi, g: () => void) => void;
      const inner = make(freeScope());
      fn = (api, g) => inner(api, g);
    } catch {
      fn = null;
    }
  }
  cache.set(code, { fn, slow: 0 });
  return fn;
}

/**
 * Draws one frame of a free plan; false when its template must be drawn
 * instead (refused code, an error, or too slow twice). The canvas state is
 * saved and restored around it.
 */
export function runFree(code: string, api: FreeApi, now: () => number = () => (typeof performance !== "undefined" ? performance.now() : Date.now())): boolean {
  const fn = compileFree(code);
  const entry = cache.get(code)!;
  if (!fn || entry.slow >= 2) return false;
  const started = now();
  api.ctx.save();
  try {
    fn(api, freeLoopGuard());
    return true;
  } catch (e) {
    entry.fn = null;
    entry.error = e instanceof Error ? e.message : "erreur de dessin";
    return false;
  } finally {
    api.ctx.restore();
    if (now() - started > budgetMs && ++entry.slow >= 2) entry.error = "dessin trop lent";
  }
}

export const easeOutCubic = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
export const clampTo = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));

/** The rules Claude follows when it writes a plan's code. */
export const FREE_CODE_SYSTEM = [
  "Tu es motion designer et développeur. Tu écris le code JavaScript qui dessine UN plan d'une vidéo, image par image, sur un canvas 2D. Ton code est le corps d'une fonction qui reçoit `api` et dessine l'image à l'instant api.t ; il est appelé 30 fois par seconde.",
  "Contrat : api.ctx (le contexte 2D, déjà à la taille du cadre), api.w et api.h (taille en pixels), api.u (unité : multiplie toutes les tailles par u), api.t (secondes depuis le début du plan), api.duration, api.p (progression 0 à 1), api.palette (background, surface, text, muted, accent, accentAlt : les seules couleurs permises, avec leurs transparences), api.fonts.display, api.fonts.text et api.fonts.mono (les polices de la marque : `ctx.font = `700 ${48 * api.u}px \"${api.fonts.display}\"``), api.text et api.keyword (la phrase à l'écran et son mot fort), api.words (les mots de la voix et leur instant), api.at(\"mot\") (l'instant où ce mot est dit), api.footage(x, y, w, h, {radius, zoom, alpha}) (pose le plan filmé du plan dans un cadre ; false s'il n'y en a pas), api.logo(x, y, h) (le logo de la marque), api.ease(x) et api.clamp(x).",
  "Règles : dessine tout depuis api.t (même instant, même image ; aucun état gardé d'une image à l'autre, aucun hasard non tiré de nombres fixes). Rien d'autre que api, Math, Number, String, Array et Boolean : pas de document, de fenêtre, de réseau, de minuterie, d'image chargée, d'eval, de this, de propriété canvas ni constructor, pas d'expression régulière ; un index entre crochets est toujours un nombre ; toute boucle a des accolades. Commence par effacer le cadre avec api.palette.background. Fais apparaître chaque élément au moment où la voix le nomme (api.at) avec une entrée douce (0,3 à 0,6 s), garde le texte lisible (grand, contrasté, dans les marges : 6 % du cadre au moins), une seule idée par plan, du mouvement mais pas d'agitation. Pas de logo, pas de texte autre que api.text, ses mots ou des libellés de deux ou trois mots tirés de la description.",
  "Rends uniquement l'objet JSON demandé : le code dans « code », sans balises Markdown.",
].join("\n");
