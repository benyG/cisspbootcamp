import { describe, expect, it } from "vitest";

import { type CycleOutput, cycleDay, cycleOutputSchema, cycleWeekKey, latest, progressOf, resolveCycleSettings, resolveStrategy } from "@/lib/cycle/rules";

const item = (over: Partial<CycleOutput["plan"][number]>): CycleOutput["plan"][number] => ({ day: 0, title: "Post", kind: "post", audience: "cert", channel: "linkedin", objectiveKeys: ["a1"], autonomy: "agent", priority: 2, details: "", topic: "Le réflexe du manager", media: "photo", cta: "", kpi: "", costUsd: 0, missionId: "", ...over });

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
});

describe("a cycle stored before 26/12", () => {
  it("still reads, with the fields it did not have", () => {
    const old = cycleOutputSchema.parse({
      summary: "s", objectives: [{ key: "a1", title: "Analyses", metric: "analyses", target: 10, why: "w" }],
      strategy: { diagnosis: "d", priorities: [], channels: [], contentMix: "", budget: "0", risks: [] }, communication: { keyMessage: "k", themes: [] },
      plan: [{ day: 0, title: "Post", kind: "post", audience: "cert", channel: "linkedin", objectiveKeys: ["a1"], autonomy: "agent", priority: 1, details: "", topic: "t" }],
    });
    expect(old).toMatchObject({ sources: [], baseline: [], hypotheses: [] });
    expect(old.plan[0]).toMatchObject({ cta: "", kpi: "", costUsd: 0, missionId: "" });
  });
});

import { type PlanPart, REPLACED_NOTE, planFromParts } from "@/lib/cycle/rules";

describe("the plan is the distribution of the missions (26/12)", () => {
  const now = new Date("2026-12-09T09:00:00Z"); // Wednesday
  const part = (over: Partial<PlanPart>): PlanPart => ({ id: 12, brandId: "cissp", missionId: "act-1", assignee: "copywriter", title: "Post : décider en manager", brief: "Un post", reason: null, post: null, status: "assigned", day: "2026-12-10", channel: "linkedin", ...over }) as PlanPart;

  it("ties each action to its mission, its agent's day and its channel", () => {
    const [i] = planFromParts([], [part({})], "2026-12-07", now);
    expect(i).toMatchObject({ id: "t12", day: 3, title: "Post : décider en manager", kind: "post", audience: "cert", channel: "linkedin", missionId: "act-1", autonomy: "agent", status: "planned" });
  });

  it("brings a late part to today, and keeps what Ben closed", () => {
    const plan = planFromParts([planItem({ id: "p9", autonomy: "ben", kind: "call", status: "done" }), planItem({ id: "p1", status: "planned" })], [part({ day: "2026-12-07" })], "2026-12-07", now);
    expect(plan.find((p) => p.id === "t12")!.day).toBeGreaterThanOrEqual(2);
    expect(plan.find((p) => p.id === "p9")).toMatchObject({ status: "done" });
    // What an earlier cycle had invented gives way to the missions.
    expect(plan.find((p) => p.id === "p1")).toMatchObject({ status: "skipped", note: REPLACED_NOTE });
  });
});
