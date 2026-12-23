import { describe, expect, it } from "vitest";

import { ACCESS_ROOMS } from "@/lib/atlas/access-a";
import { type Request, MODEL_ORDER, decide } from "@/lib/atlas/decision";
import { ATLAS_PATH, DEPARTMENTS, JOURNEYS, STAKEHOLDERS, department, notion, notionHome, notions, rooms, searchEntries } from "@/lib/atlas";
import { search } from "@/lib/atlas/search";
import { pageGroup } from "@/lib/ga4/shared";
import { isPublicPath } from "@/lib/public-address";

/** The programme page: every door leads somewhere, every sheet is complete. */

const all = DEPARTMENTS.flatMap((d) => notions(d.id).map((n) => ({ d, n })));
const unique = (list: string[]) => new Set(list).size === list.length;

describe("l'immeuble", () => {
  it("huit domaines, numérotés de 1 à 8, dont les poids font 100", () => {
    expect(DEPARTMENTS.map((d) => d.number).sort()).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    for (const year of ["2024", "2027"] as const) expect(DEPARTMENTS.reduce((sum, d) => sum + d.weights[year], 0)).toBeCloseTo(100, 5);
  });
  it("les liens et les acteurs mènent à des bureaux qui existent", () => {
    for (const d of DEPARTMENTS) {
      expect(d.links.length, d.id).toBeGreaterThan(0);
      for (const l of d.links) { expect(department(l.to), `${d.id} vers ${l.to}`).toBeDefined(); expect(l.to).not.toBe(d.id); }
      for (const o of d.objectives) expect(o.code.startsWith(`${d.number}.`), o.code).toBe(true);
    }
    for (const s of STAKEHOLDERS) for (const id of s.departments) expect(department(id), `${s.id} vers ${id}`).toBeDefined();
  });
  it("un bureau ouvert a des pièces remplies, un bureau fermé n'annonce aucune notion", () => {
    for (const d of DEPARTMENTS) {
      if (!d.open) { expect(notions(d.id)).toEqual([]); continue; }
      for (const r of rooms(d.id)) expect(notions(d.id).some((n) => n.room === r.id), r.id).toBe(true);
    }
    expect(ACCESS_ROOMS).toHaveLength(6);
  });
});

describe("les notions", () => {
  it("identifiants uniques", () => expect(unique(all.map(({ n }) => n.id))).toBe(true));
  it.each(all.map(({ d, n }) => [n.id, d, n] as const))("%s est complète", (_, d, n) => {
    expect(rooms(d.id).some((r) => r.id === n.room)).toBe(true);
    expect(d.objectives.some((o) => o.code === n.objective), n.objective).toBe(true);
    for (const text of [n.name, n.en, n.short, n.scene, n.trap.belief, n.trap.truth, n.reflex, n.front, n.question.text, n.question.why]) expect(text.trim()).not.toBe("");
    expect(n.keep.length).toBeGreaterThanOrEqual(3);
    expect(n.sources.length).toBeGreaterThan(0);
    expect(n.question.options).toHaveLength(4);
    expect(unique(n.question.options)).toBe(true);
    expect(n.question.options[n.question.answer]).toBeDefined();
    expect(n.links.length).toBeGreaterThan(0);
    for (const l of n.links) { expect(notion(d.id, l.to), `${n.id} vers ${l.to}`).toBeDefined(); expect(l.to).not.toBe(n.id); }
    if (n.diagram.kind === "exchange") { const ids = n.diagram.actors.map((a) => a.id); for (const s of n.diagram.steps) expect(ids).toEqual(expect.arrayContaining([s.from, s.to])); }
    if (n.diagram.kind === "compare") for (const r of n.diagram.rows) expect(r.cells).toHaveLength(n.diagram.columns.length);
  });
  it("la bonne réponse n'est pas toujours à la même place", () => {
    const places = [0, 1, 2, 3].map((i) => all.filter(({ n }) => n.question.answer === i).length);
    for (const count of places) { expect(count, places.join("/")).toBeGreaterThan(all.length * 0.12); expect(count, places.join("/")).toBeLessThan(all.length * 0.45); }
  });
  it("la bonne réponse n'est pas repérable à sa longueur", () => {
    const longest = all.filter(({ n }) => n.question.options.every((o, i) => i === n.question.answer || o.length < n.question.options[n.question.answer].length)).length;
    expect(longest / all.length).toBeLessThan(0.5);
  });
});

describe("les histoires et la recherche", () => {
  it("chaque étape a un bureau et des notions qui existent", () => {
    for (const j of JOURNEYS) for (const s of j.steps) {
      expect(department(s.department), s.title).toBeDefined();
      for (const id of s.notions) expect(notionHome(id), id).toBeDefined();
    }
  });
  it.each([["kerberos", "kerberos"], ["TGT", "kerberos"], ["mfa", "facteurs"], ["fido", "cles-acces"], ["rbac", "rbac"]])("« %s » trouve %s", (query, id) => {
    expect(search(searchEntries(), query).map((r) => r.href)).toContain(`${ATLAS_PATH}/acces/${id}`);
  });
  it("chaque adresse est déclarée publique, et une valeur inconnue ne l'est pas", () => {
    for (const e of searchEntries()) { expect(isPublicPath(e.href), e.href).toBe(true); expect(pageGroup(e.href), e.href).toBe("programme"); }
    expect(isPublicPath(`${ATLAS_PATH}/Zx9_kQ-2bTn7Yw4LmR8sVd1`)).toBe(false);
  });
});

describe("la même demande, six modèles", () => {
  const base: Request = { person: "awa", resource: "dossier", shared: false, night: false, managed: true };
  const outcomes = (r: Partial<Request>) => Object.fromEntries(MODEL_ORDER.map((m) => [m, decide(m, { ...base, ...r }).outcome]));
  it("le partage du propriétaire ne compte qu'en DAC", () => {
    const before = outcomes({ person: "sena" }), after = outcomes({ person: "sena", shared: true });
    expect(before.dac).toBe("ferme"); expect(after.dac).toBe("ouvert");
    for (const m of MODEL_ORDER.filter((m) => m !== "dac")) expect(after[m], m).toBe(before[m]);
  });
  it("l'heure ne change rien pour DAC, MAC et RBAC", () => {
    const day = outcomes({}), night = outcomes({ night: true });
    for (const m of ["dac", "mac", "rbac"] as const) expect(night[m], m).toBe(day[m]);
    expect(day.rubac).toBe("ouvert"); expect(night.rubac).toBe("ferme");
  });
  it("RAdAC sait demander une preuve de plus", () => expect(Object.values(outcomes({ managed: false }))).toContain("preuve"));
});
