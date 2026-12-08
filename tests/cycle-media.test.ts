import { describe, expect, it } from "vitest";

import { chooseMedia, gapChange, testArms } from "@/lib/cycle/media";
import type { ResultRow } from "@/lib/marketing/attribution";

const row = (key: string, posts: number, perPost: number): ResultRow => ({ key, posts, visitors: 0, leads: Math.round(posts * perPost), calls: 0, paid: 0, perPost, solid: posts >= 3 });

describe("chooseMedia", () => {
  it("never picks text alone: nothing it can make means no pick", () => {
    expect(chooseMedia([row("text", 10, 5)], 0, [])).toBeNull();
  });
  it("takes the only visual it can make", () => {
    expect(chooseMedia([], 3, ["photo"])).toMatchObject({ media: "photo", test: false });
  });
  it("picks the visual that brings more prospects when the figures settle it", () => {
    expect(chooseMedia([row("photo", 6, 1), row("animation", 4, 2.5)], 0, ["photo", "animation"])).toMatchObject({ media: "animation", test: false, why: expect.stringContaining("2,5") });
  });
  it("runs a test, turn by turn, when they do not", () => {
    const rows = [row("photo", 6, 1.2), row("animation", 2, 3)];
    expect(chooseMedia(rows, 0, ["photo", "animation"])).toMatchObject({ media: "photo", test: true });
    expect(chooseMedia(rows, 1, ["photo", "animation"])).toMatchObject({ media: "animation", test: true });
    expect(chooseMedia([row("photo", 6, 1.2), row("animation", 5, 1.4)], 0, ["photo", "animation"])!.test).toBe(true);
  });
});

describe("testArms and gapChange", () => {
  it("sums each arm", () => {
    expect(testArms([{ media: "photo", published: true, visitors: 10, leads: 1 }, { media: "photo", published: false, visitors: 0, leads: 0 }, { media: "animation", published: true, visitors: 30, leads: 3 }])).toEqual([
      { media: "photo", posts: 2, published: 1, visitors: 10, leads: 1 },
      { media: "animation", posts: 1, published: 1, visitors: 30, leads: 3 },
    ]);
  });
  it("measures the catch-up on the curve after an adjustment", () => {
    // Target 14: 2 expected per day. Day 2 (Wednesday): 3 done, 6 expected (-3). Day 6: 14 done, 14 expected (0): +3.
    expect(gapChange(14, 3, 2, 14, 6)).toBe(3);
    expect(gapChange(14, 6, 2, 8, 6)).toBe(-6);
  });
});
