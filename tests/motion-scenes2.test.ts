import { describe, expect, it } from "vitest";

import { brandedVideoPrompt } from "@/lib/marketing/brand";
import { trendValues } from "@/lib/marketing/motion/draw";
import { CISSP_DOMAINS, type RawScene, normalizeStoryboard } from "@/lib/marketing/motion/storyboard";
import { VARIANTS, planStyle } from "@/lib/marketing/motion/style";

const raw = (over: Partial<RawScene>): RawScene => ({ type: "hook", seconds: 3, text: "", keyword: "", value: "", label: "", title: "", items: [], caption: "", heading: "", rows: [], button: "", url: "", ...over });
const cta = raw({ type: "cta", text: "Analysez votre profil", button: "Je commence" });

describe("second batch of scenes (Ben, 07/12)", () => {
  it("keeps a chart with a known trend and falls back to « up » otherwise", () => {
    const story = normalizeStoryboard([
      raw({ type: "chart", title: "Votre préparation", items: ["Semaine 1", "Semaine 2", "Semaine 3"], trend: "plateau", caption: "La méthode stabilise." }),
      raw({ type: "chart", title: "Autre", items: ["A", "B", "C"], trend: "zigzag", caption: "x" }),
      cta,
    ], "a.b");
    expect(story!.scenes.map((s) => (s.type === "chart" ? s.trend : s.type))).toEqual(["plateau", "up", "cta"]);
  });

  it("clamps the answer of a decision to its options and of the wheel to the 8 domains", () => {
    const story = normalizeStoryboard([
      raw({ type: "decision", title: "Une faille est découverte : que fait le manager ?", items: ["Corriger seul", "Informer et évaluer"], rows: ["Risque non tracé"], answer: 7 }),
      raw({ type: "domains", answer: 12, caption: "" }),
      cta,
    ], "a.b");
    const [decision, domains] = story!.scenes;
    expect(decision).toMatchObject({ type: "decision", answer: 2, rows: ["Risque non tracé", "—"] });
    expect(domains).toMatchObject({ type: "domains", answer: 8, caption: CISSP_DOMAINS[7] });
  });

  it("gives every timeline moment a marker and drops flows or inboxes that are too short", () => {
    const story = normalizeStoryboard([
      raw({ type: "timeline", title: "Le parcours", items: ["Diagnostic", "Bootcamp", "Examen"], rows: ["J-30"] }),
      raw({ type: "flow", title: "Circuit", items: ["Demande", "Devis"] }),
      raw({ type: "inbox", title: "Boîte", items: ["Un", "Deux"] }),
      raw({ type: "dashboard", title: "", items: ["Relancer", "Facturer", "Répondre"] }),
      cta,
    ], "a.b");
    expect(story!.scenes.map((s) => s.type)).toEqual(["timeline", "dashboard", "cta"]);
    expect(story!.scenes[0]).toMatchObject({ rows: ["J-30", "Étape 2", "Étape 3"] });
    expect(story!.scenes[1]).toMatchObject({ title: "Pilote automatique" });
  });

  it("draws a direction, never values: each trend has its shape within 0–1", () => {
    const up = trendValues("up", 5);
    const down = trendValues("down", 5);
    const dip = trendValues("dip", 5);
    expect(up[4]!).toBeGreaterThan(up[0]!);
    expect(down[4]!).toBeLessThan(down[0]!);
    expect(Math.min(...dip.slice(1, 4))).toBeLessThan(Math.min(dip[0]!, dip[4]!));
    for (const v of [...up, ...down, ...dip, ...trendValues("plateau", 6)]) {
      expect(v).toBeGreaterThanOrEqual(0.05);
      expect(v).toBeLessThanOrEqual(0.95);
    }
  });

  it("gives every new scene its variants", () => {
    const types = ["chart", "compare", "timeline", "decision", "domains", "flow", "dashboard", "inbox", "cta"] as const;
    for (let seed = 1; seed < 100; seed++) planStyle(types, seed).scenes.forEach((s, i) => expect(s.variant).toBeLessThan(VARIANTS[types[i]!]));
  });
});

describe("opening clip (Ben, 07/12)", () => {
  it("moves more when it opens a TikTok alone than under an animation's text", () => {
    expect(brandedVideoPrompt("[Tracking shot] A team lead walks into a meeting room", "cert", "opening")).toMatch(/visible action in the very first second/);
    expect(brandedVideoPrompt("[Tracking shot] A team lead walks into a meeting room", "cert")).toMatch(/slow, steady camera moves/);
  });
});
