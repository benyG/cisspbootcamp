import { describe, expect, it } from "vitest";

import type { Storyboard } from "@/lib/marketing/motion/storyboard";
import { WORDS_PER_SECOND, narration, voiceUrl } from "@/lib/marketing/motion/voice";

const board = (seconds: number[]): Pick<Storyboard, "scenes"> => ({
  scenes: [
    { type: "hook", seconds: seconds[0]!, text: "Le risque d’abord", keyword: "risque" },
    { type: "steps", seconds: seconds[1]!, title: "Trois questions avant l’outil", items: ["Quel actif ?", "Quelle menace ?", "Quel impact ?"] },
    { type: "figure", seconds: seconds[2]!, value: "8", label: "domaines au programme" },
    { type: "cta", seconds: seconds[3]!, text: "Testez votre profil", button: "Faire l’analyse", url: "cisspbootcamp.online" },
  ] as Storyboard["scenes"],
});

describe("narration", () => {
  it("reads the scenes' words in order, as sentences", () => {
    expect(narration(board([4, 6, 4, 4]))).toBe("Le risque d’abord. Trois questions avant l’outil. 8 domaines au programme. Testez votre profil.");
  });
  it("stops at what fits the video's length", () => {
    const text = narration(board([1, 1, 1, 1]));
    expect(text.split(" ").length).toBeLessThanOrEqual(Math.floor(4 * WORDS_PER_SECOND));
    expect(text.startsWith("Le risque d’abord.")).toBe(true);
  });
  it("serves the voice to the admin or with the render token", () => {
    expect(voiceUrl(7)).toBe("/api/marketing/animations/7/voix");
    expect(voiceUrl(7, "a b")).toBe("/api/marketing/animations/7/voix?t=a%20b");
  });
});
