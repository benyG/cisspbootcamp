import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ACCESS_ROOMS } from "@/lib/atlas/access-a";
import { type Request, MODEL_ORDER, decide } from "@/lib/atlas/decision";
import { ATLAS_PATH, DEPARTMENTS, JOURNEYS, LABS, STAKEHOLDERS, department, neighbour, notionHome, notions, outline, rooms, searchEntries } from "@/lib/atlas";
import { OUTLINE } from "@/lib/atlas/outline";
import { RoomScene } from "@/components/atlas/art";
import { DetailsView } from "@/components/atlas/details";
import { STAGE_H, STAGE_W, beats, crowded, stateAt } from "@/lib/atlas/stage-check";
import { guessTime } from "@/components/atlas/illustration";
import { LabLink } from "@/components/atlas/lab";
import { labUrl } from "@/lib/atlas/labs";
import { search } from "@/lib/atlas/search";
import type { Moves, StageItem } from "@/lib/atlas/types";
import { pageGroup } from "@/lib/ga4/shared";
import { isPublicPath } from "@/lib/public-address";

/** The programme page: every door leads somewhere, every sheet is complete. */

const all = DEPARTMENTS.flatMap((d) => notions(d.id).map((n) => ({ d, n })));
/** "reseau/tls": run one department with -t "reseau/". */
const path = ({ d, n }: { d: { id: string }; n: { id: string } }) => `${d.id}/${n.id}`;
const unique = (list: string[]) => new Set(list).size === list.length;

describe("l'immeuble", () => {
  it("huit domaines, numérotés de 1 à 8, dont les poids font 100", () => {
    expect(DEPARTMENTS.map((d) => d.number).sort()).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    for (const weight of ["weight", "weightBefore"] as const) expect(DEPARTMENTS.reduce((sum, d) => sum + d[weight], 0)).toBeCloseTo(100, 5);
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

describe("le plan d'examen du 15 avril 2027", () => {
  const goals = DEPARTMENTS.flatMap((d) => outline(d.id).map((o) => ({ d, o })));
  it("chaque objectif a ses lignes, et aucune ligne n'est orpheline", () => {
    expect(Object.keys(OUTLINE).sort()).toEqual(goals.map(({ o }) => o.code).sort());
    for (const { o } of goals) { expect(o.lines.length, o.code).toBeGreaterThan(0); expect(unique(o.lines.map((l) => l.text)), o.code).toBe(true); }
  });
  it("chaque ligne mène à une notion écrite", () => {
    for (const { o } of goals) for (const l of o.lines) { expect(l.notions.length, l.text).toBeGreaterThan(0); for (const n of l.notions) expect(n.name, `${o.code} ${l.text} : ${n.href}`).toBeTruthy(); }
  });
  it("chaque notion est citée sous l'objectif qu'elle annonce", () => {
    for (const { d, n } of all) expect(goals.find(({ o }) => o.code === n.objective)?.o.lines.some((l) => l.notions.some((x) => x.href.endsWith(`/${d.id}/${n.id}`))), `${path({ d, n })} : ${n.objective}`).toBe(true);
  });
  it("l'IA n'est jamais présentée comme une nouveauté", () => {
    for (const { o } of goals) for (const l of o.lines) if (l.tag === "new" && /\bIA\b|intelligence artificielle/.test(l.text)) expect(["1.1", "3.7"], l.text).toContain(o.code);
  });
});

describe("les notions", () => {
  it("identifiants uniques", () => {
    const ids = all.map(({ n }) => n.id), places = DEPARTMENTS.flatMap((d) => rooms(d.id).map((r) => r.id));
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
    expect(places.filter((id, i) => places.indexOf(id) !== i)).toEqual([]);
  });
  it.each(DEPARTMENTS.filter((d) => d.open).flatMap((d) => rooms(d.id).map((r) => [`${d.id}/${r.id}`, r.id])))("la pièce %s est dessinée", (_, id) => expect(renderToStaticMarkup(createElement(RoomScene, { id }))).toContain("<svg"));
  it.each(all.map(({ d, n }) => [path({ d, n }), d, n] as const))("%s est complète", (_, d, n) => {
    expect(rooms(d.id).some((r) => r.id === n.room)).toBe(true);
    expect(d.objectives.some((o) => o.code === n.objective), n.objective).toBe(true);
    for (const text of [n.name, n.en, n.short, n.scene, n.trap.belief, n.trap.truth, n.reflex, n.front, n.question.text, n.question.why]) expect(text.trim()).not.toBe("");
    expect(n.keep.length).toBeGreaterThanOrEqual(3);
    expect(n.question.options).toHaveLength(4);
    expect(unique(n.question.options)).toBe(true);
    expect(n.question.options[n.question.answer]).toBeDefined();
    expect(n.links.length).toBeGreaterThan(0);
    for (const l of n.links) { expect(neighbour(d.id, l.to), `${n.id} vers ${l.to}`).toBeDefined(); expect(l.to).not.toBe(n.id); }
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

describe("les détails techniques", () => {
  it("la partie technique est repliée tant qu'on ne l'ouvre pas", () => {
    const html = renderToStaticMarkup(createElement(DetailsView, all[0]!.n.details));
    expect(html).toMatch(/^<details class="[^"]*"><summary>.*<h2>Allons dans les détails<\/h2>.*<\/summary><ol class="at-points">/);
  });
  it.each(all.map(({ d, n }) => [path({ d, n }), n.details] as const))("%s : le fonctionnement, un objet réel, deux ou trois lectures", (_, details) => {
    expect(details.points.length).toBeGreaterThanOrEqual(4);
    for (const p of details.points) { expect(p.title.trim()).not.toBe(""); expect(p.text.length, p.title).toBeLessThan(420); }
    expect(details.specimen.lines.length).toBeGreaterThanOrEqual(4);
    expect(unique(details.specimen.lines.map((l) => l.code))).toBe(true);
    for (const l of details.specimen.lines) expect(l.note.trim(), l.code).not.toBe("");
    expect(details.further.length).toBeGreaterThanOrEqual(2);
    expect(details.further.length).toBeLessThanOrEqual(3);
    for (const f of details.further) { expect(new URL(f.url).protocol, f.name).toBe("https:"); expect(f.why.trim()).not.toBe(""); }
  });
  it("on lit les détails avant ce qu'il faut retenir", () => {
    const page = readFileSync("app/(public)/programme-cissp/[departement]/[notion]/page.tsx", "utf8");
    expect(page.indexOf("<DetailsView")).toBeGreaterThan(0);
    expect(page.indexOf("<DetailsView")).toBeLessThan(page.indexOf('"at-three"'));
  });
  it("un code cité garde ses espaces d'origine", () => {
    for (const { n } of all) for (const l of n.details.specimen.lines) expect(l.code).not.toContain("\u00a0");
  });
});

describe("les exercices CTF Factory", () => {
  const list = Object.entries(LABS);
  it("les 60 liens validés mènent chacun à une notion écrite", () => {
    expect(list).toHaveLength(60);
    expect(list.map(([id]) => id).filter((id) => !all.some((x) => path(x) === id))).toEqual([]);
    expect(unique(list.map(([, lab]) => lab.does))).toBe(true);
  });
  it.each(list)("%s : la bonne leçon, avec le compte nécessaire annoncé", (_, lab) => {
    const url = new URL(labUrl(lab));
    expect(url.origin + url.pathname).toBe("https://ctffactory.com/set-language");
    expect(url.searchParams.get("return_to")).toMatch(/^\/learn\/[A-Z]{3}\/card\/[A-Z]{2,3}-K?\d+\?utm_source=cisspbootcamp&/);
    const html = renderToStaticMarkup(createElement(LabLink, { lab }));
    expect(html).toContain({ free: "Compte gratuit", learner: "payant", read: "Sans compte" }[lab.access]);
    expect(html).toContain(lab.access === "read" ? "Lire la leçon sur CTFFactory" : "Générer un lab pratique sur CTFFactory");
  });
});

describe("ce qui bouge", () => {
  const stages: [string, StageItem[], Moves[]][] = all.flatMap(({ d, n }) => [
    ...(n.illustration?.kind === "stage" ? n.illustration.cases.map((c): [string, StageItem[], Moves[]] => [`${path({ d, n })} / ${c.name}`, c.items, c.frames]) : []),
    ...(n.diagram.kind === "flow" && n.diagram.stage ? [[path({ d, n }), n.diagram.stage.items, n.diagram.stage.frames] as [string, StageItem[], Moves[]]] : []),
  ]);
  it.each(all.map(({ d, n }) => [path({ d, n }), n] as const))("%s ne se contente pas d'un tableau", async (_, n) => {
    if (n.diagram.kind === "compare") expect(n.illustration).toBeDefined();
    if (n.diagram.kind === "flow") expect(n.diagram.stage?.frames).toHaveLength(n.diagram.steps.length);
    if (n.illustration?.kind === "widget") {
      const { default: Widgets } = await import(`../components/atlas/widgets/${n.illustration.floor}.tsx`);
      expect(renderToStaticMarkup(createElement(Widgets, { name: n.illustration.name })), n.illustration.name).not.toBe("");
    }
  });
  it.each(stages)("%s : rien ne se cache", (_, items, frames) => expect(crowded(items, frames)).toEqual([]));
  it.each(stages)("%s : le navigateur voit la même scène que le serveur", (_, items, moves) => {
    const frames = beats(moves);
    // A key whose value is undefined does not survive the trip.
    const received = JSON.parse(JSON.stringify(frames)) as typeof frames;
    frames.forEach((_f, step) => expect(stateAt(items, received, step)).toEqual(stateAt(items, frames, step)));
    for (const f of frames) for (const look of Object.values(f.set ?? {})) expect(Object.values(look)).not.toContain(undefined);
  });
  it.each(stages)("%s : tout ce qui bouge existe et reste en scène", (_, items, moves) => {
    const frames = beats(moves);
    // The first moment is on the page before it is seen: nothing may play there.
    expect(moves[0].then).toBeUndefined();
    const ids = items.map((i) => i.id);
    expect(unique(ids)).toBe(true);
    for (const f of frames) {
      for (const id of Object.keys(f.set ?? {})) expect(ids).toContain(id);
      for (const w of f.wires ?? []) expect(ids).toEqual(expect.arrayContaining([w.from, w.to]));
    }
    frames.forEach((f, step) => {
      const now = stateAt(items, frames, step);
      for (const i of now) {
        if (i.say) expect(i.say.length, i.say).toBeLessThanOrEqual(24);
        if (i.prop === "console") for (const l of (i.state ?? "").split("|")) expect(l.replace("!", "").length, l).toBeLessThanOrEqual(15);
        if (i.say) expect(i.hidden, `${i.id} parle sans être là`).toBeFalsy();
        const leaves = i.prop === "person" && (i.x < 0 || i.x > STAGE_W);
        if (!i.hidden && !leaves) { expect(i.x).toBeGreaterThanOrEqual(14); expect(i.x).toBeLessThanOrEqual(STAGE_W - 14); expect(i.y).toBeLessThanOrEqual(STAGE_H); }
      }
      for (const w of f.wires ?? []) for (const id of [w.from, w.to]) expect(now.find((i) => i.id === id)!.hidden, `étape ${step + 1}, fil vers ${id}`).toBeFalsy();
    });
  });
  it("le temps pour deviner suit la longueur", () => {
    expect(guessTime(26 ** 4, 1e11)).toBe("moins d’une seconde");
    expect(guessTime(26 ** 15, 1e11)).toBe("266 ans");
  });
});

/* The exam speaks US law first. Canada and Quebec may illustrate; France and the EU do not. */
describe("le contexte juridique", () => {
  const ABROAD = /\b(CNIL|ANSSI|ENISA|CEPD|EDPB|eIDAS|Cofrac|Arcep|NIS ?2|TIBER-EU|SecNumCloud)\b|gouv\.fr|legifrance|europa\.eu|€|\beuros?\b/i;
  const files = ["lib/atlas", "components/atlas"].flatMap((dir) => readdirSync(dir, { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f)).map((f) => join(dir, f)));
  const lines = files.flatMap((f) => readFileSync(f, "utf8").split("\n").map((text, i) => ({ at: `${f.replaceAll("\\", "/")}:${i + 1}`, text })));
  it("aucun texte ni organisme français ou européen, aucun montant en euros", () => {
    expect(files.length).toBeGreaterThan(50);
    expect(lines.filter((l) => ABROAD.test(l.text) && !l.at.startsWith("lib/atlas/typography.ts")).map((l) => l.at)).toEqual([]);
  });
  it("le GDPR n'est nommé que là où le programme officiel le cite", () => {
    const found = lines.filter((l) => /\b(GDPR|RGPD)\b/.test(l.text)).map((l) => l.at.split(":")[0]);
    expect(found.filter((f) => !f.startsWith("lib/atlas/gouvernance/a-"))).toEqual([]);
    expect(found.length).toBeLessThanOrEqual(2);
  });
});

describe("les histoires et la recherche", () => {
  it("chaque étape a un bureau et des notions qui existent", () => {
    for (const j of JOURNEYS) for (const s of j.steps) {
      expect(department(s.department), s.title).toBeDefined();
      for (const id of s.notions) expect(notionHome(id), id).not.toBeNull();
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
