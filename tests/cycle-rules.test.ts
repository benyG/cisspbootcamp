import { describe, expect, it } from "vitest";

import { CYCLE_JSON_SCHEMA, type CycleOutput, MAX_PLAN_ITEMS, cycleDay, cycleOutputSchema, cycleWeekKey, fitCycleOutput, latest, normalizeCycle, progressOf, resolveCycleSettings, resolveStrategy, schemaIssues } from "@/lib/cycle/rules";

const item = (over: Partial<CycleOutput["plan"][number]>): CycleOutput["plan"][number] => ({ day: 0, title: "Post", kind: "post", audience: "cert", channel: "linkedin", objectiveKeys: ["a1"], autonomy: "agent", priority: 2, details: "", topic: "Le réflexe du manager", media: "photo", cta: "", kpi: "", costUsd: 0, missionId: "", ...over });
const output = (plan: CycleOutput["plan"], objectives: CycleOutput["objectives"] = [{ key: "a1", title: "Analyses", metric: "analyses", target: 12, why: "Remplir janvier" }]): CycleOutput => ({
  summary: "La semaine",
  objectives,
  strategy: { diagnosis: "d", priorities: [], channels: [], contentMix: "", budget: "0", risks: [] },
  communication: { keyMessage: "k", themes: [] },
  sources: [],
  baseline: [],
  hypotheses: [],
  plan,
});

describe("the week's cycle (Ben, 08/12)", () => {
  it("works on the Monday of the current week, day 0 to 6", () => {
    expect(cycleWeekKey(new Date("2026-12-07T09:00:00Z"))).toBe("2026-12-07");
    expect(cycleWeekKey(new Date("2026-12-10T23:00:00Z"))).toBe("2026-12-07");
    expect(cycleWeekKey(new Date("2026-12-13T12:00:00Z"))).toBe("2026-12-07");
    expect(cycleWeekKey(new Date("2026-12-14T00:30:00Z"))).toBe("2026-12-14");
    expect(cycleDay(new Date("2026-12-07T09:00:00Z"))).toBe(0);
    expect(cycleDay(new Date("2026-12-13T09:00:00Z"))).toBe(6);
  });

  it("starts in trial, with Ben's goals and constraints by default", () => {
    expect(resolveCycleSettings(undefined)).toEqual({ mode: "trial" });
    expect(resolveCycleSettings({ mode: "nope" })).toEqual({ mode: "trial" });
    const frame = resolveStrategy(undefined);
    expect(frame.goals).toContain("10 inscrits par cohorte");
    expect(frame.constraints).toContain("Jamais de message non sollicité");
    expect(frame.adsBudgetUsd).toBe(0);
  });

  it("asks Claude for every field it reads", () => {
    const keys = (s: { required: readonly string[]; properties: Record<string, unknown> }) => [s.required.slice().sort(), Object.keys(s.properties).sort()];
    const [req, props] = keys(CYCLE_JSON_SCHEMA);
    expect(req).toEqual(props);
    const [preq, pprops] = keys(CYCLE_JSON_SCHEMA.properties.plan.items);
    expect(preq).toEqual(pprops);
    expect(Object.keys(cycleOutputSchema.shape).sort()).toEqual(props);
  });

  it("cleans the plan: known objectives only, money always to Ben, sorted, with an id and a status", () => {
    const { output: out, plan } = normalizeCycle(output([
      item({ day: 2, title: "Code promo de relance", kind: "post", autonomy: "agent", objectiveKeys: ["A1", "zz"] }),
      item({ day: 0, title: "Pub LinkedIn", kind: "ads", autonomy: "agent", priority: 1 }),
      item({ day: 0, title: "Post du lundi", priority: 2 }),
    ], [
      { key: "A1", title: "Analyses", metric: "analyses", target: 12, why: "" },
      { key: "a1", title: "Doublon", metric: "calls", target: 3, why: "" },
    ]));
    expect(out.objectives.map((o) => o.key)).toEqual(["a1"]);
    expect(plan.map((p) => [p.id, p.title, p.autonomy, p.status])).toEqual([
      ["p1", "Pub LinkedIn", "ben", "waiting_ben"],
      ["p2", "Post du lundi", "agent", "planned"],
      ["p3", "Code promo de relance", "ben", "waiting_ben"],
    ]);
    expect(plan[2]!.objectiveKeys).toEqual(["a1"]);
  });

  it("reads progress against a straight line over the week", () => {
    expect(progressOf(14, 14, 3)).toMatchObject({ state: "reached", share: 1 });
    expect(progressOf(14, 2, 0)).toMatchObject({ expected: 2, state: "on_track" });
    expect(progressOf(14, 1, 3)).toMatchObject({ expected: 8, state: "behind" });
    expect(progressOf(14, 11, 3)).toMatchObject({ state: "ahead" });
    expect(progressOf(0, 0, 2)).toMatchObject({ state: "reached" });
  });

  it("takes the latest day's counts", () => {
    expect(latest({ "2026-12-08": { analyses: 3 }, "2026-12-07": { analyses: 1 } })).toEqual({ analyses: 3 });
    expect(latest({})).toEqual({});
  });
});

import { type PlanItem, applyPlanPatch, dueForAgent, dueForBen, syncWithPosts } from "@/lib/cycle/rules";

const planItem = (over: Partial<PlanItem>): PlanItem => ({ ...item({}), id: "p1", status: "planned", ...over });

describe("executing the plan (lot 4c)", () => {
  const plan: PlanItem[] = [
    planItem({ id: "p1", day: 0, priority: 2 }),
    planItem({ id: "p2", day: 1, priority: 1, status: "drafted", postIds: [10] }),
    planItem({ id: "p3", day: 3 }),
    planItem({ id: "p4", day: 0, autonomy: "ben", status: "waiting_ben", kind: "call" }),
    planItem({ id: "p5", day: 0, status: "done" }),
  ];

  it("gives the pilot the system's open items due today or before, and Ben his own", () => {
    expect(dueForAgent(plan, 1).map((p) => p.id)).toEqual(["p1", "p2"]);
    expect(dueForAgent(plan, 6).map((p) => p.id)).toEqual(["p1", "p2", "p3"]);
    expect(dueForBen(plan, 0).map((p) => p.id)).toEqual(["p4"]);
  });

  it("lets the system report on its items, never close Ben's, never reopen or redo a closed one", () => {
    const done = applyPlanPatch(plan, "p1", { status: "requested", note: "Demande n°12 préparée", postIds: [11] }, "agent");
    expect(done).toMatchObject({ ok: true, item: { status: "requested", note: "Demande n°12 préparée", postIds: [11] } });
    expect(applyPlanPatch(plan, "p4", { status: "done" }, "agent")).toMatchObject({ ok: false });
    expect(applyPlanPatch(plan, "p4", { note: "3 prospects à appeler" }, "agent")).toMatchObject({ ok: true, item: { status: "waiting_ben", note: "3 prospects à appeler" } });
    expect(applyPlanPatch(plan, "p5", { status: "failed" }, "agent")).toMatchObject({ ok: false });
    expect(applyPlanPatch(plan, "p1", { status: "planned" }, "agent")).toMatchObject({ ok: false });
    expect(applyPlanPatch(plan, "p4", { status: "done" }, "ben")).toMatchObject({ ok: true, item: { status: "done" } });
    expect(applyPlanPatch(plan, "zz", { status: "done" }, "ben")).toMatchObject({ ok: false });
  });

  it("closes an item by itself when its post went out", () => {
    const r = syncWithPosts(plan, new Set([10]));
    expect(r.changed).toBe(1);
    expect(r.plan.find((p) => p.id === "p2")).toMatchObject({ status: "done", note: "Publié." });
    expect(syncWithPosts(plan, new Set([99])).changed).toBe(0);
  });
});

import { countOf, curveObjectives, measureKey } from "@/lib/cycle/rules";

describe("each cohort's curve in the cycle (audit, 10/12)", () => {
  const late = { id: 9, title: "CISSP Bootcamp — Janvier", goal: 10, paid: 3, expectedNow: 5, expectedSunday: 6, open: true };

  it("asks for the seats a cohort needs by Sunday to stand on its curve", () => {
    const [o] = curveObjectives([late]);
    expect(o).toMatchObject({ key: "curve9", metric: "cohort_paid", cohortId: 9, target: 3 });
    expect(o!.title).toBe("Courbe : 3 places payées pour CISSP Bootcamp — Janvier");
    expect(o!.why).toContain("déjà 2 de retard");
  });

  it("sets nothing for a cohort on its curve, not yet open, or full", () => {
    expect(curveObjectives([{ ...late, paid: 6 }])).toEqual([]);
    expect(curveObjectives([{ ...late, open: false }])).toEqual([]);
    expect(curveObjectives([{ ...late, goal: 4, paid: 4 }])).toEqual([]);
    expect(curveObjectives([{ ...late, goal: 4 }])[0]!.target).toBe(1);
  });

  it("counts a cohort's seats apart from the global count", () => {
    const o = { metric: "cohort_paid" as const, cohortId: 9 };
    expect(measureKey(o)).toBe("cohort_paid:9");
    expect(countOf({ paid: 4, "cohort_paid:9": 1 }, o)).toBe(1);
    expect(countOf({ paid: 4 }, { metric: "paid" })).toBe(4);
  });

  it("keeps the code's curve objectives first and drops the model's own cohort targets", () => {
    const base = cycleOutputSchema.parse({
      summary: "s", objectives: [{ key: "A1", title: "Analyses", metric: "analyses", target: 5, why: "w" }, { key: "c", title: "Places", metric: "cohort_paid", target: 9, why: "w" }],
      strategy: { diagnosis: "d", priorities: [], channels: [], contentMix: "", budget: "", risks: [] },
      communication: { keyMessage: "k", themes: [] },
      plan: [{ day: 1, title: "Relancer", kind: "followups", audience: "cert", channel: "email", objectiveKeys: ["curve9", "a1", "c"], autonomy: "agent", priority: 1, details: "", topic: "" }],
    });
    const { output, plan } = normalizeCycle(base, curveObjectives([late]));
    expect(output.objectives.map((o) => o.key)).toEqual(["curve9", "a1"]);
    expect(plan[0]!.objectiveKeys).toEqual(["curve9", "a1"]);
    expect(CYCLE_JSON_SCHEMA.properties.objectives.items.properties.metric.enum).not.toContain("cohort_paid");
  });
});

describe("a long answer from Claude (EBOS #188, 14/12)", () => {
  const long = (n: number) => Array.from({ length: n }, (_, i) => `mot${i}`).join(" ");
  const oversized = () => ({
    ...output(Array.from({ length: MAX_PLAN_ITEMS + 6 }, (_, i) => item({ day: i % 9, title: long(60), priority: i < 6 ? 3 : (i % 2) + 1, details: long(400), topic: long(80), objectiveKeys: ["a1", "a2", "a3", "a4", "a5", "a6"] }))),
    summary: long(500),
    objectives: Array.from({ length: 7 }, (_, i) => ({ key: `objectif-tres-long-numero-${i}`, title: long(50), metric: "analyses" as const, target: 99_999, why: long(120) })),
    strategy: { diagnosis: long(600), priorities: [long(80), "b", "c", "d", "e", "f"], channels: ["linkedin"], contentMix: long(200), budget: "0", risks: [] },
  });

  it("was refused whole before: one long field failed the paid cycle", () => {
    expect(cycleOutputSchema.safeParse(oversized()).success).toBe(false);
  });

  it("fits every limit of the schema, then passes it", () => {
    const parsed = cycleOutputSchema.safeParse(fitCycleOutput(oversized()));
    expect(parsed.success).toBe(true);
    const out = parsed.data!;
    expect(out.plan).toHaveLength(MAX_PLAN_ITEMS);
    expect(out.objectives).toHaveLength(5);
    expect(out.summary.length).toBeLessThanOrEqual(1200);
    expect(out.summary.endsWith("…")).toBe(true);
    expect(out.plan.every((p) => p.details.length <= 800 && p.day >= 0 && p.day <= 6 && p.objectiveKeys.length <= 5)).toBe(true);
    expect(out.objectives.every((o) => o.key.length <= 24 && o.target === 10_000)).toBe(true);
  });

  it("keeps the most urgent plan items when there are too many", () => {
    const out = cycleOutputSchema.parse(fitCycleOutput(oversized()));
    // The six priority-3 items come first in the answer; they are the ones dropped.
    expect(out.plan.filter((p) => p.priority === 3)).toHaveLength(0);
  });

  it("leaves an answer within its limits unchanged", () => {
    const fine = output([item({ day: 1, details: "Court." })]);
    expect(fitCycleOutput(fine)).toEqual(fine);
  });

  it("preserves human approval when a financial instruction is in the truncated tail", () => {
    const raw = output([item({ autonomy: "agent", details: "x ".repeat(500) + "Appliquer une remise." })]);
    const fitted = cycleOutputSchema.parse(fitCycleOutput(raw));
    expect(fitted.plan[0]?.details).not.toContain("remise");
    expect(normalizeCycle(fitted).plan[0]?.autonomy).toBe("ben");
    expect(normalizeCycle(fitted).plan[0]?.status).toBe("waiting_ben");
  });

  it("logs where an answer still fails, never its text", () => {
    const bad = { ...oversized(), plan: [{ ...item({}), kind: "inconnu", title: "Texte confidentiel" }] };
    const parsed = cycleOutputSchema.safeParse(fitCycleOutput(bad));
    expect(parsed.success).toBe(false);
    const issues = schemaIssues(parsed.error!);
    expect(issues).toContain("plan.0.kind invalid_enum_value");
    expect(issues).not.toContain("confidentiel");
  });
});
