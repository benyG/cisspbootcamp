import type { Scene, Storyboard } from "./storyboard";
import { SCENE_MAX_SECONDS, secondsLimit, totalSeconds } from "./storyboard";

/**
 * The voice-over (Ben, 09/12, lot 6): an animated video reads its own
 * words aloud, over its music. The narration is the scenes' text, in
 * order, cut to what fits the video's length; MiniMax speaks it
 * (lib/minimax.ts generateSpeech) and the render mixes it under the music.
 * Pure: what is read, and where the audio is served. Tested.
 */

/** A calm narration speed in French: words per second the text is cut to. */
export const WORDS_PER_SECOND = 2.3;

function spoken(scene: Scene): string[] {
  switch (scene.type) {
    case "hook":
    case "statement":
    case "free":
      return [scene.text];
    case "figure":
      return [`${scene.value} ${scene.label}`];
    case "cta":
      return [scene.text];
    case "shot":
      return scene.caption ? [scene.caption] : [];
    case "draft":
      return [scene.title, ...(scene.caption ? [scene.caption] : [])];
    case "product":
      return [scene.title, scene.caption];
    case "messages":
      return [scene.title, ...scene.items];
    case "list":
    case "steps":
    case "flow":
    case "dashboard":
    case "inbox":
    case "timeline":
    case "chart":
    case "compare":
    case "beforeafter":
    case "decision":
      return [scene.title, ...("caption" in scene ? [scene.caption] : [])];
    case "riskmatrix":
    case "domains":
      return [scene.title, scene.caption];
    // The product scenes of another brand (product-scenes.ts): their title, and the line that carries the idea.
    case "story":
      return [scene.title, scene.text];
    case "graph":
    case "badge":
      return [scene.title, ...(scene.caption ? [scene.caption] : [])];
    case "split":
      return [scene.title, scene.text];
    case "outro":
      return [scene.text];
    case "fan":
    case "topology":
    case "terminal":
    case "scoreboard":
    case "lesson":
    case "levels":
    case "categories":
      return [scene.title];
  }
}

const sentence = (t: string) => {
  const v = t.replace(/\s+/g, " ").trim();
  return !v ? "" : /[.!?…:]$/.test(v) ? v : `${v}.`;
};
const words = (t: string) => (t ? t.split(" ").length : 0);
/** MiniMax's pause mark, in seconds (0.01 to 99.99). */
const pause = (seconds: number) => (seconds >= 0.1 ? `<#${Math.min(99.99, seconds).toFixed(2)}#>` : "");

/** A line may run a quarter over its plan; the next pause absorbs it. */
export const LINE_TOLERANCE = 1.25;

/** The breath after a line before the plan ends, in seconds. */
const LINE_MARGIN = 0.4;

/** What a plan says: its staged line (or a silence), else its words on screen. Pure. */
export function planLine(scene: Scene, staged: boolean): string {
  if (staged && scene.audio) return scene.audio.silence ? "" : sentence(scene.audio.line);
  return sentence(spoken(scene).join(" "));
}

/** The length a line needs to be heard whole, to the half second. Pure. */
export const secondsFor = (line: string): number => (line ? Math.ceil((words(line) / WORDS_PER_SECOND + LINE_MARGIN) * 2) / 2 : 0);

/**
 * The plans made long enough for their lines (Ben, 11/12: « si l'audio est
 * long, ajuste la longueur du plan »): a plan too short for what it says is
 * lengthened, up to 10 s; beyond that the voice runs on into the next plan.
 * The whole video stays within its 40 s. Pure, tested.
 */
export function fitPlansToVoice<T extends Pick<Storyboard, "scenes" | "chapter">>(storyboard: T): T {
  const staged = isStaged(storyboard);
  const wanted = storyboard.scenes.map((s) => Math.max(s.seconds, Math.min(SCENE_MAX_SECONDS, secondsFor(planLine(s, staged)))));
  const added = wanted.reduce((sum, w, i) => sum + w - storyboard.scenes[i]!.seconds, 0);
  if (!added) return storyboard;
  const room = Math.max(0, secondsLimit(storyboard) - totalSeconds(storyboard));
  const share = added > room ? room / added : 1;
  const scenes = storyboard.scenes.map((s, i) => {
    const seconds = Math.floor((s.seconds + (wanted[i]! - s.seconds) * share) * 2) / 2;
    return seconds > s.seconds ? { ...s, seconds } : s;
  });
  return { ...storyboard, scenes };
}

/** The last plan lengthened so the video lasts `need` seconds, within 10 s a plan and 40 s in all. Pure. */
export function lengthenLastPlan<T extends Pick<Storyboard, "scenes" | "chapter">>(storyboard: T, need: number): T {
  const total = totalSeconds(storyboard);
  const last = storyboard.scenes.length - 1;
  if (last < 0 || need <= total) return storyboard;
  const s = storyboard.scenes[last]!;
  const seconds = Math.min(SCENE_MAX_SECONDS, s.seconds + (secondsLimit(storyboard) - total), Math.ceil((s.seconds + need - total) * 2) / 2);
  return seconds > s.seconds ? { ...storyboard, scenes: storyboard.scenes.map((x, i) => (i === last ? { ...x, seconds } : x)) } : storyboard;
}

/**
 * The video never ends before its voice (Ben, 11/12): when the reading runs
 * past the last plan, the last plan lasts until the voice has finished.
 * For the preview and the MP4 only; nothing is saved. Pure.
 */
export function withVoiceRoom<T extends Pick<Storyboard, "scenes" | "voice">>(storyboard: T, tail = 0.8): T {
  const need = (storyboard.voice?.seconds ?? 0) + tail;
  const total = totalSeconds(storyboard);
  if (!storyboard.voice || need <= total || !storyboard.scenes.length) return storyboard;
  const last = storyboard.scenes.length - 1;
  return { ...storyboard, scenes: storyboard.scenes.map((s, i) => (i === last ? { ...s, seconds: s.seconds + (need - total) } : s)) };
}

/** A line within `max` words: whole sentences when they fit, else cut with « … ». Pure. */
export function fitLine(line: string, max: number): string {
  if (!line || words(line) <= max) return line;
  const sentences = line.match(/[^.!?…]+[.!?…]+/g) ?? [];
  let kept = "";
  for (const s of sentences) {
    const next = `${kept} ${s.trim()}`.trim();
    if (words(next) > max) break;
    kept = next;
  }
  if (kept) return kept;
  return `${line.split(" ").slice(0, max).join(" ").replace(/[.,;:!?…]+$/, "")}…`;
}

/**
 * The staged narration (Ben, 10/12): each plan says its own line, then the
 * voice waits for the next plan; a plan staged in silence is a pause of its
 * whole length. MiniMax reads the pause marks, so the voice falls on its
 * plans and stays quiet over the silent ones. Pure, tested.
 */
export function stagedNarration(storyboard: Pick<Storyboard, "scenes">, delay = 0.3): string {
  const out: string[] = [];
  let lag = -delay;
  // Silences next to each other make one pause.
  let waiting = 0;
  const say = (text: string) => {
    if (waiting > 0) out.push(pause(waiting));
    waiting = 0;
    out.push(text);
  };
  for (const scene of storyboard.scenes) {
    // Every line is said whole (Ben, 11/12: never a sentence cut); the plans are fitted to it beforehand.
    const said = planLine(scene, true);
    const spokenSeconds = words(said) / WORDS_PER_SECOND;
    const rest = scene.seconds - spokenSeconds + lag;
    lag = 0;
    if (said) say(said);
    if (rest > 0) waiting += rest;
    else lag = rest;
  }
  return out.filter(Boolean).join(" ").trim();
}

/** Whether a storyboard says, plan by plan, what is heard. */
export const isStaged = (storyboard: Pick<Storyboard, "scenes">) => storyboard.scenes.some((s) => s.audio);

/** What the voice reads: the scenes' words, as sentences, within the video's length; a staged video, plan by plan. */
export function narration(storyboard: Pick<Storyboard, "scenes">): string {
  if (isStaged(storyboard)) return stagedNarration(storyboard);
  // Every sentence, whole (Ben, 11/12): the plans and the end of the video make room for them.
  return storyboard.scenes.flatMap(spoken).map((t) => t.replace(/\s+/g, " ").trim()).filter(Boolean).map((t) => (/[.!?…:]$/.test(t) ? t : `${t}.`)).join(" ");
}

/** Where the render (token) or the admin reads an animation's voice-over. */
export const voiceUrl = (animationId: number, token?: string) => `/api/marketing/animations/${animationId}/voix${token ? `?t=${encodeURIComponent(token)}` : ""}`;

/** Whether the voice-over must be (re)read (Ben, 11/12): absent, or read from other words. Pure. */
export function voiceDue(storyboard: Pick<Storyboard, "scenes" | "voice" | "noVoice">): boolean {
  if (storyboard.noVoice) return false;
  // A voice read plan by plan is keyed on its lines, not on the pauses between them (they follow the durations).
  if (storyboard.voice?.lines) return Boolean(planLines(storyboard).some(Boolean)) && storyboard.voice.text !== voiceKey(storyboard);
  const text = narration(storyboard);
  return Boolean(text) && storyboard.voice?.text !== text;
}

// --- The voice as the thread (rapport studio vidéo, piste 2) ------------------
//
// Each plan's line is read on its own, so its real length is known and the
// plan is fitted to it; each line then starts with its plan. The former
// fitting on estimated lengths stays as the safety net.

/** What each plan says, in order (empty for a silent or wordless plan). Pure. */
export function planLines(storyboard: Pick<Storyboard, "scenes">): string[] {
  const staged = isStaged(storyboard);
  return storyboard.scenes.map((s) => planLine(s, staged));
}

/** The words a plan-by-plan voice was read from: when they change, it is read again. Pure. */
export const voiceKey = (storyboard: Pick<Storyboard, "scenes">) => planLines(storyboard).join("\n").slice(0, 4000);

/** The voice starts just after its plan's first frame. */
export const LINE_DELAY = 0.3;
/** The breath after a line before its plan ends. */
const LINE_BREATH = 0.5;
/** The least gap between two lines when one runs into the next plan. */
const LINE_GAP = 0.15;

/**
 * The plans made as long as their lines really last (seconds as read by
 * MiniMax), within 10 s a plan; the whole stays within the video's length,
 * the extra shared out as fitPlansToVoice does. Pure, tested.
 */
export function fitPlansToLines<T extends Pick<Storyboard, "scenes" | "chapter">>(storyboard: T, lineSeconds: number[]): T {
  const wanted = storyboard.scenes.map((s, i) => {
    const said = lineSeconds[i] ?? 0;
    return said > 0 ? Math.max(s.seconds, Math.min(SCENE_MAX_SECONDS, Math.ceil((LINE_DELAY + said + LINE_BREATH) * 2) / 2)) : s.seconds;
  });
  const added = wanted.reduce((sum, w, i) => sum + w - storyboard.scenes[i]!.seconds, 0);
  if (!added) return storyboard;
  const room = Math.max(0, secondsLimit(storyboard) - totalSeconds(storyboard));
  const share = added > room ? room / added : 1;
  const scenes = storyboard.scenes.map((s, i) => {
    const seconds = Math.floor((s.seconds + (wanted[i]! - s.seconds) * share) * 2) / 2;
    return seconds > s.seconds ? { ...s, seconds } : s;
  });
  return { ...storyboard, scenes };
}

/**
 * When each line is heard: with its plan, or just after the line before when
 * that one runs over (never two lines at once). Null for a plan without
 * line. Pure, tested.
 */
export function lineStarts(storyboard: Pick<Storyboard, "scenes">, lineSeconds: Array<number | null | undefined>): Array<number | null> {
  let at = 0;
  let free = 0;
  return storyboard.scenes.map((s, i) => {
    const said = lineSeconds[i];
    const start = said ? Math.max(at + LINE_DELAY, free) : null;
    if (said && start !== null) free = start + said + LINE_GAP;
    at += s.seconds;
    return start;
  });
}

/** When the last line ends, in seconds from the start (0 without lines). Pure. */
export function voiceEnd(storyboard: Pick<Storyboard, "scenes">, lineSeconds: Array<number | null | undefined>): number {
  const starts = lineStarts(storyboard, lineSeconds);
  return starts.reduce<number>((end, start, i) => (start === null ? end : Math.max(end, start + (lineSeconds[i] ?? 0))), 0);
}

/** The address of one plan's line (the version keeps a browser from playing an older reading). */
export function planVoiceUrl(url: string, plan: number, pathname: string): string {
  return `${url}${url.includes("?") ? "&" : "?"}plan=${plan}&v=${encodeURIComponent(pathname.slice(-16))}`;
}

// --- Burned-in captions (rapport studio vidéo, piste 5) -----------------------

/** Words shown at once in a caption: short enough to read at a glance. */
export const CAPTION_WORDS = 7;

/** A line cut into caption chunks: at punctuation when it can, else every few words. Pure, tested. */
export function captionChunks(line: string, most = CAPTION_WORDS): string[] {
  const out: string[] = [];
  let current: string[] = [];
  for (const w of line.split(/\s+/).filter(Boolean)) {
    current.push(w);
    const ends = /[.!?…;:,]$/.test(w);
    if (current.length >= most || (ends && current.length >= Math.ceil(most / 2))) {
      out.push(current.join(" "));
      current = [];
    }
  }
  if (current.length) {
    // A last word or two joins the chunk before rather than standing alone.
    if (current.length <= 2 && out.length) out[out.length - 1] = `${out[out.length - 1]} ${current.join(" ")}`;
    else out.push(current.join(" "));
  }
  return out;
}

/**
 * The caption on screen at time t: the chunk of the line being heard, each
 * chunk shown for its share of the line's real length (or of its estimated
 * one for a voice read in one block). Null when nothing is said, or when
 * the video has no voice. Pure, tested.
 */
export function captionAt(storyboard: Pick<Storyboard, "scenes" | "voice" | "noVoice">, t: number): string | null {
  if (!storyboard.voice || storyboard.noVoice) return null;
  const lines = planLines(storyboard);
  const secs = lines.map((line, i) => (line ? (storyboard.voice?.lines?.[i]?.seconds ?? words(line) / WORDS_PER_SECOND) : null));
  const starts = lineStarts(storyboard, secs);
  for (const [i, start] of starts.entries()) {
    const length = secs[i];
    if (start === null || !length || t < start || t >= start + length) continue;
    const chunks = captionChunks(lines[i]!);
    const total = chunks.reduce((n, c) => n + words(c), 0);
    let at = start;
    for (const c of chunks) {
      at += (length * words(c)) / total;
      if (t < at) return c;
    }
    return chunks[chunks.length - 1] ?? null;
  }
  return null;
}
