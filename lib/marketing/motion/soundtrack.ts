import { MUSIC_SAMPLE_RATE, finaleStart, musicSections, renderMusic } from "./music";
import { sfxCues } from "./sfx";
import { type Storyboard, totalSeconds } from "./storyboard";
import { isStaged, lineStarts, planVoiceUrl } from "./voice";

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
  // The music follows the story (piste 11): its moods plan by plan, lifted from the call to action on.
  const music = await renderMusic(musicSections(storyboard.scenes, storyboard.music ?? "none"), totalSeconds(storyboard), sampleRate, cues, { finaleFrom: finaleStart(storyboard.scenes) });
  const spans = silenceSpans(storyboard);
  const wantsVoice = Boolean(storyboard.voice && voiceUrl);
  if (storyboard.voice?.lines && voiceUrl && typeof OfflineAudioContext !== "undefined") return mixLines(storyboard, storyboard.voice.lines, music, sampleRate, voiceUrl);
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

/**
 * A voice read plan by plan (rapport studio vidéo, piste 2): each line
 * starts with its plan (lineStarts), and the music lowers only while a line
 * is heard, so it breathes between them and over the silent plans.
 */
async function mixLines(storyboard: Storyboard, lines: NonNullable<NonNullable<Storyboard["voice"]>["lines"]>, music: AudioBuffer | null, sampleRate: number, voiceUrl: string): Promise<AudioBuffer | null> {
  const buffers = await Promise.all(lines.map((l, i) => (l ? loadVoice(planVoiceUrl(voiceUrl, i, l.pathname), sampleRate) : Promise.resolve(null))));
  const durations = buffers.map((b, i) => (b ? b.duration : lines[i] ? 0 : null));
  const starts = lineStarts(storyboard, durations);
  const heard = starts.flatMap((start, i) => (start !== null && buffers[i] ? [{ from: start, to: start + buffers[i]!.duration }] : []));
  if (!heard.length) return music;
  const seconds = totalSeconds(storyboard);
  const ctx = new OfflineAudioContext(2, Math.ceil(seconds * sampleRate), sampleRate);
  if (music) {
    const m = ctx.createBufferSource();
    m.buffer = music;
    const g = ctx.createGain();
    const points = musicEnvelope(heard, silenceSpans(storyboard));
    g.gain.setValueAtTime(points[0]?.level ?? 1, 0);
    for (const p of points.slice(1)) g.gain.linearRampToValueAtTime(p.level, p.at);
    m.connect(g).connect(ctx.destination);
    m.start(0);
  }
  buffers.forEach((b, i) => {
    const start = starts[i];
    if (!b || start === null || start === undefined) return;
    const v = ctx.createBufferSource();
    v.buffer = b;
    v.connect(ctx.destination);
    v.start(start);
  });
  return ctx.startRendering();
}

/** How fast the music moves from one level to the next, in seconds. */
const RAMP = 0.3;

/**
 * The music's level over time, as points to ramp between: under the voice
 * while a line is heard (short pauses included), low over a plan staged in
 * silence, full in the real silences between lines, where it breathes.
 * Sorted, so the audio graph accepts it. Pure, tested.
 */
/** A pause between two lines shorter than this keeps the music under the voice: it breathes in the real silences only (piste 11). */
export const BREATH_MIN = 0.8;

/** The heard spans, with the pauses too short to breathe in joined. Pure. */
export function breathe(heard: Array<{ from: number; to: number }>): Array<{ from: number; to: number }> {
  const out: Array<{ from: number; to: number }> = [];
  for (const h of [...heard].sort((a, b) => a.from - b.from)) {
    const last = out[out.length - 1];
    if (last && h.from - last.to < BREATH_MIN) last.to = Math.max(last.to, h.to);
    else out.push({ ...h });
  }
  return out;
}

export function musicEnvelope(rawHeard: Array<{ from: number; to: number }>, silences: Array<{ from: number; to: number }>): Array<{ at: number; level: number }> {
  const heard = breathe(rawHeard);
  const level = (t: number) => (heard.some((h) => t >= h.from && t < h.to) ? MUSIC_UNDER_VOICE : silences.some((s) => t >= s.from && t < s.to) ? MUSIC_IN_SILENCE : 1);
  const edges = [...new Set([...heard, ...silences].flatMap((x) => [x.from, x.to]))].sort((a, b) => a - b);
  const points: Array<{ at: number; level: number }> = [{ at: 0, level: level(0) }];
  for (const e of edges) {
    const before = level(Math.max(0, e - 1e-6));
    const after = level(e);
    if (before === after) continue;
    // Holds its level until just before the edge, then ramps to the next one.
    const hold = Math.max(points[points.length - 1]!.at, e - RAMP);
    if (hold > points[points.length - 1]!.at) points.push({ at: hold, level: before });
    points.push({ at: Math.max(hold, e), level: after });
  }
  return points;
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
  const voice = storyboard.voice?.lines ? storyboard.voice.lines.map((l) => l?.pathname ?? "-").join(",") : (storyboard.voice?.pathname ?? "");
  // Plan lengths too: a line-by-line voice is placed on its plans.
  const plans = storyboard.voice?.lines ? storyboard.scenes.map((s) => s.seconds).join(",") : "";
  return `${storyboard.music ?? "none"}:${totalSeconds(storyboard)}:${cues}:${voice}:${silences}:${plans}`;
}
