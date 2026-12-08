import { describe, expect, it } from "vitest";

import { sfxCues } from "@/lib/marketing/motion/sfx";
import { type Storyboard, totalSeconds } from "@/lib/marketing/motion/storyboard";

const board: Storyboard = {
  seed: 4242,
  sfx: true,
  scenes: [
    { type: "hook", seconds: 3, text: "Trois risques, un budget", keyword: "budget" },
    { type: "list", seconds: 4, title: "Ce qui compte", items: ["Un", "Deux", "Trois"] },
    { type: "riskmatrix", seconds: 5, title: "Probabilité × impact", cells: [{ label: "A", likelihood: 1, impact: 1 }, { label: "B", likelihood: 3, impact: 3 }], caption: "Le plus élevé d'abord." },
    { type: "cta", seconds: 3, text: "Faites l'analyse", button: "Je commence", url: "cisspbootcamp.online/scanner" },
  ],
};

describe("sound cues (Ben, 08/12)", () => {
  const cues = sfxCues(board);

  it("marks every change of scene, never the very start", () => {
    const changes = cues.filter((c) => ["whoosh", "swipe", "shimmer"].includes(c.kind) && [3, 7, 12].includes(Math.round(c.at * 100) / 100));
    expect(changes.map((c) => c.at)).toEqual([3, 7, 12]);
    expect(cues.some((c) => c.at < 0.3)).toBe(false);
  });

  it("ticks on each list item when it appears, and drops each risk, then a chime on the highest", () => {
    expect(cues.filter((c) => c.kind === "tick").map((c) => Math.round(c.at * 100) / 100)).toEqual([3.45, 3.77, 4.09]);
    expect(cues.filter((c) => c.kind === "drop").map((c) => Math.round(c.at * 100) / 100)).toEqual([8.2, 8.55]);
    expect(cues.find((c) => c.kind === "chime")!.at).toBeCloseTo(7 + 1.2 + 0.35 + 0.5);
  });

  it("stays inside the video, in order, never two cues on top of each other", () => {
    const total = totalSeconds(board);
    cues.forEach((c, i) => {
      expect(c.at).toBeLessThan(total);
      if (i) expect(c.at - cues[i - 1]!.at).toBeGreaterThanOrEqual(0.09);
    });
  });

  it("gives the same cues for the same storyboard", () => {
    expect(sfxCues(board)).toEqual(cues);
  });
});
