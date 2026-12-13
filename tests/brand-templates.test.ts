import { describe, expect, it } from "vitest";

import { composeTemplate, fitSize } from "@/lib/marketing/compose-templates";
import { TEMPLATES, pickTemplate, templateOf, templatesOf } from "@/lib/marketing/templates";

/** The six validated templates (Ben, 13/12/2026): three per brand, never shared. */

// A 1×1 PNG stands in for the generated photograph.
const PIXEL = new Uint8Array(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64"));

describe("modèles de visuels par marque", () => {
  it("donne trois modèles à chaque marque, sans aucun en commun", () => {
    expect(templatesOf("cert")).toEqual(["nuit", "carte", "clair"]);
    expect(templatesOf("ia")).toEqual(["plan", "fiche", "photo"]);
    expect(templatesOf("cert").filter((t) => templatesOf("ia").includes(t))).toEqual([]);
  });

  it("un agent tire au hasard, toujours dans sa marque", () => {
    const cert = new Set(Array.from({ length: 30 }, (_, i) => pickTemplate("cert", i * 7919)));
    const ia = new Set(Array.from({ length: 30 }, (_, i) => pickTemplate("ia", i * 7919)));
    expect([...cert].sort()).toEqual(["carte", "clair", "nuit"]);
    expect([...ia].sort()).toEqual(["fiche", "photo", "plan"]);
  });

  it("refuse le modèle d'une autre marque choisi à la main", () => {
    expect(templateOf("cert", "plan")).toBeNull();
    expect(templateOf("ia", "carte")).toBeNull();
    expect(templateOf("ia", "fiche")).toBe("fiche");
    expect(Object.keys(TEMPLATES.ia)).toHaveLength(3);
  });

  it("agrandit le titre autant que sa boîte le permet, sans déborder en hauteur", () => {
    const big = fitSize("Expérience CISSP : les 5 ans expliqués", 600, 400, false);
    expect(big).toBeGreaterThan(50);
    expect(fitSize("Expérience CISSP : les 5 ans expliqués", 600, 100, false)).toBeLessThan(big);
  });

  it("dessine les six modèles, en carte de partage et en portrait", async () => {
    const cases = [["cert", "nuit"], ["cert", "carte"], ["cert", "clair"], ["ia", "plan"], ["ia", "fiche"], ["ia", "photo"]] as const;
    for (const [kind, template] of cases) {
      for (const [width, height] of [[1200, 630], [1080, 1350]]) {
        const png = await composeTemplate({ photo: PIXEL, photoType: "image/png", width, height, kind, template, headline: "Automatiser vos relances sans perdre la main", keyword: "relances" });
        expect([...png.slice(0, 4)]).toEqual([0x89, 0x50, 0x4e, 0x47]);
      }
    }
  }, 60_000);
});
