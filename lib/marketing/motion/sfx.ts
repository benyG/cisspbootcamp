import type { Storyboard } from "./storyboard";
import { type Transition, stagedStyle } from "./style";
import { draftTiming, paceFor } from "./timeline";

/**
 * Sound cues for an animation (Ben, 08/12): a soft whoosh on each change of
 * scene, a tick when an item lands, a pop for a message or a button, a drop
 * when a risk falls in its cell, a chime when the answer is revealed. Their
 * times come from the same timings as the drawing (draw.ts), so each sound
 * falls on the frame its event appears. Pure, tested; music.ts plays them
 * under the music, royalty-free like it.
 */

export type CueKind = "whoosh" | "swipe" | "shimmer" | "tick" | "pop" | "drop" | "chime";
/** at: seconds from the start of the video; step: rank in a series (a rising pitch). */
export type Cue = { at: number; kind: CueKind; step: number };

/** Two cues closer than this are merged (the ear hears a click, not two). */
const MIN_GAP = 0.09;

/** A hard cut is silent: the cut itself is the effect. */
const transitionCue = (t: Transition | undefined): CueKind | null => (t === "cut" ? null : t === "flash" ? "shimmer" : t === "wipe" || t === "slices" || t === "whip" || t === "rewind" ? "swipe" : "whoosh");

export function sfxCues(storyboard: Storyboard): Cue[] {
  const style = stagedStyle(storyboard);
  const cues: Cue[] = [];
  let start = 0;
  storyboard.scenes.forEach((scene, index) => {
    const d = scene.seconds;
    // A plan staged in silence keeps it: no cue at all over it (Ben, 10/12).
    const silent = Boolean(scene.audio?.silence);
    const add = (local: number, kind: CueKind | null, step = 0) => {
      if (kind && !silent && local >= 0 && local < d - 0.15) cues.push({ at: start + local, kind, step });
    };
    if (index > 0) add(0, transitionCue(style.scenes[index]?.transition));
    const variant = style.scenes[index]?.variant ?? 0;
    switch (scene.type) {
      case "figure":
        add(1.1, "chime");
        break;
      case "list":
        scene.items.forEach((_, i) => add(0.45 + i * 0.32, "tick", i));
        break;
      case "product":
        scene.rows.forEach((_, i) => add(0.75 + i * 0.25, "tick", i));
        add(0.85 + scene.rows.length * 0.25, "pop");
        break;
      case "steps": {
        const n = scene.items.length;
        scene.items.forEach((_, i) => add(variant === 2 ? 0.45 + i * 0.4 : i === 0 ? 0.35 : 0.4 + (0.45 * n * (i - 1)) / Math.max(n - 1, 1), "tick", i));
        break;
      }
      case "messages":
        scene.items.forEach((_, i) => add(0.5 + i * 0.7, "pop", i));
        break;
      case "beforeafter":
        add(Math.min(d * 0.5, 1.6), "swipe");
        break;
      case "riskmatrix": {
        const worst = scene.cells.reduce((best, c, i) => (c.likelihood * c.impact > scene.cells[best]!.likelihood * scene.cells[best]!.impact ? i : best), 0);
        scene.cells.forEach((_, i) => add(1.2 + i * 0.35, "drop", i));
        add(1.2 + worst * 0.35 + 0.5, "chime");
        break;
      }
      case "chart":
        add(0.45 + Math.min(2, Math.max(0.8, d - 1.8)), "chime");
        break;
      case "compare": {
        const pairs = Math.max(scene.items.length, scene.rows.length);
        const step = paceFor(d, pairs + 1, 0.4);
        for (let i = 0; i < pairs; i++) add(0.6 + i * step, "tick", i);
        break;
      }
      case "timeline": {
        const step = paceFor(d, scene.items.length, 0.5);
        scene.items.forEach((_, i) => add(0.45 + i * step, "tick", i));
        break;
      }
      case "decision": {
        const n = scene.items.length;
        const step = paceFor(d, n + 1, 0.6);
        scene.items.forEach((_, i) => add(0.8 + i * step, "tick", i));
        add(0.7 + n * step, "chime");
        break;
      }
      case "domains":
        add(1.3, "chime");
        break;
      case "flow": {
        const n = scene.items.length;
        const legs = variant === 1 ? n : n - 1;
        const span = Math.max(1, d - 2);
        for (let k = 1; k <= legs; k++) add(0.6 + (k / legs) * span, "tick", k);
        break;
      }
      case "dashboard": {
        const step = paceFor(d, scene.items.length, 0.7);
        scene.items.forEach((_, i) => add(0.9 + i * step + step * 0.6, "tick", i));
        break;
      }
      case "inbox": {
        const step = paceFor(d, scene.items.length, 0.9);
        scene.items.forEach((_, i) => add(0.9 + i * step, "swipe", i));
        break;
      }
      case "draft":
        add(draftTiming(scene.text.length, d).badgeAt, "pop");
        break;
      case "cta":
        add(0.45, "pop");
        break;
    }
    start += d;
  });
  cues.sort((a, b) => a.at - b.at);
  return cues.filter((c, i, all) => i === 0 || c.at - all[i - 1]!.at >= MIN_GAP);
}
