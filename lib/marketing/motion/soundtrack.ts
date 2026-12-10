import { MUSIC_SAMPLE_RATE, renderMusic } from "./music";
import { sfxCues } from "./sfx";
import { type Storyboard, totalSeconds } from "./storyboard";
import { isStaged } from "./voice";

/** The voice-over sits over the music: the music drops to this level while it plays (lot 6). */
export const MUSIC_UNDER_VOICE = 0.35;
/** The voice starts just after the first frame. */
export const VOICE_DELAY = 0.3;
/** Over a plan staged in silence, the music drops to this level (Ben, 10/12). */
export const MUSIC_IN_SILENCE = 0.3;

/** The spans, in seconds, of the plans staged in silence. Pure, tested. */
export function silenceSpans(storyboard: Pick<Storyboard, "scenes">): Array<{ from: number; to: number }> {
  const spans: Array<{ from: number; to: number }> = [];
  let start = 0;
  for (const scene of storyboard.scenes) {
    if (scene.audio?.silence) {
      const last = spans[spans.length - 1];
      if (last && Math.abs(last.to - start) < 1e-6) last.to = start + scene.seconds;
      else spans.push({ from: start, to: start + scene.seconds });
    }
    start += scene.seconds;
  }
  return spans;
}

/**
 * The video's sound (Ben, 08/12): its music, its sound cues (sfx.ts), or
 * both, rendered once so the preview and the MP4 carry the same track; and
 * its voice-over when it has one (lot 6), read from `voiceUrl`, with the
 * music lowered under it.
 */
export async function renderSoundtrack(storyboard: Storyboard, sampleRate = MUSIC_SAMPLE_RATE, voiceUrl?: string): Promise<AudioBuffer | null> {
  const cues = storyboard.sfx ? sfxCues(storyboard) : [];
  const music = await renderMusic(storyboard.music ?? "none", totalSeconds(storyboard), sampleRate, cues);
  const spans = silenceSpans(storyboard);
  const wantsVoice = Boolean(storyboard.voice && voiceUrl);
  if ((!wantsVoice && (!music || !spans.length)) || typeof OfflineAudioContext === "undefined") return music;
  const voice = wantsVoice ? await loadVoice(voiceUrl!, sampleRate) : null;
  if (!voice && (!music || !spans.length)) return music;
  const seconds = totalSeconds(storyboard);
  const ctx = new OfflineAudioContext(2, Math.ceil(seconds * sampleRate), sampleRate);
  if (music) {
    const m = ctx.createBufferSource();
    m.buffer = music;
    const g = ctx.createGain();
    const level = voice ? MUSIC_UNDER_VOICE : 1;
    g.gain.setValueAtTime(level, 0);
    // The music bows out over the silent plans, and comes back after them.
    for (const span of spans) {
      g.gain.setValueAtTime(level, Math.max(0, span.from - 0.25));
      g.gain.linearRampToValueAtTime(MUSIC_IN_SILENCE * level, span.from);
      g.gain.setValueAtTime(MUSIC_IN_SILENCE * level, Math.max(span.from, span.to - 0.05));
      g.gain.linearRampToValueAtTime(level, span.to + 0.3);
    }
    m.connect(g).connect(ctx.destination);
    m.start(0);
  }
  if (!voice) return ctx.startRendering();
  const v = ctx.createBufferSource();
  v.buffer = voice;
  // A voice longer than the video is sped up a little (at most 15 %) rather than cut; a staged voice
  // keeps its pace, or its lines would drift off their plans.
  v.playbackRate.value = isStaged(storyboard) ? 1 : Math.min(1.15, Math.max(1, voice.duration / Math.max(1, seconds - VOICE_DELAY)));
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
  const silences = silenceSpans(storyboard).map((s) => `${s.from.toFixed(2)}-${s.to.toFixed(2)}`).join(",");
  return `${storyboard.music ?? "none"}:${totalSeconds(storyboard)}:${cues}:${storyboard.voice?.pathname ?? ""}:${silences}`;
}
