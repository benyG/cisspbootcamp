import { MUSIC_SAMPLE_RATE, renderMusic } from "./music";
import { sfxCues } from "./sfx";
import { type Storyboard, totalSeconds } from "./storyboard";

/**
 * The video's sound (Ben, 08/12): its music, its sound cues (sfx.ts), or
 * both, rendered once so the preview and the MP4 carry the same track.
 */
export async function renderSoundtrack(storyboard: Storyboard, sampleRate = MUSIC_SAMPLE_RATE): Promise<AudioBuffer | null> {
  const cues = storyboard.sfx ? sfxCues(storyboard) : [];
  return renderMusic(storyboard.music ?? "none", totalSeconds(storyboard), sampleRate, cues);
}

/** A key for caching a rendered soundtrack: the same music, length and cues give the same sound. */
export function soundtrackKey(storyboard: Storyboard): string {
  const cues = storyboard.sfx ? sfxCues(storyboard).map((c) => `${c.kind}${c.step}@${c.at.toFixed(2)}`).join(",") : "";
  return `${storyboard.music ?? "none"}:${totalSeconds(storyboard)}:${cues}`;
}
