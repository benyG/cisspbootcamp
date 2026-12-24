import { ACCESS_ROOMS, NOTIONS_A } from "./access-a";
import { NOTIONS_B } from "./access-b";
import { ACCESS_DETAILS_A } from "./access-details-a";
import { ACCESS_DETAILS_B } from "./access-details-b";
import { ACCESS_FLOW_STAGES, ACCESS_ILLUSTRATIONS } from "./access-stages";
import { WING as gouvernanceA } from "./gouvernance/a";
import { WING as gouvernanceB } from "./gouvernance/b";
import { WING as actifsA } from "./actifs/a";
import { WING as actifsB } from "./actifs/b";
import { WING as architectureA } from "./architecture/a";
import { WING as architectureB } from "./architecture/b";
import { WING as architectureC } from "./architecture/c";
import { WING as reseauA } from "./reseau/a";
import { WING as reseauB } from "./reseau/b";
import { WING as reseauC } from "./reseau/c";
import { WING as evaluationA } from "./evaluation/a";
import { WING as evaluationB } from "./evaluation/b";
import { WING as operationsA } from "./operations/a";
import { WING as operationsB } from "./operations/b";
import { WING as operationsC } from "./operations/c";
import { WING as logicielA } from "./logiciel/a";
import { WING as logicielB } from "./logiciel/b";
import { ROOMS as GOUVERNANCE } from "./gouvernance/rooms";
import { ROOMS as ACTIFS } from "./actifs/rooms";
import { ROOMS as ARCHITECTURE } from "./architecture/rooms";
import { ROOMS as RESEAU } from "./reseau/rooms";
import { ROOMS as EVALUATION } from "./evaluation/rooms";
import { ROOMS as OPERATIONS } from "./operations/rooms";
import { ROOMS as LOGICIEL } from "./logiciel/rooms";
import { JOURNEYS as JOURNEYS_RAW } from "./journeys";
import { LABS as LABS_RAW } from "./labs";
import { OUTLINE } from "./outline";
import { DEPARTMENTS as DEPARTMENTS_RAW, STAKEHOLDERS as STAKEHOLDERS_RAW } from "./office";
import { plain, type SearchEntry } from "./search";
import { sendable } from "./stage-check";
import type { Department, FlowStage, Illustration, Journey, Notion, Room, Wing } from "./types";
import { fr } from "./typography";

export const ATLAS_PATH = "/programme-cissp";

type Floor = { rooms: Room[]; notions: Notion[] };

const still = (s?: FlowStage) => s && { ...s, frames: sendable(s.frames) };
const picture = (p?: Illustration) => (p?.kind === "stage" ? { ...p, cases: p.cases.map((c) => ({ ...c, frames: sendable(c.frames) })) } : p);

/** A notion is written in three places: its text, its technical details, what moves on its page. */
const assemble = (rooms: Room[], wings: Wing[]): Floor => ({
  rooms,
  notions: wings.flatMap((w) => w.texts.map((n) => ({ ...n, diagram: n.diagram.kind === "flow" ? { ...n.diagram, stage: still(w.stages[n.id]) } : n.diagram, illustration: picture(w.pictures[n.id]), details: w.details[n.id] })))
    // The wings are written apart; the visit follows the rooms.
    .sort((a, b) => rooms.findIndex((r) => r.id === a.room) - rooms.findIndex((r) => r.id === b.room)),
});

/** One entry per department. A department opens as soon as it has notions. */
const FLOORS: Record<string, Floor> = fr({
  acces: assemble(ACCESS_ROOMS, [{ texts: [...NOTIONS_A, ...NOTIONS_B], details: { ...ACCESS_DETAILS_A, ...ACCESS_DETAILS_B }, pictures: ACCESS_ILLUSTRATIONS, stages: ACCESS_FLOW_STAGES }]),
  gouvernance: assemble(GOUVERNANCE, [gouvernanceA, gouvernanceB]),
  actifs: assemble(ACTIFS, [actifsA, actifsB]),
  architecture: assemble(ARCHITECTURE, [architectureA, architectureB, architectureC]),
  reseau: assemble(RESEAU, [reseauA, reseauB, reseauC]),
  evaluation: assemble(EVALUATION, [evaluationA, evaluationB]),
  operations: assemble(OPERATIONS, [operationsA, operationsB, operationsC]),
  logiciel: assemble(LOGICIEL, [logicielA, logicielB]),
});

export const DEPARTMENTS: Department[] = fr(DEPARTMENTS_RAW).map((d) => ({ ...d, open: FLOORS[d.id].notions.length > 0 }));
export const STAKEHOLDERS = fr(STAKEHOLDERS_RAW);
export const JOURNEYS = fr(JOURNEYS_RAW);
export const LABS = fr(LABS_RAW);

export const department = (id: string): Department | undefined => DEPARTMENTS.find((d) => d.id === id);
export const rooms = (id: string): Room[] => FLOORS[id]?.rooms ?? [];
export const notions = (id: string): Notion[] => FLOORS[id]?.notions ?? [];
export const notion = (dept: string, id: string): Notion | undefined => notions(dept).find((n) => n.id === id);
/** Follows a link written in a notion: "rbac" next door, "acces/rbac" in another department. */
export function neighbour(dept: string, to: string): { notion: Notion; href: string; department?: Department } | undefined {
  const [where, id] = to.includes("/") ? to.split("/") : [dept, to];
  const n = notion(where, id);
  return n && { notion: n, href: notionPath(where, id), department: where === dept ? undefined : department(where) };
}
export const journey = (id: string): Journey | undefined => JOURNEYS.find((j) => j.id === id);

/** Departments in the order of the exam. */
export const byNumber = (): Department[] => [...DEPARTMENTS].sort((a, b) => a.number - b.number);

export const departmentPath = (id: string) => `${ATLAS_PATH}/${id}`;
export const notionPath = (dept: string, id: string) => `${ATLAS_PATH}/${dept}/${id}`;
export const journeyPath = (id: string) => `${ATLAS_PATH}/parcours/${id}`;

/** Where a journey's notion lives: every one of them belongs to a written department. */
export function notionHome(id: string): string | null {
  return Object.keys(FLOORS).find((dept) => FLOORS[dept].notions.some((n) => n.id === id)) ?? null;
}

/** The official outline of one domain, each line with the notions that teach it. */
export function outline(dept: string) {
  return (department(dept)?.objectives ?? []).map((o) => ({
    ...o,
    lines: (OUTLINE[o.code] ?? []).map(({ text, tag, to }) => ({ text, tag, notions: to.map((id) => {
      const [home, key] = id.includes("/") ? id.split("/") : [dept, id];
      return { id: key, name: notions(home).find((n) => n.id === key)?.name, href: notionPath(home, key) };
    }) })),
  }));
}

/** What the search box looks through: departments, notions, their other names. */
export function searchEntries(): SearchEntry[] {
  const list: SearchEntry[] = byNumber().map((d) => ({ label: d.name, hint: `Domaine ${d.number}`, href: departmentPath(d.id), words: plain([d.name, d.en, d.office, ...d.objectives.map((o) => o.text)].join(" ")) }));
  for (const dept of Object.keys(FLOORS)) {
    for (const n of FLOORS[dept].notions) list.push({ label: n.name, hint: n.en, href: notionPath(dept, n.id), words: plain([n.name, n.en, ...n.alias].join(" ")) });
  }
  return list;
}

export { COMPANY, OUTLINE_SOURCE, OUTLINE_DATE } from "./office";
