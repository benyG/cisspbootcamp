import { describe, expect, it } from "vitest";

import { BRAND_COLORS, STUDIO_BRANDS, brandedVideoPrompt, rgbOf } from "@/lib/marketing/brand";
import { storyboardSchema } from "@/lib/marketing/motion/storyboard";

const board = {
  scenes: [
    { type: "hook", seconds: 3, text: "Vos exercices cyber", keyword: "cyber" },
    { type: "statement", seconds: 3, text: "Sans serveur à installer", keyword: "serveur" },
    { type: "cta", seconds: 3, text: "Commencez gratuitement", button: "Essayer", url: "ctffactory.com" },
  ],
};

describe("studio brands (CTF Factory)", () => {
  it("opens a tint from a hex colour, as the templates used to write it", () => {
    expect(rgbOf(BRAND_COLORS.night2)).toBe("rgba(20,50,79,");
    expect(rgbOf(BRAND_COLORS.green)).toBe("rgba(23,184,144,");
    expect(rgbOf("#fff")).toBe("rgba(255,255,255,");
  });

  it("lets a storyboard name the brand, and only a known one", () => {
    expect(storyboardSchema.safeParse({ ...board, brand: "ctffactory" }).success).toBe(true);
    expect(storyboardSchema.safeParse(board).success).toBe(true);
    expect(storyboardSchema.safeParse({ ...board, brand: "autre" }).success).toBe(false);
  });

  it("gives clips the brand's colours instead of the programme's", () => {
    const prompt = brandedVideoPrompt("A laptop on a desk at night", "cert", "background", "ctffactory");
    expect(prompt).toContain(STUDIO_BRANDS.ctffactory.colors.night2);
    expect(prompt).not.toContain("#071A33");
    expect(brandedVideoPrompt("A laptop on a desk at night", "cert")).toContain("#071A33");
  });
});
