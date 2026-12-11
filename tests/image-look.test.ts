import { describe, expect, it } from "vitest";

import { brandedImagePrompt } from "@/lib/marketing/brand";
import { IMAGE_LAYOUTS, planImage } from "@/lib/marketing/image-look";

describe("look of a still visual (Ben, 05/12)", () => {
  it("gives the same look for the same seed and spreads the four layouts", () => {
    expect(planImage(99)).toEqual(planImage(99));
    const layouts = new Set(Array.from({ length: 200 }, (_, i) => planImage(i * 104729 + 3).layout));
    expect([...layouts].sort()).toEqual([...IMAGE_LAYOUTS].sort());
  });

  it("asks MiniMax for the quiet zone the layout needs, with a framing and a light", () => {
    const look = { layout: "panel" as const, framing: "Framing: medium shot at eye level.", light: "Light: soft overcast daylight, even and calm." };
    const prompt = brandedImagePrompt("A CISO reviews a risk register", "cert", look);
    expect(prompt).toMatch(/left half calm and dark/);
    expect(prompt).toMatch(/medium shot/);
    expect(prompt).toMatch(/Strictly no text/);
    expect(brandedImagePrompt("A CISO reviews a risk register")).toMatch(/lower third dark and quiet/);
  });
});
