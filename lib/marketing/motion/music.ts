/**
 * Royalty-free music for the animations (Ben, 28/11), composed by this code:
 * no recording, no licence to check, and always exactly the length of the
 * video. Three moods, each a short chord loop played by synthesised
 * instruments (pad, arpeggio, bass, light percussion), rendered offline in
 * the browser so the preview and the MP4 carry the same sound.
 */

import type { Cue } from "./sfx";

export const MUSIC = {
  none: { label: "Sans musique" },
  calme: { label: "Calme (nappes douces)" },
  dynamique: { label: "Dynamique (rythmé)" },
  inspirant: { label: "Inspirant (piano, montée)" },
} as const;
export type MusicKey = keyof typeof MUSIC;
export const MUSIC_KEYS = Object.keys(MUSIC) as [MusicKey, ...MusicKey[]];

export const MUSIC_SAMPLE_RATE = 48_000;
/** Overall level: background music under silent text, never in front. */
const MASTER = 0.6;

type Mood = {
  bpm: number;
  /** Chord loop: MIDI notes, one chord per bar. */
  chords: number[][];
  pad: number;
  arp: number;
  bass: number;
  kick: "none" | "half" | "four";
  hat: boolean;
  /** Plucks sound like a piano (triangle, long decay) rather than a synth. */
  piano: boolean;
  /** Level rises over the video (a build-up to the call to action). */
  rise: boolean;
};

// A minor / C major family: Am – F – C – G and friends, calm and corporate.
const MOODS: Record<Exclude<MusicKey, "none">, Mood> = {
  calme: { bpm: 72, chords: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]], pad: 0.7, arp: 0.3, bass: 0.3, kick: "none", hat: false, piano: false, rise: false },
  dynamique: { bpm: 112, chords: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]], pad: 0.28, arp: 0.22, bass: 0.34, kick: "four", hat: true, piano: false, rise: false },
  inspirant: { bpm: 92, chords: [[48, 52, 55], [55, 59, 62], [57, 60, 64], [53, 57, 60]], pad: 0.34, arp: 0.3, bass: 0.24, kick: "half", hat: false, piano: true, rise: true },
};

const freq = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

/** Pure: the notes of a mood over a length, as [start, length, midi, voice]. Tested. */
export type Note = { at: number; dur: number; midi: number; voice: "pad" | "arp" | "bass" | "kick" | "hat" };

export function score(key: Exclude<MusicKey, "none">, seconds: number): Note[] {
  const m = MOODS[key];
  const beat = 60 / m.bpm;
  const bar = beat * 4;
  const notes: Note[] = [];
  for (let b = 0; b * bar < seconds; b++) {
    const chord = m.chords[b % m.chords.length]!;
    const start = b * bar;
    for (const n of chord) notes.push({ at: start, dur: bar * 1.05, midi: n, voice: "pad" });
    notes.push({ at: start, dur: bar * 0.95, midi: chord[0]! - 12, voice: "bass" });
    // Arpeggio in eighths over two octaves: root, third, fifth, octave.
    const pattern = [chord[0]! + 12, chord[1]! + 12, chord[2]! + 12, chord[0]! + 24];
    for (let i = 0; i < 8; i++) notes.push({ at: start + (i * beat) / 2, dur: beat * (m.piano ? 1.6 : 0.45), midi: pattern[i % 4]!, voice: "arp" });
    for (let k = 0; k < 4; k++) {
      if (m.kick === "four" || (m.kick === "half" && k % 2 === 0)) notes.push({ at: start + k * beat, dur: 0.3, midi: 0, voice: "kick" });
      if (m.hat) notes.push({ at: start + k * beat + beat / 2, dur: 0.06, midi: 0, voice: "hat" });
    }
  }
  return notes.filter((n) => n.at < seconds);
}

/** How much the music rises over the call to action (mission 2, piste 11). */
export const FINALE_LIFT = 0.2;

/** Envelope gain at time t of the whole track: fade in, optional rise, fade out, and the lift from the call to action on. */
export function masterGain(t: number, seconds: number, rise: boolean, finaleFrom: number | null = null): number {
  const fadeIn = Math.min(1, t / 0.6);
  const fadeOut = Math.min(1, Math.max(0, (seconds - t) / 1.5));
  const build = rise ? 0.7 + 0.3 * Math.min(1, t / Math.max(seconds - 2, 1)) : 1;
  const finale = finaleFrom !== null && t >= finaleFrom ? 1 + FINALE_LIFT * Math.min(1, (t - finaleFrom) / 1.5) : 1;
  return MASTER * fadeIn * fadeOut * build * finale;
}

/**
 * The music follows the story (mission 2, piste 11): a section per mood,
 * from the plan (or the chapter) where it changes, crossfaded.
 */
export type MusicSection = { from: number; to: number; key: MusicKey };
/** How long two moods overlap where the music changes. */
export const CROSSFADE = 1.2;

/** The sections of a storyboard: its music, then the mood a plan switches to (scene.music) until the next switch. Pure. */
export function musicSections(scenes: ReadonlyArray<{ seconds: number; music?: MusicKey }>, base: MusicKey): MusicSection[] {
  const out: MusicSection[] = [];
  let t = 0;
  let key = base;
  let from = 0;
  for (const sc of scenes) {
    if (sc.music && sc.music !== key) {
      if (t > from) out.push({ from, to: t, key });
      key = sc.music;
      from = t;
    }
    t += sc.seconds;
  }
  if (t > from) out.push({ from, to: t, key });
  return out.filter((s) => s.key !== "none");
}

/** When the call to action starts (its last cta or outro plan): the music lifts from there. Pure. */
export function finaleStart(scenes: ReadonlyArray<{ seconds: number; type: string }>): number | null {
  let t = 0;
  let at: number | null = null;
  for (const sc of scenes) {
    if (sc.type === "cta" || sc.type === "outro") at = t;
    t += sc.seconds;
  }
  return at;
}

/** Renders the music in the browser (OfflineAudioContext), stereo, exactly `seconds` long, with the sound cues if any; one mood, or sections crossfaded. */
export async function renderMusic(key: MusicKey | MusicSection[], seconds: number, sampleRate = MUSIC_SAMPLE_RATE, cues: readonly Cue[] = [], opts: { finaleFrom?: number | null } = {}): Promise<AudioBuffer | null> {
  const sections = typeof key === "string" ? (key === "none" ? [] : [{ from: 0, to: seconds, key }]) : key.filter((s) => s.key !== "none");
  if ((!sections.length && !cues.length) || typeof OfflineAudioContext === "undefined") return null;
  const length = Math.ceil(seconds * sampleRate);
  const ctx = new OfflineAudioContext(2, length, sampleRate);
  const noise = ctx.createBuffer(1, Math.ceil(0.6 * sampleRate), sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  // Alone, the cues can be louder; under music they stay behind it.
  if (cues.length) playCues(ctx, noise, cues, seconds, !sections.length ? SFX_ALONE : SFX_LEVEL);
  if (!sections.length) return ctx.startRendering();
  const first = MOODS[sections[0]!.key as Exclude<MusicKey, "none">];
  const rise = sections.some((sec) => MOODS[sec.key as Exclude<MusicKey, "none">].rise);

  const master = ctx.createGain();
  master.gain.setValueAtTime(0, 0);
  for (let t = 0; t <= seconds; t += 0.25) master.gain.linearRampToValueAtTime(masterGain(t, seconds, rise, opts.finaleFrom ?? null), t);
  // A short stereo echo gives the synth some air.
  const delay = ctx.createDelay(1);
  delay.delayTime.value = (60 / first.bpm) * 0.75;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.25;
  const wet = ctx.createGain();
  wet.gain.value = 0.18;
  delay.connect(feedback).connect(delay);
  delay.connect(wet).connect(master);
  master.connect(ctx.destination);

  sections.forEach((sec, i) => {
    const half = CROSSFADE / 2;
    const start = i === 0 ? 0 : Math.max(0, sec.from - half);
    const stop = i === sections.length - 1 ? seconds : Math.min(seconds, sec.to + half);
    const bus = ctx.createGain();
    bus.gain.setValueAtTime(i === 0 ? 1 : 0, start);
    if (i > 0) bus.gain.linearRampToValueAtTime(1, Math.min(stop, sec.from + half));
    if (i < sections.length - 1) {
      bus.gain.setValueAtTime(1, Math.max(start, sec.to - half));
      bus.gain.linearRampToValueAtTime(0, stop);
    }
    bus.connect(master);
    playMood(ctx, sec.key as Exclude<MusicKey, "none">, start, stop, noise, bus, delay);
  });
  return ctx.startRendering();
}

/** One mood's notes between two times, into a bus (its arpeggio also into the echo). */
function playMood(ctx: OfflineAudioContext, key: Exclude<MusicKey, "none">, from: number, to: number, noise: AudioBuffer, out: AudioNode, delay: AudioNode) {
  const m = MOODS[key];
  const seconds = to;
  const master = out;
  for (const raw of score(key, to - from)) {
    const n = { ...raw, at: raw.at + from };
    const end = Math.min(n.at + n.dur, seconds);
    if (n.voice === "kick") {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.setValueAtTime(110, n.at);
      o.frequency.exponentialRampToValueAtTime(40, n.at + 0.18);
      g.gain.setValueAtTime(0.9, n.at);
      g.gain.exponentialRampToValueAtTime(0.001, n.at + 0.28);
      o.connect(g).connect(master);
      o.start(n.at);
      o.stop(n.at + 0.3);
      continue;
    }
    if (n.voice === "hat") {
      const s = ctx.createBufferSource();
      s.buffer = noise;
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 7000;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.12, n.at);
      g.gain.exponentialRampToValueAtTime(0.001, n.at + 0.05);
      s.connect(hp).connect(g).connect(master);
      s.start(n.at);
      s.stop(n.at + 0.06);
      continue;
    }
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    o.frequency.value = freq(n.midi);
    if (n.voice === "pad") {
      o.type = "sawtooth";
      o.detune.value = (n.midi % 2 ? 6 : -6);
      lp.frequency.value = 900;
      g.gain.setValueAtTime(0, n.at);
      g.gain.linearRampToValueAtTime(m.pad * 0.22, n.at + 0.8);
      g.gain.linearRampToValueAtTime(0, end);
    } else if (n.voice === "bass") {
      o.type = "triangle";
      lp.frequency.value = 400;
      g.gain.setValueAtTime(m.bass, n.at);
      g.gain.exponentialRampToValueAtTime(0.001, end);
    } else {
      o.type = m.piano ? "triangle" : "square";
      lp.frequency.value = m.piano ? 2600 : 1800;
      g.gain.setValueAtTime(m.arp * (m.piano ? 0.5 : 0.18), n.at);
      g.gain.exponentialRampToValueAtTime(0.001, end);
    }
    o.connect(lp).connect(g).connect(master);
    if (n.voice === "arp") g.connect(delay);
    o.start(n.at);
    o.stop(end + 0.05);
  }
}

/** Level of the sound cues: under the picture, never in front of the music. */
const SFX_LEVEL = 0.32;
/** Without music, the cues are the whole soundtrack. */
const SFX_ALONE = 1.6;

/** A pentatonic step above E5 for ticks in a series: each item lands a note higher. */
const TICK_MIDI = [76, 79, 81, 83, 86, 88];

/** Synthesised cues: filtered noise for the moves, short sines for the landings, two bells for a reveal. */
function playCues(ctx: OfflineAudioContext, noise: AudioBuffer, cues: readonly Cue[], seconds: number, level: number) {
  const bus = ctx.createGain();
  bus.gain.value = level;
  bus.connect(ctx.destination);
  const pan = (x: number) => {
    const p = ctx.createStereoPanner();
    p.pan.value = x;
    p.connect(bus);
    return p;
  };
  const tone = (at: number, from: number, to: number, dur: number, level: number, type: OscillatorType, out: AudioNode) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(from, at);
    if (to !== from) o.frequency.exponentialRampToValueAtTime(to, at + dur * 0.8);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(level, at + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g).connect(out);
    o.start(at);
    o.stop(at + dur + 0.02);
  };
  const air = (at: number, dur: number, from: number, to: number, level: number, out: AudioNode, type: BiquadFilterType = "bandpass") => {
    const s = ctx.createBufferSource();
    s.buffer = noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = 0.9;
    f.frequency.setValueAtTime(from, at);
    f.frequency.exponentialRampToValueAtTime(to, at + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(level, at + dur * 0.45);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    s.connect(f).connect(g).connect(out);
    s.start(at);
    s.stop(at + dur + 0.02);
  };
  cues.forEach((c, i) => {
    const at = Math.max(0.01, c.at);
    if (at > seconds - 0.05) return;
    const side = pan(i % 2 ? 0.25 : -0.25);
    switch (c.kind) {
      case "whoosh":
        air(Math.max(0.01, at - 0.18), 0.42, 350, 2800, 0.5, side);
        break;
      case "swipe":
        air(Math.max(0.01, at - 0.06), 0.22, 1200, 5200, 0.35, side);
        break;
      case "shimmer":
        air(at, 0.45, 5000, 9000, 0.22, side, "highpass");
        tone(at, 1760, 1760, 0.5, 0.08, "sine", side);
        break;
      case "tick":
        tone(at, freq(TICK_MIDI[c.step % TICK_MIDI.length]!), freq(TICK_MIDI[c.step % TICK_MIDI.length]!), 0.07, 0.35, "sine", side);
        break;
      case "pop":
        tone(at, 520, 880, 0.09, 0.4, "sine", side);
        break;
      case "drop":
        tone(at, 620, 190, 0.16, 0.45, "triangle", side);
        break;
      case "chime":
        tone(at, freq(88), freq(88), 0.9, 0.22, "sine", bus);
        tone(at + 0.07, freq(95), freq(95), 0.8, 0.16, "sine", bus);
        break;
    }
  });
}
