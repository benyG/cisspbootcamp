import { beforeEach, describe, expect, it, vi } from "vitest";

const store = vi.hoisted(() => ({ cycles: {} as Record<string, Record<string, unknown>>, memory: [] as unknown[] }));
const db = vi.hoisted(() => ({
  siteSetting: {
    findUnique: vi.fn(async ({ where }: { where: { key: string } }) => (where.key === "cycle_memory" ? { value: store.memory } : null)),
    upsert: vi.fn(async ({ where, update }: { where: { key: string }; update: { value: unknown[] } }) => { if (where.key === "cycle_memory") store.memory = update.value; return {}; }),
  },
  weeklyCycle: {
    findUnique: vi.fn(async ({ where }: { where: { weekKey: string } }) => (store.cycles[where.weekKey] ? { id: 1, createdAt: new Date(), updatedAt: new Date(), ...store.cycles[where.weekKey] } : null)),
    findFirst: vi.fn(async ({ where }: { where: { weekKey: { lt?: string; lte?: string } } }) => {
      const keys = Object.keys(store.cycles).filter((k) => store.cycles[k]!.status === "active" && (where.weekKey.lt ? k < where.weekKey.lt : k <= where.weekKey.lte!)).sort();
      return keys.length ? { weekKey: keys[0] } : null;
    }),
    update: vi.fn(async ({ where, data }: { where: { weekKey: string }; data: Record<string, unknown> }) => { store.cycles[where.weekKey] = { ...store.cycles[where.weekKey], ...data }; return {}; }),
  },
  cycleAdjustment: { findMany: vi.fn(async () => []) },
  actionLog: { create: vi.fn(async () => ({})) },
}));
vi.mock("@/lib/db", () => ({ prisma: db }));
vi.mock("@/lib/ai-usage-server", () => ({ aiBudgetGate: vi.fn(async () => ({ ok: true })), recordAiUsage: vi.fn(async () => undefined) }));
vi.mock("@/lib/integration-alerts-server", () => ({ reportIntegrationError: vi.fn(async () => undefined) }));
const sendEmail = vi.hoisted(() => vi.fn(async () => ({ sent: true, id: "e1" })));
vi.mock("@/lib/messaging/email", () => ({ sendEmail }));
vi.mock("@/lib/cycle/server", async () => {
  const actual = await vi.importActual<typeof import("@/lib/cycle/server")>("@/lib/cycle/server");
  return { ...actual, loadStrategy: vi.fn(async () => ({ goals: "", constraints: "", priorities: "", hoursPerWeek: 5, adsBudgetUsd: 0 })) };
});
const create = vi.hoisted(() => vi.fn());
vi.mock("@anthropic-ai/sdk", () => {
  class APIError extends Error { status = 500; }
  class Anthropic { beta = { messages: { create } }; static APIError = APIError; }
  return { default: Anthropic };
});

import { closeCycle, closeDueCycle } from "@/lib/cycle/report-server";

const cycle = (weekKey: string) => ({
  weekKey, mode: "on", status: "active", frame: {}, model: "m", reviews: null, report: null,
  output: { summary: "Viser les analyses", objectives: [{ key: "a1", title: "12 analyses", metric: "analyses", target: 12, why: "" }], strategy: { diagnosis: "", priorities: [], channels: [], contentMix: "", budget: "", risks: [] }, communication: { keyMessage: "", themes: [] }, plan: [] },
  plan: [{ id: "p1", day: 0, title: "Post", kind: "post", audience: "cert", channel: "linkedin", objectiveKeys: ["a1"], autonomy: "agent", priority: 1, details: "", topic: "", status: "done" }],
  measurements: { "2026-12-13": { analyses: 14 } },
});
const answer = { stop_reason: "end_turn", usage: {}, content: [{ type: "text", text: JSON.stringify({
  verdict: "Objectif dépassé grâce aux carrousels.",
  objectives: [{ key: "a1", comment: "14 sur 12." }],
  worked: ["Carrousels"], didNot: [], next: ["Continuer les carrousels"], forBen: [],
  memory: [{ action: "add", id: "", text: "Les carrousels ramènent des analyses.", evidence: "14 analyses, 3 carrousels", confidence: "medium" }],
}) }] };

beforeEach(() => {
  vi.clearAllMocks();
  store.cycles = { "2026-12-07": cycle("2026-12-07") };
  store.memory = [];
  process.env.ANTHROPIC_API_KEY = "test";
});

describe("closeCycle", () => {
  it("writes the report, closes the cycle, updates the memory and e-mails Ben", async () => {
    create.mockResolvedValueOnce(answer);
    const r = await closeCycle("2026-12-07", new Date("2026-12-13T18:05:00Z"));
    expect(r).toEqual({ ok: true, weekKey: "2026-12-07", emailed: true });
    const closed = store.cycles["2026-12-07"]!;
    expect(closed.status).toBe("closed");
    expect(closed.report).toMatchObject({ verdict: "Objectif dépassé grâce aux carrousels.", results: [{ actual: 14, reached: true }], memoryChanges: { added: 1, updated: 0, dropped: 0 } });
    expect(store.memory).toMatchObject([{ id: "l1", text: "Les carrousels ramènent des analyses.", weekKey: "2026-12-07" }]);
    expect(sendEmail).toHaveBeenCalledWith(expect.objectContaining({ to: "coach@example.test", subject: "Bilan de la semaine : 1/1 objectifs atteints" }));
    // The prompt carries the measured figures and the (empty) memory.
    const prompt = create.mock.calls[0]![0].messages[0].content as string;
    expect(prompt).toContain("\"mesure\": 14");
    expect(prompt).toContain("MÉMOIRE du système : vide");
  });

  it("does not rewrite a closed week unless asked", async () => {
    store.cycles["2026-12-07"]!.status = "closed";
    expect(await closeCycle("2026-12-07")).toMatchObject({ ok: false });
    expect(create).not.toHaveBeenCalled();
  });
});

describe("closeDueCycle", () => {
  it("waits for Sunday evening, then closes the week", async () => {
    expect(await closeDueCycle(new Date("2026-12-13T17:00:00Z"))).toBeNull();
    create.mockResolvedValueOnce(answer);
    expect(await closeDueCycle(new Date("2026-12-13T18:00:00Z"))).toBe("2026-12-07");
  });

  it("closes a finished week that was missed, on a later day", async () => {
    create.mockResolvedValueOnce(answer);
    expect(await closeDueCycle(new Date("2026-12-14T03:00:00Z"))).toBe("2026-12-07");
    expect(await closeDueCycle(new Date("2026-12-14T04:00:00Z"))).toBeNull();
  });
});
