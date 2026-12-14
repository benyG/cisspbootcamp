import { z } from "zod";

import { type CycleOutput, METRICS, type Measurements, type Metric, PLAN_STATUS_LABEL, type PlanItem, type PlanStatus, countOf, fitTo, latest } from "./rules";

/**
 * The end of the loop (Ben, 08/12, lot 4e): when a week ends, Claude
 * writes its report (objectives reached or missed, what worked, what did
 * not, the decisions Ben owes) and updates the system's memory: a short
 * list of lessons, each tied to the evidence it came from, that the next
 * cycles and the daily reviews read. Ben can pin or forget a lesson.
 * Pure: the figures the report rests on, the model's answer, how memory
 * merges, the e-mail. Tested.
 */

// --- What the code knows at the end of the week ---------------------------------------

export type FinalResult = { key: string; title: string; metric: Metric; target: number; actual: number; reached: boolean };

/** Each objective against the last count of the week. */
export function finalResults(objectives: CycleOutput["objectives"], measurements: Measurements): FinalResult[] {
  const counts = latest(measurements);
  return objectives.map((o) => {
    const actual = countOf(counts, o);
    return { key: o.key, title: o.title, metric: o.metric, target: o.target, actual, reached: actual >= o.target };
  });
}

/** How the plan ended: a count per status, and the share done among what was not dropped. */
export function planOutcome(plan: readonly PlanItem[]): { counts: Partial<Record<PlanStatus, number>>; total: number; doneShare: number } {
  const counts: Partial<Record<PlanStatus, number>> = {};
  for (const p of plan) counts[p.status] = (counts[p.status] ?? 0) + 1;
  const kept = plan.length - (counts.skipped ?? 0);
  return { counts, total: plan.length, doneShare: kept > 0 ? (counts.done ?? 0) / kept : 0 };
}

// --- Memory -------------------------------------------------------------------------

export const MEMORY_KEY = "cycle_memory";
export const MAX_LESSONS = 20;

export const lessonSchema = z.object({
  id: z.string().max(12),
  text: z.string().max(300),
  /** The figures or facts it rests on. */
  evidence: z.string().max(300),
  /** The week it was learned or last confirmed. */
  weekKey: z.string().max(10),
  confidence: z.enum(["low", "medium", "high"]),
  /** Kept whatever the model says (Ben pinned it). */
  pinned: z.boolean().default(false),
});
export type Lesson = z.infer<typeof lessonSchema>;
export const CONFIDENCE_LABEL: Record<Lesson["confidence"], string> = { low: "à confirmer", medium: "probable", high: "établie" };

export function resolveMemory(raw: unknown): Lesson[] {
  const parsed = z.array(lessonSchema).safeParse(raw ?? []);
  return parsed.success ? parsed.data : [];
}

// --- What Claude answers ------------------------------------------------------------

export const reportOutputSchema = z.object({
  /** One or two sentences: the week in a nutshell. */
  verdict: z.string().max(600),
  objectives: z.array(z.object({ key: z.string().max(24), comment: z.string().max(300) })).max(5),
  worked: z.array(z.string().max(240)).max(5),
  didNot: z.array(z.string().max(240)).max(5),
  /** For next week, in order. */
  next: z.array(z.string().max(240)).max(5),
  /** What only Ben can decide. */
  forBen: z.array(z.string().max(240)).max(4),
  /**
   * The memory after this week: « keep » an existing lesson as is,
   * « update » it (new text, evidence, confidence), « drop » it, or « add »
   * a new one (id "").
   */
  memory: z.array(z.object({
    action: z.enum(["keep", "update", "drop", "add"]),
    id: z.string().max(12),
    text: z.string().max(300),
    evidence: z.string().max(300),
    confidence: z.enum(["low", "medium", "high"]),
  })).max(30),
});

/** Fits the week's report to reportOutputSchema's limits before validation (see fitCycleOutput, #191). It decides nothing on its own: it is read by Ben. */
export function fitReportOutput(raw: unknown): unknown {
  return fitTo(reportOutputSchema, raw);
}
export type ReportOutput = z.infer<typeof reportOutputSchema>;

export const REPORT_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["verdict", "objectives", "worked", "didNot", "next", "forBen", "memory"],
  properties: {
    verdict: { type: "string" },
    objectives: { type: "array", items: { type: "object", additionalProperties: false, required: ["key", "comment"], properties: { key: { type: "string" }, comment: { type: "string" } } } },
    worked: { type: "array", items: { type: "string" } },
    didNot: { type: "array", items: { type: "string" } },
    next: { type: "array", items: { type: "string" } },
    forBen: { type: "array", items: { type: "string" } },
    memory: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["action", "id", "text", "evidence", "confidence"],
        properties: { action: { type: "string", enum: ["keep", "update", "drop", "add"] }, id: { type: "string" }, text: { type: "string" }, evidence: { type: "string" }, confidence: { type: "string", enum: ["low", "medium", "high"] } },
      },
    },
  },
} as const;

/**
 * The memory after the week: the model's keep / update / drop / add,
 * applied to the current lessons. A pinned lesson is never dropped nor
 * rewritten; a lesson the model does not mention is kept; new lessons
 * get an id; at most MAX_LESSONS, pinned first, then the most recent.
 */
export function mergeMemory(current: readonly Lesson[], ops: ReportOutput["memory"], weekKey: string): Lesson[] {
  const byId = new Map(current.map((l) => [l.id, { ...l }]));
  let n = current.reduce((m, l) => Math.max(m, Number.parseInt(l.id.replace(/\D/g, ""), 10) || 0), 0);
  const added: Lesson[] = [];
  for (const op of ops) {
    const existing = byId.get(op.id);
    if (op.action === "add") {
      if (!op.text.trim()) continue;
      added.push({ id: `l${++n}`, text: op.text.trim(), evidence: op.evidence.trim(), weekKey, confidence: op.confidence, pinned: false });
    } else if (existing && !existing.pinned) {
      if (op.action === "drop") byId.delete(op.id);
      else if (op.action === "update" && op.text.trim()) byId.set(op.id, { ...existing, text: op.text.trim(), evidence: op.evidence.trim() || existing.evidence, confidence: op.confidence, weekKey });
      else if (op.action === "keep") byId.set(op.id, { ...existing, weekKey });
    }
  }
  const all = [...byId.values(), ...added];
  const pinned = all.filter((l) => l.pinned);
  const rest = all.filter((l) => !l.pinned).sort((a, b) => b.weekKey.localeCompare(a.weekKey));
  return [...pinned, ...rest].slice(0, MAX_LESSONS);
}

/** The memory as the strategist reads it, in the cycle and review prompts. */
export function memoryForPrompt(lessons: readonly Lesson[]): string {
  if (!lessons.length) return "MÉMOIRE du système : vide (aucune leçon tirée des semaines passées).";
  return `MÉMOIRE du système (leçons tirées des semaines passées ; « épinglée » = Ben y tient) :\n${lessons.map((l) => `- [${l.id}] ${l.text} (preuve : ${l.evidence} ; ${CONFIDENCE_LABEL[l.confidence]}, semaine du ${l.weekKey}${l.pinned ? ", épinglée" : ""})`).join("\n")}`;
}

// --- The report as stored and sent --------------------------------------------------------

export type CycleReport = Omit<ReportOutput, "memory"> & {
  results: FinalResult[];
  plan: { counts: Partial<Record<PlanStatus, number>>; total: number; doneShare: number };
  adjustments: { applied: number; proposed: number; refused: number; reverted: number };
  /** Lot 5b: the week's test between visuals, when there was one. */
  test?: Array<{ media: "photo" | "animation" | "carousel"; posts: number; published: number; visitors: number; leads: number }>;
  /** Lot 5b: each applied adjustment, and how the objectives it served moved after it (+ = caught up on the curve). */
  effects?: Array<{ adjustment: string; objective: string; change: number }>;
  /** Lessons added, updated and dropped this week. */
  memoryChanges: { added: number; updated: number; dropped: number };
  writtenAt: string;
};

/** Ben's e-mail: short, the figures first, then what to do. */
/** The body of a week's report, without its heading nor its link: the e-mail and the Monday report share it. */
export function reportLines(report: CycleReport): string[] {
  const reached = report.results.filter((r) => r.reached).length;
  const lines = [
    report.verdict,
    "",
    `Objectifs : ${reached} atteint${reached > 1 ? "s" : ""} sur ${report.results.length}`,
    ...report.results.map((r) => {
      const comment = report.objectives.find((o) => o.key === r.key)?.comment;
      return `- ${r.reached ? "✓" : "✗"} ${r.title} : ${r.actual} / ${r.target} (${METRICS[r.metric]})${comment ? ` — ${comment}` : ""}`;
    }),
    "",
    `Plan : ${report.plan.counts.done ?? 0} action${(report.plan.counts.done ?? 0) > 1 ? "s" : ""} faite${(report.plan.counts.done ?? 0) > 1 ? "s" : ""} sur ${report.plan.total}${Object.entries(report.plan.counts).filter(([s]) => s !== "done").map(([s, n]) => `, ${n} ${PLAN_STATUS_LABEL[s as PlanStatus].toLowerCase()}`).join("")}.`,
    `Ajustements : ${report.adjustments.applied} appliqué(s), ${report.adjustments.proposed} resté(s) en attente, ${report.adjustments.refused} refusé(s), ${report.adjustments.reverted} annulé(s).`,
  ];
  const list = (title: string, items: string[]) => (items.length ? ["", title, ...items.map((i) => `- ${i}`)] : []);
  lines.push(...list("Ce qui a marché", report.worked), ...list("Ce qui n’a pas marché", report.didNot), ...list("Pour la semaine prochaine", report.next), ...list("À vous de décider", report.forBen));
  if (report.test?.length) lines.push("", `Test entre visuels : ${report.test.map((a) => `${a.media === "photo" ? "photo" : a.media === "carousel" ? "carrousel" : "vidéo animée"} ${a.leads} prospect(s) et ${a.visitors} visiteur(s) pour ${a.published} post(s) publié(s)`).join(" ; ")}.`);
  const m = report.memoryChanges;
  if (m.added + m.updated + m.dropped) lines.push("", `Mémoire : ${m.added} leçon(s) ajoutée(s), ${m.updated} mise(s) à jour, ${m.dropped} oubliée(s).`);
  return lines;
}

export function reportEmail(weekKey: string, report: CycleReport, appUrl: string): { subject: string; text: string } {
  const reached = report.results.filter((r) => r.reached).length;
  const lines = [`Bilan de la semaine du ${weekKey}`, "", ...reportLines(report), "", `Le détail : ${appUrl}/admin/cycle?s=${weekKey}`];
  return { subject: `Bilan de la semaine : ${reached}/${report.results.length} objectifs atteints`, text: lines.join("\n") };
}

/**
 * The cycle's part of the Monday report (audit, 10/12): the analyst is
 * merged into the cycle, so Ben reads one e-mail a week. Last week's
 * report, then this week's diagnosis, objectives and what is his.
 */
export function mondayCycleLines(input: { last: { weekKey: string; report: CycleReport } | null; current: { weekKey: string; output: CycleOutput; plan: readonly PlanItem[] } | null; appUrl: string }): string[] {
  const base = input.appUrl.replace(/\/$/, "");
  const out: string[] = [];
  if (input.last) out.push(`Bilan de la semaine dernière (cycle du ${input.last.weekKey}) :`, ...reportLines(input.last.report), "");
  if (input.current) {
    const c = input.current.output;
    const ben = input.current.plan.filter((p) => p.status === "waiting_ben");
    out.push(
      "Cette semaine (cycle écrit ce matin) :",
      c.summary,
      "",
      `Diagnostic : ${c.strategy.diagnosis}`,
      "",
      "Objectifs :",
      ...c.objectives.map((o) => `- ${o.title} : ${o.target} (${METRICS[o.metric]})`),
      "",
      `Message clé : ${c.communication.keyMessage}`,
      ...(ben.length ? ["", `À vous cette semaine (${ben.length}) :`, ...ben.map((p) => `- ${["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"][p.day]} : ${p.title}`)] : []),
      `Le plan complet : ${base}/admin/cycle`,
      "",
    );
  }
  return out;
}
