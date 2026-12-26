import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * A long video's drawings, asked for in one batch at half the price, by
 * Claude Sonnet (Ben, 26/12). Nothing paid is lost: what comes in is kept,
 * only what is missing is asked again, and nothing is ever asked twice.
 * Over a simulated database and Anthropic: no call leaves the machine.
 */
const store = vi.hoisted(() => ({ row: {} as Record<string, unknown>, others: [] as Array<Record<string, unknown>>, plan: {} as Record<string, unknown>, setting: null as unknown }));
const db = vi.hoisted(() => ({
  marketingAnimation: {
    findUnique: vi.fn(async () => ({ ...store.row })),
    findMany: vi.fn(async () => store.others),
    update: vi.fn(async ({ data }: { data: Record<string, unknown> }) => Object.assign(store.row, data)),
  },
  longVideo: { findUnique: vi.fn(async () => ({ plan: store.plan })) },
  siteSetting: { findUnique: vi.fn(async () => (store.setting ? { value: store.setting } : null)), upsert: vi.fn(async ({ create }: { create: { value: unknown } }) => { store.setting = create.value; }) },
}));
vi.mock("@/lib/db", () => ({ prisma: db }));
const api = vi.hoisted(() => ({ create: vi.fn(), retrieve: vi.fn(), results: vi.fn(), cancel: vi.fn(async () => ({})), live: vi.fn() }));
vi.mock("@anthropic-ai/sdk", () => {
  class APIError extends Error { constructor(public status: number, m = "") { super(m); } }
  class NotFoundError extends APIError {}
  return { default: class { static APIError = APIError; static NotFoundError = NotFoundError; messages = { create: api.live, batches: { create: api.create, retrieve: api.retrieve, results: api.results, cancel: api.cancel } }; } };
});
const usage = vi.hoisted(() => ({ spend: { spentUsd: 0, budgetUsd: 25 }, record: vi.fn<(...a: unknown[]) => Promise<void>>(async () => undefined) }));
vi.mock("@/lib/ai-usage-server", () => ({ aiBudgetGate: vi.fn(async () => ({ ok: true })), aiSpendThisMonth: vi.fn(async () => usage.spend), recordAiUsage: usage.record }));
vi.mock("@/lib/integration-alerts-server", () => ({ reportIntegrationError: vi.fn(async () => undefined) }));

import Anthropic from "@anthropic-ai/sdk";
import { Prisma } from "@prisma/client";

import { costUsd, priceOf } from "@/lib/ai-usage";
import { type DrawingBatch, askedPrice, measuredPrice, planPrice, resolveDrawing, waitingWords } from "@/lib/marketing/motion/drawing";
import { drawInBatch, drawingModelOf, saveDrawing } from "@/lib/marketing/motion/drawing-server";
import { ensureFreeCode } from "@/lib/marketing/motion/free-code-server";
import { type Storyboard, storyboardSchema } from "@/lib/marketing/motion/storyboard";

const now = new Date("2026-12-26T15:00:00Z");
const GOOD = "api.ctx.fillRect(0, 0, api.w, api.h);";
const board = (codes: string[] = ["", "", ""]) => storyboardSchema.parse({ chapter: { index: 0, count: 3, title: "Un", finale: false }, scenes: codes.map((code, i) => ({ type: "free", full: true, seconds: 6, text: `Plan ${i + 1}`, keyword: "", code, beat: { see: `Image ${i + 1}` }, audio: { line: `Phrase ${i + 1}.` } })) });
const kept = () => JSON.parse(store.row.storyboard as string) as Storyboard;
const codes = () => kept().scenes.map((s) => ("code" in s ? s.code : null));
const batchOf = () => store.row.drawingBatch as DrawingBatch;
const pending = () => (store.row.drawingBatch === Prisma.DbNull ? null : batchOf());
const drawn = (index: number, code: string, stop_reason = "end_turn") => ({ custom_id: `plan-${index}`, result: { type: "succeeded", message: { stop_reason, content: [{ type: "text", text: JSON.stringify({ code }) }], usage: { input_tokens: 1000, output_tokens: 2000 } } } });
const ended = (...results: unknown[]) => {
  api.retrieve.mockResolvedValue({ processing_status: "ended" });
  api.results.mockImplementation(async () => (async function* () { yield* results; })());
};

beforeEach(() => {
  vi.clearAllMocks();
  store.row = { id: 7, kind: "cert", format: "landscape", title: "x", brandVersionId: null, longVideoId: 1, storyboard: JSON.stringify(board()), drawingBatch: null };
  store.others = [];
  store.plan = { drawing: "claude-sonnet-5-6" };
  store.setting = null;
  usage.spend = { spentUsd: 0, budgetUsd: 25 };
  let n = 0;
  api.create.mockImplementation(async () => ({ id: `batch-${++n}` }));
});

describe("who draws", () => {
  it("is Sonnet unless Ben says otherwise; a long video goes by its accepted quote", async () => {
    expect(resolveDrawing(null)).toEqual({ short: "claude-sonnet-5-6", long: "claude-sonnet-5-6" });
    expect(resolveDrawing({ short: "nope", long: "claude-opus-5-5" })).toEqual({ short: "claude-sonnet-5-6", long: "claude-opus-5-5" });
    await saveDrawing({ short: "claude-opus-5-5", long: "claude-opus-5-5" });
    expect(await drawingModelOf({ longVideoId: null })).toBe("claude-opus-5-5");
    expect(await drawingModelOf({ longVideoId: 1 })).toBe("claude-sonnet-5-6");
  });

  it("is priced for what it is: Sonnet at half of Opus, a batch at half of both", () => {
    expect(priceOf("claude-opus-5-6")).toMatchObject({ input: 4, output: 20 });
    expect(costUsd("claude-sonnet-5-6", { input_tokens: 1_000_000, output_tokens: 100_000 })).toBeCloseTo(3);
    expect(costUsd("claude-sonnet-5-6", { input_tokens: 1_000_000, output_tokens: 100_000 }, true)).toBeCloseTo(1.5);
    expect(askedPrice("claude-sonnet-5-6", true)).toBeCloseTo(askedPrice("claude-opus-5-5", false) / 4);
    expect(planPrice("claude-opus-5-5", false)).toBeCloseTo(0.15);
    // Twenty drawings: ten live by Opus at 0.10, a batch of ten by Sonnet at 0.25 in all.
    const paid = [...Array.from({ length: 10 }, () => ({ usd: 0.1, model: "claude-opus-5-5" })), { usd: 0.25, model: "claude-sonnet-5-6", batch: true, calls: 10 }];
    expect(measuredPrice(paid)).toBeCloseTo(0.1);
    expect(measuredPrice(paid.slice(0, 9))).toBeNull();
  });
});

describe("a chapter's drawings", () => {
  it("are asked for together, once, by the model of the quote, then awaited", async () => {
    expect(await drawInBatch(7, now)).toMatchObject({ state: "sent" });
    const [{ requests }, options] = api.create.mock.calls[0] as [{ requests: Array<{ custom_id: string; params: { model: string; messages: Array<{ content: string }> } }> }, { maxRetries: number }];
    expect(requests.map((r) => r.custom_id)).toEqual(["plan-0", "plan-1", "plan-2"]);
    expect(requests.every((r) => r.params.model === "claude-sonnet-5-6")).toBe(true);
    expect(options.maxRetries).toBe(0);
    api.retrieve.mockResolvedValue({ processing_status: "in_progress" });
    expect(await drawInBatch(7, new Date(now.getTime() + 12 * 60_000))).toMatchObject({ state: "waiting", message: expect.stringContaining("3 dessins demandés à Claude il y a 12 min") });
    expect(api.create).toHaveBeenCalledTimes(1);
    expect(usage.record).not.toHaveBeenCalled();
    // Asked live meanwhile (an agent, the render): never paid twice.
    expect(await ensureFreeCode(7, now)).toMatchObject({ coded: 0 });
    expect(api.live).not.toHaveBeenCalled();
  });

  it("are kept as they come in, counted at half price; only the missing ones are asked again, with what was wrong", async () => {
    await drawInBatch(7, now);
    ended(drawn(2, GOOD), { custom_id: "plan-1", result: { type: "expired" } }, drawn(0, "api.nothing.here();"));
    expect(await drawInBatch(7, now)).toMatchObject({ state: "drawn", message: expect.stringContaining("2 à redemander") });
    expect(codes()).toEqual(["", "", GOOD]);
    expect(usage.record).toHaveBeenCalledWith("free_scenes", { model: "claude-sonnet-5-6", usage: expect.objectContaining({ input_tokens: 2000, output_tokens: 4000 }), batch: true, calls: 2 }, now, undefined);
    expect(usage.record).toHaveBeenCalledTimes(1);
    await drawInBatch(7, now);
    const again = (api.create.mock.calls[1] as [{ requests: Array<{ custom_id: string; params: { messages: Array<{ content: string }> } }> }])[0].requests;
    expect(again.map((r) => r.custom_id)).toEqual(["plan-0", "plan-1"]);
    expect(again[0]!.params.messages[0]!.content).toContain("api.nothing.here();");
    expect(again[1]!.params.messages[0]!.content).not.toContain("Ce qui ne va pas");
    ended(drawn(0, GOOD), drawn(1, GOOD));
    expect(await drawInBatch(7, now)).toMatchObject({ state: "drawn" });
    expect(codes()).toEqual([GOOD, GOOD, GOOD]);
    expect(pending()).toBeNull();
  });

  it("stop after three tries and say it; what is drawn stays", async () => {
    for (let round = 1; round <= 3; round++) {
      expect(await drawInBatch(7, now)).toMatchObject({ state: "sent" });
      ended(...(round === 1 ? [drawn(0, GOOD)] : []), drawn(1, "api.nope();"), drawn(2, "", "max_tokens"));
      expect((await drawInBatch(7, now)).state).toBe(round < 3 ? "drawn" : "stopped");
    }
    expect(codes()).toEqual([GOOD, "", ""]);
    expect(pending()).toBeNull();
    expect(api.create).toHaveBeenCalledTimes(3);
  });

  it("stop at once when Anthropic refuses the request itself: another try would not do better", async () => {
    await drawInBatch(7, now);
    ended(...[0, 1, 2].map((i) => ({ custom_id: `plan-${i}`, result: { type: "errored", error: { error: { type: "not_found_error", message: "model: claude-sonnet-5-6" } } } })));
    expect(await drawInBatch(7, now)).toMatchObject({ state: "stopped", message: expect.stringContaining("claude-sonnet-5-6") });
    expect(usage.record).not.toHaveBeenCalled();
  });

  it("never land on a plan that changed, nor replace a drawing made meanwhile", async () => {
    await drawInBatch(7, now);
    const b = board(["", "", "api.ctx.beginPath();"]);
    b.scenes[0] = { ...b.scenes[0]!, audio: { line: "Une autre phrase." } } as Storyboard["scenes"][number];
    store.row.storyboard = JSON.stringify(b);
    ended(drawn(0, GOOD), drawn(1, GOOD), drawn(2, GOOD));
    expect(await drawInBatch(7, now)).toMatchObject({ state: "drawn" });
    expect(codes()).toEqual(["", GOOD, "api.ctx.beginPath();"]);
  });

  it("wait when the reading fails, and are asked again only when the batch is gone", async () => {
    await drawInBatch(7, now);
    api.retrieve.mockRejectedValueOnce(new Error("panne"));
    expect((await drawInBatch(7, now)).state).toBe("waiting");
    expect(batchOf().id).toBe("batch-1");
    const Gone = (Anthropic as unknown as { NotFoundError: new (s: number) => Error }).NotFoundError;
    api.retrieve.mockRejectedValueOnce(new Gone(404));
    expect((await drawInBatch(7, now)).state).toBe("drawn");
    expect(batchOf()).toMatchObject({ id: null, round: 1 });
  });

  it("are not asked for beyond the month's budget, the batches under way counted in", async () => {
    usage.spend = { spentUsd: 24, budgetUsd: 25 };
    store.others = [{ drawingBatch: { id: "b", usd: 0.95 } }];
    expect(await drawInBatch(7, now)).toMatchObject({ state: "stopped", message: expect.stringContaining("il reste 0.05 USD") });
    expect(api.create).not.toHaveBeenCalled();
  });

  it("give their batch up when its number cannot be kept, and wait when Claude is busy", async () => {
    db.marketingAnimation.update.mockRejectedValueOnce(new Error("base"));
    await expect(drawInBatch(7, now)).rejects.toThrow("base");
    expect(api.cancel).toHaveBeenCalledWith("batch-1");
    const Busy = (Anthropic as unknown as { APIError: new (s: number) => Error }).APIError;
    api.create.mockRejectedValueOnce(new Busy(529));
    expect((await drawInBatch(7, now)).state).toBe("waiting");
    api.create.mockRejectedValueOnce(new Error("coupure"));
    expect((await drawInBatch(7, now)).state).toBe("stopped");
  });

  it("say how long they have been awaited", () => {
    const plans = [{ index: 0, key: "a" }];
    expect(waitingWords({ at: now.toISOString(), plans }, now)).toBe("1 dessin demandé à Claude à l'instant");
    expect(waitingWords({ at: now.toISOString(), plans: [...plans, ...plans] }, new Date(now.getTime() + 125 * 60_000))).toBe("2 dessins demandés à Claude il y a 2 h 05");
  });
});
