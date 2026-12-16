import { describe, expect, it, vi } from "vitest";

import { builtinBrandKit } from "@/lib/brand-kit/builtin";
import { drawFrame } from "@/lib/marketing/motion/draw";
import { dryRun } from "@/lib/marketing/motion/free-code-server";
import { FREE_CODE_MAX, compileFree, freeCodeProblems, runFree, whenSaid, wordTimes } from "@/lib/marketing/motion/free-scene";
import { motionKitFromBrand } from "@/lib/marketing/motion/kit";
import { normalizeScene, storyboardSchema } from "@/lib/marketing/motion/storyboard";

import { recordingCtx } from "./helpers/recording-ctx";

/**
 * Scenes invented by the AI (mission 2, piste 12): Claude codes the drawing
 * of a plan, in a narrow frame; each element appears when the voice names
 * it; refused, failing or slow code sends the plan back to a template.
 */
const GOOD = `const { ctx, w, h, u, palette, fonts } = api;
ctx.fillStyle = palette.background; ctx.fillRect(0, 0, w, h);
const a = api.clamp((api.t - api.at("serveur", 0.5)) / 0.4);
ctx.globalAlpha = api.ease(a);
ctx.fillStyle = palette.accent; ctx.fillRect(w * 0.2, h * 0.4, w * 0.6 * a, 40 * u);
ctx.font = \`700 \${56 * u}px "\${fonts.display}"\`; ctx.fillStyle = palette.text; ctx.fillText(api.text, 80 * u, h * 0.3);`;

describe("the code of a free plan", () => {
  it("never names anything outside the canvas; comments do not count", () => {
    expect(freeCodeProblems(GOOD)).toEqual([]);
    expect(freeCodeProblems("// fetch the data later\nconst x = 1;")).toEqual([]);
    expect(freeCodeProblems('api.ctx.textBaseline = "top"; const s = `${api.text} : self-check`;')).toEqual([]);
    expect(freeCodeProblems("const s = `${window.name}`;").length).toBeGreaterThan(0);
    for (const bad of ["fetch('https://x.test')", "window.alert(1)", "document.title", "eval('1')", "new Function('x')", "setTimeout(f, 1)", "api.constructor.constructor('return this')()", "x.__proto__", "globalThis.y", "import('x')"]) expect(freeCodeProblems(bad).length, bad).toBeGreaterThan(0);
    expect(freeCodeProblems("while (true) {}")).toContain("Boucle sans fin.");
    expect(freeCodeProblems("x".repeat(FREE_CODE_MAX + 1)).length).toBeGreaterThan(0);
    expect(compileFree("fetch('x')")).toBeNull();
  });

  it("knows when each word is said, by its share of the line", () => {
    const words = wordTimes("Le serveur répond, puis tout tombe", 3, 0.3);
    expect(words[0]).toEqual({ word: "Le", at: 0.3 });
    expect(words.map((w) => w.at)).toEqual([...words.map((w) => w.at)].sort((a, b) => a - b));
    expect(whenSaid(words, "Serveur")).toBe(words[1]!.at);
    expect(whenSaid(words, "absent", 9)).toBe(9);
    expect(wordTimes("", 3)).toEqual([]);
  });

  it("is run dry in an empty sandbox before use: an error or an endless loop is caught", () => {
    const plan = { seconds: 4, text: "Le serveur tombe", keyword: "tombe", words: wordTimes("Le serveur tombe", 3) };
    expect(dryRun(GOOD, plan)).toBeNull();
    expect(dryRun("api.ctx.fillRect(0, 0, api.w, api.h); undefinedThing.call();", plan)).toMatch(/undefinedThing/);
    expect(dryRun("let i = 0; for (;;) { i++; }", plan)).toBe("Boucle sans fin.");
    expect(dryRun("let i = 0; while (i >= 0) { i++; }", plan)).toMatch(/timed out|Script execution/i);
  });

  it("falls back on its template when it throws, and when it is slow twice", () => {
    const r = recordingCtx(1080, 1920);
    const api = { ctx: r.ctx as unknown as CanvasRenderingContext2D, w: 1080, h: 1920, u: 1, t: 1, duration: 4, p: 0.25, palette: { background: "#000000", surface: "#111111", text: "#ffffff", muted: "#999999", accent: "#00ff00", accentAlt: "#00aa00" }, fonts: { display: "Inter", text: "Inter" }, text: "x", keyword: "", words: [], at: () => 0, ease: (x: number) => x, clamp: (x: number) => x };
    expect(runFree(GOOD, api)).toBe(true);
    expect(runFree("throw new Error('boom')", api)).toBe(false);
    const slow = "api.ctx.fillRect(0, 0, 1, 1); /* slow */";
    let clock = 0;
    const now = () => (clock += 50);
    expect(runFree(slow, api, now)).toBe(true);
    expect(runFree(slow, api, now)).toBe(true);
    expect(runFree(slow, api, now)).toBe(false);
  });
});

describe("a free plan in a video", () => {
  const kit = motionKitFromBrand(builtinBrandKit("cert"), { domain: "x.test", dots: 15 });
  const board = (code: string) => storyboardSchema.parse({ seed: 7, scenes: [{ type: "hook", seconds: 3, text: "Une accroche", keyword: "" }, { type: "free", seconds: 4, text: "Le serveur tombe", keyword: "tombe", code, audio: { line: "Le serveur tombe", silence: false } }, { type: "cta", seconds: 3, text: "Go", button: "Go", url: "x.test" }] });
  const frame = (code: string) => {
    const r = recordingCtx(1080, 1920);
    drawFrame(r.ctx as never, board(code), kit, 1080, 1920, 4.5);
    return JSON.stringify(r.log);
  };

  it("is drawn by its code, and by the statement template without code or when its code fails", () => {
    const coded = frame(GOOD);
    const template = frame("");
    const failed = frame("throw new Error('x')");
    expect(coded).not.toBe(template);
    expect(template).toContain("serveur");
    // A failing code leaves its plan to the template: the same words are drawn.
    expect(failed).toContain("serveur");
    expect(failed.length).toBeGreaterThan(template.length - 10);
  });

  it("is what the writer asks for when no template shows the idea", () => {
    const raw = { type: "free", seconds: 5, text: "Trois couches de défense", keyword: "défense", value: "", label: "", title: "", items: [], caption: "", heading: "", rows: [], button: "", url: "", see: "Trois anneaux se ferment l'un après l'autre." };
    expect(normalizeScene(raw, "x.test")).toMatchObject({ type: "free", text: "Trois couches de défense", code: "", beat: { see: "Trois anneaux se ferment l'un après l'autre." } });
  });
});

vi.mock("@/lib/db", () => ({ prisma: {} }));
