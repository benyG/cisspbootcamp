/** What the page and the server both need to know; no server code here. */
export const PROGRAMME_KINDS = ["test", "exam"] as const;
export type ProgrammeKind = (typeof PROGRAMME_KINDS)[number];

/** Always five (Ben, 23/12/2026). */
export const PROGRAMME_QUESTIONS = 5;
export const EXAM_MINUTES = 8;

/** Placements "programme-5-exam": kept apart from the general CISSP tests and their statistics. */
export const PROGRAMME_PREFIX = "programme-";
export const isProgramme = (placement: string) => placement.startsWith(PROGRAMME_PREFIX);
export const NOT_PROGRAMME = { NOT: { placement: { startsWith: PROGRAMME_PREFIX } } };
