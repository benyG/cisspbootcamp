import { describe, expect, it } from "vitest";

import { type CycleReport, type Lesson, finalResults, fitReportOutput, reportOutputSchema, memoryForPrompt, mergeMemory, planOutcome, reportEmail, resolveMemory } from "@/lib/cycle/report";
import type { PlanItem } from "@/lib/cycle/rules";

const lesson = (over: Partial<Lesson>): Lesson => ({ id: "l1", text: "Les carrousels ramènent plus que les posts texte.", evidence: "3 carrousels : 9 prospects ; 4 textes : 2", weekKey: "2026-11-30", confidence: "medium", pinned: false, ...over });
const op = (over: Partial<{ action: "keep" | "update" | "drop" | "add"; id: string; text: string; evidence: string; confidence: "low" | "medium" | "high" }>) => ({ action: "keep" as const, id: "", text: "", evidence: "", confidence: "low" as const, ...over });

describe("finalResults and planOutcome", () => {
  it("compares each objective with the last count", () => {
    const r = finalResults([{ key: "a1", title: "12 analyses", metric: "analyses", target: 12, why: "" }, { key: "a2", title: "2 inscrits", metric: "paid", target: 2, why: "" }], { "2026-12-12": { analyses: 9, paid: 1 }, "2026-12-13": { analyses: 13, paid: 1 } });
    expect(r.map((x) => [x.actual, x.reached])).toEqual([[13, true], [1, false]]);
  });

  it("counts the plan by status, done among what was kept", () => {
    const p = (status: PlanItem["status"]) => ({ status }) as PlanItem;
    const o = planOutcome([p("done"), p("done"), p("skipped"), p("failed")]);
    expect(o).toEqual({ counts: { done: 2, skipped: 1, failed: 1 }, total: 4, doneShare: 2 / 3 });
  });
});

describe("mergeMemory", () => {
  it("keeps, updates, drops and adds", () => {
    const current = [lesson({}), lesson({ id: "l2", text: "Le samedi ne rapporte rien." })];
    const next = mergeMemory(current, [
      op({ action: "update", id: "l1", text: "Les carrousels ramènent 3 fois plus.", evidence: "2 semaines", confidence: "high" }),
      op({ action: "drop", id: "l2" }),
      op({ action: "add", text: "Les vidéos courtes ramènent des rendez-vous.", evidence: "2 vidéos : 3 rdv", confidence: "low" }),
    ], "2026-12-07");
    expect(next.map((l) => [l.id, l.text, l.confidence, l.weekKey])).toEqual([
      ["l1", "Les carrousels ramènent 3 fois plus.", "high", "2026-12-07"],
      ["l3", "Les vidéos courtes ramènent des rendez-vous.", "low", "2026-12-07"],
    ]);
  });

  it("never drops nor rewrites a pinned lesson, and keeps what is not mentioned", () => {
    const current = [lesson({ pinned: true }), lesson({ id: "l2", text: "Autre." })];
    const next = mergeMemory(current, [op({ action: "drop", id: "l1" }), op({ action: "update", id: "l1", text: "Changé" })], "2026-12-07");
    expect(next.map((l) => [l.id, l.text])).toEqual([["l1", lesson({}).text], ["l2", "Autre."]]);
  });

  it("caps the memory, pinned first then the most recent", () => {
    const current = Array.from({ length: 20 }, (_, i) => lesson({ id: `l${i + 1}`, weekKey: `2026-10-${String(i + 1).padStart(2, "0")}`, pinned: i === 0 }));
    const next = mergeMemory(current, [op({ action: "add", text: "Nouvelle", evidence: "x" })], "2026-12-07");
    expect(next).toHaveLength(20);
    expect(next[0]!.id).toBe("l1");
    expect(next[1]!.text).toBe("Nouvelle");
    expect(next.some((l) => l.id === "l2")).toBe(false);
  });

  it("ignores an empty addition and an unknown id", () => {
    expect(mergeMemory([], [op({ action: "add", text: " " }), op({ action: "drop", id: "l9" })], "2026-12-07")).toEqual([]);
  });

  it("reads garbage as an empty memory", () => {
    expect(resolveMemory("x")).toEqual([]);
    expect(memoryForPrompt([])).toContain("vide");
    expect(memoryForPrompt([lesson({ pinned: true })])).toContain("[l1]");
  });
});

describe("reportEmail", () => {
  it("puts the figures first and links to the week", () => {
    const report: CycleReport = {
      verdict: "Semaine solide sur les analyses, pas encore d’inscription.",
      objectives: [{ key: "a1", comment: "Les carrousels ont porté." }],
      worked: ["Carrousels LinkedIn"], didNot: [], next: ["Relancer les rendez-vous"], forBen: ["Ouvrir les inscriptions de février"],
      results: [{ key: "a1", title: "12 analyses", metric: "analyses", target: 12, actual: 13, reached: true }, { key: "a2", title: "2 inscrits", metric: "paid", target: 2, actual: 0, reached: false }],
      plan: { counts: { done: 5, skipped: 1 }, total: 6, doneShare: 1 },
      adjustments: { applied: 2, proposed: 0, refused: 1, reverted: 0 },
      memoryChanges: { added: 1, updated: 0, dropped: 0 },
      writtenAt: "2026-12-13T18:05:00Z",
    };
    const mail = reportEmail("2026-12-07", report, "https://cisspbootcamp.online");
    expect(mail.subject).toBe("Bilan de la semaine : 1/2 objectifs atteints");
    expect(mail.text).toContain("- ✓ 12 analyses : 13 / 12");
    expect(mail.text).toContain("Les carrousels ont porté.");
    expect(mail.text).toContain("À vous de décider\n- Ouvrir les inscriptions de février");
    expect(mail.text).not.toContain("Ce qui n’a pas marché");
    expect(mail.text).toContain("https://cisspbootcamp.online/admin/cycle?s=2026-12-07");
  });
});

describe("fitReportOutput (the report's limits, #192)", () => {
  it("fits a long report instead of refusing it, and still refuses a malformed one", () => {
    const lesson = { action: "add", id: "", text: "L".repeat(400), evidence: "E", confidence: "high" };
    const r = reportOutputSchema.safeParse(fitReportOutput({ verdict: "V".repeat(900), objectives: [], worked: Array(7).fill("w"), didNot: [], next: [], forBen: Array(6).fill("b"), memory: Array(40).fill(lesson) }));
    expect(r.success).toBe(true);
    if (!r.success) return;
    expect(r.data.verdict.length).toBeLessThanOrEqual(600);
    expect(r.data.worked).toHaveLength(5);
    expect(r.data.forBen).toHaveLength(4);
    expect(r.data.memory).toHaveLength(30);
    expect(r.data.memory[0]!.text.length).toBeLessThanOrEqual(300);
    expect(reportOutputSchema.safeParse(fitReportOutput({ verdict: "v", objectives: [], worked: [], didNot: [], next: [], forBen: [], memory: [{ ...lesson, confidence: "certain" }] })).success).toBe(false);
  });
});
