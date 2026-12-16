import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PlanItem } from "@/lib/cycle/rules";

type Row = { id: number; weekKey: string; day: string; type: string; change: unknown; before: unknown; itemId: string | null; status: string; reason: string; decidedBy: string | null; decidedAt: Date | null; createdAt: Date };
const store = vi.hoisted(() => ({ cycle: null as null | Record<string, unknown>, settings: { mode: "auto" } as Record<string, unknown>, rows: [] as Row[] }));
const db = vi.hoisted(() => ({
  siteSetting: { findUnique: vi.fn<(args?: { where: { key: string } }) => Promise<{ value: Record<string, unknown> }>>(async () => ({ value: store.settings })), upsert: vi.fn(async () => ({})) },
  weeklyCycle: {
    findUnique: vi.fn(async () => (store.cycle ? { id: 1, status: "active", createdAt: new Date(), updatedAt: new Date(), ...store.cycle } : null)),
    update: vi.fn(async ({ data }: { data: Record<string, unknown> }) => { store.cycle = { ...store.cycle, ...data }; return {}; }),
  },
  cycleAdjustment: {
    findMany: vi.fn(async () => store.rows.slice().reverse()),
    findUnique: vi.fn(async ({ where }: { where: { id: number } }) => store.rows.find((r) => r.id === where.id) ?? null),
    count: vi.fn(async () => 0),
    create: vi.fn(async ({ data }: { data: Partial<Row> }) => { const row = { before: null, itemId: null, decidedBy: null, decidedAt: null, ...data, id: store.rows.length + 1, createdAt: new Date() } as Row; store.rows.push(row); return row; }),
    update: vi.fn(async ({ where, data }: { where: { id: number }; data: Partial<Row> }) => { const r = store.rows.find((x) => x.id === where.id)!; Object.assign(r, data); return r; }),
  },
  actionLog: { create: vi.fn(async () => ({})) },
}));
vi.mock("@/lib/db", () => ({ prisma: db }));
vi.mock("@/lib/ai-usage-server", () => ({ aiBudgetGate: vi.fn(async () => ({ ok: true })), recordAiUsage: vi.fn(async () => undefined) }));
const draftCycleContent = vi.hoisted(() => vi.fn(async (_w: string, _n: Date, only?: string[]) => ({ drafted: only?.length ?? 0, errors: [] })));
vi.mock("@/lib/cycle/server", async () => {
  const actual = await vi.importActual<typeof import("@/lib/cycle/server")>("@/lib/cycle/server");
  return { ...actual, draftCycleContent, loadStrategy: vi.fn(async () => ({ goals: "", constraints: "", priorities: "", hoursPerWeek: 5, adsBudgetUsd: 0 })) };
});
const create = vi.hoisted(() => vi.fn());
vi.mock("@anthropic-ai/sdk", () => {
  class APIError extends Error { status = 500; }
  class Anthropic { beta = { messages: { create } }; static APIError = APIError; }
  return { default: Anthropic };
});

import { adjustmentsWaiting, decideAdjustment, reviewCycle, undoAdjustment } from "@/lib/cycle/adjust-server";

// Wednesday 9 December 2026: day 2 of the week of Monday 7 December.
const NOW = new Date("2026-12-09T06:05:00Z");
const item = (over: Partial<PlanItem>): PlanItem => ({ id: "p1", day: 3, title: "Post : le réflexe du manager", kind: "post", audience: "cert", channel: "linkedin", objectiveKeys: ["a1"], autonomy: "agent", priority: 2, details: "", topic: "Le réflexe", status: "planned", ...over });
const flat = { itemId: "", objectiveKey: "", day: -1, priority: -1, target: -1, title: "", kind: "review", audience: "cert", channel: "none", objectiveKeys: [], details: "", topic: "", why: "Les analyses sont en retard." };
const answer = (adjustments: unknown[]) => ({ stop_reason: "end_turn", usage: {}, content: [{ type: "text", text: JSON.stringify({ diagnosis: "Les analyses sont sous la courbe.", adjustments }) }] });

beforeEach(() => {
  vi.clearAllMocks();
  store.settings = { mode: "auto" };
  store.rows = [];
  store.cycle = {
    weekKey: "2026-12-07", mode: "on", frame: {}, model: "m", reviews: null,
    output: { summary: "", objectives: [{ key: "a1", title: "12 analyses", metric: "analyses", target: 12, why: "" }], strategy: { diagnosis: "", priorities: [], channels: [], contentMix: "", budget: "", risks: [] }, communication: { keyMessage: "", themes: [] }, plan: [] },
    plan: [item({}), item({ id: "p2", day: 1, title: "Appeler les prospects", kind: "call", autonomy: "ben", status: "waiting_ben", topic: "" })],
    measurements: { "2026-12-09": { analyses: 1 } },
  };
  process.env.ANTHROPIC_API_KEY = "test";
});

describe("reviewCycle", () => {
  it("does not call Claude when nothing drifts", async () => {
    store.cycle!.measurements = { "2026-12-09": { analyses: 6 } };
    const r = await reviewCycle(NOW);
    expect(r).toMatchObject({ ok: true, skipped: "Rien à ajuster." });
    expect(create).not.toHaveBeenCalled();
    expect(Object.keys(store.cycle!.reviews as object)).toEqual(["2026-12-09"]);
  });

  it("applies what is inside the perimeter, proposes the rest, writes the added post with ChatGPT", async () => {
    create.mockResolvedValueOnce(answer([
      { ...flat, type: "add", day: 2, title: "Carrousel : décider en manager", kind: "post", channel: "linkedin", objectiveKeys: ["a1"], topic: "Décider en manager" },
      { ...flat, type: "move", itemId: "p1", day: 2 },
      { ...flat, type: "target", objectiveKey: "a1", target: 9 },
      { ...flat, type: "move", itemId: "p2", day: 4 },
    ]));
    const r = await reviewCycle(NOW);
    expect(r).toEqual({ ok: true, applied: 2, proposed: 2, rejected: 0, drafted: 1 });
    const plan = store.cycle!.plan as PlanItem[];
    expect(plan.find((p) => p.id === "p3")).toMatchObject({ title: "Carrousel : décider en manager", status: "planned" });
    expect(plan.find((p) => p.id === "p1")!.day).toBe(2);
    expect(draftCycleContent).toHaveBeenCalledWith("2026-12-07", NOW, ["p3"]);
    expect(store.rows.map((x) => x.status)).toEqual(["applied", "applied", "proposed", "proposed"]);
    expect((await adjustmentsWaiting(NOW)).map((a) => a.type)).toEqual(["move", "target"]);
    // Once a day.
    expect(await reviewCycle(NOW)).toMatchObject({ skipped: "Déjà fait aujourd’hui." });
  });

  it("after three automatic failures in the week, the cron's point makes no paid call; Ben's still does (EBOS #188)", async () => {
    db.siteSetting.findUnique.mockImplementation(async (args?: { where: { key: string } }) => (args?.where.key === "auto-fail:cycle_review:2026-12-07" ? { value: { failures: 3 } as Record<string, unknown> } : { value: store.settings }));
    expect(await reviewCycle(NOW)).toMatchObject({ ok: false, error: expect.stringContaining("suspendus") });
    expect(create).not.toHaveBeenCalled();
    create.mockResolvedValueOnce(answer([]));
    expect(await reviewCycle(NOW, { force: true })).toMatchObject({ ok: true });
    expect(create).toHaveBeenCalledTimes(1);
    db.siteSetting.findUnique.mockImplementation(async () => ({ value: store.settings }));
  });

  it("counts an unreadable automatic point toward the ceiling", async () => {
    create.mockResolvedValueOnce({ stop_reason: "end_turn", usage: {}, content: [{ type: "text", text: "{}" }] });
    expect(await reviewCycle(NOW)).toMatchObject({ ok: false, error: expect.stringContaining("illisible") });
    expect(db.siteSetting.upsert).toHaveBeenCalledWith(expect.objectContaining({ where: { key: "auto-fail:cycle_review:2026-12-07" } }));
  });

  it("proposes everything in « propose » mode", async () => {
    store.settings = { mode: "propose" };
    create.mockResolvedValueOnce(answer([{ ...flat, type: "move", itemId: "p1", day: 4 }]));
    expect(await reviewCycle(NOW)).toMatchObject({ applied: 0, proposed: 1 });
    expect((store.cycle!.plan as PlanItem[])[0]!.day).toBe(3);
    expect(draftCycleContent).not.toHaveBeenCalled();
  });

  it("does nothing when adjustments are off", async () => {
    store.settings = { mode: "off" };
    expect(await reviewCycle(NOW)).toMatchObject({ skipped: "Ajustements arrêtés." });
    expect(create).not.toHaveBeenCalled();
  });
});

describe("Ben's decisions", () => {
  it("applies a proposal, refuses another, and undoes an applied one", async () => {
    store.settings = { mode: "propose" };
    create.mockResolvedValueOnce(answer([{ ...flat, type: "target", objectiveKey: "a1", target: 9 }, { ...flat, type: "move", itemId: "p1", day: 5 }]));
    await reviewCycle(NOW);
    expect(await decideAdjustment(1, true, NOW)).toEqual({ ok: true });
    expect((store.cycle!.output as { objectives: Array<{ target: number }> }).objectives[0]!.target).toBe(9);
    expect(await decideAdjustment(2, false, NOW)).toEqual({ ok: true });
    expect(store.rows.map((r) => r.status)).toEqual(["applied", "refused"]);
    expect(await decideAdjustment(2, true, NOW)).toMatchObject({ ok: false });

    expect(await undoAdjustment(1, NOW)).toEqual({ ok: true });
    expect((store.cycle!.output as { objectives: Array<{ target: number }> }).objectives[0]!.target).toBe(12);
    expect(store.rows[0]!.status).toBe("reverted");
  });
});
