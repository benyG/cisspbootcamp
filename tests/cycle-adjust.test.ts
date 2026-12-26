import { describe, expect, it } from "vitest";

import { type Adjustment, applyAdjustment, revertAdjustment } from "@/lib/cycle/adjust";
import type { CycleOutput, PlanItem } from "@/lib/cycle/rules";

const item = (over: Partial<PlanItem>): PlanItem => ({ id: "p1", day: 2, title: "Post", kind: "post", audience: "cert", channel: "linkedin", objectiveKeys: ["a1"], autonomy: "agent", priority: 2, details: "", topic: "Le risque", status: "planned", ...over });
const objectives: CycleOutput["objectives"] = [{ key: "a1", title: "12 analyses", metric: "analyses", target: 12, why: "" }];
const plan = [item({}), item({ id: "p2", day: 1, title: "Appels", kind: "call", autonomy: "ben", status: "waiting_ben", topic: "" }), item({ id: "p3", day: 0, status: "done" })];
const add = (over: Partial<Extract<Adjustment, { type: "add" }>["item"]> = {}): Adjustment => ({ type: "add", why: "Les analyses sont en retard.", item: { day: 3, title: "Carrousel : décider en manager", kind: "post", audience: "cert", channel: "linkedin", objectiveKeys: ["a1"], autonomy: "agent", priority: 1, details: "", topic: "Décider en manager", ...over } });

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
