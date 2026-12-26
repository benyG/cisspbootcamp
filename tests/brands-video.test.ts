import { readFileSync } from "node:fs";

import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  marketingAnimation: { create: vi.fn(async (args: { data: Record<string, unknown> }) => ({ id: 80, postId: null, blogPostId: null, status: "draft", error: null, blobPathname: null, renderRequestedAt: null, renderedAt: null, autoRender: null, createdAt: new Date(), updatedAt: new Date(), ...args.data })) },
  actionLog: { create: vi.fn(async () => ({ id: 1 })) },
  marketingVideo: { findMany: vi.fn(async () => [] as unknown[]) },
}));
vi.mock("@/lib/db", () => ({ prisma: db }));
vi.mock("@vercel/blob", () => ({ put: vi.fn() }));
vi.mock("@/lib/minimax", () => ({ minimaxEnabled: () => false, startVideo: vi.fn(), syncVideo: vi.fn(), generateSpeech: vi.fn() }));
const claude = vi.hoisted(() => ({ create: vi.fn(), record: vi.fn(async (...args: unknown[]) => void args) }));
vi.mock("@anthropic-ai/sdk", () => ({ default: class { messages = { create: claude.create }; } }));
vi.mock("@/lib/ai-usage-server", () => ({ aiBudgetGate: vi.fn(async () => ({ ok: true })), recordAiUsage: claude.record }));
process.env.ANTHROPIC_API_KEY = "test";
const brands = vi.hoisted(() => ({ activeCharter: vi.fn(async () => null as unknown), brandFacts: vi.fn(async () => [] as unknown[]), charterByVersionId: vi.fn(async () => null), charterBySha: vi.fn(async () => null), recordMissionCharter: vi.fn() }));
vi.mock("@/lib/brands/server", () => brands);

import { createAnimation } from "@/lib/marketing/motion/server";

import { askedOf, claudeFilm, isStory, story } from "./helpers/claude-film";

/**
 * A video for a stored brand outside a mission (mission 2, piste 0): its
 * charter in service, its stored facts as the only figures, its address as
 * the call to action; its voice and pictures follow its charter (piste 6).
 * Nothing is rendered.
 */
const kit = JSON.parse(readFileSync("tests/fixtures/brand-kits/ctffactory.synthetic.json", "utf8")) as { brand_id: string; cta_url: string; signature: string };
const told = (figure: string) => story({ title: "Practise first", lines: ["Your team gets ready.", "It trains on real challenges.", "It knows what to do."], screens: ["Your team, ready", `${figure} challenges to train on`, "Ready"], end: { line: "Try it.", screen: "Try it", button: "Go", draw: "" } });

beforeEach(() => {
  vi.clearAllMocks();
  brands.activeCharter.mockResolvedValue({ versionId: 7, brandId: "ctffactory", version: "0.1.0", sha256: "a".repeat(64), kit, rawKit: kit, profile: null, source: "stored" });
  brands.brandFacts.mockResolvedValue([{ label: "Challenges generated", value: 1200, unit: null, as_of: "2026-12-01" }]);
});

describe("a video for a stored brand", () => {
  it("is written with the brand's charter and facts, billed to the brand, with its voice and captions (piste 6)", async () => {
    claude.create.mockImplementation(claudeFilm({ story: told("1200") }));
    const r = await createAnimation({ brand: "ctffactory", brief: "Why teams practise before a CTF", createdBy: "mcp:Videographer" });
    expect(r.ok).toBe(true);
    expect(claude.record.mock.calls[0]![3]).toEqual({ brand: "ctffactory", mission: "brand-ctffactory" });
    expect(askedOf(claude.create.mock.calls[0]!).prompt).toContain("Challenges generated : 1200");
    const data = db.marketingAnimation.create.mock.calls[0]![0].data;
    expect(data).toMatchObject({ kind: "ext", brandVersionId: 7, format: "vertical" });
    const board = JSON.parse(String(data.storyboard));
    expect(board.noVoice).toBeUndefined();
    expect(board.subtitles).toBe(true);
  });

  it("keeps the story when a figure outside the brand's facts resists, marked so that nothing is produced with it", async () => {
    claude.create.mockImplementation(claudeFilm({ story: told("5000") }));
    const r = await createAnimation({ brand: "ctffactory", brief: "x", createdBy: "admin" });
    expect(r).toMatchObject({ ok: true, warning: expect.stringContaining("5000") });
    const board = JSON.parse(String(db.marketingAnimation.create.mock.calls[0]![0].data.storyboard));
    expect(board.figures).toEqual(["5000"]);
    expect(board.scenes[1].text).toBe("5000 challenges to train on");
    expect(claude.create.mock.calls.filter(isStory)).toHaveLength(1);
  });

  it("needs a stored charter and a brief", async () => {
    expect(await createAnimation({ brand: "ctffactory", createdBy: "admin" })).toMatchObject({ ok: false, error: expect.stringContaining("consigne") });
    brands.activeCharter.mockResolvedValue(null);
    expect(await createAnimation({ brand: "newbrand", brief: "x", createdBy: "admin" })).toMatchObject({ ok: false, error: expect.stringContaining("Admin › Marques") });
    expect(claude.create).not.toHaveBeenCalled();
  });
});
