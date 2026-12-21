import { describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ findUnique: vi.fn(), updateMany: vi.fn() }));
vi.mock("@/lib/db", () => ({ prisma: { siteSetting: db } }));

import { DEFAULT_EDITORIAL, activePillars, editorialForModel, editorialSchema, readEditorial, loadEditorial } from "@/lib/marketing/editorial";
import { destinationsFor, pillarsFor } from "@/lib/marketing/plan";

describe("ligne éditoriale (Ben, 27/11)", () => {
  it("pré-remplit chaque pilier, avec une destination de son public", () => {
    for (const kind of ["cert", "ia"] as const) {
      const line = DEFAULT_EDITORIAL[kind];
      expect(Object.keys(line.pillars)).toEqual(Object.keys(pillarsFor(kind)));
      for (const p of Object.values(line.pillars)) {
        expect(p.intent.length).toBeGreaterThan(20);
        expect(Object.keys(destinationsFor(kind))).toContain(p.destination);
      }
      expect(editorialSchema(kind).safeParse(line).success).toBe(true);
    }
  });

  it("vise la curiosité, pas la méthode de la formation", () => {
    expect(DEFAULT_EDITORIAL.cert.avoid).toContain("structures mécaniques");
    expect(DEFAULT_EDITORIAL.cert.models).toBe("");
    expect(DEFAULT_EDITORIAL.ia.audience).toContain("Particuliers");
    expect(DEFAULT_EDITORIAL.ia.tone).not.toMatch(/\bBen\b/);
    expect(DEFAULT_EDITORIAL.ia.models).not.toMatch(/\bBen\b/);
  });

  it("calcule la part de chaque pilier actif et ignore ceux à 0", () => {
    const line = structuredClone(DEFAULT_EDITORIAL.cert);
    line.pillars.tendances!.weight = 0;
    const active = activePillars(line);
    expect(active.map((p) => p.key)).not.toContain("tendances");
    expect(active[0]!.key).toBe("decouverte");
    expect(active.reduce((a, p) => a + p.share, 0)).toBeGreaterThanOrEqual(99);
  });

  it("donne la ligne au modèle avant tout le reste, sans les piliers désactivés", () => {
    const line = structuredClone(DEFAULT_EDITORIAL.cert);
    line.pillars.bootcamp!.weight = 0;
    const text = editorialForModel(line);
    expect(text.startsWith("LIGNE ÉDITORIALE")).toBe(true);
    expect(text).toContain("decouverte « Le saviez-vous ? »");
    expect(text).not.toContain("bootcamp « Pourquoi un bootcamp »");
    expect(text).toContain("À éviter absolument");
    expect(text).toContain("chaque post nomme l'offre et se termine par une seule action, puis [LIEN]");
    expect(text).toContain("à l'intérieur des règles du système");
    expect(text).not.toContain("La vente en dehors du pilier");
  });

  it("une ligne enregistrée avant le 03/12 perd l'interdiction de vendre hors du pilier Offre", () => {
    const saved = { ...DEFAULT_EDITORIAL.cert, avoid: "- Le jargon non expliqué.\n- La vente en dehors du pilier « Offre et cohorte ».\n- Les chiffres sans source." };
    expect(readEditorial("cert", saved).avoid).toBe("- Le jargon non expliqué.\n- Les chiffres sans source.");
  });

  it("retraite la recette historique enregistrée sans perdre les réglages de campagne", () => {
    const saved = structuredClone(DEFAULT_EDITORIAL.ia);
    saved.models = "QUAND TU PROPOSES UN SUJET\nDes consignes historiques\nQUAND TU RÉDIGES LE POST";
    saved.audience = "Public francophone, surtout Afrique francophone et diaspora, avec ou sans bagage technique.";
    saved.pillars.autonome!.weight = 0;
    saved.pillars.offre!.destination = "ia_diagnostic";
    saved.pillars.cas_usage!.examples = ["Mon exemple personnalisé"];
    const migrated = readEditorial("ia", saved);
    expect(migrated.models).toBe("");
    expect(migrated.audience).toContain("Particuliers");
    expect(migrated.pillars.autonome!.weight).toBe(0);
    expect(migrated.pillars.offre!.destination).toBe("ia_diagnostic");
    expect(migrated.pillars.cas_usage!.examples).toEqual(["Mon exemple personnalisé"]);
    expect(readEditorial("ia", migrated)).toEqual(migrated);
  });

  it("persiste la révision historique en respectant une édition concurrente", async () => {
    const saved = structuredClone(DEFAULT_EDITORIAL.cert);
    saved.models = "QUAND TU PROPOSES UN SUJET\nQUAND TU RÉDIGES LE POST";
    const updatedAt = new Date("2026-12-19T00:00:00Z");
    db.findUnique.mockReset().mockResolvedValueOnce({ value: saved, updatedAt });
    db.updateMany.mockReset().mockResolvedValueOnce({ count: 1 });
    const line = await loadEditorial("cert");
    expect(db.updateMany).toHaveBeenCalledWith({ where: { key: "editorial-line:cert", updatedAt }, data: { value: line } });
    const newer = { ...line, tone: "Une modification concurrente" };
    db.findUnique.mockResolvedValueOnce({ value: saved, updatedAt }).mockResolvedValueOnce({ value: newer });
    db.updateMany.mockResolvedValueOnce({ count: 0 });
    expect(await loadEditorial("cert")).toEqual(newer);
  });

  it("refuse une ligne invalide et retombe sur les valeurs proposées", () => {
    const line = structuredClone(DEFAULT_EDITORIAL.cert);
    for (const p of Object.values(line.pillars)) p.weight = 0;
    expect(editorialSchema("cert").safeParse(line).success).toBe(false);
    const wrongAudience = structuredClone(DEFAULT_EDITORIAL.cert);
    wrongAudience.pillars.offre!.destination = "ia_inscription";
    expect(editorialSchema("cert").safeParse(wrongAudience).success).toBe(false);
    expect(readEditorial("cert", null)).toBe(DEFAULT_EDITORIAL.cert);
    expect(readEditorial("cert", { pillars: {} })).toBe(DEFAULT_EDITORIAL.cert);
  });
});
