import type { Scene, Storyboard } from "./storyboard";
import { totalSeconds } from "./storyboard";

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
    const line = scene.audio ? (scene.audio.silence ? "" : sentence(scene.audio.line)) : sentence(spoken(scene).join(" "));
    const said = fitLine(line, Math.max(1, Math.floor(scene.seconds * WORDS_PER_SECOND * LINE_TOLERANCE)));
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
  const max = Math.floor(totalSeconds(storyboard) * WORDS_PER_SECOND);
  const sentences = storyboard.scenes.flatMap(spoken).map((t) => t.replace(/\s+/g, " ").trim()).filter(Boolean).map((t) => (/[.!?…:]$/.test(t) ? t : `${t}.`));
  const out: string[] = [];
  let words = 0;
  for (const s of sentences) {
    const n = s.split(" ").length;
    if (words + n > max) break;
    out.push(s);
    words += n;
  }
  return out.join(" ");
}

/** Where the render (token) or the admin reads an animation's voice-over. */
export const voiceUrl = (animationId: number, token?: string) => `/api/marketing/animations/${animationId}/voix${token ? `?t=${encodeURIComponent(token)}` : ""}`;

/** Whether the voice-over must be (re)read (Ben, 11/12): absent, or read from other words. Pure. */
export function voiceDue(storyboard: Pick<Storyboard, "scenes" | "voice" | "noVoice">): boolean {
  if (storyboard.noVoice) return false;
  const text = narration(storyboard);
  return Boolean(text) && storyboard.voice?.text !== text;
}
