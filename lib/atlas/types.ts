/**
 * The CISSP programme drawn as an organisation (Ben, 23/12/2026).
 *
 * Content lives here, apart from the drawing (components/atlas). Four levels:
 * the head office, a department (one exam domain), a notion, a piece of it.
 * Every text is original; nothing is copied from a book or an exam.
 */

/** The outline in force until 14 April 2027, and the next one. */
export type OutlineYear = "2024" | "2027";

export type Objective = { code: string; text: string };

export type DepartmentLink = { to: string; why: string };

export type Department = {
  id: string;
  number: number;
  /** The exam domain. */
  name: string;
  en: string;
  /** Only when the 2027 outline renames it. */
  en2027?: string;
  /** What it is in the building. */
  office: string;
  mission: string;
  /** Who runs it in the story. */
  lead: string;
  weights: Record<OutlineYear, number>;
  objectives: Objective[];
  /** Mentions the 2027 outline adds. */
  added2027: string[];
  links: DepartmentLink[];
  /** True once its rooms and notions are written. */
  open: boolean;
};

export type Stakeholder = {
  id: string;
  name: string;
  en: string;
  where: "inside" | "outside";
  role: string;
  decides: string;
  trap: string;
  departments: string[];
};

export type Room = {
  id: string;
  name: string;
  /** The question asked in this room. */
  question: string;
  intro: string;
};

export type Actor = { id: string; name: string; icon: "person" | "browser" | "server" | "key" | "phone" | "badge" | "book" | "app" };

export type DecisionModel = "dac" | "mac" | "rbac" | "rubac" | "abac" | "radac";

export type Diagram =
  | { kind: "exchange"; actors: Actor[]; steps: { from: string; to: string; label: string; detail: string }[] }
  | { kind: "flow"; steps: { title: string; text: string }[]; loop?: boolean }
  | { kind: "compare"; columns: string[]; rows: { label: string; cells: string[] }[] }
  | { kind: "crossover" }
  | { kind: "matrix" }
  | { kind: "decision"; model: DecisionModel };

export type Notion = {
  id: string;
  room: string;
  name: string;
  en: string;
  /** Exam objective, same numbering in both outlines. */
  objective: string;
  /** Other words a visitor may search. */
  alias: string[];
  /** One sentence to know. */
  short: string;
  /** The same thing, seen in the building. */
  scene: string;
  diagram: Diagram;
  keep: string[];
  trap: { belief: string; truth: string };
  /** The manager's reflex the exam expects. */
  reflex: string;
  question: { text: string; options: string[]; answer: number; why: string };
  links: { to: string; why: string }[];
  /** Front of the revision card. */
  front: string;
  sources: { name: string; url?: string }[];
};

export type JourneyStep = {
  department: string;
  title: string;
  text: string;
  /** Who decides here. */
  decides: string;
  reflex: string;
  /** Notions opened by this step ("acces/kerberos"). */
  notions: string[];
};

export type Journey = {
  id: string;
  name: string;
  who: string;
  intro: string;
  steps: JourneyStep[];
  lesson: string;
};
