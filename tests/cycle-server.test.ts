import { beforeEach, describe, expect, it, vi } from "vitest";

const store = vi.hoisted(() => ({ cycle: null as null | Record<string, unknown>, settings: { mode: "trial" } as Record<string, unknown>, leases: new Map<string, { key: string; value: unknown; updatedAt: Date }>() }));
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
  marketingPost: { findMany: vi.fn(async () => [] as Array<{ id: number }>) },
  actionLog: { create: vi.fn(async () => ({})) },
}));
vi.mock("@/lib/db", () => ({ prisma: db }));
vi.mock("@/lib/ai-usage-server", () => ({ aiBudgetGate: vi.fn(async () => ({ ok: true })), recordAiUsage: vi.fn(async () => undefined) }));
vi.mock("@/lib/analyst/snapshot", () => ({ buildSnapshot: vi.fn(async () => ({ periode: { du: "2026-12-01" }, cohortes: [] })) }));
vi.mock("@/lib/marketing/data", () => ({ postResults: vi.fn(async () => []) }));
vi.mock("@/lib/cycle/measure", () => ({ measureWeek: vi.fn(async () => ({ analyses: 4, diagnostics: 1, calls: 2, paid: 0, visitors: 30, posts: 2 })) }));
const draftPlannedPost = vi.hoisted(() => vi.fn(async () => ({ ok: true, postId: 77 }) as { ok: true; postId: number } | { ok: false; error: string }));
vi.mock("@/lib/marketing/rhythm", () => ({ draftPlannedPost }));
const create = vi.hoisted(() => vi.fn());
vi.mock("@anthropic-ai/sdk", () => {
  class APIError extends Error { status = 500; }
  class Anthropic { beta = { messages: { create } }; static APIError = APIError; }
  return { default: Anthropic };
});

import { benItemsDue, cycleProgress, generateCycle, getCycle, measureCycle, runCycle, updatePlanItem } from "@/lib/cycle/server";

const answer = {
  summary: "Janvier est en retard : la semaine vise les analyses.",
  objectives: [{ key: "a1", title: "12 analyses de profil", metric: "analyses", target: 12, why: "La cohorte de janvier est sous sa courbe." }],
  strategy: { diagnosis: "Les carrousels ramènent le plus.", priorities: ["Carrousels LinkedIn"], channels: ["LinkedIn"], contentMix: "2 carrousels, 1 vidéo", budget: "0", risks: [] },
  communication: { keyMessage: "Raisonner en manager", themes: ["Décision", "Risque"] },
  plan: [
    { day: 0, title: "Post : le réflexe du manager", kind: "post", audience: "cert", channel: "linkedin", objectiveKeys: ["a1"], autonomy: "agent", priority: 1, details: "Un cas de décision", topic: "Le réflexe du manager" },
    { day: 1, title: "Appeler les prospects chauds", kind: "call", audience: "cert", channel: "none", objectiveKeys: ["a1"], autonomy: "ben", priority: 1, details: "", topic: "" },
  ],
};
const reply = (o: unknown) => ({ stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify(o) }], usage: {} });

beforeEach(() => {
  vi.clearAllMocks();
  store.leases.clear();
  store.cycle = null;
  store.settings = { mode: "trial" };
  process.env.ANTHROPIC_API_KEY = "test";
});

describe("writing the week's cycle (Ben, 08/12)", () => {
  it("asks Claude for the cycle with the frame and the figures, stores it cleaned and measured, drafts nothing in trial", async () => {
    create.mockResolvedValue(reply(answer));
    const now = new Date("2026-12-08T07:00:00Z");
    const r = await generateCycle(now);
    expect(r).toEqual({ ok: true, weekKey: "2026-12-07", objectives: 1, actions: 2, drafts: 0 });
    const request = create.mock.calls[0]![0];
    expect(request.model).toBe("claude-opus-5-5");
    expect(request.output_config.format.type).toBe("json_schema");
    expect(request.messages[0].content).toContain("CADRE de Ben");
    expect(request.messages[0].content).toContain("10 inscrits par cohorte");
    expect(request.messages[0].content).toContain("CYCLE PRÉCÉDENT : aucun");
    expect(request.system[0].text).toContain("Aucun chiffre inventé");
    const cycle = await getCycle("2026-12-07");
    expect(cycle!.plan.map((p) => p.status)).toEqual(["planned", "waiting_ben"]);
    expect(cycle!.measurements["2026-12-08"]).toMatchObject({ analyses: 4 });
    expect(cycleProgress(cycle!, now)[0]).toMatchObject({ actual: 4, expected: 3.4, state: "on_track" });
    expect(draftPlannedPost).not.toHaveBeenCalled();
  });

  it("in « on » mode, drafts the agent's posts with the week's key message, and records which post", async () => {
    store.settings = { mode: "on" };
    create.mockResolvedValue(reply(answer));
    const r = await generateCycle(new Date("2026-12-08T07:00:00Z"));
    expect(r).toMatchObject({ ok: true, drafts: 1 });
    expect(draftPlannedPost).toHaveBeenCalledWith(expect.objectContaining({ cohortId: 5, channel: "linkedin", topic: "Le réflexe du manager", brief: expect.stringContaining("Raisonner en manager") }));
    const cycle = await getCycle("2026-12-07");
    expect(cycle!.plan[0]).toMatchObject({ status: "drafted", postIds: [77] });
    expect(cycle!.plan[1]).toMatchObject({ status: "waiting_ben" });
  });

  it("sets a curve objective for a late cohort before Claude's own, and measures that cohort's seats", async () => {
    // A CISSP cohort of 10 starting 3 weeks after the cycle: deep in its campaign, 1 seat paid.
    db.cohort.findMany.mockResolvedValueOnce([{ id: 9, program: "cissp", name: "Janvier", startsAt: new Date("2026-12-29T00:00:00Z"), capacity: 10, targetSeats: null, registrations: [{ status: "paid", paidAt: new Date("2026-11-20T00:00:00Z"), createdAt: new Date("2026-11-20T00:00:00Z"), lead: { utmSource: null, source: null } }], seatHolds: [] }]);
    create.mockResolvedValue(reply({ ...answer, objectives: [...answer.objectives, { key: "x", title: "Places", metric: "cohort_paid", target: 1, why: "" }] }));
    const r = await generateCycle(new Date("2026-12-08T07:00:00Z"));
    expect(r).toMatchObject({ ok: true, objectives: 2 });
    const request = create.mock.calls[0]![0];
    expect(request.messages[0].content).toContain("OBJECTIFS DE COURBE, fixés par le code");
    expect(request.messages[0].content).toContain("curve9");
    const cycle = await getCycle("2026-12-07");
    expect(cycle!.output.objectives.map((o) => o.key)).toEqual(["curve9", "a1"]);
    expect(cycle!.output.objectives[0]).toMatchObject({ metric: "cohort_paid", cohortId: 9 });
    const { measureWeek } = await import("@/lib/cycle/measure");
    expect(measureWeek).toHaveBeenCalledWith("2026-12-07", expect.any(Date), [9]);
  });

  it("says why when Claude refuses, or when the cycle is off", async () => {
    create.mockResolvedValue({ stop_reason: "refusal", content: [], usage: {} });
    expect(await generateCycle(new Date())).toMatchObject({ ok: false });
    store.settings = { mode: "off" };
    expect(await generateCycle(new Date())).toMatchObject({ ok: false, error: expect.stringContaining("arrêté") });
    expect(store.cycle).toBeNull();
  });

  it("never writes the same week twice at once (EBOS P0-1)", async () => {
    let release: () => void = () => undefined;
    create.mockImplementationOnce(() => new Promise((r) => { release = () => r(reply(answer)); }));
    const first = generateCycle(new Date("2026-12-07T07:00:00Z"));
    await new Promise((r) => setTimeout(r, 0));
    expect(await generateCycle(new Date("2026-12-07T07:01:00Z"), undefined, { byBen: true })).toMatchObject({ ok: false, error: expect.stringContaining("déjà en cours") });
    release();
    expect(await first).toMatchObject({ ok: true });
    expect(create).toHaveBeenCalledTimes(1);
    expect(store.leases.has("lease:cycle:write:2026-12-07")).toBe(false);
  });

  it("after a failure, the cron backs off an hour with the reason logged; Ben's click does not wait", async () => {
    create.mockResolvedValueOnce({ stop_reason: "refusal", content: [], usage: {} });
    expect(await runCycle(new Date("2026-12-07T07:00:00Z"))).toBe("failed");
    expect(db.actionLog.create).toHaveBeenCalledWith({ data: { type: "cycle_failed", payload: expect.objectContaining({ weekKey: "2026-12-07", by: "cron" }) } });
    // The next ticks of the hour: no new paid call.
    expect(await runCycle(new Date("2026-12-07T07:15:00Z"))).toBe("busy");
    expect(await generateCycle(new Date("2026-12-07T07:20:00Z"))).toMatchObject({ ok: false, error: expect.stringContaining("nouvel essai automatique") });
    expect(create).toHaveBeenCalledTimes(1);
    create.mockResolvedValue(reply(answer));
    expect(await generateCycle(new Date("2026-12-07T07:30:00Z"), undefined, { byBen: true })).toMatchObject({ ok: true });
    // An hour later, the cron would have tried again by itself.
    store.cycle = null;
    expect(await runCycle(new Date("2026-12-07T08:31:00Z"))).toBe("written");
  });

  it("counts the cron's failures, not Ben's, toward the ceiling of automatic attempts (EBOS #188)", async () => {
    create.mockResolvedValueOnce({ stop_reason: "refusal", content: [], usage: {} });
    await generateCycle(new Date("2026-12-07T07:00:00Z"));
    expect(db.siteSetting.upsert).toHaveBeenCalledWith(expect.objectContaining({ where: { key: "auto-fail:cycle:2026-12-07" } }));
    vi.clearAllMocks();
    store.leases.clear();
    create.mockResolvedValueOnce({ stop_reason: "refusal", content: [], usage: {} });
    await generateCycle(new Date("2026-12-07T07:00:00Z"), undefined, { byBen: true });
    expect(db.siteSetting.upsert).not.toHaveBeenCalledWith(expect.objectContaining({ where: { key: "auto-fail:cycle:2026-12-07" } }));
  });

  it("after three automatic failures in the week, the cron makes no paid call; Ben still can", async () => {
    store.leases.set("auto-fail:cycle:2026-12-07", { key: "auto-fail:cycle:2026-12-07", value: { failures: 3, lastAt: "2026-12-07T09:00:00.000Z" }, updatedAt: new Date() });
    expect(await runCycle(new Date("2026-12-07T12:00:00Z"))).toBe("paused");
    expect(await generateCycle(new Date("2026-12-07T13:00:00Z"))).toMatchObject({ ok: false, error: expect.stringContaining("suspendus") });
    expect(create).not.toHaveBeenCalled();
    create.mockResolvedValue(reply(answer));
    expect(await generateCycle(new Date("2026-12-07T13:05:00Z"), undefined, { byBen: true })).toMatchObject({ ok: true });
    expect(create).toHaveBeenCalledTimes(1);
    expect(db.siteSetting.deleteMany).toHaveBeenCalledWith({ where: { key: "auto-fail:cycle:2026-12-07" } });
  });

  it("from the cron: waits for Monday morning, writes once, then only measures", async () => {
    create.mockResolvedValue(reply(answer));
    expect(await runCycle(new Date("2026-12-07T04:00:00Z"))).toBe("waiting");
    expect(await runCycle(new Date("2026-12-07T07:00:00Z"))).toBe("written");
    expect(await runCycle(new Date("2026-12-08T09:00:00Z"))).toBe("measured");
    expect(create).toHaveBeenCalledTimes(1);
    expect(await measureCycle(new Date("2026-12-09T09:00:00Z"))).toBe(true);
    expect(Object.keys((await getCycle("2026-12-07"))!.measurements).sort()).toEqual(["2026-12-07", "2026-12-08", "2026-12-09"]);
    store.settings = { mode: "off" };
    expect(await runCycle(new Date("2026-12-09T10:00:00Z"))).toBe("off");
  });
});

describe("executing the week's plan (lot 4c)", () => {
  it("records the pilot's report on an item, keeps Ben's items his, and lists them for his queue", async () => {
    create.mockResolvedValue(reply(answer));
    const now = new Date("2026-12-08T07:00:00Z");
    await generateCycle(now);
    expect(await updatePlanItem("p1", { status: "requested", note: "Demande n°4" }, "agent", now)).toMatchObject({ ok: true, item: { status: "requested" } });
    expect(await updatePlanItem("p2", { status: "done" }, "agent", now)).toMatchObject({ ok: false });
    expect((await benItemsDue(now)).map((p) => p.id)).toEqual(["p2"]);
    expect(await updatePlanItem("p2", { status: "done" }, "ben", now)).toMatchObject({ ok: true });
    expect(await benItemsDue(now)).toEqual([]);
    expect(db.actionLog.create).toHaveBeenCalledWith({ data: { type: "cycle_plan_update", payload: expect.objectContaining({ itemId: "p2", by: "ben", status: "done" }) } });
  });

  it("marks a post item done once its post is published, when measuring", async () => {
    store.settings = { mode: "on" };
    create.mockResolvedValue(reply(answer));
    const now = new Date("2026-12-08T07:00:00Z");
    await generateCycle(now);
    db.marketingPost.findMany.mockResolvedValueOnce([{ id: 77 }]);
    await measureCycle(new Date("2026-12-09T09:00:00Z"));
    expect((await getCycle("2026-12-07"))!.plan[0]).toMatchObject({ status: "done", note: "Publié." });
  });
});
