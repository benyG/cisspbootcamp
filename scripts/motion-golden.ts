/**
 * Records the draw operations of the motion templates for sample storyboards
 * (tests/helpers/motion-samples.ts) and writes their hashes to
 * tests/fixtures/motion-golden.json. Run once before a refactor of draw.ts;
 * tests/motion-brand-regression.test.ts then checks nothing moved.
 *   pnpm tsx scripts/motion-golden.ts
 */
import { writeFileSync } from "node:fs";

import { drawCarouselPage, drawFrame } from "@/lib/marketing/motion/draw";
import { MOTION_FORMATS, totalSeconds } from "@/lib/marketing/motion/storyboard";

import { sampleStoryboards } from "../tests/helpers/motion-samples";
import { recordingCtx } from "../tests/helpers/recording-ctx";

const kits = {
  cert: { signature: "CISSP Bootcamp", domain: "cisspbootcamp.online", dots: 15 },
  ia: { signature: "Bâtisseur IA", domain: "batisseur-ia.com", dots: 6 },
};

const out: Record<string, string> = {};
for (const { name, storyboard } of sampleStoryboards()) {
  for (const [kitName, kit] of Object.entries(kits)) {
    for (const format of ["vertical", "portrait"] as const) {
      const { width, height } = MOTION_FORMATS[format];
      const r = recordingCtx(width, height);
      const total = totalSeconds(storyboard);
      for (let t = 0; t <= total; t += 0.7) drawFrame(r.ctx, storyboard, kit, width, height, t);
      storyboard.scenes.forEach((_, i) => drawCarouselPage(r.ctx, storyboard, kit, width, height, i));
      out[`${name}:${kitName}:${format}`] = r.hash();
    }
  }
}
writeFileSync("tests/fixtures/motion-golden.json", `${JSON.stringify(out, null, 2)}\n`);
console.log(Object.keys(out).length, "hashes");
