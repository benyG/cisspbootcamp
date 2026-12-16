import type { MusicKey } from "./music";
import type { AnySceneType, CutReason, Tone } from "./storyboard";

/**
 * The look of one video, drawn from its seed (Ben, 05/12: « entre deux ou
 * trois vidéos, on ne doit percevoir aucun pattern »). Everything that is
 * not the words is chosen here: the moving background, how each scene comes
 * in, how its text appears, how the keyword is marked, the camera move, the
 * layout and the variant of each kind of scene. The same seed always gives
 * the same look, so the preview and the MP4 match; another seed gives
 * another video. Two neighbouring scenes never share an entrance, a
 * transition, a camera move or a vertical position. Pure, tested.
 */

export const BACKGROUNDS = ["glow", "grid", "rays", "rings", "dots", "split", "orbs"] as const;
export type Background = (typeof BACKGROUNDS)[number];

/** How the words of a scene appear. */
export const ENTRANCES = ["rise", "slide", "scale", "mask", "type", "cascade", "stretch"] as const;
export type Entrance = (typeof ENTRANCES)[number];

/** How the keyword is marked once it is there. */
export const ACCENTS = ["color", "sweep", "underline"] as const;
export type Accent = (typeof ACCENTS)[number];

/** The small graphic that frames a headline. */
export const DECORS = ["bar", "bracket", "dots", "none"] as const;
export type Decor = (typeof DECORS)[number];

/** The slow camera move inside a scene. */
export const CAMERAS = ["still", "pushIn", "pullOut", "driftLeft", "driftRight", "rise"] as const;
export type Camera = (typeof CAMERAS)[number];

/**
 * How a scene comes in (the scene before goes out to match). The first eight
 * are the ones the seed draws from, unchanged so older videos keep their
 * look; « cut » (no transition at all), « whip » (a fast swipe) and
 * « rewind » (a step back in time) come from the staging (Ben, 10/12).
 */
export const RANDOM_TRANSITIONS = ["fade", "pushLeft", "pushUp", "wipe", "zoom", "iris", "slices", "flash"] as const;
export const TRANSITIONS = [...RANDOM_TRANSITIONS, "cut", "whip", "rewind"] as const;
export type Transition = (typeof TRANSITIONS)[number];

/** For Ben, in the editor. */
export const TRANSITION_LABELS: Record<Transition, string> = {
  fade: "Fondu",
  pushLeft: "Poussée latérale",
  pushUp: "Poussée vers le haut",
  wipe: "Volet",
  zoom: "Zoom avant",
  iris: "Ouverture en cercle",
  slices: "Lamelles",
  flash: "Éclair",
  cut: "Coupe franche",
  whip: "Filé rapide",
  rewind: "Retour en arrière",
};

/** The transition a cut reason calls for: what the cut tells decides how it looks. Pure, tested. */
export const CUT_TRANSITION: Record<CutReason, Transition> = {
  reveal: "zoom",
  reaction: "cut",
  rupture: "flash",
  accelerate: "whip",
  flashback: "rewind",
  breathe: "fade",
  match: "iris",
};

/** How many ways each kind of scene can be drawn (draw.ts implements each one). */
export const VARIANTS: Record<AnySceneType, number> = { draft: 1, shot: 1, hook: 3, statement: 3, figure: 2, list: 3, product: 3, steps: 3, messages: 2, beforeafter: 2, riskmatrix: 2, chart: 2, compare: 2, timeline: 2, decision: 2, domains: 2, flow: 2, dashboard: 2, inbox: 2, cta: 3, free: 1, fan: 2, graph: 2, topology: 2, terminal: 2, scoreboard: 2, story: 2, lesson: 2, badge: 2, levels: 2, categories: 2, split: 2, outro: 2 };

export type SceneStyle = {
  entrance: Entrance;
  accent: Accent;
  decor: Decor;
  align: "left" | "center";
  valign: "top" | "center" | "bottom";
  camera: Camera;
  /** How this scene comes in; the first scene of a video comes in with its own entrance only. */
  transition: Transition;
  variant: number;
};

export type VideoStyle = {
  seed: number;
  background: Background;
  /** Direction of the background gradient, in radians. */
  angle: number;
  /** Speed factor of the background's movement. */
  tempo: number;
  /** How fast the parts of a scene arrive (the tone's, rapport studio vidéo piste 3); absent: 1. */
  pace?: number;
  scenes: SceneStyle[];
};

/** A small, fast, seeded generator (mulberry32): the same seed, the same sequence. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A seed from a text (FNV-1a), for videos made before seeds existed. */
export function hashSeed(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0) % 2_147_483_647;
}

/** A fresh seed for a new video or a « new style ». */
export function newSeed(random: () => number = Math.random): number {
  return Math.floor(random() * 2_147_483_646) + 1;
}

const pick = <T>(r: () => number, items: readonly T[], avoid?: T): T => {
  const pool = avoid === undefined || items.length < 2 ? items : items.filter((x) => x !== avoid);
  return pool[Math.floor(r() * pool.length)]!;
};

/** Text-only scenes, where the entrance and the keyword carry the motion. */
const TEXTUAL = new Set<AnySceneType>(["hook", "statement"]);

export function planStyle(types: readonly AnySceneType[], seed: number): VideoStyle {
  const r = rng(seed);
  const background = pick(r, BACKGROUNDS);
  const angle = r() * Math.PI * 2;
  const tempo = 0.6 + r() * 0.9;
  const scenes: SceneStyle[] = [];
  let prev: SceneStyle | undefined;
  for (const type of types) {
    const style: SceneStyle = {
      entrance: pick(r, ENTRANCES, prev?.entrance),
      accent: pick(r, ACCENTS, prev && TEXTUAL.has(type) ? prev.accent : undefined),
      decor: pick(r, DECORS, prev?.decor),
      align: type === "cta" ? (r() < 0.7 ? "center" : "left") : r() < 0.62 ? "left" : "center",
      valign: pick(r, ["top", "center", "bottom"] as const, prev?.valign),
      camera: pick(r, CAMERAS, prev?.camera),
      transition: pick(r, RANDOM_TRANSITIONS, prev?.transition),
      variant: Math.floor(r() * VARIANTS[type]),
    };
    scenes.push(style);
    prev = style;
  }
  return { seed, background, angle, tempo, scenes };
}

/** One line per video, to compare looks in tests and in the admin. */
export function styleSignature(style: VideoStyle): string {
  return [style.background, ...style.scenes.map((s) => `${s.transition}/${s.entrance}/${s.camera}/${s.valign}/${s.variant}`)].join(" | ");
}

/**
 * Seeds for « 3 versions » (Ben, 08/12): same words, looks that differ at a
 * glance. Each new seed must change the moving background and, for most
 * scenes, the variant or the position, from the original and from each
 * other, so the versions never read as the same video, even as stills.
 */
export function distinctSeeds(types: readonly AnySceneType[], count: number, avoid: readonly number[] = [], random: () => number = Math.random): number[] {
  const taken = avoid.map((seed) => planStyle(types, seed));
  const out: number[] = [];
  for (let tries = 0; out.length < count && tries < 400; tries++) {
    const seed = newSeed(random);
    const look = planStyle(types, seed);
    // Too close: same background, or most scenes drawn the same way (same variant and position).
    const alike = (t: VideoStyle) => look.scenes.filter((sc, i) => t.scenes[i]?.variant === sc.variant && t.scenes[i]?.valign === sc.valign).length;
    const clash = taken.some((t) => t.background === look.background || alike(t) > Math.floor(look.scenes.length / 2));
    if (clash && tries < 300) continue;
    taken.push(look);
    out.push(seed);
  }
  return out;
}

/** A storyboard's seed; older videos without one get a seed drawn from their words. */
export function seedOf(storyboard: { seed?: number; scenes: ReadonlyArray<{ type: string } & Record<string, unknown>> }): number {
  return storyboard.seed ?? hashSeed(JSON.stringify(storyboard.scenes.map((s) => [s.type, "text" in s ? s.text : "title" in s ? s.title : ""])));
}

type StagedScene = { type: AnySceneType; transition?: Transition; beat?: { cut?: CutReason } };

/**
 * The tone of the staging read by the look (rapport studio vidéo, piste 3):
 * how fast things arrive and the background moves, the transitions the seed
 * may draw, and the music when the writer named none. A video without tone
 * keeps the look it always had.
 */
export const TONE_LOOK: Record<Tone, { pace: number; motion: number; transitions: readonly Transition[] }> = {
  drole: { pace: 0.85, motion: 1.15, transitions: ["zoom", "pushLeft", "flash", "iris", "whip"] },
  tendu: { pace: 0.8, motion: 1.3, transitions: ["flash", "slices", "pushLeft", "wipe", "cut"] },
  chaleureux: { pace: 1.1, motion: 0.85, transitions: ["fade", "iris", "pushUp", "zoom"] },
  sobre: { pace: 1.15, motion: 0.75, transitions: ["fade", "pushUp", "wipe"] },
};
export const TONE_MUSIC: Record<Tone, MusicKey> = { drole: "dynamique", tendu: "dynamique", chaleureux: "inspirant", sobre: "calme" };

/**
 * The look of a storyboard with its staging applied (Ben, 10/12): a plan
 * comes in with the transition set by hand, else the one its previous
 * plan's cut reason calls for, else the seed's. The preview, the export and
 * the sound cues all read this, so they agree. Pure, tested.
 */
export function stagedStyle(storyboard: { seed?: number; concept?: { tone: Tone }; scenes: ReadonlyArray<StagedScene & Record<string, unknown>> }): VideoStyle {
  const vs = planStyle(storyboard.scenes.map((s) => s.type), seedOf(storyboard));
  const look = storyboard.concept ? TONE_LOOK[storyboard.concept.tone] : null;
  const scenes = vs.scenes.map((st, i) => {
    const scene = storyboard.scenes[i]!;
    const reason = i > 0 ? storyboard.scenes[i - 1]?.beat?.cut : undefined;
    // The seed's transition, kept within the tone's when there is one (same draw, so the seed still decides).
    const drawn = look && !look.transitions.includes(st.transition) ? look.transitions[RANDOM_TRANSITIONS.indexOf(st.transition as (typeof RANDOM_TRANSITIONS)[number]) % look.transitions.length]! : st.transition;
    const transition = scene.transition ?? (reason ? CUT_TRANSITION[reason] : drawn);
    return transition === st.transition ? st : { ...st, transition };
  });
  return { ...vs, ...(look ? { tempo: vs.tempo * look.motion, pace: look.pace } : {}), scenes };
}
