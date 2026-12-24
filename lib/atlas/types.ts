/**
 * The CISSP programme drawn as an organisation (Ben, 23/12/2026).
 *
 * Content lives here, apart from the drawing (components/atlas). Four levels:
 * the head office, a department (one exam domain), a notion, a piece of it.
 * Every text is original; nothing is copied from a book or an exam.
 */

export type Objective = { code: string; text: string };

export type DepartmentLink = { to: string; why: string };

export type Department = {
  id: string;
  number: number;
  /** The exam domain. */
  name: string;
  en: string;
  /** What it is in the building. */
  office: string;
  mission: string;
  /** Who runs it in the story. */
  lead: string;
  /** Percent of the exam from 15 April 2027, the outline these pages follow. */
  weight: number;
  /** Until that day. */
  weightBefore: number;
  objectives: Objective[];
  links: DepartmentLink[];
  /** True once its notions are written (worked out in index.ts). */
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
  | { kind: "flow"; steps: { title: string; text: string }[]; loop?: boolean; stage?: FlowStage }
  | { kind: "compare"; columns: string[]; rows: { label: string; cells: string[] }[] }
  | { kind: "crossover" }
  | { kind: "matrix" }
  | { kind: "decision"; model: DecisionModel };

/** Who can stand on the stage. */
export type Who = "awa" | "idriss" | "sena" | "mariam" | "guard" | "admin" | "visitor" | "courier" | "thief" | "nadege" | "samuel" | "lina" | "koffi" | "oumar" | "fatou" | "theo" | "auditor" | "member" | "police";

/** What can change from one frame to the next. */
export type Look = { x?: number; y?: number; flip?: boolean; state?: string; label?: string; say?: string; hidden?: boolean };

export type StageItem = {
  id: string;
  prop: "person" | "door" | "mantrap" | "server" | "router" | "app" | "laptop" | "phone" | "key" | "card" | "ticket" | "folder" | "sheet" | "vault" | "camera" | "clock" | "cloud" | "account" | "desk" | "robot" | "coins" | "flame"
    | "wall" | "envelope" | "disk" | "shield" | "book" | "bug" | "building" | "truck" | "parcel" | "scales" | "gauge" | "padlock" | "tape" | "shredder" | "antenna" | "lens" | "battery" | "generator" | "extinguisher" | "chip" | "seal" | "siren" | "chart" | "screen" | "machine" | "block" | "code"
    | "fence" | "lamp" | "aircon" | "usb" | "quantum" | "switch" | "satellite" | "console" | "border";
  who?: Who;
  flip?: boolean;
  size?: number;
  /** Bottom centre, on a stage of 400 by 230; the floor is at 203. */
  x: number;
  y: number;
} & Look;

export type Wire = { from: string; to: string; tone?: "ok" | "bad" };

/** One gesture: only what changes since the previous one. A bubble lasts one gesture. */
export type Beat = { set?: Record<string, Look>; wires?: Wire[] };

/** One moment, with its words. `then`: gestures that follow by themselves while the same words stay. */
export type Moves = Beat & { then?: Beat[] };
export type Frame = Moves & { title: string; text: string };

export type StageCase = { name: string; items: StageItem[]; frames: Frame[]; lesson?: string };

/** The picture above a sequence: one frame per step, the words are the steps'. */
export type FlowStage = { items: StageItem[]; frames: Moves[] };

/** What moves on a sheet whose diagram is only a table. */
export type Illustration = { kind: "stage"; cases: StageCase[] } | { kind: "factors" } | { kind: "strength" }
  /** Something to handle, drawn in components/atlas/widgets/<floor>.tsx. */
  | { kind: "widget"; floor: string; name: string; title: string };

/** "Allons dans les détails": the same notion, at the level of someone who runs it. */
export type Details = {
  points: { title: string; text: string }[];
  /** A real artefact, read line by line. */
  specimen: { title: string; lines: { code: string; note: string }[] };
  /** Two or three places to read further. */
  further: { name: string; url: string; why: string }[];
};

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
  /** Another notion of this domain ("rbac"), or of another one ("acces/rbac"). */
  links: { to: string; why: string }[];
  /** Front of the revision card. */
  front: string;
  illustration?: Illustration;
  details: Details;
};

/** As written in the content files; the details and the pictures are kept apart. */
export type NotionText = Omit<Notion, "details" | "illustration">;

/** One writing unit: a few rooms of a department. */
export type Wing = { texts: NotionText[]; details: Record<string, Details>; pictures: Record<string, Illustration>; stages: Record<string, FlowStage> };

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
  /** Who walks through the building. */
  who: Who;
  intro: string;
  steps: JourneyStep[];
  lesson: string;
};
