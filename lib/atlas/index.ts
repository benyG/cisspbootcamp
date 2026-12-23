import { ACCESS_ROOMS, NOTIONS_A } from "./access-a";
import { NOTIONS_B } from "./access-b";
import { JOURNEYS as JOURNEYS_RAW } from "./journeys";
import { DEPARTMENTS as DEPARTMENTS_RAW, STAKEHOLDERS as STAKEHOLDERS_RAW } from "./office";
import { plain, type SearchEntry } from "./search";
import type { Department, Journey, Notion, Room } from "./types";
import { fr } from "./typography";

export const ATLAS_PATH = "/programme-cissp";

export const DEPARTMENTS = fr(DEPARTMENTS_RAW);
export const STAKEHOLDERS = fr(STAKEHOLDERS_RAW);
export const JOURNEYS = fr(JOURNEYS_RAW);

type Floor = { rooms: Room[]; notions: Notion[] };

/** One entry per department that is written. */
const FLOORS: Record<string, Floor> = fr({ acces: { rooms: ACCESS_ROOMS, notions: [...NOTIONS_A, ...NOTIONS_B] } });

export const department = (id: string): Department | undefined => DEPARTMENTS.find((d) => d.id === id);
export const rooms = (id: string): Room[] => FLOORS[id]?.rooms ?? [];
export const notions = (id: string): Notion[] => FLOORS[id]?.notions ?? [];
export const notion = (dept: string, id: string): Notion | undefined => notions(dept).find((n) => n.id === id);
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

/** What the search box looks through: departments, notions, their other names. */
export function searchEntries(): SearchEntry[] {
  const list: SearchEntry[] = byNumber().map((d) => ({ label: d.name, hint: `Domaine ${d.number}`, href: departmentPath(d.id), words: plain([d.name, d.en, d.en2027 ?? "", d.office, ...d.objectives.map((o) => o.text)].join(" ")) }));
  for (const dept of Object.keys(FLOORS)) {
    for (const n of FLOORS[dept].notions) list.push({ label: n.name, hint: n.en, href: notionPath(dept, n.id), words: plain([n.name, n.en, ...n.alias].join(" ")) });
  }
  return list;
}

export { COMPANY, OUTLINE_SOURCE, OUTLINE_CHANGE } from "./office";
