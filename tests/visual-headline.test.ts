import { describe, expect, it } from "vitest";

import { PHOTO_ONLY, brandedImagePrompt, photoOnlyScene } from "@/lib/marketing/brand";
import { hasColourInstruction, splitHeadline } from "@/lib/marketing/headline";

describe("titre des visuels sans consigne de couleur (Ben, 19/12/2026)", () => {
  it("retire la consigne vue sur les posts 46 à 55 et en fait le mot en vert", () => {
    expect(splitHeadline("Du risque technique à l'arbitrage cyber — « arbitrage » en vert.")).toEqual({ headline: "Du risque technique à l'arbitrage cyber", keyword: "arbitrage" });
  });

  it.each([
    ["Votre plan en 15 jours (15 en vert)", "Votre plan en 15 jours", "15"],
    ["Le CISSP se prépare en équipe - mot en vert : équipe", "Le CISSP se prépare en équipe", "équipe"],
    ["Un devis bloqué entre deux équipes. Mot vert : bloqué", "Un devis bloqué entre deux équipes", "bloqué"],
    ["Bloquer ou garder un accès prestataire ; \"accès\" à mettre en vert", "Bloquer ou garder un accès prestataire", "accès"],
    ["« 4 places pour février »", "4 places pour février", ""],
    ["Le risque n'est pas « technique »", "Le risque n'est pas technique", "technique"],
    ["Who owns the risk? — 'risk' in green", "Who owns the risk?", "risk"],
  ])("%s", (raw, headline, keyword) => {
    const split = splitHeadline(raw);
    expect(split).toEqual({ headline, keyword });
    expect(hasColourInstruction(split.headline)).toBe(false);
  });

  it("laisse intact un titre propre", () => {
    expect(splitHeadline("Trois réflexes avant l'audit ISO 27001", "réflexes")).toEqual({ headline: "Trois réflexes avant l'audit ISO 27001", keyword: "réflexes" });
  });

  it("le mot donné à part l'emporte, nettoyé lui aussi, et un mot absent du titre est écarté", () => {
    expect(splitHeadline("Du risque technique à l'arbitrage cyber — « arbitrage » en vert.", "« cyber » en vert")).toEqual({ headline: "Du risque technique à l'arbitrage cyber", keyword: "cyber" });
    expect(splitHeadline("Trois réflexes avant l'audit", "conformité")).toEqual({ headline: "Trois réflexes avant l'audit", keyword: "" });
  });
});

describe("photo sans aucun texte", () => {
  it("le prompt commence par la scène puis exige une photo sans texte", () => {
    const prompt = brandedImagePrompt("A CISO presents a risk map to the board");
    expect(prompt.startsWith("A CISO presents a risk map to the board\n\n" + PHOTO_ONLY)).toBe(true);
    expect(prompt).toMatch(/Strictly no text/);
  });

  it("retire de la scène le texte à l'écran et les mots entre guillemets", () => {
    const scene = photoOnlyScene("Une RSSI devant le comité. Texte à l'écran : Du risque technique à l'arbitrage cyber. A sign reading « Arbitrage » on the wall, warm light.");
    expect(scene).not.toMatch(/arbitrage|Texte à l'écran/i);
    expect(scene).toContain("Une RSSI devant le comité.");
    expect(scene).toContain("warm light");
  });

  it("garde une scène ordinaire telle quelle", () => {
    expect(photoOnlyScene("A woman dressed in green explains the context: two teams disagree.")).toBe("A woman dressed in green explains the context: two teams disagree.");
  });
});
