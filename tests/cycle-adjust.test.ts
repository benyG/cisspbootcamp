import { describe, expect, it } from "vitest";

import { type Adjustment, type JudgeContext, applyAdjustment, fitReviewOutput, judgeAdjustment, reviewOutputSchema, resolveAdjustSettings, revertAdjustment, reviewReasons, toAdjustments } from "@/lib/cycle/adjust";
import type { CycleOutput, PlanItem } from "@/lib/cycle/rules";

const item = (over: Partial<PlanItem>): PlanItem => ({ id: "p1", day: 2, title: "Post", kind: "post", audience: "cert", channel: "linkedin", objectiveKeys: ["a1"], autonomy: "agent", priority: 2, details: "", topic: "Le risque", status: "planned", ...over });
const objectives: CycleOutput["objectives"] = [{ key: "a1", title: "12 analyses", metric: "analyses", target: 12, why: "" }];
const plan = [item({}), item({ id: "p2", day: 1, title: "Appels", kind: "call", autonomy: "ben", status: "waiting_ben", topic: "" }), item({ id: "p3", day: 0, status: "done" })];
const ctx = (over: Partial<JudgeContext> = {}): JudgeContext => ({ plan, objectives, day: 2, settings: resolveAdjustSettings({ mode: "auto" }), cycleMode: "on", appliedToday: 0, addedThisWeek: 0, ...over });
const add = (over: Partial<Extract<Adjustment, { type: "add" }>["item"]> = {}): Adjustment => ({ type: "add", why: "Les analyses sont en retard.", item: { day: 3, title: "Carrousel : décider en manager", kind: "post", audience: "cert", channel: "linkedin", objectiveKeys: ["a1"], autonomy: "agent", priority: 1, details: "", topic: "Décider en manager", ...over } });

describe("settings", () => {
  it("defaults to proposing, 3 a day, 3 added a week", () => {
    expect(resolveAdjustSettings(undefined)).toEqual({ mode: "propose", maxPerDay: 3, maxAddedPerWeek: 3 });
    expect(resolveAdjustSettings({ mode: "nope" }).mode).toBe("propose");
  });
});

describe("reviewReasons", () => {
  it("reviews only from Tuesday to Saturday, on a drift", () => {
    const behind = [{ title: "12 analyses", state: "behind" as const }];
    expect(reviewReasons(behind, [], 0)).toEqual([]);
    expect(reviewReasons(behind, [], 6)).toEqual([]);
    expect(reviewReasons(behind, [], 2)).toEqual(["Objectif en retard : 12 analyses"]);
    expect(reviewReasons([{ title: "x", state: "on_track" }], [item({ day: 1 })], 2)).toEqual(["Action en retard : Post"]);
    expect(reviewReasons([{ title: "x", state: "ahead" }], [item({ status: "failed" })], 3)).toEqual(["Action en échec : Post"]);
    expect(reviewReasons([{ title: "x", state: "on_track" }], [item({ day: 3 })], 2)).toEqual([]);
  });
});

describe("toAdjustments", () => {
  const raw = { type: "move" as const, itemId: "p1", objectiveKey: "", day: 4, priority: -1, target: -1, title: "", kind: "review" as const, audience: "cert" as const, channel: "none" as const, objectiveKeys: [], details: "", topic: "", why: "Trop tôt." };
  it("types the flat answer and drops what is incomplete", () => {
    expect(toAdjustments([raw])).toEqual([{ type: "move", itemId: "p1", day: 4, why: "Trop tôt." }]);
    expect(toAdjustments([{ ...raw, day: -1 }])).toEqual([]);
    expect(toAdjustments([{ ...raw, type: "target", objectiveKey: "A1", target: 9 }])).toEqual([{ type: "target", objectiveKey: "a1", target: 9, why: "Trop tôt." }]);
    const [a] = toAdjustments([{ ...raw, type: "add", title: "Nouveau post", kind: "post", priority: -1 }]);
    expect(a).toMatchObject({ type: "add", item: { title: "Nouveau post", autonomy: "agent", priority: 2 } });
  });
});

describe("judgeAdjustment", () => {
  it("applies the system's own changes inside the perimeter", () => {
    expect(judgeAdjustment({ type: "move", itemId: "p1", day: 4, why: "x" }, ctx()).decision).toBe("apply");
    expect(judgeAdjustment(add(), ctx()).decision).toBe("apply");
    expect(judgeAdjustment({ type: "drop", itemId: "p1", why: "x" }, ctx()).decision).toBe("apply");
  });

  it("never moves a cohort's curve target (audit, 10/12)", () => {
    const withCurve = [{ key: "curve9", title: "Courbe", metric: "cohort_paid" as const, cohortId: 9, target: 3, why: "" }, ...objectives];
    expect(judgeAdjustment({ type: "target", objectiveKey: "curve9", target: 1, why: "x" }, ctx({ objectives: withCurve }))).toMatchObject({ decision: "reject", reason: expect.stringContaining("courbe") });
  });

  it("proposes to Ben what is his, or outside the quotas", () => {
    expect(judgeAdjustment({ type: "target", objectiveKey: "a1", target: 8, why: "x" }, ctx()).decision).toBe("propose");
    expect(judgeAdjustment({ type: "move", itemId: "p2", day: 3, why: "x" }, ctx()).decision).toBe("propose");
    expect(judgeAdjustment(add({ kind: "call" }), ctx()).decision).toBe("propose");
    expect(judgeAdjustment(add({ kind: "ads" }), ctx()).decision).toBe("propose");
    expect(judgeAdjustment(add({ title: "Post : code promo de janvier" }), ctx()).decision).toBe("propose");
    expect(judgeAdjustment(add(), ctx({ addedThisWeek: 3 })).decision).toBe("propose");
    expect(judgeAdjustment({ type: "move", itemId: "p1", day: 4, why: "x" }, ctx({ appliedToday: 3 })).decision).toBe("propose");
  });

  it("proposes everything when Ben keeps the hand or the cycle is a trial", () => {
    expect(judgeAdjustment(add(), ctx({ settings: resolveAdjustSettings({ mode: "propose" }) })).decision).toBe("propose");
    expect(judgeAdjustment(add(), ctx({ cycleMode: "trial" })).decision).toBe("propose");
  });

  it("rejects what cannot apply", () => {
    expect(judgeAdjustment({ type: "move", itemId: "p9", day: 4, why: "x" }, ctx()).decision).toBe("reject");
    expect(judgeAdjustment({ type: "move", itemId: "p1", day: 1, why: "x" }, ctx()).decision).toBe("reject");
    expect(judgeAdjustment({ type: "drop", itemId: "p3", why: "x" }, ctx()).decision).toBe("reject");
    expect(judgeAdjustment({ type: "drop", itemId: "p1", why: "" }, ctx()).decision).toBe("reject");
    expect(judgeAdjustment({ type: "topic", itemId: "p1", topic: "Autre", why: "x" }, ctx({ plan: [item({ status: "drafted" })] })).decision).toBe("reject");
    expect(judgeAdjustment({ type: "target", objectiveKey: "a1", target: 12, why: "x" }, ctx()).decision).toBe("reject");
    expect(judgeAdjustment(add({ day: 1 }), ctx()).decision).toBe("reject");
  });
});

describe("apply and revert", () => {
  const state = { plan, objectives };

  it("adds an action with a fresh id, and removes it on undo", () => {
    const r = applyAdjustment(add(), state, "agent");
    expect(r.itemId).toBe("p4");
    expect(r.plan.find((p) => p.id === "p4")).toMatchObject({ status: "planned", autonomy: "agent", day: 3 });
    const back = revertAdjustment(add(), r.before, "p4", r);
    expect(back.ok && back.plan.map((p) => p.id).sort()).toEqual(["p1", "p2", "p3"]);
  });

  it("will not remove an added action already written", () => {
    const r = applyAdjustment(add(), state, "agent");
    const started = { ...r, plan: r.plan.map((p) => (p.id === "p4" ? { ...p, status: "drafted" as const, postIds: [9] } : p)) };
    expect(revertAdjustment(add(), r.before, "p4", started).ok).toBe(false);
  });

  it("gives Ben's approved action to Ben", () => {
    const r = applyAdjustment(add({ kind: "call" }), state, "ben");
    expect(r.plan.find((p) => p.id === r.itemId)).toMatchObject({ autonomy: "ben", status: "waiting_ben" });
  });

  it("moves, drops and retargets, then undoes each", () => {
    const move: Adjustment = { type: "move", itemId: "p1", day: 5, why: "x" };
    const m = applyAdjustment(move, state, "agent");
    expect(m.plan.find((p) => p.id === "p1")!.day).toBe(5);
    const mb = revertAdjustment(move, m.before, null, m);
    expect(mb.ok && mb.plan.find((p) => p.id === "p1")!.day).toBe(2);

    const drop: Adjustment = { type: "drop", itemId: "p1", why: "Ne sert plus." };
    const d = applyAdjustment(drop, state, "agent");
    expect(d.plan.find((p) => p.id === "p1")).toMatchObject({ status: "skipped", note: "Abandonné : Ne sert plus." });
    const db = revertAdjustment(drop, d.before, null, d);
    expect(db.ok && db.plan.find((p) => p.id === "p1")!.status).toBe("planned");

    const target: Adjustment = { type: "target", objectiveKey: "a1", target: 8, why: "x" };
    const t = applyAdjustment(target, state, "ben");
    expect(t.objectives[0]!.target).toBe(8);
    const tb = revertAdjustment(target, t.before, null, t);
    expect(tb.ok && tb.objectives[0]!.target).toBe(12);
  });

  it("will not undo a move on an action closed since", () => {
    const move: Adjustment = { type: "move", itemId: "p1", day: 5, why: "x" };
    const m = applyAdjustment(move, state, "agent");
    const closed = { ...m, plan: m.plan.map((p) => (p.id === "p1" ? { ...p, status: "done" as const } : p)) };
    expect(revertAdjustment(move, m.before, null, closed).ok).toBe(false);
  });
});

describe("fitReviewOutput (the review's limits, #192)", () => {
  const raw = { type: "add" as const, itemId: "", objectiveKey: "", day: 3, priority: 1, target: -1, title: "Nouveau post", kind: "post" as const, audience: "cert" as const, channel: "linkedin" as const, objectiveKeys: ["a1"], details: "", topic: "Décider en manager", why: "Retard." };

  it("fits a long but well-formed answer instead of refusing it", () => {
    const r = reviewOutputSchema.safeParse(fitReviewOutput({ diagnosis: "D".repeat(1500), adjustments: Array.from({ length: 10 }, () => ({ ...raw, details: "mot ".repeat(300), priority: 7, day: 9 })) }));
    expect(r.success).toBe(true);
    if (!r.success) return;
    expect(r.data.diagnosis.length).toBeLessThanOrEqual(1200);
    expect(r.data.adjustments).toHaveLength(8);
    expect(r.data.adjustments[0]).toMatchObject({ priority: 3, day: 6 });
    expect(r.data.adjustments[0]!.details.length).toBeLessThanOrEqual(800);
  });

  it("keeps a money word that sat only in the cut part, so the adjustment still goes to Ben", () => {
    const details = `${"Publier un carrousel sur la méthode. ".repeat(25)}Puis baisser le prix de la cohorte.`;
    expect(details.length).toBeGreaterThan(800);
    const r = reviewOutputSchema.parse(fitReviewOutput({ diagnosis: "ok", adjustments: [{ ...raw, details }] }));
    expect(r.adjustments[0]!.details.length).toBeLessThanOrEqual(800);
    expect(r.adjustments[0]!.details).toMatch(/\[prix\]$/);
    const [a] = toAdjustments(r.adjustments);
    expect(judgeAdjustment(a!, ctx()).decision).toBe("propose");
    // Without the guard, the same cut would have left the money out and applied it.
    expect(judgeAdjustment(add({ details: details.slice(0, 799) }), ctx()).decision).toBe("apply");
  });

  it("still refuses a malformed answer", () => {
    expect(reviewOutputSchema.safeParse(fitReviewOutput({ diagnosis: "ok", adjustments: [{ ...raw, kind: "teleport" }] })).success).toBe(false);
  });
});
