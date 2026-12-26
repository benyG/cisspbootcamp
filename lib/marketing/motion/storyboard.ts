import { z } from "zod";

import { MUSIC_KEYS, type MusicKey } from "./music";
import { OPENING_KEYS } from "./openings";
import { PRODUCT_SCENE_TYPES, type ProductSceneType } from "./product-scenes";
import { TRANSITIONS } from "./style";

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
/** Up to 10 plans (Ben, 10/12): a staged video cuts more often than an infographic. */
export const MAX_SCENES = 10;
/** A reaction or a beat of silence can last one second. */
export const SCENE_MIN_SECONDS = 1;
/** Up to 10 s (Ben, 11/12): a plan with much to read leaves the time to read it. */
export const SCENE_MAX_SECONDS = 10;
/** Longest animation, in seconds (TikTok and statuses: short wins). */
export const MAX_TOTAL_SECONDS = 40;
/**
 * A chapter of a long video (mission 2, piste 10): the only storyboards
 * allowed more plans and more time, so a short stays short.
 */
export const CHAPTER_MAX_SCENES = 30;
export const CHAPTER_MAX_SECONDS = 150;
/** What a chapter told by Claude may really last once its voice is read: the plan still asks for CHAPTER_MAX_SECONDS at most, a little over is kept. */
export const CHAPTER_FILM_SECONDS = 210;

/**
 * What a story written by Claude (film.ts) may really hold. The writer still
 * aims at the short limits above; a story that runs a little over is kept as
 * it is (Ben, 26/12: small departures are accepted, nothing paid is lost).
 */
export const FILM_LIMITS = { scenes: 16, seconds: 75, screen: 220, end: 140, button: 40, line: 400 } as const;

type Limited = { chapter?: unknown; scenes?: ReadonlyArray<{ type: string; full?: boolean }> };

/** Whether every plan before the call to action is drawn on the whole frame: a story written by Claude (film.ts). Pure. */
export function isDrawnStory(storyboard: Pick<Limited, "scenes">): boolean {
  const body = (storyboard.scenes ?? []).filter((s) => s.type !== "cta");
  return body.length > 0 && body.every((s) => s.type === "free" && s.full === true);
}

/** The plan and time limits of a storyboard: a chapter's, a story's written by Claude, or a short's. Pure. */
export function scenesLimit(storyboard: Limited): number {
  return storyboard.chapter ? CHAPTER_MAX_SCENES : isDrawnStory(storyboard) ? FILM_LIMITS.scenes : MAX_SCENES;
}
export function secondsLimit(storyboard: Limited): number {
  if (storyboard.chapter) return isDrawnStory(storyboard) ? CHAPTER_FILM_SECONDS : CHAPTER_MAX_SECONDS;
  return isDrawnStory(storyboard) ? FILM_LIMITS.seconds : MAX_TOTAL_SECONDS;
}

/** Output sizes: vertical for TikTok and statuses, square for groups, portrait for LinkedIn. */
export const MOTION_FORMATS = {
  vertical: { label: "Vertical 9:16 (TikTok, statuts)", width: 1080, height: 1920 },
  square: { label: "Carré 1:1 (groupes WhatsApp)", width: 1080, height: 1080 },
  portrait: { label: "Portrait 4:5 (LinkedIn)", width: 1080, height: 1350 },
  /** Rapport studio vidéo, piste 5 : YouTube and wide screens. */
  landscape: { label: "Horizontal 16:9 (YouTube)", width: 1920, height: 1080 },
} as const;
export type MotionFormat = keyof typeof MOTION_FORMATS;
export const MOTION_FORMAT_KEYS = Object.keys(MOTION_FORMATS) as [MotionFormat, ...MotionFormat[]];

/** The format that suits a post's channel. */
export function formatForChannel(channel: string): MotionFormat {
  if (channel === "linkedin" || channel === "facebook") return "portrait";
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
  chart: "Courbe : un titre, 3 à 6 repères sur l'axe du temps, une tendance (up, down, plateau, dip) qui se dessine, sans valeurs inventées, et une légende",
  compare: "Comparaison : un titre, deux colonnes avec leur en-tête (label à gauche, heading à droite) et 2 à 4 points de chaque côté",
  timeline: "Frise : un titre, 3 à 5 moments (items) et leur repère dans le temps (rows : « Semaine 1 », « J-30 », « Jour 3 »)",
  decision: "Arbre de décision : la question en titre, 2 ou 3 options, la conséquence de chacune (rows) et la bonne option (answer, à partir de 1)",
  domains: "Roue des 8 domaines du CISSP : un titre, le domaine mis en lumière (answer, 1 à 8) et une légende",
  flow: "Flux : un titre et 3 à 5 étapes (items) qu'un signal parcourt l'une après l'autre (un accès : personne, contrôle, ressource ; le circuit d'un agent : demande, devis, paiement, relance) et une légende",
  dashboard: "Tableau de suivi : le nom de l’outil en titre, 3 ou 4 étapes qui progressent, et une légende",
  inbox: "Boîte de réception qui se vide : un titre, 3 à 5 objets de messages traités un à un, et une légende",
  draft: "Brouillon à valider : l'objet que l'outil a préparé (une seule réponse lisible, title = de quoi il s'agit), puis son état dans un badge distinct (label, ex. « À valider ») ; caption facultative",
  shot: "Plan filmé au premier plan : un plan MiniMax plein cadre où un geste ou une réaction porte la scène, avec au plus une courte ligne à l'écran (caption)",
  cta: "Appel à l'action : la phrase, le bouton et l'adresse du site (toujours la dernière scène)",
  free: "Scène libre : une animation dessinée sur mesure pour ce moment (un schéma, une carte, un objet qui se construit élément par élément au rythme de la voix), seulement quand aucun autre type ne montre l'idée ; text = la phrase courte à l'écran, see = ce que l'animation montre, élément par élément, et à quel mot de la voix chacun apparaît",
} as const;

/**
 * Staging (Ben, 10/12, « mise en scène ») : the reasons a plan ends where
 * it ends. The reason picks the transition (style.ts transitionForCut), so
 * a cut tells something instead of being drawn at random.
 */
export const CUT_REASONS = {
  reveal: "Révélation : on découvre ce qui était caché",
  reaction: "Réaction : on coupe sur un visage ou un geste",
  rupture: "Rupture : changement brusque de ton ou de lieu",
  accelerate: "Accélération : on enchaîne vite",
  flashback: "Retour en arrière : on remonte à l'origine",
  breathe: "Respiration : on laisse un temps",
  match: "Raccord : une forme ou un objet passe d'un plan à l'autre",
} as const;
export type CutReason = keyof typeof CUT_REASONS;
export const CUT_KEYS = Object.keys(CUT_REASONS) as [CutReason, ...CutReason[]];

/** The tone a video is staged in, chosen from the subject. */
export const TONES = { drole: "Drôle", tendu: "Tendu", chaleureux: "Chaleureux", sobre: "Très sobre" } as const;
export type Tone = keyof typeof TONES;
export const TONE_KEYS = Object.keys(TONES) as [Tone, ...Tone[]];

/** The 8 domains of the CISSP CBK, short labels for the wheel (domains scene). */
export const CISSP_DOMAINS = [
  "Sécurité et gestion des risques",
  "Sécurité des actifs",
  "Architecture et ingénierie",
  "Réseaux et communications",
  "Identités et accès",
  "Évaluation et tests",
  "Opérations de sécurité",
  "Sécurité du développement",
] as const;

/** The shapes a chart can draw: never values, only a direction (no invented figures). */
export const TRENDS = ["up", "down", "plateau", "dip"] as const;
export type Trend = (typeof TRENDS)[number];
export const TREND_LABEL: Record<Trend, string> = { up: "Monte", down: "Descend", plateau: "Monte puis se stabilise", dip: "Baisse puis remonte" };
export type SceneType = keyof typeof SCENE_TYPES;
/** Every scene type a storyboard may hold: the platform's, and the product scenes a brand's kit allows (product-scenes.ts). */
export type AnySceneType = SceneType | ProductSceneType;

const text = (max: number) => z.string().trim().min(1, "Texte vide.").max(max, `${max} caractères au plus.`);

/** Longest MiniMax shot description of a scene (the brand's film rules are added to it). */
export const SHOT_MAX = 600;

/**
 * Every scene: its length, and its background. « Les deux » (Ben, 28/11):
 * a scene may play a MiniMax clip behind its text (clip: the clip's id),
 * and carry the English description of the shot to generate (shot).
 * Without a clip, the scene stands on the brand's night-blue background.
 */
/** What happens in a plan and why it ends there (staging, Ben 10/12). Optional: older videos have none. */
export const beatSchema = z.object({
  /** What happens on screen. */
  action: z.string().trim().max(200).default(""),
  /** What the viewer discovers. */
  reveal: z.string().trim().max(160).default(""),
  /** What the viewer must see at this moment, and why, in the writer's own words (rapport studio vidéo, piste 3). */
  see: z.string().trim().max(600).optional(),
  /** Why we cut at the end of this plan. */
  cut: z.enum(CUT_KEYS).optional(),
});
export type Beat = z.infer<typeof beatSchema>;

/** What the viewer hears over a plan: the voice's line, or a true silence (no voice, music lowered). */
export const audioSchema = z.object({
  line: z.string().trim().max(FILM_LIMITS.line).default(""),
  silence: z.boolean().default(false),
});
export type PlanAudio = z.infer<typeof audioSchema>;

/**
 * How the camera moves over a still picture (mission 2, piste 6): a push in,
 * a pull out, a pan to the left or the right, a rise. A still is never shown
 * frozen.
 */
export const CAMERA_MOVES = ["push", "pull", "pan_left", "pan_right", "rise"] as const;
export type CameraMove = (typeof CAMERA_MOVES)[number];

const base = {
  seconds: z.number().min(SCENE_MIN_SECONDS).max(SCENE_MAX_SECONDS),
  clip: z.number().int().positive().nullable().optional(),
  /** A still picture of the studio (generated, or from a free bank with its licence), moved by the camera; a clip wins over it. */
  image: z.number().int().positive().nullable().optional(),
  move: z.enum(CAMERA_MOVES).optional(),
  /** light: the picture carries the plan, the brand veil is lighter. */
  veil: z.enum(["light"]).optional(),
  /** The mood the music switches to from this plan (a turn in the story, a new chapter), crossfaded (piste 11). */
  music: z.enum(MUSIC_KEYS).optional(),
  shot: z.string().trim().max(SHOT_MAX).optional(),
  beat: beatSchema.optional(),
  /** How this plan comes in, when set by hand; otherwise from the previous plan's cut reason, then from the seed. */
  transition: z.enum(TRANSITIONS).optional(),
  audio: audioSchema.optional(),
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
  z.object({ type: z.literal("chart"), ...base, title: text(45), items: z.array(text(14)).min(3).max(6), trend: z.enum(TRENDS), caption: text(80) }),
  z.object({ type: z.literal("compare"), ...base, title: text(45), label: text(24), heading: text(24), items: z.array(text(32)).min(2).max(4), rows: z.array(text(32)).min(2).max(4) }),
  z.object({ type: z.literal("timeline"), ...base, title: text(45), items: z.array(text(30)).min(3).max(5), rows: z.array(text(14)).min(3).max(5) }),
  z.object({ type: z.literal("decision"), ...base, title: text(70), items: z.array(text(28)).min(2).max(3), rows: z.array(text(40)).min(2).max(3), answer: z.number().int().min(1).max(3) }),
  z.object({ type: z.literal("domains"), ...base, title: text(45), answer: z.number().int().min(1).max(8), caption: text(80) }),
  z.object({ type: z.literal("flow"), ...base, title: text(45), items: z.array(text(22)).min(3).max(5), caption: text(80) }),
  z.object({ type: z.literal("dashboard"), ...base, title: text(32), items: z.array(text(34)).min(3).max(4), caption: text(80) }),
  z.object({ type: z.literal("inbox"), ...base, title: text(45), items: z.array(text(40)).min(3).max(5), caption: text(80) }),
  z.object({ type: z.literal("draft"), ...base, title: text(45), text: text(160), label: text(24), caption: z.string().trim().max(80).default("") }),
  z.object({ type: z.literal("shot"), ...base, caption: z.string().trim().max(60).default("") }),
  // Its drawing may be coded too; the words stay, and the template draws them if the code fails.
  z.object({ type: z.literal("cta"), ...base, text: text(FILM_LIMITS.end), button: text(FILM_LIMITS.button), url: text(48), code: z.string().max(8000).optional() }),
  // A plan whose drawing Claude codes (mission 2, piste 12); without its code, or if it fails, a template draws it.
  z.object({ type: z.literal("free"), ...base, text: text(FILM_LIMITS.screen), keyword: z.string().trim().max(40).default(""), /** The plan draws the whole frame: no veil, no camera, only the brand's logo and address at the bottom. */ full: z.boolean().optional(), code: z.string().max(8000).default("") }),
  // The product scenes (product-scenes.ts): only for a brand whose kit lists them.
  z.object({ type: z.literal("fan"), ...base, title: text(45), items: z.array(text(30)).min(2).max(3), rows: z.array(text(16)).min(2).max(3), caption: z.string().trim().max(50).default(""), label: z.string().trim().max(18).default("") }),
  z.object({ type: z.literal("graph"), ...base, title: text(45), label: text(18), items: z.array(text(26)).min(3).max(4), caption: z.string().trim().max(80).default("") }),
  z.object({ type: z.literal("topology"), ...base, title: text(45), items: z.array(text(16)).min(4).max(5), label: text(18) }),
  z.object({ type: z.literal("terminal"), ...base, title: text(45), items: z.array(text(34)).min(3).max(5), rows: z.array(z.string().trim().max(34)).max(5), label: text(34) }),
  z.object({ type: z.literal("scoreboard"), ...base, title: text(45), items: z.array(text(20)).min(3).max(4) }),
  z.object({ type: z.literal("story"), ...base, title: text(45), text: text(140), items: z.array(text(26)).min(2).max(3), rows: z.array(text(46)).min(2).max(3) }),
  z.object({ type: z.literal("lesson"), ...base, title: text(45), heading: text(40), label: text(20), items: z.array(text(30)).min(2).max(4) }),
  z.object({ type: z.literal("badge"), ...base, title: text(32), label: text(20), caption: z.string().trim().max(80).default("") }),
  z.object({ type: z.literal("levels"), ...base, title: text(45), items: z.array(text(10)).min(3).max(4), answer: z.number().int().min(1).max(4) }),
  z.object({ type: z.literal("categories"), ...base, title: text(45), items: z.array(text(14)).min(4).max(8) }),
  z.object({ type: z.literal("split"), ...base, title: text(30), text: text(30), label: text(16), heading: text(16), items: z.array(text(30)).min(1).max(2), rows: z.array(text(30)).min(1).max(2) }),
  z.object({ type: z.literal("outro"), ...base, text: text(60) }),
]);
export type Scene = z.infer<typeof sceneSchema>;

/** A plan whose code draws the whole frame. Pure. */
export const ownsFrame = (s: Scene | undefined): boolean => Boolean(s && s.type === "free" ? s.full && s.code : s?.type === "cta" && s.code);

export const storyboardSchema = z
  .object({
    scenes: z.array(sceneSchema).min(MIN_SCENES, `${MIN_SCENES} scènes au moins.`).max(CHAPTER_MAX_SCENES, `${CHAPTER_MAX_SCENES} scènes au plus.`),
    /** A chapter of a long video (piste 10): its place, and whether it is the last one (the only one with the call to action). */
    chapter: z.object({ index: z.number().int().min(0).max(20), count: z.number().int().min(1).max(20), title: z.string().trim().min(1).max(80), finale: z.boolean() }).optional(),
    /** Royalty-free music composed by the app (lib/marketing/motion/music.ts); absent = none. */
    music: z.enum(MUSIC_KEYS).optional(),
    /** The picture of the video's character or place (mission 2, piste 6): the first frame of its filmed plans, so the same person or place carries over. */
    cast: z.number().int().positive().nullable().optional(),
    /**
     * The video's style seed (Ben, 05/12): it draws the background, the
     * transitions, the text entrances and the variants of every scene, so no
     * two videos share a pattern. Absent on older videos: drawn from the text.
     */
    seed: z.number().int().min(0).max(2_147_483_647).optional(),
    /** Sound cues on the animation's events (Ben, 08/12: whooshes, ticks, a chime), mixed under the music. Absent = none. */
    sfx: z.boolean().optional(),
    /** The voice-over (lot 6): an MP3 in private storage, read by the render and mixed over the music. Absent = none. */
    voice: z
      .object({
        pathname: z.string().max(255),
        seconds: z.number().min(0).max(CHAPTER_FILM_SECONDS + 60),
        text: z.string().max(4000).optional(),
        /** Read plan by plan (rapport studio vidéo, piste 2): one file per plan that speaks, null for a silent one; `pathname` is then empty. */
        lines: z.array(z.object({ pathname: z.string().max(255), seconds: z.number().min(0).max(60) }).nullable()).max(CHAPTER_MAX_SCENES).optional(),
      })
      .optional(),
    /** « Sans voix off » (Ben, 11/12): otherwise the voice is read automatically from the words, and read again when they change. */
    noVoice: z.boolean().optional(),
    /** Captions burned in, timed on the voice (rapport studio vidéo, piste 5); the layout leaves them their band. Absent = none. */
    subtitles: z.boolean().optional(),
    /** The staging idea (Ben, 10/12): the treatment in one sentence and the tone. Absent on older videos. */
    concept: z.object({ treatment: z.string().trim().min(1).max(200), tone: z.enum(TONE_KEYS) }).optional(),
    /**
     * What a newcomer understood of the story (film.ts, Ben 24/12). While it
     * is not clear, nothing is ordered nor drawn. A script corrected by hand
     * drops it: the person who corrected it answers for it.
     */
    review: z.object({ clear: z.boolean(), rounds: z.number().int().min(0).max(20), understood: z.string().max(500).default(""), /** What the story had to make understood. */ promise: z.string().max(300).optional(), remarks: z.array(z.string().max(300)).max(8).default([]) }).optional(),
    /** How a story written by Claude opens (openings.ts): its technique, whether the fresh eye stays, and the openings written with it that were not kept. */
    opening: z.object({ technique: z.enum(OPENING_KEYS), stays: z.boolean().optional(), why: z.string().max(300).optional(), others: z.array(z.object({ technique: z.enum(OPENING_KEYS), line: z.string().max(FILM_LIMITS.line), screen: z.string().max(FILM_LIMITS.screen) })).max(3).optional() }).optional(),
    /** What the studio accepted as it was, or put right, in Claude's story (Ben, 26/12): said on the video's page, never blocking. */
    notes: z.array(z.string().max(600)).max(30).optional(),
    /** Figures its sources do not hold, still in the story after its sentences were written again: nothing is produced while one is left. */
    figures: z.array(z.string().max(40)).max(20).optional(),
  })
  .refine((s) => s.scenes.length <= scenesLimit(s), { message: `${MAX_SCENES} scènes au plus (${FILM_LIMITS.scenes} pour un récit dessiné par Claude, ${CHAPTER_MAX_SCENES} pour un chapitre de vidéo longue).` })
  // A chapter of a long video ends on the call to action only when it is the last one.
  .refine((s) => (s.chapter && !s.chapter.finale ? true : s.scenes[s.scenes.length - 1]?.type === "cta"), { message: "La dernière scène est toujours l'appel à l'action." })
  .refine((s) => s.scenes.filter((x) => x.type === "cta").length === (s.chapter && !s.chapter.finale ? 0 : 1), { message: "Un seul appel à l'action, à la fin (aucun dans un chapitre qui n'est pas le dernier)." })
  .refine((s) => totalSeconds(s) <= secondsLimit(s), { message: `${MAX_TOTAL_SECONDS} secondes au plus en tout (${FILM_LIMITS.seconds} pour un récit dessiné par Claude, ${CHAPTER_FILM_SECONDS} pour un chapitre).` });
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
export type RawScene = { type: string; seconds: number; text: string; keyword: string; value: string; label: string; title: string; items: string[]; caption: string; heading: string; rows: string[]; button: string; url: string; cells?: Array<{ label: string; likelihood: number; impact: number }>; trend?: string; answer?: number; shot?: string; action?: string; reveal?: string; see?: string; cut?: string; voice?: string; silence?: boolean; transition?: string; mood?: string };

const cut = (value: string | undefined, max: number) => {
  const v = (value ?? "").trim().replace(/\s+/g, " ");
  return v.length <= max ? v : v.slice(0, max - 1).trimEnd() + "…";
};
const clampSeconds = (n: number) => Math.min(SCENE_MAX_SECONDS, Math.max(SCENE_MIN_SECONDS, Math.round((Number.isFinite(n) ? n : 3) * 2) / 2));
const list = (items: string[] | undefined, max: number, most = 4) => (items ?? []).map((i) => cut(i, max)).filter(Boolean).slice(0, most);
const lvl = (n: number) => Math.min(3, Math.max(1, Math.round(Number.isFinite(n) ? n : 2)));

export function normalizeScene(raw: RawScene, fallbackUrl: string): Scene | null {
  const scene = typedScene(raw, fallbackUrl);
  if (!scene) return null;
  const shot = cut(raw.shot, SHOT_MAX);
  const out: Scene = shot ? { ...scene, shot } : scene;
  // Staging, when the model wrote it: kept word for word (clipped to the limits).
  const action = cut(raw.action, 200);
  const reveal = cut(raw.reveal, 160);
  const see = cut(raw.see, 200);
  const reason = (CUT_KEYS as readonly string[]).includes(raw.cut ?? "") ? (raw.cut as CutReason) : undefined;
  if (action || reveal || reason || see) out.beat = { action, reveal, ...(see ? { see } : {}), ...(reason ? { cut: reason } : {}) };
  if (raw.voice !== undefined || raw.silence) out.audio = { line: raw.silence ? "" : cut(raw.voice, 200), silence: Boolean(raw.silence) };
  if ((TRANSITIONS as readonly string[]).includes(raw.transition ?? "")) out.transition = raw.transition as Scene["transition"];
  // A turn in the story: the music changes mood from this plan (piste 11).
  if (raw.mood && raw.mood !== "none" && (MUSIC_KEYS as readonly string[]).includes(raw.mood)) out.music = raw.mood as MusicKey;
  return out;
}

function typedScene(raw: RawScene, fallbackUrl: string): Scene | null {
  const seconds = clampSeconds(raw.seconds);
  switch (raw.type) {
    case "free":
      return { type: "free", seconds, text: cut(raw.text, 110) || cut(raw.see, 110) || "…", keyword: cut(raw.keyword, 40), code: "" };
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
    case "chart": {
      const items = list(raw.items, 14, 6);
      const trend = (TRENDS as readonly string[]).includes(raw.trend ?? "") ? (raw.trend as Trend) : "up";
      return raw.title?.trim() && items.length >= 3 ? { type: "chart", seconds, title: cut(raw.title, 45), items, trend, caption: cut(raw.caption || raw.text, 80) || cut(raw.title, 80) } : null;
    }
    case "compare": {
      const left = list(raw.items, 32);
      const right = list(raw.rows, 32);
      return raw.title?.trim() && left.length >= 2 && right.length >= 2
        ? { type: "compare", seconds, title: cut(raw.title, 45), label: cut(raw.label, 24) || "Avant", heading: cut(raw.heading, 24) || "Après", items: left, rows: right }
        : null;
    }
    case "timeline": {
      const items = list(raw.items, 30, 5);
      const rows = items.map((_, i) => cut(raw.rows?.[i], 14) || `Étape ${i + 1}`);
      return raw.title?.trim() && items.length >= 3 ? { type: "timeline", seconds, title: cut(raw.title, 45), items, rows } : null;
    }
    case "decision": {
      const items = list(raw.items, 28, 3);
      const rows = items.map((_, i) => cut(raw.rows?.[i], 40) || "—");
      const answer = Math.min(items.length, Math.max(1, Math.round(Number(raw.answer) || 1)));
      return (raw.title || raw.text)?.trim() && items.length >= 2 ? { type: "decision", seconds, title: cut(raw.title || raw.text, 70), items, rows, answer } : null;
    }
    case "domains": {
      const answer = Math.min(8, Math.max(1, Math.round(Number(raw.answer) || 1)));
      return { type: "domains", seconds, title: cut(raw.title, 45) || "Les 8 domaines du CISSP", answer, caption: cut(raw.caption || raw.text, 80) || CISSP_DOMAINS[answer - 1]! };
    }
    case "flow": {
      const items = list(raw.items, 22, 5);
      return raw.title?.trim() && items.length >= 3 ? { type: "flow", seconds, title: cut(raw.title, 45), items, caption: cut(raw.caption || raw.text, 80) || cut(raw.title, 80) } : null;
    }
    case "dashboard": {
      const items = list(raw.items, 34);
      return items.length >= 3 ? { type: "dashboard", seconds, title: cut(raw.title || raw.heading, 32) || "Suivi des actions", items, caption: cut(raw.caption || raw.text, 80) || "Suivez les étapes et contrôlez les résultats." } : null;
    }
    case "inbox": {
      const items = list(raw.items, 40, 5);
      return items.length >= 3 ? { type: "inbox", seconds, title: cut(raw.title, 45) || "Boîte de réception", items, caption: cut(raw.caption || raw.text, 80) || "Les demandes sont triées pour traitement." } : null;
    }
    case "shot":
      return { type: "shot", seconds, caption: cut(raw.caption || raw.text, 60) };
    case "draft":
      return raw.text?.trim() ? { type: "draft", seconds, title: cut(raw.title, 45) || "Réponse préparée", text: cut(raw.text, 160), label: cut(raw.label, 24) || "À valider", caption: cut(raw.caption, 80) } : null;
    case "cta":
      return { type: "cta", seconds, text: cut(raw.text, 70) || "Faites le premier pas", button: cut(raw.button, 26) || "Je commence", url: cut(raw.url || fallbackUrl, 48) };
    default:
      return (PRODUCT_SCENE_TYPES as readonly string[]).includes(raw.type) ? productScene(raw, seconds) : null;
  }
}

/** A product scene (product-scenes.ts) from the model's flat object, clipped to its limits; null when it lacks what it shows. */
function productScene(raw: RawScene, seconds: number): Scene | null {
  const title = cut(raw.title, 45);
  switch (raw.type as ProductSceneType) {
    case "fan": {
      const items = list(raw.items, 30, 3);
      const rows = items.map((_, i) => cut(raw.rows?.[i], 16)).filter(Boolean);
      return title && items.length >= 2 && rows.length === items.length ? { type: "fan", seconds, title, items, rows, caption: cut(raw.caption || raw.text, 50), label: cut(raw.label, 18) } : null;
    }
    case "graph": {
      const items = list(raw.items, 26, 4);
      return title && raw.label?.trim() && items.length >= 3 ? { type: "graph", seconds, title, label: cut(raw.label, 18), items, caption: cut(raw.caption || raw.text, 80) } : null;
    }
    case "topology": {
      const items = list(raw.items, 16, 5);
      return title && items.length >= 4 ? { type: "topology", seconds, title, items, label: cut(raw.label, 18) || "Flag" } : null;
    }
    case "terminal": {
      const items = list(raw.items, 34, 5);
      return title && items.length >= 3 && raw.label?.trim() ? { type: "terminal", seconds, title, items, rows: items.map((_, i) => cut(raw.rows?.[i], 34)), label: cut(raw.label, 34) } : null;
    }
    case "scoreboard": {
      const items = list(raw.items, 20, 4);
      return title && items.length >= 3 ? { type: "scoreboard", seconds, title, items } : null;
    }
    case "story": {
      const items = list(raw.items, 26, 3);
      const rows = list(raw.rows, 46, 3);
      return title && raw.text?.trim() && items.length >= 2 && rows.length >= 2 ? { type: "story", seconds, title, text: cut(raw.text, 140), items, rows } : null;
    }
    case "lesson": {
      const items = list(raw.items, 30, 4);
      return title && raw.heading?.trim() && items.length >= 2 ? { type: "lesson", seconds, title, heading: cut(raw.heading, 40), label: cut(raw.label, 20) || "Lab", items } : null;
    }
    case "badge":
      return raw.title?.trim() && raw.label?.trim() ? { type: "badge", seconds, title: cut(raw.title, 32), label: cut(raw.label, 20), caption: cut(raw.caption || raw.text, 80) } : null;
    case "levels": {
      const items = list(raw.items, 10, 4);
      return title && items.length >= 3 ? { type: "levels", seconds, title, items, answer: Math.min(items.length, Math.max(1, Math.round(Number(raw.answer) || items.length))) } : null;
    }
    case "categories": {
      const items = list(raw.items, 14, 8);
      return title && items.length >= 4 ? { type: "categories", seconds, title, items } : null;
    }
    case "split": {
      const items = list(raw.items, 30, 2);
      const rows = list(raw.rows, 30, 2);
      return raw.title?.trim() && raw.text?.trim() && items.length && rows.length
        ? { type: "split", seconds, title: cut(raw.title, 30), text: cut(raw.text, 30), label: cut(raw.label, 16) || "A", heading: cut(raw.heading, 16) || "B", items, rows }
        : null;
    }
    case "outro":
      return raw.text?.trim() ? { type: "outro", seconds, text: cut(raw.text, 60) } : null;
  }
}

/** Whether a storyboard holds a product scene (only a brand whose kit allows them may have one). */
export function hasProductScene(storyboard: { scenes: Array<{ type: string }> }): boolean {
  return storyboard.scenes.some((s) => (PRODUCT_SCENE_TYPES as readonly string[]).includes(s.type));
}

/** The model's scenes as a valid storyboard: known types only, one CTA last, within the limits. */
export function normalizeStoryboard(raw: RawScene[], fallbackUrl: string, cta?: { text: string; button: string }, concept?: { treatment: string; tone: string }, chapter?: Storyboard["chapter"]): Storyboard | null {
  const scenes = raw.map((s) => normalizeScene(s, fallbackUrl)).filter((s): s is Scene => s !== null);
  const limits = { chapter };
  // A chapter that is not the last one has no call to action: its last plan leads into the next chapter.
  const withCta = !chapter || chapter.finale;
  const body = scenes.filter((s) => s.type !== "cta").slice(0, scenesLimit(limits) - (withCta ? 1 : 0));
  const last = scenes.find((s) => s.type === "cta") ?? { type: "cta" as const, seconds: 3, text: cta?.text ?? "Faites le premier pas", button: cta?.button ?? "Je commence", url: cut(fallbackUrl, 48) };
  const out: Scene[] = withCta ? [...body, last] : body;
  // Trim the body until the whole fits the length limit.
  while (totalSeconds({ scenes: out }) > secondsLimit(limits) && out.length > MIN_SCENES) out.splice(out.length - (withCta ? 2 : 1), 1);
  const tone = (TONE_KEYS as readonly string[]).includes(concept?.tone ?? "") ? (concept!.tone as Tone) : null;
  const treatment = cut(concept?.treatment, 200);
  const parsed = storyboardSchema.safeParse({ scenes: out, ...(chapter ? { chapter } : {}), ...(tone && treatment ? { concept: { treatment, tone } } : {}) });
  return parsed.success ? parsed.data : null;
}

/** The clips a storyboard plays, once each, in order. */
export function clipIds(storyboard: { scenes: Array<{ clip?: number | null }> }): number[] {
  return [...new Set(storyboard.scenes.map((s) => s.clip).filter((c): c is number => typeof c === "number"))];
}

/** The still pictures a storyboard shows (a scene whose clip plays shows its clip instead). */
export function imageIds(storyboard: { scenes: Array<{ clip?: number | null; image?: number | null }>; cast?: number | null }): number[] {
  return [...new Set(storyboard.scenes.filter((s) => !s.clip).map((s) => s.image).filter((c): c is number => typeof c === "number"))];
}

/** How many MiniMax shots a storyboard may ask for at once (each one is a paid 6-second clip). */
export const MAX_SHOTS = 3;
