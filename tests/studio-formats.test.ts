import { describe, expect, it } from "vitest";

import { drawCarouselPage, drawFrame, type MotionKit } from "@/lib/marketing/motion/draw";
import { FORMAT_RULES } from "@/lib/marketing/motion/formats";
import { MOTION_FORMATS, type MotionFormat, type Storyboard, storyboardSchema } from "@/lib/marketing/motion/storyboard";
import { captionAt, captionChunks } from "@/lib/marketing/motion/voice";

/**
 * Rapport studio vidéo, piste 5 : formats per platform (one settings file,
 * 16:9 for YouTube) and captions burned in, timed on the voice.
 */
const kit: MotionKit = { signature: "CISSP Bootcamp", domain: "cisspbootcamp.online", dots: 0 };

/** A canvas that only records what is written, where, and at which size. */
function fakeCtx() {
  const texts: Array<{ text: string; x: number; y: number; font: string }> = [];
  const state: Record<string, unknown> = { font: "10px sans-serif", globalAlpha: 1 };
  const px = () => Number(/(\d+(?:\.\d+)?)px/.exec(String(state.font))?.[1] ?? 10);
  const ctx = new Proxy(state, {
    get(target, prop) {
      if (prop === "measureText") return (t: string) => ({ width: String(t).length * px() * 0.55 });
      if (prop === "fillText") return (text: string, x: number, y: number) => texts.push({ text, x, y, font: String(state.font) });
      if (prop === "createLinearGradient" || prop === "createRadialGradient") return () => ({ addColorStop: () => undefined });
      if (prop === "getLineDash") return () => [];
      if (typeof prop === "string" && !(prop in target)) return () => undefined;
      return target[prop as string];
    },
    set(target, prop, value) {
      target[prop as string] = value;
      return true;
    },
  });
  return { ctx: ctx as unknown as CanvasRenderingContext2D, texts };
}

const VOICED: Storyboard = storyboardSchema.parse({
  seed: 9,
  subtitles: true,
  scenes: [
    { type: "hook", seconds: 4, text: "Tout est joint ?", keyword: "", audio: { line: "Elle croit avoir tout envoyé, comme chaque vendredi soir avant de partir.", silence: false } },
    { type: "statement", seconds: 2, text: "Rien n'est parti.", keyword: "", audio: { line: "", silence: true } },
    { type: "cta", seconds: 3, text: "Et chez vous ?", button: "Je teste", url: "x.test", audio: { line: "Faites le test.", silence: false } },
  ],
  voice: { pathname: "", seconds: 7, text: "x", lines: [{ pathname: "a", seconds: 3.5 }, null, { pathname: "c", seconds: 1 }] },
});

describe("formats", () => {
  it("know 16:9 and keep every platform's rules in one place", () => {
    expect(MOTION_FORMATS.landscape).toMatchObject({ width: 1920, height: 1080 });
    for (const f of Object.keys(MOTION_FORMATS) as MotionFormat[]) {
      expect(FORMAT_RULES[f].maxSeconds).toBeGreaterThan(0);
      expect(FORMAT_RULES[f].advice.length).toBeGreaterThan(20);
    }
    expect(FORMAT_RULES.vertical.subtitles).toBe(true);
    expect(FORMAT_RULES.landscape.subtitles).toBe(false);
  });

  it("size 16:9 on its shorter side: a headline reads as in a square", () => {
    const board = storyboardSchema.parse({ seed: 4, scenes: VOICED.scenes.map((s) => ({ ...s, audio: undefined })) });
    const font = (format: MotionFormat) => {
      const { width, height } = MOTION_FORMATS[format];
      const r = fakeCtx();
      drawCarouselPage(r.ctx, board, kit, width, height, 0);
      return r.texts.find((t) => t.text.startsWith("Tout"))?.font;
    };
    expect(font("landscape")).toBeDefined();
    expect(font("landscape")).toBe(font("square"));
  });
});

describe("captions", () => {
  it("cut a line into short chunks, at punctuation when they can", () => {
    expect(captionChunks("Elle croit avoir tout envoyé, comme chaque vendredi soir avant de partir.")).toEqual(["Elle croit avoir tout envoyé,", "comme chaque vendredi soir avant de partir."]);
    expect(captionChunks("Faites le test.")).toEqual(["Faites le test."]);
  });

  it("follow the voice: the chunk being heard, nothing in a silence or without voice", () => {
    expect(captionAt(VOICED, 0.1)).toBeNull();
    expect(captionAt(VOICED, 0.5)).toBe("Elle croit avoir tout envoyé,");
    expect(captionAt(VOICED, 3.5)).toBe("comme chaque vendredi soir avant de partir.");
    expect(captionAt(VOICED, 5)).toBeNull();
    expect(captionAt(VOICED, 6.5)).toBe("Faites le test.");
    expect(captionAt({ ...VOICED, noVoice: true }, 0.5)).toBeNull();
    expect(captionAt({ ...VOICED, voice: undefined }, 0.5)).toBeNull();
  });

  it("are drawn inside the zone the platform leaves free, and only when asked", () => {
    const { width, height } = MOTION_FORMATS.vertical;
    const on = fakeCtx();
    drawFrame(on.ctx, VOICED, kit, width, height, 0.5);
    const caption = on.texts.find((t) => t.text === "Elle croit avoir tout envoyé,");
    expect(caption).toBeDefined();
    expect(caption!.y).toBeLessThanOrEqual(height * (1 - FORMAT_RULES.vertical.safe.bottom));
    const off = fakeCtx();
    drawFrame(off.ctx, { ...VOICED, subtitles: undefined }, kit, width, height, 0.5);
    expect(off.texts.some((t) => t.text === "Elle croit avoir tout envoyé,")).toBe(false);
  });

  it("draw in every format without error", () => {
    for (const f of Object.keys(MOTION_FORMATS) as MotionFormat[]) {
      const { width, height } = MOTION_FORMATS[f];
      const r = fakeCtx();
      for (let t = 0; t < 9; t += 0.5) drawFrame(r.ctx, VOICED, kit, width, height, t);
      expect(r.texts.length).toBeGreaterThan(0);
    }
  });
});
