import { MUSIC_SAMPLE_RATE, renderMusic } from "./music";
import { sfxCues } from "./sfx";
import { type Storyboard, totalSeconds } from "./storyboard";

/** The voice-over sits over the music: the music drops to this level while it plays (lot 6). */
export const MUSIC_UNDER_VOICE = 0.35;
/** The voice starts just after the first frame. */
export const VOICE_DELAY = 0.3;

/**
 * The video's sound (Ben, 08/12): its music, its sound cues (sfx.ts), or
 * both, rendered once so the preview and the MP4 carry the same track; and
 * its voice-over when it has one (lot 6), read from `voiceUrl`, with the
 * music lowered under it.
 */
export async function renderSoundtrack(storyboard: Storyboard, sampleRate = MUSIC_SAMPLE_RATE, voiceUrl?: string): Promise<AudioBuffer | null> {
  const cues = storyboard.sfx ? sfxCues(storyboard) : [];
  const music = await renderMusic(storyboard.music ?? "none", totalSeconds(storyboard), sampleRate, cues);
  if (!storyboard.voice || !voiceUrl || typeof OfflineAudioContext === "undefined") return music;
  const voice = await loadVoice(voiceUrl, sampleRate);
  if (!voice) return music;
  const seconds = totalSeconds(storyboard);
  const ctx = new OfflineAudioContext(2, Math.ceil(seconds * sampleRate), sampleRate);
  if (music) {
    const m = ctx.createBufferSource();
    m.buffer = music;
    const g = ctx.createGain();
    g.gain.value = MUSIC_UNDER_VOICE;
    m.connect(g).connect(ctx.destination);
    m.start(0);
  }
  const v = ctx.createBufferSource();
  v.buffer = voice;
  // A voice longer than the video is sped up a little (at most 15 %) rather than cut.
  v.playbackRate.value = Math.min(1.15, Math.max(1, voice.duration / Math.max(1, seconds - VOICE_DELAY)));
  v.connect(ctx.destination);
  v.start(VOICE_DELAY);
  return ctx.startRendering();
}

async function loadVoice(url: string, sampleRate: number): Promise<AudioBuffer | null> {
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const data = await response.arrayBuffer();
    return await new OfflineAudioContext(1, sampleRate, sampleRate).decodeAudioData(data);
  } catch {
    return null;
  }
}

/** A key for caching a rendered soundtrack: the same music, length, cues and voice give the same sound. */
export function soundtrackKey(storyboard: Storyboard): string {
  const cues = storyboard.sfx ? sfxCues(storyboard).map((c) => `${c.kind}${c.step}@${c.at.toFixed(2)}`).join(",") : "";
  return `${storyboard.music ?? "none"}:${totalSeconds(storyboard)}:${cues}:${storyboard.voice?.pathname ?? ""}`;
}
