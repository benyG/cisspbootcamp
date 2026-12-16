import { describe, expect, it } from "vitest";

import { CROSSFADE, FINALE_LIFT, finaleStart, masterGain, musicSections } from "@/lib/marketing/motion/music";
import { BREATH_MIN, breathe, musicEnvelope } from "@/lib/marketing/motion/soundtrack";
import { MUSIC_UNDER_VOICE } from "@/lib/marketing/motion/soundtrack";
import { normalizeScene, storyboardSchema } from "@/lib/marketing/motion/storyboard";

/**
 * The music follows the story (mission 2, piste 11): a mood per part of
 * the story, crossfaded where it turns; it breathes in the voice's real
 * silences, and lifts over the call to action.
 */
const scenes = [
  { seconds: 4, type: "hook" },
  { seconds: 5, type: "statement" },
  { seconds: 6, type: "statement", music: "inspirant" as const },
  { seconds: 3, type: "cta" },
];

describe("the music's sections", () => {
  it("one mood for the whole video, or a new one from the plan where the story turns", () => {
    expect(musicSections([{ seconds: 4 }, { seconds: 5 }], "calme")).toEqual([{ from: 0, to: 9, key: "calme" }]);
    expect(musicSections(scenes, "calme")).toEqual([{ from: 0, to: 9, key: "calme" }, { from: 9, to: 18, key: "inspirant" }]);
    expect(musicSections([{ seconds: 4, music: "calme" as const }, { seconds: 4 }], "calme")).toEqual([{ from: 0, to: 8, key: "calme" }]);
    expect(musicSections(scenes, "none")).toEqual([{ from: 9, to: 18, key: "inspirant" }]);
    expect(CROSSFADE).toBeGreaterThan(0.5);
  });

  it("lifts from the call to action on, never before", () => {
    expect(finaleStart(scenes)).toBe(15);
    expect(finaleStart([{ seconds: 3, type: "hook" }])).toBeNull();
    const before = masterGain(14, 30, false, 15);
    const after = masterGain(16.5, 30, false, 15);
    expect(after / before).toBeCloseTo(1 + FINALE_LIFT, 5);
    expect(masterGain(10, 30, false, null)).toBe(masterGain(10, 30, false));
  });
});

describe("breathing in the voice's silences", () => {
  it("joins the pauses too short to breathe in, and breathes in the real ones", () => {
    expect(breathe([{ from: 3.5, to: 4 }, { from: 0, to: 1 }, { from: 1.3, to: 2.5 }])).toEqual([{ from: 0, to: 2.5 }, { from: 3.5, to: 4 }]);
    const env = musicEnvelope([{ from: 0, to: 2 }, { from: 2.4, to: 4 }, { from: 6, to: 8 }], []);
    const at = (t: number) => [...env].reverse().find((p) => p.at <= t)!.level;
    expect(at(2.2)).toBe(MUSIC_UNDER_VOICE);
    expect(at(5)).toBe(1);
    expect(BREATH_MIN).toBe(0.8);
  });
});

describe("the writer's turn", () => {
  const raw = { type: "statement", seconds: 4, text: "Le tournant", keyword: "", value: "", label: "", title: "", items: [], caption: "", heading: "", rows: [], button: "", url: "" };
  it("a plan may switch the music's mood; nothing else is taken", () => {
    expect(normalizeScene({ ...raw, mood: "inspirant" }, "x.test")).toMatchObject({ music: "inspirant" });
    expect(normalizeScene({ ...raw, mood: "" }, "x.test")).not.toHaveProperty("music");
    expect(normalizeScene({ ...raw, mood: "techno" }, "x.test")).not.toHaveProperty("music");
    expect(storyboardSchema.safeParse({ scenes: [{ ...raw, music: "dynamique" }, raw, { type: "cta", seconds: 3, text: "Go", button: "Go", url: "x" }] }).success).toBe(true);
  });
});
