import { beforeEach, describe, expect, it, vi } from "vitest";

const store = vi.hoisted(() => ({ parts: [] as unknown[], missions: [] as unknown[], cycle: null as null | Record<string, unknown>, settings: { mode: "trial" } as Record<string, unknown>, leases: new Map<string, { key: string; value: unknown; updatedAt: Date }>() }));
const db = vi.hoisted(() => ({
  siteSetting: {
    findUnique: vi.fn(async ({ where }: { where: { key: string } }) => (where.key === "cycle" ? { value: store.settings } : store.leases.get(where.key) ?? null)),
    upsert: vi.fn(async () => ({})),
    // The leases (lib/leases.ts) on site_settings' primary key: a second create fails as MySQL would.
    create: vi.fn(async ({ data }: { data: { key: string; value: unknown } }) => {
      if (store.leases.has(data.key)) throw Object.assign(new Error("Unique constraint"), { code: "P2002" });
      store.leases.set(data.key, { ...data, updatedAt: new Date() });
      return {};
    }),
    updateMany: vi.fn(async ({ where, data }: { where: { key: string; updatedAt: Date }; data: { value: unknown } }) => {
      const row = store.leases.get(where.key);
      if (!row || row.updatedAt !== where.updatedAt) return { count: 0 };
      store.leases.set(where.key, { ...row, value: data.value, updatedAt: new Date(row.updatedAt.getTime() + 1) });
      return { count: 1 };
    }),
    deleteMany: vi.fn(async ({ where }: { where: { key: string } }) => ({ count: store.leases.delete(where.key) ? 1 : 0 })),
  },
  weeklyCycle: {
    findUnique: vi.fn(async () => (store.cycle ? { id: 1, status: "active", createdAt: new Date(), updatedAt: new Date(), ...store.cycle } : null)),
    findFirst: vi.fn(async () => null),
    upsert: vi.fn(async ({ create }: { create: Record<string, unknown> }) => { store.cycle = { ...create }; return {}; }),
    update: vi.fn(async ({ data }: { data: Record<string, unknown> }) => { store.cycle = { ...store.cycle, ...data }; return {}; }),
  },
  cohort: { findFirst: vi.fn(async () => ({ id: 5 })), findMany: vi.fn(async () => [] as unknown[]) },
  marketingPost: { findMany: vi.fn(async () => [] as unknown[]) },
  agentTask: { findMany: vi.fn(async () => store.parts) },
  ebosAction: { findMany: vi.fn(async () => store.missions) },
  actionLog: { create: vi.fn(async () => ({})) },
}));
vi.mock("@/lib/db", () => ({ prisma: db }));
vi.mock("@/lib/ads-server", () => ({ loadAdBudget: vi.fn(async () => null) }));
vi.mock("@/lib/cycle/measure", () => ({ measureWeek: vi.fn(async () => ({ analyses: 4, diagnostics: 1, calls: 2, paid: 0, visitors: 30, posts: 2 })) }));

import { benItemsDue, generateCycle, getCycle, measureCycle, runCycle, syncCyclePlan, updatePlanItem } from "@/lib/cycle/server";

const MISSION = { id: 3, actionId: "act-2026w50-cissp-01", brandId: "cissp", title: "Faire venir des analyses de profil" };
const part = (over: Record<string, unknown> = {}) => ({ id: 12, brandId: "cissp", assignee: "copywriter", title: "Post : le réflexe du manager", brief: "Un cas de décision", status: "assigned", day: "2026-12-10", channel: "linkedin", ebosActionId: 3, deliverables: null, error: null, ...over });
const TUESDAY = new Date("2026-12-08T07:00:00Z");

beforeEach(() => {
  vi.clearAllMocks();
  store.leases.clear();
  store.cycle = null;
  store.parts = [];
  store.missions = [];
  store.settings = { mode: "trial" };
  db.cohort.findMany.mockResolvedValue([]);
  db.marketingPost.findMany.mockResolvedValue([]);
});

describe("opening the week (26/12/2026): EBOS decides, the cycle distributes", () => {
  it("takes EBOS's missions as they are, and their parts as the plan", async () => {
    store.missions = [MISSION];
    store.parts = [part()];
    expect(await generateCycle(TUESDAY)).toEqual({ ok: true, weekKey: "2026-12-07", objectives: 0, missions: 1, actions: 1 });
    const cycle = (await getCycle("2026-12-07"))!;
    expect(cycle.output.summary).toContain("1 mission d’EBOS");
    expect(cycle.output.strategy.priorities).toEqual([MISSION.title]);
    expect(cycle.plan[0]).toMatchObject({ id: "t12", day: 3, missionId: MISSION.actionId, status: "planned" });
    expect(cycle.measurements["2026-12-08"]).toMatchObject({ analyses: 4 });
    // Ben's frame is kept with the week, as the agents' limits.
    expect(JSON.stringify(cycle.frame)).toContain("Jamais de message non sollicité");
  });

  it("without a mission, invents nothing and says so", async () => {
    await generateCycle(TUESDAY);
    const cycle = (await getCycle("2026-12-07"))!;
    expect(cycle.output.summary).toContain("Aucune mission d’EBOS cette semaine");
    expect(cycle.output.objectives).toEqual([]);
    expect(cycle.plan).toEqual([]);
  });

  it("keeps a late cohort's seats as a measure, computed by code", async () => {
    // A CISSP cohort of 10 starting 3 weeks after the cycle: deep in its campaign, 1 seat paid.
    db.cohort.findMany.mockResolvedValueOnce([{ id: 9, program: "cissp", name: "Janvier", startsAt: new Date("2026-12-29T00:00:00Z"), capacity: 10, targetSeats: null, registrations: [{ status: "paid", paidAt: new Date("2026-11-20T00:00:00Z"), createdAt: new Date("2026-11-20T00:00:00Z"), lead: { utmSource: null, source: null } }], seatHolds: [] }]);
    expect(await generateCycle(TUESDAY)).toMatchObject({ ok: true, objectives: 1 });
    expect((await getCycle("2026-12-07"))!.output.objectives[0]).toMatchObject({ key: "curve9", metric: "cohort_paid", cohortId: 9 });
    const { measureWeek } = await import("@/lib/cycle/measure");
    expect(measureWeek).toHaveBeenCalledWith("2026-12-07", expect.any(Date), [9]);
  });

  it("follows the parts: an approved post becomes ready for its day, with its number", async () => {
    store.missions = [MISSION];
    store.parts = [part()];
    await generateCycle(TUESDAY);
    store.parts = [part({ status: "done", deliverables: [{ kind: "post", id: 77 }] })];
    db.marketingPost.findMany.mockResolvedValue([{ id: 77, topic: "Le réflexe", publishedAt: null, linkedinUrn: null, scheduledFor: null, publishError: null, autoReview: null }]);
    await syncCyclePlan(TUESDAY);
    expect((await getCycle("2026-12-07"))!.plan[0]).toMatchObject({ id: "t12", status: "drafted", postIds: [77], day: 3 });
    // Published: the plan closes it.
    db.marketingPost.findMany.mockResolvedValue([{ id: 77, topic: "Le réflexe", publishedAt: new Date(), linkedinUrn: "u", scheduledFor: null, publishError: null, autoReview: null }]);
    await measureCycle(new Date("2026-12-11T09:00:00Z"));
    expect((await getCycle("2026-12-07"))!.plan[0]).toMatchObject({ status: "done" });
  });

  it("does nothing when the plan of the week is off", async () => {
    store.settings = { mode: "off" };
    expect(await generateCycle(TUESDAY)).toMatchObject({ ok: false, error: expect.stringContaining("arrêté") });
    expect(store.cycle).toBeNull();
  });

  it("never writes the same week twice at once (EBOS P0-1)", async () => {
    let release: () => void = () => undefined;
    db.ebosAction.findMany.mockImplementationOnce(() => new Promise((r) => { release = () => r([]); }));
    const first = generateCycle(new Date("2026-12-07T07:00:00Z"));
    await new Promise((r) => setTimeout(r, 5));
    expect(await generateCycle(new Date("2026-12-07T07:01:00Z"), undefined, { byBen: true })).toMatchObject({ ok: false, error: expect.stringContaining("déjà en cours") });
    release();
    expect(await first).toMatchObject({ ok: true });
    expect(store.leases.has("lease:cycle:write:2026-12-07")).toBe(false);
  });

  it("after a failure, the cron backs off an hour with the reason logged; Ben's click does not wait", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    db.ebosAction.findMany.mockRejectedValueOnce(new Error("base indisponible"));
    expect(await runCycle(new Date("2026-12-07T07:00:00Z"))).toBe("failed");
    expect(db.actionLog.create).toHaveBeenCalledWith({ data: { type: "cycle_failed", payload: expect.objectContaining({ weekKey: "2026-12-07", by: "cron" }) } });
    expect(db.siteSetting.upsert).toHaveBeenCalledWith(expect.objectContaining({ where: { key: "auto-fail:cycle:2026-12-07" } }));
    expect(await runCycle(new Date("2026-12-07T07:15:00Z"))).toBe("busy");
    expect(await generateCycle(new Date("2026-12-07T07:30:00Z"), undefined, { byBen: true })).toMatchObject({ ok: true });
    store.cycle = null;
    expect(await runCycle(new Date("2026-12-07T08:31:00Z"))).toBe("written");
    error.mockRestore();
  });

  it("from the cron: waits for Monday morning, opens the week once, then only measures", async () => {
    expect(await runCycle(new Date("2026-12-07T04:00:00Z"))).toBe("waiting");
    expect(await runCycle(new Date("2026-12-07T07:00:00Z"))).toBe("written");
    expect(await runCycle(new Date("2026-12-08T09:00:00Z"))).toBe("measured");
    expect(await measureCycle(new Date("2026-12-09T09:00:00Z"))).toBe(true);
    expect(Object.keys((await getCycle("2026-12-07"))!.measurements).sort()).toEqual(["2026-12-07", "2026-12-08", "2026-12-09"]);
    store.settings = { mode: "off" };
    expect(await runCycle(new Date("2026-12-09T10:00:00Z"))).toBe("off");
  });
});

describe("executing the week's plan (lot 4c)", () => {
  it("records a report on an item, keeps Ben's items his, and lists them for his queue", async () => {
    store.parts = [part()];
    await generateCycle(TUESDAY);
    const mine = { id: "p2", day: 1, title: "Appeler les prospects chauds", kind: "call", audience: "cert", channel: "none", objectiveKeys: [], autonomy: "ben", priority: 1, details: "", topic: "", status: "waiting_ben" };
    store.cycle!.plan = [...(store.cycle!.plan as unknown[]), mine];
    expect(await updatePlanItem("t12", { note: "Le prospect 4 attend une réponse" }, "agent", TUESDAY)).toMatchObject({ ok: true });
    expect(await updatePlanItem("p2", { status: "done" }, "agent", TUESDAY)).toMatchObject({ ok: false });
    expect((await benItemsDue(TUESDAY)).map((p) => p.id)).toEqual(["p2"]);
    expect(await updatePlanItem("p2", { status: "done" }, "ben", TUESDAY)).toMatchObject({ ok: true });
    expect(await benItemsDue(TUESDAY)).toEqual([]);
    expect(db.actionLog.create).toHaveBeenCalledWith({ data: { type: "cycle_plan_update", payload: expect.objectContaining({ itemId: "p2", by: "ben", status: "done" }) } });
  });
});
