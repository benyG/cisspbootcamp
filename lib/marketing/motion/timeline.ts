/**
 * Time in the animation (Ben, 28/11): which scene is on screen at a given
 * second, how far into it, and the easing every template shares. Pure, so
 * the preview and the MP4 export draw exactly the same frame for a time.
 */

/** Seconds a scene takes to come in, and to go out. */
export const ENTER_SECONDS = 0.6;
export const EXIT_SECONDS = 0.35;

export type SceneClock = {
  /** Index of the scene on screen. */
  index: number;
  /** Seconds since the scene started. */
  local: number;
  /** Seconds the scene lasts. */
  duration: number;
  /** 0 → 1 while the scene comes in. */
  enter: number;
  /** 1 → 0 while the scene goes out (stays 1 on the last scene). */
  exit: number;
  /** 0 → 1 over the whole animation. */
  progress: number;
};

export function sceneAt(durations: number[], t: number): SceneClock {
  const total = durations.reduce((a, b) => a + b, 0);
  const time = Math.min(Math.max(t, 0), Math.max(total - 1e-6, 0));
  let start = 0;
  for (let index = 0; index < durations.length; index++) {
    const duration = durations[index]!;
    if (time < start + duration || index === durations.length - 1) {
      const local = time - start;
      const last = index === durations.length - 1;
      return {
        index,
        local,
        duration,
        enter: clamp01(local / ENTER_SECONDS),
        exit: last ? 1 : clamp01((duration - local) / EXIT_SECONDS),
        progress: total > 0 ? clamp01(time / total) : 0,
      };
    }
    start += duration;
  }
  return { index: 0, local: 0, duration: 0, enter: 0, exit: 1, progress: 0 };
}

export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

/** Ease out (cubic): fast start, soft landing. */
export const easeOut = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);

/** Progress of an element that starts `delay` seconds into the scene and takes `length` seconds. */
export function stagger(local: number, delay: number, length = ENTER_SECONDS): number {
  return easeOut((local - delay) / length);
}

/**
 * The draft scene's clock (Ben, 10/12): the reply types itself in, then the
 * status badge lands. Shared by the drawing and the sound cue. Pure.
 */
export function draftTiming(chars: number, duration: number): { typeFrom: number; typeTo: number; badgeAt: number } {
  const typeFrom = 0.55;
  const typeTo = Math.min(typeFrom + Math.max(0.8, chars * 0.03), Math.max(typeFrom + 0.6, duration - 1.4));
  return { typeFrom, typeTo, badgeAt: Math.min(typeTo + 0.25, Math.max(0, duration - 0.9)) };
}

/** Number of frames for a total length. */
export const frameCount = (totalSeconds: number, fps: number) => Math.max(1, Math.round(totalSeconds * fps));

/**
 * A figure counting up: "15 jours" shows 0 → 15 then " jours"; "100 %" too.
 * A value without a leading number (or with a decimal comma) is shown as is.
 */
export function countUp(value: string, x: number): string {
  const match = /^(\d{1,6})(\D.*)?$/.exec(value.trim());
  if (!match || /^[.,]\d/.test(match[2] ?? "")) return value;
  const target = Number(match[1]);
  const shown = Math.round(target * easeOut(x));
  return `${shown}${match[2] ?? ""}`;
}

/**
 * Greedy line breaking with a measuring function (the canvas's in the
 * browser, a fake in tests). Words keep their order; a word wider than the
 * line stays alone on its line.
 */
export function wrapWords<W extends { text: string }>(words: W[], maxWidth: number, measure: (s: string) => number, gap: number): W[][] {
  const lines: W[][] = [];
  let line: W[] = [];
  let width = 0;
  for (const word of words) {
    const w = measure(word.text);
    if (line.length && width + gap + w > maxWidth) {
      lines.push(line);
      line = [];
      width = 0;
    }
    width += (line.length ? gap : 0) + w;
    line.push(word);
  }
  if (line.length) lines.push(line);
  return lines;
}

/**
 * How fast the parts of a scene arrive (items, steps, rows), so that all is
 * in place before the scene's last second. Shared by the drawing and the
 * sound cues (sfx.ts), so a tick falls on the frame its item appears.
 */
export const paceFor = (duration: number, parts: number, start = 0.5) => Math.max(0.18, Math.min(0.55, (duration - start - 1.2) / Math.max(parts, 1)));
