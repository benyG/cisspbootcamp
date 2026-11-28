/**
 * Royalty-free music for the animations (Ben, 28/11), composed by this code:
 * no recording, no licence to check, and always exactly the length of the
 * video. Three moods, each a short chord loop played by synthesised
 * instruments (pad, arpeggio, bass, light percussion), rendered offline in
 * the browser so the preview and the MP4 carry the same sound.
 */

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

/** Envelope gain at time t of the whole track: fade in, optional rise, fade out. */
export function masterGain(t: number, seconds: number, rise: boolean): number {
  const fadeIn = Math.min(1, t / 0.6);
  const fadeOut = Math.min(1, Math.max(0, (seconds - t) / 1.5));
  const build = rise ? 0.7 + 0.3 * Math.min(1, t / Math.max(seconds - 2, 1)) : 1;
  return MASTER * fadeIn * fadeOut * build;
}

/** Renders the music in the browser (OfflineAudioContext), stereo, exactly `seconds` long. */
export async function renderMusic(key: MusicKey, seconds: number, sampleRate = MUSIC_SAMPLE_RATE): Promise<AudioBuffer | null> {
  if (key === "none" || typeof OfflineAudioContext === "undefined") return null;
  const m = MOODS[key];
  const length = Math.ceil(seconds * sampleRate);
  const ctx = new OfflineAudioContext(2, length, sampleRate);

  const master = ctx.createGain();
  master.gain.setValueAtTime(0, 0);
  for (let t = 0; t <= seconds; t += 0.25) master.gain.linearRampToValueAtTime(masterGain(t, seconds, m.rise), t);
  // A short stereo echo gives the synth some air.
  const delay = ctx.createDelay(1);
  delay.delayTime.value = (60 / m.bpm) * 0.75;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.25;
  const wet = ctx.createGain();
  wet.gain.value = 0.18;
  delay.connect(feedback).connect(delay);
  delay.connect(wet).connect(master);
  master.connect(ctx.destination);

  const noise = ctx.createBuffer(1, Math.ceil(0.1 * sampleRate), sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  for (const n of score(key, seconds)) {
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
  return ctx.startRendering();
}
