import { z } from "zod";

import { MUSIC_KEYS } from "./music";

/**
 * The motion-design engine's storyboard (Ben, 28/11): the AI writes the
 * content of 3 to 8 scenes, the app animates them with templates locked to
 * the brand (lib/marketing/motion/draw.ts) and a style drawn from the
 * video's seed (style.ts). The model chooses the words and the kinds of
 * scene, never the look. Pure, so the limits are tested and Ben can retune them.
 */

/** Frames per second of the exported MP4. */
export const FPS = 30;
export const MIN_SCENES = 3;
export const MAX_SCENES = 8;
export const SCENE_MIN_SECONDS = 2;
export const SCENE_MAX_SECONDS = 6;
/** Longest animation, in seconds (TikTok and statuses: short wins). */
export const MAX_TOTAL_SECONDS = 40;

/** Output sizes: vertical for TikTok and statuses, square for groups, portrait for LinkedIn. */
export const MOTION_FORMATS = {
  vertical: { label: "Vertical 9:16 (TikTok, statuts)", width: 1080, height: 1920 },
  square: { label: "Carré 1:1 (groupes WhatsApp)", width: 1080, height: 1080 },
  portrait: { label: "Portrait 4:5 (LinkedIn)", width: 1080, height: 1350 },
} as const;
export type MotionFormat = keyof typeof MOTION_FORMATS;
export const MOTION_FORMAT_KEYS = Object.keys(MOTION_FORMATS) as [MotionFormat, ...MotionFormat[]];

/** The format that suits a post's channel. */
export function formatForChannel(channel: string): MotionFormat {
  if (channel === "linkedin") return "portrait";
  if (channel === "whatsapp_group") return "square";
  return "vertical";
}

/** The kinds of scene the templates know, with what each one shows (for Claude and for Ben). */
export const SCENE_TYPES = {
  hook: "Accroche : une phrase courte qui arrête le défilement, un mot en vert",
  figure: "Chiffre fort : un nombre et sa légende (uniquement un chiffre des faits)",
  list: "Liste : un titre et 2 à 4 points qui apparaissent l'un après l'autre",
  product: "Élément du produit : une carte d'écran stylisée (titre, lignes, bouton) et une légende",
  statement: "Affirmation : une phrase plus longue, un mot en vert",
  steps: "Parcours : un titre et 3 à 5 étapes courtes reliées par une ligne qui se trace (un processus, un parcours, une méthode de décision)",
  messages: "Messages : un en-tête (qui écrit, ou l'application) et 2 à 4 messages ou notifications qui arrivent comme sur un téléphone",
  beforeafter: "Avant / après : un titre, 2 ou 3 points « avant » et 2 ou 3 points « après », révélés par un volet",
  riskmatrix: "Matrice des risques : un titre, 1 à 3 risques placés selon leur probabilité et leur impact (1 à 3), et la décision en légende",
  cta: "Appel à l'action : la phrase, le bouton et l'adresse du site (toujours la dernière scène)",
} as const;
export type SceneType = keyof typeof SCENE_TYPES;

const text = (max: number) => z.string().trim().min(1, "Texte vide.").max(max, `${max} caractères au plus.`);

/** Longest MiniMax shot description of a scene (the brand's film rules are added to it). */
export const SHOT_MAX = 600;

/**
 * Every scene: its length, and its background. « Les deux » (Ben, 28/11):
 * a scene may play a MiniMax clip behind its text (clip: the clip's id),
 * and carry the English description of the shot to generate (shot).
 * Without a clip, the scene stands on the brand's night-blue background.
 */
const base = {
  seconds: z.number().min(SCENE_MIN_SECONDS).max(SCENE_MAX_SECONDS),
  clip: z.number().int().positive().nullable().optional(),
  shot: z.string().trim().max(SHOT_MAX).optional(),
};

/** One risk on the matrix: its name, its likelihood and its impact, from 1 (low) to 3 (high). */
const level = z.number().int().min(1).max(3);
export const riskSchema = z.object({ label: text(24), likelihood: level, impact: level });
export type Risk = z.infer<typeof riskSchema>;

export const sceneSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("hook"), ...base, text: text(70), keyword: z.string().trim().max(40).default("") }),
  z.object({ type: z.literal("figure"), ...base, value: text(12), label: text(70) }),
  z.object({ type: z.literal("list"), ...base, title: text(45), items: z.array(text(42)).min(2).max(4) }),
  z.object({ type: z.literal("product"), ...base, title: text(45), caption: text(80), heading: text(32), rows: z.array(text(34)).min(2).max(4), button: text(22) }),
  z.object({ type: z.literal("statement"), ...base, text: text(110), keyword: z.string().trim().max(40).default("") }),
  z.object({ type: z.literal("steps"), ...base, title: text(45), items: z.array(text(28)).min(3).max(5) }),
  z.object({ type: z.literal("messages"), ...base, title: text(32), items: z.array(text(70)).min(2).max(4) }),
  z.object({ type: z.literal("beforeafter"), ...base, title: text(45), items: z.array(text(36)).min(2).max(3), rows: z.array(text(36)).min(2).max(3) }),
  z.object({ type: z.literal("riskmatrix"), ...base, title: text(45), cells: z.array(riskSchema).min(1).max(3), caption: text(80) }),
  z.object({ type: z.literal("cta"), ...base, text: text(70), button: text(26), url: text(48) }),
]);
export type Scene = z.infer<typeof sceneSchema>;

export const storyboardSchema = z
  .object({
    scenes: z.array(sceneSchema).min(MIN_SCENES, `${MIN_SCENES} scènes au moins.`).max(MAX_SCENES, `${MAX_SCENES} scènes au plus.`),
    /** Royalty-free music composed by the app (lib/marketing/motion/music.ts); absent = none. */
    music: z.enum(MUSIC_KEYS).optional(),
    /**
     * The video's style seed (Ben, 05/12): it draws the background, the
     * transitions, the text entrances and the variants of every scene, so no
     * two videos share a pattern. Absent on older videos: drawn from the text.
     */
    seed: z.number().int().min(0).max(2_147_483_647).optional(),
  })
  .refine((s) => s.scenes[s.scenes.length - 1]?.type === "cta", { message: "La dernière scène est toujours l'appel à l'action." })
  .refine((s) => s.scenes.filter((x) => x.type === "cta").length === 1, { message: "Un seul appel à l'action, à la fin." })
  .refine((s) => totalSeconds(s) <= MAX_TOTAL_SECONDS, { message: `${MAX_TOTAL_SECONDS} secondes au plus en tout.` });
export type Storyboard = z.infer<typeof storyboardSchema>;

export function totalSeconds(storyboard: { scenes: Array<{ seconds: number }> }): number {
  return storyboard.scenes.reduce((sum, s) => sum + s.seconds, 0);
}

/** The display address of a destination: the domain and path, never the tracking parameters. */
export function displayUrl(url: string): string {
  try {
    const u = new URL(url);
    const path = u.pathname === "/" ? "" : u.pathname.replace(/\/$/, "");
    return `${u.hostname.replace(/^www\./, "")}${path}`;
  } catch {
    return url.replace(/^https?:\/\//, "").replace(/^www\./, "").split("?")[0]!.replace(/\/$/, "");
  }
}

/**
 * What Claude returns: one flat object per scene (structured outputs keep
 * every field), turned here into the typed scene. Lengths are clipped and
 * the CTA forced last, so a slightly long answer still makes a valid video.
 */
export type RawScene = { type: string; seconds: number; text: string; keyword: string; value: string; label: string; title: string; items: string[]; caption: string; heading: string; rows: string[]; button: string; url: string; cells?: Array<{ label: string; likelihood: number; impact: number }>; shot?: string };

const cut = (value: string | undefined, max: number) => {
  const v = (value ?? "").trim().replace(/\s+/g, " ");
  return v.length <= max ? v : v.slice(0, max - 1).trimEnd() + "…";
};
const clampSeconds = (n: number) => Math.min(SCENE_MAX_SECONDS, Math.max(SCENE_MIN_SECONDS, Math.round((Number.isFinite(n) ? n : 3) * 2) / 2));
const list = (items: string[] | undefined, max: number, most = 4) => (items ?? []).map((i) => cut(i, max)).filter(Boolean).slice(0, most);
const lvl = (n: number) => Math.min(3, Math.max(1, Math.round(Number.isFinite(n) ? n : 2)));

export function normalizeScene(raw: RawScene, fallbackUrl: string): Scene | null {
  const scene = typedScene(raw, fallbackUrl);
  const shot = cut(raw.shot, SHOT_MAX);
  return scene && shot ? { ...scene, shot } : scene;
}

function typedScene(raw: RawScene, fallbackUrl: string): Scene | null {
  const seconds = clampSeconds(raw.seconds);
  switch (raw.type) {
    case "hook":
      return raw.text?.trim() ? { type: "hook", seconds, text: cut(raw.text, 70), keyword: cut(raw.keyword, 40) } : null;
    case "statement":
      return raw.text?.trim() ? { type: "statement", seconds, text: cut(raw.text, 110), keyword: cut(raw.keyword, 40) } : null;
    case "figure":
      return raw.value?.trim() && raw.label?.trim() ? { type: "figure", seconds, value: cut(raw.value, 12), label: cut(raw.label, 70) } : null;
    case "list": {
      const items = list(raw.items, 42);
      return raw.title?.trim() && items.length >= 2 ? { type: "list", seconds, title: cut(raw.title, 45), items } : null;
    }
    case "product": {
      const rows = list(raw.rows, 34);
      return raw.title?.trim() && raw.heading?.trim() && rows.length >= 2
        ? { type: "product", seconds, title: cut(raw.title, 45), caption: cut(raw.caption || raw.text, 80) || cut(raw.title, 80), heading: cut(raw.heading, 32), rows, button: cut(raw.button, 22) || "Commencer" }
        : null;
    }
    case "steps": {
      const items = list(raw.items, 28, 5);
      return raw.title?.trim() && items.length >= 3 ? { type: "steps", seconds, title: cut(raw.title, 45), items } : null;
    }
    case "messages": {
      const items = list(raw.items, 70);
      return items.length >= 2 ? { type: "messages", seconds, title: cut(raw.title || raw.label, 32) || "Notifications", items } : null;
    }
    case "beforeafter": {
      const before = list(raw.items, 36, 3);
      const after = list(raw.rows, 36, 3);
      return raw.title?.trim() && before.length >= 2 && after.length >= 2 ? { type: "beforeafter", seconds, title: cut(raw.title, 45), items: before, rows: after } : null;
    }
    case "riskmatrix": {
      const cells = (raw.cells ?? []).filter((c) => c?.label?.trim()).slice(0, 3).map((c) => ({ label: cut(c.label, 24), likelihood: lvl(c.likelihood), impact: lvl(c.impact) }));
      return raw.title?.trim() && cells.length ? { type: "riskmatrix", seconds, title: cut(raw.title, 45), cells, caption: cut(raw.caption || raw.text, 80) || "On traite d'abord le risque le plus élevé." } : null;
    }
    case "cta":
      return { type: "cta", seconds, text: cut(raw.text, 70) || "Faites le premier pas", button: cut(raw.button, 26) || "Je commence", url: cut(raw.url || fallbackUrl, 48) };
    default:
      return null;
  }
}

/** The model's scenes as a valid storyboard: known types only, one CTA last, within the limits. */
export function normalizeStoryboard(raw: RawScene[], fallbackUrl: string, cta?: { text: string; button: string }): Storyboard | null {
  const scenes = raw.map((s) => normalizeScene(s, fallbackUrl)).filter((s): s is Scene => s !== null);
  const body = scenes.filter((s) => s.type !== "cta").slice(0, MAX_SCENES - 1);
  const last = scenes.find((s) => s.type === "cta") ?? { type: "cta" as const, seconds: 3, text: cta?.text ?? "Faites le premier pas", button: cta?.button ?? "Je commence", url: cut(fallbackUrl, 48) };
  const out: Scene[] = [...body, last];
  // Trim the body until the whole fits the length limit.
  while (totalSeconds({ scenes: out }) > MAX_TOTAL_SECONDS && out.length > MIN_SCENES) out.splice(out.length - 2, 1);
  const parsed = storyboardSchema.safeParse({ scenes: out });
  return parsed.success ? parsed.data : null;
}

/** The clips a storyboard plays, once each, in order. */
export function clipIds(storyboard: { scenes: Array<{ clip?: number | null }> }): number[] {
  return [...new Set(storyboard.scenes.map((s) => s.clip).filter((c): c is number => typeof c === "number"))];
}

/** How many MiniMax shots a storyboard may ask for at once (each one is a paid 6-second clip). */
export const MAX_SHOTS = 3;
