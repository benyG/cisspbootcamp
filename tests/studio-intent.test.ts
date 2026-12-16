import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/ai/writer", () => ({ writeText: vi.fn() }));

import { parseTreatments } from "@/lib/marketing/motion/ai";
import { auditBrief } from "@/lib/marketing/motion/audit";
import { normalizeScene, storyboardSchema } from "@/lib/marketing/motion/storyboard";
import { CUT_TRANSITION, TONE_LOOK, planStyle, stagedStyle } from "@/lib/marketing/motion/style";

/**
 * Rapport studio vidéo, piste 3 : the writer says, for each moment, what
 * must be seen and why; the tone of the staging sets the pace, the
 * transitions and, failing the writer's, the music. The seed keeps the
 * surface (background, entrances, variants).
 */
const base = { type: "hook", seconds: 3, text: "Une accroche", keyword: "", value: "", label: "", title: "", items: [], caption: "", heading: "", rows: [], button: "", url: "" };
const scenes = [
  { type: "hook", seconds: 3, text: "Un", keyword: "" },
  { type: "statement", seconds: 3, text: "Deux", keyword: "" },
  { type: "statement", seconds: 3, text: "Trois", keyword: "" },
  { type: "statement", seconds: 3, text: "Quatre", keyword: "" },
  { type: "cta", seconds: 3, text: "Go", button: "Go", url: "x.test" },
] as Array<{ type: "hook" | "statement" | "cta"; seconds: number; text: string; keyword?: string; button?: string; url?: string }>;

describe("what must be seen", () => {
  it("is kept with the plan's staging, and shown to the audit", () => {
    const scene = normalizeScene({ ...base, see: "Le visage qui comprend qu'il manque la pièce jointe.", action: "Elle relit" }, "x.test")!;
    expect(scene.beat).toEqual({ action: "Elle relit", reveal: "", see: "Le visage qui comprend qu'il manque la pièce jointe." });
    const board = storyboardSchema.parse({ scenes: [scene, ...scenes.slice(1)] });
    expect(auditBrief(board)).toContain("ce qu'on doit voir : Le visage qui comprend");
  });

  it("leaves older storyboards as they were", () => {
    const old = { scenes: [{ ...scenes[0], beat: { action: "a", reveal: "b" } }, ...scenes.slice(1)] };
    expect(storyboardSchema.parse(old).scenes[0]!.beat).toEqual({ action: "a", reveal: "b" });
  });
});

describe("the tone drives the look", () => {
  it("keeps the seed's look for a video without tone", () => {
    const vs = stagedStyle({ seed: 41, scenes });
    const plain = planStyle(scenes.map((s) => s.type), 41);
    expect(vs.scenes.map((s) => s.transition)).toEqual(plain.scenes.map((s) => s.transition));
    expect(vs.pace).toBeUndefined();
    expect(vs.tempo).toBe(plain.tempo);
  });

  it("draws the transitions from the tone, slows or quickens the pace and the background", () => {
    for (const tone of ["sobre", "tendu", "drole", "chaleureux"] as const) {
      for (let seed = 1; seed < 30; seed++) {
        const vs = stagedStyle({ seed, concept: { tone }, scenes });
        for (const st of vs.scenes.slice(1)) expect(TONE_LOOK[tone].transitions, `${tone} ${seed}`).toContain(st.transition);
        expect(vs.pace).toBe(TONE_LOOK[tone].pace);
        expect(vs.tempo).toBeCloseTo(planStyle(scenes.map((s) => s.type), seed).tempo * TONE_LOOK[tone].motion);
      }
    }
  });

  it("still lets a cut reason or a transition set by hand decide", () => {
    const staged = scenes.map((s, i) => (i === 0 ? { ...s, beat: { action: "", reveal: "", cut: "rupture" as const } } : i === 2 ? { ...s, transition: "rewind" as const } : s));
    const vs = stagedStyle({ seed: 5, concept: { tone: "sobre" }, scenes: staged });
    expect(vs.scenes[1]!.transition).toBe(CUT_TRANSITION.rupture);
    expect(vs.scenes[2]!.transition).toBe("rewind");
  });

  it("chooses the music the tone calls for when the writer named none", () => {
    const scene = (over: Record<string, unknown>) => ({ ...base, cells: [], trend: "up", answer: 0, shot: "", see: "", action: "", reveal: "", cut: "", voice: "", silence: false, transition: "", ...over });
    const text = JSON.stringify({ treatments: [{ title: "T", treatment: "Une idée.", tone: "chaleureux", music: "?", scenes: [scene({ text: "Un" }), scene({ type: "statement", text: "Deux" }), scene({ type: "cta", text: "Go", button: "Go" })] }] });
    expect(parseTreatments(text, { kind: "cert", destination: { forModel: "x", url: "x.test" } })[0]!.storyboard.music).toBe("inspirant");
  });
});
