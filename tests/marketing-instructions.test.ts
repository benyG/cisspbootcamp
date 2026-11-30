import { describe, expect, it } from "vitest";

import { CISSP_WRITING_RULES, EMPTY_SHEET, IA_WRITING_RULES, POST_WRITING_RULES, SHEET_FIELDS, TOPIC_SHEET_RULES, sheetForModel, sheetIsEmpty } from "@/lib/marketing/instructions";

describe("fiche de sujet", () => {
  it("une fiche vide ne donne rien au rédacteur", () => {
    expect(sheetIsEmpty(EMPTY_SHEET)).toBe(true);
    expect(sheetIsEmpty({ audience: "  " })).toBe(true);
    expect(sheetForModel(EMPTY_SHEET)).toBeNull();
    expect(sheetForModel(undefined)).toBeNull();
  });

  it("une fiche remplie donne un bloc lisible, champ par champ, sans les champs vides", () => {
    const text = sheetForModel({ audience: "Un indépendant à Dakar", mainIdea: "Une tâche qui revient peut tourner seule", cta: "Découvrir la formation" })!;
    expect(text).toContain("FICHE DU SUJET");
    expect(text).toContain("- Public visé et situation : Un indépendant à Dakar");
    expect(text).toContain("- Idée à retenir : Une tâche qui revient peut tourner seule");
    expect(text).not.toContain("Scène d’ouverture");
  });

  it("les cinq champs de la fiche sont dans les consignes de sujet", () => {
    expect(SHEET_FIELDS.map((f) => f.key)).toEqual(["audience", "opening", "mainIdea", "offer", "cta"]);
    for (const part of ["le public visé", "la scène d'ouverture", "l'idée principale", "l'offre qui correspond au sujet", "l'appel à l'action commercial principal", "la destination du lien"]) expect(TOPIC_SHEET_RULES).toContain(part);
  });

  it("les consignes de rédaction : cinq étapes, l'offre dans le corps, l'appel en dernier, rien d'inventé", () => {
    for (const step of ["1. Accroche", "2. Pose", "3. Développe", "4. Nomme l'offre dans le corps du post", "5. Termine par un appel à l'action"]) expect(POST_WRITING_RULES).toContain(step);
    expect(POST_WRITING_RULES).toContain("l'appel commercial reste la dernière action");
    expect(POST_WRITING_RULES).toContain("promesse de réponse dans une prochaine publication");
    expect(POST_WRITING_RULES).toContain("sur WhatsApp");
  });

  it("chaque programme a ses règles, et le Bâtisseur IA ne parle jamais de Ben", () => {
    expect(IA_WRITING_RULES).toContain("Une seule offre par post");
    expect(IA_WRITING_RULES).toContain("devis");
    expect(CISSP_WRITING_RULES).toContain("Rends la cybersécurité explicite dès l'accroche");
    expect(CISSP_WRITING_RULES).toContain("Qu'est-ce qu'il faut protéger".replace("Q", "q"));
    expect(IA_WRITING_RULES).not.toMatch(/\bBen\b/);
  });
});
