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

/** What the voice reads: the scenes' words, as sentences, within the video's length. */
export function narration(storyboard: Pick<Storyboard, "scenes">): string {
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
