import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

/**
 * One method for the whole studio (Ben, 26/12: « tous les chemins par
 * lesquels on accède au studio sont bel et bien alignés »): Claude writes and
 * draws every new video. This reads the code itself, so a path added later
 * that goes round it fails here before it goes live.
 */
const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : /\.tsx?$/.test(e.name) ? [join(dir, e.name)] : []));
const sources = [...files("lib"), ...files("app")].map((path) => ({ path, text: readFileSync(path, "utf8") }));
/** How many times each file says it. */
const where = (pattern: RegExp) => Object.fromEntries(sources.map((s) => [s.path, (s.text.match(pattern) ?? []).length] as const).filter(([, n]) => n > 0));

describe("every path into the video studio", () => {
  it("creates a video in a known place only, each one from a story by Claude", () => {
    // A new place that creates videos: have its story written by writeStoryboard, then add it here.
    expect(where(/marketingAnimation\.create(Many)?\(/g)).toEqual({
      // The post, brand and article paths, the request, the mounted proposal, the copies of a video.
      "lib/marketing/motion/server.ts": 6,
      "lib/marketing/motion/long-server.ts": 1,
      "lib/production/server.ts": 1,
    });
  });

  it("has its words written by ChatGPT nowhere: only the audit of the words and the publication texts", () => {
    expect(where(/feature: "motion"/g)).toEqual({ "lib/marketing/motion/ai.ts": 1, "lib/studio/publication-server.ts": 1 });
    expect(Object.keys(where(/\bwriteText\(/g)).filter((p) => p.startsWith("lib/marketing/motion") || p.startsWith("lib/production"))).toEqual(["lib/marketing/motion/ai.ts"]);
    const ai = sources.find((s) => s.path === "lib/marketing/motion/ai.ts")!.text;
    expect(ai.match(/\bwriteText\(/g)).toHaveLength(1);
    expect(ai.indexOf("writeText({")).toBeGreaterThan(ai.indexOf("export async function auditStoryboard"));
  });

  it("never reads a story in the former scenes again", () => {
    // Defined for the videos already made and their tests; called by no path.
    expect(where(/\bparseTreatments\(/g)).toEqual({ "lib/marketing/motion/ai.ts": 1 });
    expect(where(/\bnormalizeStoryboard\(/g)).toEqual({ "lib/marketing/motion/ai.ts": 1, "lib/marketing/motion/storyboard.ts": 1 });
  });
});
