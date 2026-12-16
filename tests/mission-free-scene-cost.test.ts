import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Recette 16/12: the code of a free plan, written by Claude when a mission's
 * render is asked, is billed to that mission (its cost, production-mission.v1)
 * like the mission's other AI calls; a stored brand's video bills its brand;
 * our own videos bill nobody. The render estimate says so beforehand.
 */
const recordAiUsage = vi.hoisted(() => vi.fn(async () => undefined));
const create = vi.hoisted(() => vi.fn());
const db = vi.hoisted(() => ({
  marketingAnimation: { findUnique: vi.fn(), update: vi.fn(async () => ({})) },
  productionMission: { findUnique: vi.fn() },
  brandVersion: { findUnique: vi.fn() },
}));
vi.mock("@/lib/db", () => ({ prisma: db }));
vi.mock("@/lib/ai-usage-server", () => ({ recordAiUsage, aiBudgetGate: vi.fn(async () => ({ ok: true })) }));
vi.mock("@/lib/integration-alerts-server", () => ({ reportIntegrationError: vi.fn() }));
vi.mock("@anthropic-ai/sdk", () => ({ default: class { messages = { create }; } }));

import { ensureFreeCode } from "@/lib/marketing/motion/free-code-server";
import { storyboardSchema } from "@/lib/marketing/motion/storyboard";
import { renderCostEstimate } from "@/lib/production/server";

const board = JSON.stringify(storyboardSchema.parse({ scenes: [{ type: "hook", seconds: 3, text: "Accroche", keyword: "" }, { type: "free", seconds: 4, text: "Le serveur tombe", keyword: "", code: "" }, { type: "cta", seconds: 3, text: "c", button: "d", url: "x.test" }] }));
const now = new Date("2026-12-17T10:00:00Z");

beforeEach(() => {
  vi.clearAllMocks();
  create.mockResolvedValue({ stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify({ code: "api.ctx.fillRect(0, 0, api.w, api.h);" }) }], usage: { input_tokens: 10, output_tokens: 10 } });
});

describe("the cost of a free plan's code", () => {
  it("is billed to the mission whose video it is", async () => {
    db.marketingAnimation.findUnique.mockResolvedValue({ storyboard: board, format: "vertical", kind: "ext", title: "CTF · x", brandVersionId: null });
    db.productionMission.findUnique.mockResolvedValue({ missionId: "m-42", targetBrand: "ctffactory" });
    expect(await ensureFreeCode(7, now)).toMatchObject({ coded: 1 });
    expect(recordAiUsage).toHaveBeenCalledWith("free_scenes", expect.anything(), now, { brand: "ctffactory", mission: "m-42" });
  });

  it("is billed to a stored brand outside a mission, and to nobody for our own videos", async () => {
    db.marketingAnimation.findUnique.mockResolvedValue({ storyboard: board, format: "vertical", kind: "ext", title: "Acme · x", brandVersionId: 5 });
    db.productionMission.findUnique.mockResolvedValue(null);
    db.brandVersion.findUnique.mockResolvedValue({ brand: { brandId: "acme" } });
    await ensureFreeCode(8, now);
    expect(recordAiUsage).toHaveBeenLastCalledWith("free_scenes", expect.anything(), now, { brand: "acme", mission: "brand-acme" });
    db.marketingAnimation.findUnique.mockResolvedValue({ storyboard: board, format: "vertical", kind: "cert", title: "x", brandVersionId: null });
    await ensureFreeCode(9, now);
    expect(recordAiUsage).toHaveBeenLastCalledWith("free_scenes", expect.anything(), now, undefined);
    expect(db.productionMission.findUnique).toHaveBeenCalledTimes(1);
  });

  it("is announced in the render estimate when free plans still need their code", () => {
    expect(renderCostEstimate(board).parts.find((p) => p.what.includes("scène libre"))).toMatchObject({ usd: null });
    expect(renderCostEstimate(JSON.stringify({ scenes: [{ type: "hook" }] })).parts.some((p) => p.what.includes("scène libre"))).toBe(false);
    expect(renderCostEstimate().unknown).toBe(true);
  });
});
