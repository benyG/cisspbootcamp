import { describe, expect, it } from "vitest";

import { sourcesForPrompt } from "@/lib/cycle/sources-server";
import { CYCLE_JSON_SCHEMA, cycleOutputSchema, normalizeCycle } from "@/lib/cycle/rules";

const raw = {
  summary: "s",
  objectives: [{ key: "a1", title: "Analyses", metric: "analyses", target: 10, why: "w" }],
  strategy: { diagnosis: "d", priorities: [], channels: [], contentMix: "", budget: "0", risks: [] },
  communication: { keyMessage: "k", themes: [] },
  sources: ["photo_semaine", "veille_cissp", "inventee", "photo_semaine"],
  baseline: [
    { metric: "analyses", value: 7, source: "photo_semaine" },
    { metric: "visiteurs", value: 1200, source: "inventee" },
  ],
  hypotheses: [{ text: "Le carrousel ramène plus d’analyses", test: "2 carrousels vs 2 photos", metric: "analyses" }],
  brands: { cert: { goal: "Remplir janvier", audience: "RSSI", message: "m1" }, ia: { goal: "3 diagnostics", audience: "Dirigeants de PME", message: "m2" } },
  plan: [
    { day: 0, title: "Post", kind: "post", audience: "cert", channel: "linkedin", objectiveKeys: ["a1"], autonomy: "agent", priority: 1, details: "", topic: "t", media: "photo", cta: "Faire l’analyse", kpi: "analyses", costUsd: 0, missionId: "act-2026w52-cissp-01" },
    { day: 1, title: "Post IA", kind: "post", audience: "ia", channel: "linkedin", objectiveKeys: ["a1"], autonomy: "agent", priority: 1, details: "", topic: "t", media: "photo", cta: "", kpi: "", costUsd: 0, missionId: "act-2026w52-cissp-01" },
    { day: 2, title: "Boost", kind: "post", audience: "cert", channel: "linkedin", objectiveKeys: ["a1"], autonomy: "agent", priority: 2, details: "", topic: "t", media: "photo", cta: "", kpi: "", costUsd: 40, missionId: "" },
  ],
};

describe("cycle marketing (MKT-R01)", () => {
  const ctx = { sources: ["photo_semaine", "resultats_posts_90j", "cycle_precedent", "cadre_ben", "veille_cissp"], missions: { cert: ["act-2026w52-cissp-01"], ia: [] } };

  it("ne garde que les sources réellement fournies, et une base de départ sourcée", () => {
    const { output } = normalizeCycle(cycleOutputSchema.parse(raw), [], ctx);
    expect(output.sources).toEqual(["photo_semaine", "veille_cissp"]);
    expect(output.baseline).toEqual([{ metric: "analyses", value: 7, source: "photo_semaine" }]);
    expect(output.hypotheses).toHaveLength(1);
    expect(output.brands?.ia.audience).toBe("Dirigeants de PME");
  });

  it("une mission EBOS ne sert que sa marque ; toute dépense est à Ben", () => {
    const { plan } = normalizeCycle(cycleOutputSchema.parse(raw), [], ctx);
    expect(plan.map((p) => p.missionId)).toEqual(["act-2026w52-cissp-01", "", ""]);
    expect(plan[2]).toMatchObject({ costUsd: 40, autonomy: "ben", status: "waiting_ben" });
    expect(plan[0]).toMatchObject({ cta: "Faire l’analyse", kpi: "analyses" });
  });

  it("un cycle enregistré avant le 19/12 se lit encore (champs par défaut)", () => {
    const old = { ...raw, sources: undefined, baseline: undefined, hypotheses: undefined, brands: undefined, plan: raw.plan.map((p) => Object.fromEntries(Object.entries(p).filter(([k]) => !["cta", "kpi", "costUsd", "missionId"].includes(k)))) };
    const parsed = cycleOutputSchema.parse(old);
    expect(parsed).toMatchObject({ sources: [], baseline: [], hypotheses: [] });
    expect(parsed.plan[0]).toMatchObject({ cta: "", kpi: "", costUsd: 0, missionId: "" });
  });

  it("le schéma demandé au modèle exige les nouveaux champs", () => {
    expect(CYCLE_JSON_SCHEMA.required).toEqual(expect.arrayContaining(["sources", "baseline", "hypotheses", "brands"]));
    expect(CYCLE_JSON_SCHEMA.properties.plan.items.required).toEqual(expect.arrayContaining(["cta", "kpi", "costUsd", "missionId"]));
  });

  it("le bloc des sources sépare ce qui est citable de ce qui est vide", () => {
    const text = sourcesForPrompt({ list: [{ name: "veille_ia", label: "Veille EBOS (ia)", available: true, data: { sujets: [] } }, { name: "seo_ia", label: "SEO", available: false, reason: "not_configured" }], missions: { cert: [], ia: [] } });
    expect(text).toMatch(/"nom": "veille_ia"/);
    expect(text).toMatch(/SOURCES SANS DONNÉES \(ne pas les citer\) : seo_ia \(not_configured\)/);
  });
});
