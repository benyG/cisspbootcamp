import { describe, expect, it, vi } from "vitest";

import { builtinBrandKit } from "@/lib/brand-kit/builtin";
import { drawFrame } from "@/lib/marketing/motion/draw";
import { dryRun } from "@/lib/marketing/motion/free-code-server";
import { FREE_CODE_MAX, compileFree, freeCodeProblems, freeFailure, runFree, whenSaid, wordTimes } from "@/lib/marketing/motion/free-scene";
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
    expect(freeCodeProblems("for (;;) x++;")).toContain("Une boucle doit avoir des accolades.");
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
    expect(dryRun("let i = 0; for (;;) { i++; }", plan)).toContain("Boucle trop longue.");
    expect(dryRun("let i = 0; while (i >= 0) { i++; }", plan)).toMatch(/Boucle trop longue|timed out|Script execution/i);
  });

  it("falls back on its template when it throws, and when it is slow twice", () => {
    const r = recordingCtx(1080, 1920);
    const api = { ctx: r.ctx as unknown as CanvasRenderingContext2D, w: 1080, h: 1920, u: 1, t: 1, duration: 4, p: 0.25, palette: { background: "#000000", surface: "#111111", text: "#ffffff", muted: "#999999", accent: "#00ff00", accentAlt: "#00aa00" }, fonts: { display: "Inter", text: "Inter", mono: "Inter" }, footage: () => false, logo: () => 0, text: "x", keyword: "", words: [], at: () => 0, ease: (x: number) => x, clamp: (x: number) => x };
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

/**
 * Acceptance review of 16/12: the code Claude writes runs in Ben's browser,
 * so every known way around a word list is closed: computed properties,
 * destructuring, regular expressions and escapes that hide code from the
 * scanner, globals not on any list, endless loops.
 */
describe("the guard of a free plan's code", () => {
  const api = () => {
    const { ctx } = recordingCtx(1080, 1920);
    return { ctx: ctx as unknown as CanvasRenderingContext2D, w: 1080, h: 1920, u: 1, t: 1, duration: 4, p: 0.25, palette: { background: "#000", surface: "#111", text: "#fff", muted: "#999", accent: "#0f0", accentAlt: "#0a0" }, fonts: { display: "Inter Tight", text: "Inter", mono: "Inter" }, footage: () => false, logo: () => 0, text: "Un serveur", keyword: "serveur", words: [], at: () => 0.5, ease: (x: number) => x, clamp: (x: number) => x };
  };
  const refused = (code: string) => expect(freeCodeProblems(code).length, code).toBeGreaterThan(0);

  it("refuses the doors out of the canvas, by name, by destructuring, by quoted key", () => {
    refused("api.ctx.canvas.ownerDocument.cookie");
    refused("const { canvas } = api.ctx;");
    refused("const { constructor: F } = api.at;");
    refused('const { "constructor": F } = api.at;');
    refused('const { ["con" + "structor"]: F } = api.at;');
    refused("this.x = 1;");
    refused("api.__proto__;");
  });

  it("refuses what would hide code from its scanner", () => {
    refused('const a = /"/; fetch("x"); const b = /"/;');
    refused('if (api.t) /"/.test("x");');
    refused("\\u0066etch('x');");
    refused("const a = 1 <!-- fetch('x')");
    refused("for (;;) api.t++;");
    refused("{ } [0];");
  });

  it("stops at run time what no list names: a computed key that is not a number, a global of the page", () => {
    const probe = vi.fn();
    (globalThis as Record<string, unknown>).studioProbe = probe;
    try {
      expect(freeCodeProblems('const F = api.at["constr" + "uctor"]; F("return 1")();')).toEqual([]);
      expect(runFree('const F = api.at["constr" + "uctor"]; F("return 1")();', api())).toBe(false);
      expect(runFree("const x = `${api.ctx[\"can\" + \"vas\"]}`;", api())).toBe(false);
      expect(runFree("studioProbe();", api())).toBe(false);
      expect(probe).not.toHaveBeenCalled();
      expect(runFree("const pts = [1, 2, 3]; let s = 0; for (let i = 0; i < pts.length; i++) { s += pts[i]; } api.ctx.fillRect(0, 0, s, s);", api())).toBe(true);
    } finally {
      delete (globalThis as Record<string, unknown>).studioProbe;
    }
  });

  it("stops an endless loop at once, in the page and in the dry run", () => {
    const started = Date.now();
    expect(runFree("while (true) { api.t += 0; }", api())).toBe(false);
    expect(runFree("let i = 0; do { i++; } while (i >= 0);", api())).toBe(false);
    expect(Date.now() - started).toBeLessThan(2000);
    expect(dryRun("while (true) { api.t += 0; }", { seconds: 4, text: "x", keyword: "", words: [] })).toContain("Boucle trop longue");
    expect(dryRun('const F = api.at["constr" + "uctor"]; F("return process")();', { seconds: 4, text: "x", keyword: "", words: [] })).toContain("non numérique");
  });

  it("keeps the code Claude writes: templates, do…while, arrays, ternaries", () => {
    const code = `${GOOD}\nlet i = 0; do { i++; } while (i < 3);\nconst xs = [0.2, 0.5].map((x) => x * api.w); api.ctx.fillRect(xs[0], xs[1] / 2, api.t > 1 ? 10 : 20, 10);`;
    expect(freeCodeProblems(code)).toEqual([]);
    expect(runFree(code, api())).toBe(true);
    expect(compileFree(code)).not.toBeNull();
  });
});

describe("a plan that draws its whole frame (Ben, 24/12)", () => {
  const kit = motionKitFromBrand(builtinBrandKit("cert"), { domain: "x.test/new", dots: 15 });
  const DRAW = `api.ctx.fillStyle = "#010203"; api.ctx.fillRect(0, 0, api.w, api.h); api.footage(100, 200, 800, 450, { radius: 20 });`;
  const board = (full: boolean) =>
    storyboardSchema.parse({ seed: 7, scenes: [{ type: "hook", seconds: 3, text: "Hook", keyword: "" }, { type: "free", seconds: 4, text: "Words", keyword: "", clip: 9, full, code: DRAW }, { type: "cta", seconds: 3, text: "Start", button: "Go", url: "x.test", code: `api.ctx.fillText(api.text + " free", 10, 10);` }] });
  const log = (full: boolean, t: number) => {
    const r = recordingCtx(1080, 1350);
    drawFrame(r.ctx as never, board(full), kit, 1080, 1350, t, () => ({ source: { id: "clip" } as never, width: 1366, height: 768 }));
    return JSON.stringify(r.log);
  };

  it("places the filmed plan itself, with the logo line and the bare address, no signature", () => {
    const own = log(true, 5);
    expect(own).toContain("#010203");
    expect(own.match(/"drawImage"/g)).toHaveLength(1);
    expect(own).toContain('"x.test"');
    expect(own).not.toContain(kit.signature);
    // Without full, the clip also sits behind the plan, under the brand veil, and the signature stays.
    const usual = log(false, 5);
    expect(usual.match(/"drawImage"/g)).toHaveLength(2);
    expect(usual).toContain(kit.signature);
  });

  it("draws a coded closing plan, and keeps its template without code", () => {
    expect(log(true, 9)).toContain("Start free");
    const plain = storyboardSchema.parse({ scenes: board(true).scenes.map((s) => (s.type === "cta" ? { ...s, code: undefined } : s)) });
    const r = recordingCtx(1080, 1350);
    drawFrame(r.ctx as never, plain, kit, 1080, 1350, 9);
    expect(JSON.stringify(r.log)).toContain("Go");
  });

  it("says why a drawing was given up, for the render to report", () => {
    const r = recordingCtx(1080, 1350);
    const bad = "api.nothing.there();";
    const code = storyboardSchema.parse({ scenes: board(true).scenes.map((s) => (s.type === "free" ? { ...s, code: bad } : s)) });
    drawFrame(r.ctx as never, code, kit, 1080, 1350, 5);
    expect(freeFailure(bad)).toBeTruthy();
    expect(freeFailure(DRAW)).toBeNull();
  });
});
