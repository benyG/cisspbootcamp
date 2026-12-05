import { describe, expect, it } from "vitest";

import { normalizeStoryboard, type RawScene, storyboardSchema } from "@/lib/marketing/motion/storyboard";
import { VARIANTS, hashSeed, newSeed, planStyle, rng, styleSignature } from "@/lib/marketing/motion/style";

const TYPES = ["hook", "figure", "steps", "riskmatrix", "messages", "cta"] as const;

describe("style plan", () => {
  it("gives the same look for the same seed", () => {
    expect(planStyle(TYPES, 42)).toEqual(planStyle(TYPES, 42));
  });

  it("almost never gives the same look for two seeds", () => {
    const seen = new Set(Array.from({ length: 300 }, (_, i) => styleSignature(planStyle(TYPES, newSeed(rng(i + 1))))));
    expect(seen.size).toBe(300);
  });

  it("spreads backgrounds, transitions and entrances over many videos", () => {
    const looks = Array.from({ length: 400 }, (_, i) => planStyle(TYPES, i * 7919 + 1));
    expect(new Set(looks.map((l) => l.background)).size).toBe(7);
    expect(new Set(looks.flatMap((l) => l.scenes.map((s) => s.transition))).size).toBe(8);
    expect(new Set(looks.flatMap((l) => l.scenes.map((s) => s.entrance))).size).toBe(7);
  });

  it("never repeats an entrance, a transition, a camera move or a position between neighbouring scenes", () => {
    for (let seed = 1; seed < 500; seed++) {
      const { scenes } = planStyle(TYPES, seed);
      for (let i = 1; i < scenes.length; i++) {
        const [a, b] = [scenes[i - 1]!, scenes[i]!];
        expect(b.entrance).not.toBe(a.entrance);
        expect(b.transition).not.toBe(a.transition);
        expect(b.camera).not.toBe(a.camera);
        expect(b.valign).not.toBe(a.valign);
      }
    }
  });

  it("keeps every variant within what draw.ts implements", () => {
    for (let seed = 1; seed < 200; seed++) {
      planStyle(TYPES, seed).scenes.forEach((s, i) => expect(s.variant).toBeLessThan(VARIANTS[TYPES[i]!]));
    }
  });

  it("draws a stable seed from a text for older videos", () => {
    expect(hashSeed("abc")).toBe(hashSeed("abc"));
    expect(hashSeed("abc")).not.toBe(hashSeed("abd"));
  });
});

const raw = (over: Partial<RawScene>): RawScene => ({ type: "hook", seconds: 3, text: "", keyword: "", value: "", label: "", title: "", items: [], caption: "", heading: "", rows: [], button: "", url: "", ...over });

describe("new scenes", () => {
  it("keeps a risk matrix, clamping levels to 1–3 and at most 3 risks", () => {
    const story = normalizeStoryboard([
      raw({ type: "hook", text: "Trois risques, un budget" }),
      raw({ type: "riskmatrix", title: "Quel risque d'abord ?", caption: "On traite le rançongiciel en premier.", cells: [
        { label: "Rançongiciel", likelihood: 3, impact: 5 },
        { label: "Perte d'un portable", likelihood: 0, impact: 2 },
        { label: "Panne du fournisseur", likelihood: 2, impact: 2 },
        { label: "De trop", likelihood: 1, impact: 1 },
      ] }),
      raw({ type: "cta", text: "Analysez votre profil", button: "Je commence" }),
    ], "cisspbootcamp.online/scanner");
    const matrix = story!.scenes.find((s) => s.type === "riskmatrix");
    expect(matrix && matrix.type === "riskmatrix" && matrix.cells).toEqual([
      { label: "Rançongiciel", likelihood: 3, impact: 3 },
      { label: "Perte d'un portable", likelihood: 1, impact: 2 },
      { label: "Panne du fournisseur", likelihood: 2, impact: 2 },
    ]);
  });

  it("drops a steps scene with fewer than 3 steps and a before/after without both sides", () => {
    const story = normalizeStoryboard([
      raw({ type: "hook", text: "Une accroche" }),
      raw({ type: "steps", title: "Parcours", items: ["Un", "Deux"] }),
      raw({ type: "beforeafter", title: "Avant / après", items: ["a", "b"], rows: ["c"] }),
      raw({ type: "messages", title: "Alerte SOC", items: ["Connexion suspecte", "Compte bloqué"] }),
      raw({ type: "cta", text: "Go", button: "Go" }),
    ], "a.b");
    expect(story!.scenes.map((s) => s.type)).toEqual(["hook", "messages", "cta"]);
  });

  it("accepts a seed on the storyboard and refuses a negative one", () => {
    const scenes = [
      { type: "steps", seconds: 4, title: "Méthode", items: ["Identifier", "Évaluer", "Traiter"] },
      { type: "beforeafter", seconds: 4, title: "Avant / après", items: ["Réviser seul", "Par cœur"], rows: ["Méthode", "Raisonner en manager"] },
      { type: "cta", seconds: 3, text: "Faites l'analyse", button: "Je commence", url: "cisspbootcamp.online/scanner" },
    ];
    expect(storyboardSchema.safeParse({ scenes, seed: 12345 }).success).toBe(true);
    expect(storyboardSchema.safeParse({ scenes, seed: -1 }).success).toBe(false);
  });
});
