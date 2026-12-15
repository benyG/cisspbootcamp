import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { builtinBrandKit } from "@/lib/brand-kit/builtin";
import { brandKitSchema } from "@/lib/brand-kit/schema";
import { drawCarouselPage, drawFrame, type MotionKit } from "@/lib/marketing/motion/draw";
import { motionKitFromBrand } from "@/lib/marketing/motion/kit";
import { MOTION_FORMATS, totalSeconds } from "@/lib/marketing/motion/storyboard";

import { sampleStoryboards } from "./helpers/motion-samples";
import { recordingCtx } from "./helpers/recording-ctx";

/**
 * Brand kits as data (EBOS production-mission pilot): CISSP Bootcamp and
 * Bâtisseur IA now draw from content/brand-kits, and must draw exactly what
 * they drew before. tests/fixtures/motion-golden.json was recorded with the
 * engine's former hard-coded colours (scripts/motion-golden.ts).
 */
const golden = JSON.parse(readFileSync("tests/fixtures/motion-golden.json", "utf8")) as Record<string, string>;

function record(kit: MotionKit, storyboard: ReturnType<typeof sampleStoryboards>[number]["storyboard"], format: "vertical" | "portrait") {
  const { width, height } = MOTION_FORMATS[format];
  const r = recordingCtx(width, height);
  for (let t = 0; t <= totalSeconds(storyboard); t += 0.7) drawFrame(r.ctx, storyboard, kit, width, height, t);
  storyboard.scenes.forEach((_, i) => drawCarouselPage(r.ctx, storyboard, kit, width, height, i));
  return r;
}

describe("motion render of this platform's brands (non-regression)", () => {
  const kits = {
    cert: motionKitFromBrand(builtinBrandKit("cert"), { domain: "cisspbootcamp.online", dots: 15 }),
    ia: motionKitFromBrand(builtinBrandKit("ia"), { domain: "batisseur-ia.com", dots: 6 }),
  };

  it("draws every scene type exactly as before, for both brands and two formats", () => {
    let checked = 0;
    for (const { name, storyboard } of sampleStoryboards()) {
      for (const [kitName, kit] of Object.entries(kits)) {
        for (const format of ["vertical", "portrait"] as const) {
          expect(record(kit, storyboard, format).hash(), `${name}:${kitName}:${format}`).toBe(golden[`${name}:${kitName}:${format}`]);
          checked++;
        }
      }
    }
    expect(checked).toBe(Object.keys(golden).length);
  });
});

describe("motion render for an external brand (synthetic CTFFactory kit)", () => {
  const kit = brandKitSchema.parse(JSON.parse(readFileSync("tests/fixtures/brand-kits/ctffactory.synthetic.json", "utf8")));
  const motion = motionKitFromBrand(kit, { external: true });
  const formations = ["#071a33", "#14324f", "#f7f8f6", "#17b890", "#0f8e73", "#0b2238", "rgba(7,26,51,", "rgba(20,50,79,", "rgba(23,184,144,", "rgba(247,248,246,"];

  it("draws only with the kit: its colours, faces and signature, none of the Formations brands'", () => {
    for (const { storyboard } of sampleStoryboards()) {
      const r = record(motion, storyboard, "vertical");
      const log = JSON.stringify(r.log).toLowerCase();
      for (const c of formations) expect(log, c).not.toContain(c);
      expect(log).toContain("#0aff63");
      expect(log).toContain("jetbrains mono");
      expect(log).not.toContain("inter tight");
      expect(log).toContain("ctffactory — services examboot");
      expect(log).not.toContain("cissp bootcamp");
      expect(log).not.toContain("bâtisseur ia");
    }
  });

  it("has no programme dots and shows the kit's address", () => {
    expect(motion).toMatchObject({ dots: 0, domain: "ctffactory.example.test", brandId: "ctffactory", signature: "CTFFactory — Services Examboot" });
    expect("world" in motion).toBe(false);
  });

  it("draws the brand's logo before the signature when the page loaded it", () => {
    const r = recordingCtx(1080, 1920);
    drawCarouselPage(r.ctx, sampleStoryboards()[0]!.storyboard, { ...motion, logo: { source: {} as CanvasImageSource, width: 200, height: 100 } }, 1080, 1920, 0);
    expect(r.log.some((op) => Array.isArray(op) && op[0] === "drawImage")).toBe(true);
  });
});
