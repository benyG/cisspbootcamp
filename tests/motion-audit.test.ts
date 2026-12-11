import { describe, expect, it } from "vitest";

import { AUDIT_CRITERIA, AUDIT_GROUPS, AUDIT_SCHEMA, applyCorrections, auditBrief } from "@/lib/marketing/motion/audit";
import type { Storyboard } from "@/lib/marketing/motion/storyboard";
import { narration, voiceDue } from "@/lib/marketing/motion/voice";

const sb: Storyboard = {
  seed: 5,
  scenes: [
    { type: "hook", seconds: 3, text: "Et si la sécurité changeait tout ?", keyword: "" },
    { type: "list", seconds: 4, title: "Ce qui change", items: ["Les accès", "Les sauvegardes"] },
    { type: "shot", seconds: 4, clip: 7, caption: "Un compte rétabli", audio: { line: "Au support, ce geste compte.", silence: false } },
    { type: "cta", seconds: 3, text: "Faites l'analyse", button: "Je commence", url: "cisspbootcamp.online/scanner" },
  ],
} as Storyboard;

const empty = { text: "", keyword: "", value: "", label: "", title: "", items: [], caption: "", heading: "", rows: [], button: "", voice: "" };

describe("« Audit et correction » (Ben, 11/12)", () => {
  it("puts each of the ten criteria in exactly one of four groups, scored before and after", () => {
    expect(AUDIT_CRITERIA).toHaveLength(10);
    expect(AUDIT_GROUPS.flatMap((g) => g.criteria).sort()).toEqual(AUDIT_CRITERIA.map((c) => c.key).sort());
    expect(AUDIT_SCHEMA.properties.groups.items.properties.key.enum).toEqual(AUDIT_GROUPS.map((g) => g.key));
    expect(AUDIT_SCHEMA.required).toEqual(["before", "after", "verdict", "groups", "scenes"]);
  });

  it("gives the model each plan's type and words, with its voice line", () => {
    const brief = auditBrief(sb);
    expect(brief).toContain("Plan 0 — hook, 3 s");
    expect(brief).toContain("items : Les accès | Les sauvegardes");
    expect(brief).toContain("voix : Au support, ce geste compte.");
  });

  it("rewrites only the words, keeping types, durations, clips and the address", () => {
    const { storyboard, changed } = applyCorrections(sb, [
      { ...empty, index: 0, text: "Un compte rétabli ouvre une faille", keyword: "faille" },
      { ...empty, index: 2, caption: "Un geste, un enjeu", voice: "Ce geste touche aux accès." },
      { ...empty, index: 3, text: "Et vous, que contrôlez-vous ?", button: "Je fais le point", ...({ url: "ailleurs.example" } as object) },
    ]);
    expect(changed).toBe(3);
    expect(applyCorrections(sb, [{ ...empty, index: 0, text: "Un compte rétabli ouvre une faille" }]).applied).toEqual([0]);
    expect(storyboard.scenes[0]).toMatchObject({ type: "hook", seconds: 3, text: "Un compte rétabli ouvre une faille", keyword: "faille" });
    expect(storyboard.scenes[1]).toEqual(sb.scenes[1]);
    expect(storyboard.scenes[2]).toMatchObject({ type: "shot", clip: 7, caption: "Un geste, un enjeu", audio: { line: "Ce geste touche aux accès.", silence: false } });
    expect(storyboard.scenes[3]).toMatchObject({ text: "Et vous, que contrôlez-vous ?", button: "Je fais le point", url: "cisspbootcamp.online/scanner" });
  });

  it("keeps a plan's old words when the new ones break its limits", () => {
    const { storyboard, changed } = applyCorrections(sb, [{ ...empty, index: 0, text: "x".repeat(120) }]);
    expect(changed).toBe(0);
    expect(storyboard.scenes[0]).toEqual(sb.scenes[0]);
  });
});

describe("the voice-over without a button (Ben, 11/12)", () => {
  it("is due when absent, fresh when read from the same words, due again when they change, never when off", () => {
    expect(voiceDue(sb)).toBe(true);
    const voiced = applyCorrections(sb, []).storyboard;
    const read = { ...voiced, voice: { pathname: "v.mp3", seconds: 9, text: "" } };
    expect(voiceDue(read)).toBe(true);
    const fresh = { ...voiced, voice: { pathname: "v.mp3", seconds: 9, text: narration(voiced) } };
    expect(voiceDue(fresh)).toBe(false);
    const edited = { ...fresh, scenes: fresh.scenes.map((s, i) => (i === 0 ? { ...s, text: "Un autre début" } : s)) } as Storyboard;
    expect(voiceDue(edited)).toBe(true);
    expect(voiceDue({ ...edited, noVoice: true })).toBe(false);
  });
});
