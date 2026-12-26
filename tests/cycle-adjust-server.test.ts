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
import { adjustmentsWaiting, decideAdjustment, undoAdjustment } from "@/lib/cycle/adjust-server";

// Wednesday 9 December 2026: day 2 of the week of Monday 7 December.
const NOW = new Date("2026-12-09T06:05:00Z");
const item = (over: Partial<PlanItem>): PlanItem => ({ id: "p1", day: 3, title: "Post : le réflexe du manager", kind: "post", audience: "cert", channel: "linkedin", objectiveKeys: ["a1"], autonomy: "agent", priority: 2, details: "", topic: "Le réflexe", status: "planned", ...over });
/** A proposal written before 26/12, when the morning review still made them. */
const proposed = (id: number, change: Record<string, unknown> & { type: string }): Row => ({ id, weekKey: "2026-12-07", day: "2026-12-09", type: change.type, change, before: null, itemId: null, status: "proposed", reason: "", decidedBy: null, decidedAt: null, createdAt: NOW });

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
});

describe("Ben's decisions", () => {
  it("applies a proposal, refuses another, and undoes an applied one", async () => {
    store.rows = [proposed(1, { type: "target", objectiveKey: "a1", target: 9, why: "Trop haut." }), proposed(2, { type: "move", itemId: "p1", day: 5, why: "Trop tôt." })];
    expect(await adjustmentsWaiting(NOW)).toHaveLength(2);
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
