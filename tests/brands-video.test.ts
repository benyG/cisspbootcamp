import { readFileSync } from "node:fs";

import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  marketingAnimation: { create: vi.fn(async (args: { data: Record<string, unknown> }) => ({ id: 80, postId: null, blogPostId: null, status: "draft", error: null, blobPathname: null, renderRequestedAt: null, renderedAt: null, autoRender: null, createdAt: new Date(), updatedAt: new Date(), ...args.data })) },
  marketingVideo: { findMany: vi.fn(async () => [] as unknown[]) },
}));
vi.mock("@/lib/db", () => ({ prisma: db }));
vi.mock("@vercel/blob", () => ({ put: vi.fn() }));
vi.mock("@/lib/minimax", () => ({ minimaxEnabled: () => false, startVideo: vi.fn(), syncVideo: vi.fn(), generateSpeech: vi.fn() }));
vi.mock("@/lib/ai/writer", () => ({ writeText: vi.fn() }));
const brands = vi.hoisted(() => ({ activeCharter: vi.fn(async () => null as unknown), brandFacts: vi.fn(async () => [] as unknown[]), charterByVersionId: vi.fn(async () => null), charterBySha: vi.fn(async () => null), recordMissionCharter: vi.fn() }));
vi.mock("@/lib/brands/server", () => brands);

import { writeText } from "@/lib/ai/writer";
import { createAnimation } from "@/lib/marketing/motion/server";

/**
 * A video for a stored brand outside a mission (mission 2, piste 0): its
 * charter in service, its stored facts as the only figures, its address as
 * the call to action; its voice and pictures follow its charter (piste 6).
 * Nothing is rendered.
 */
const kit = JSON.parse(readFileSync("tests/fixtures/brand-kits/ctffactory.synthetic.json", "utf8")) as { brand_id: string; cta_url: string; signature: string };
const scene = (over: Record<string, unknown>) => ({ type: "hook", seconds: 3, text: "", keyword: "", value: "", label: "", title: "", items: [], caption: "", heading: "", rows: [], button: "", url: "", cells: [], trend: "up", answer: 0, shot: "", see: "", action: "", reveal: "", cut: "", voice: "", silence: false, transition: "", ...over });
const answer = (figure: string) => JSON.stringify({ treatments: [{ title: "Practise first", treatment: "A team trains.", tone: "", music: "calme", scenes: [scene({ text: "Your team, ready" }), scene({ type: "statement", text: `${figure} challenges to train on` }), scene({ type: "cta", text: "Try it", button: "Go" })] }] });

beforeEach(() => {
  vi.clearAllMocks();
  brands.activeCharter.mockResolvedValue({ versionId: 7, brandId: "ctffactory", version: "0.1.0", sha256: "a".repeat(64), kit, rawKit: kit, profile: null, source: "stored" });
  brands.brandFacts.mockResolvedValue([{ label: "Challenges generated", value: 1200, unit: null, as_of: "2026-12-01" }]);
});

describe("a video for a stored brand", () => {
  it("is written with the brand's charter and facts, billed to the brand, with its voice and captions (piste 6)", async () => {
    vi.mocked(writeText).mockResolvedValue({ ok: true, text: answer("1200"), provider: "openai", model: "t" });
    const r = await createAnimation({ brand: "ctffactory", brief: "Why teams practise before a CTF", createdBy: "mcp:Videographer" });
    expect(r.ok).toBe(true);
    const call = vi.mocked(writeText).mock.calls[0]![0];
    expect(call.attribution).toEqual({ brand: "ctffactory", mission: "brand-ctffactory" });
    expect(call.prompt).toContain("Challenges generated : 1200");
    const data = db.marketingAnimation.create.mock.calls[0]![0].data;
    expect(data).toMatchObject({ kind: "ext", brandVersionId: 7, format: "vertical" });
    const board = JSON.parse(String(data.storyboard));
    expect(board.noVoice).toBeUndefined();
    expect(board.subtitles).toBe(true);
  });

  it("refuses a figure outside the brand's facts, and creates nothing", async () => {
    vi.mocked(writeText).mockResolvedValue({ ok: true, text: answer("5000"), provider: "openai", model: "t" });
    const r = await createAnimation({ brand: "ctffactory", brief: "x", createdBy: "admin" });
    expect(r).toMatchObject({ ok: false, error: expect.stringContaining("5000") });
    expect(db.marketingAnimation.create).not.toHaveBeenCalled();
  });

  it("needs a stored charter and a brief", async () => {
    expect(await createAnimation({ brand: "ctffactory", createdBy: "admin" })).toMatchObject({ ok: false, error: expect.stringContaining("consigne") });
    brands.activeCharter.mockResolvedValue(null);
    expect(await createAnimation({ brand: "newbrand", brief: "x", createdBy: "admin" })).toMatchObject({ ok: false, error: expect.stringContaining("Admin › Marques") });
    expect(writeText).not.toHaveBeenCalled();
  });
});
