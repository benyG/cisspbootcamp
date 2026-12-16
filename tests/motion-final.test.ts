import { beforeEach, describe, expect, it, vi } from "vitest";

import { clipsStillComing, settleClips } from "@/lib/marketing/motion/final";
import type { Storyboard } from "@/lib/marketing/motion/storyboard";

const cta = { type: "cta" as const, seconds: 3, text: "Faites l'analyse", button: "Je commence", url: "cisspbootcamp.online/scanner" };
const board = (scenes: unknown[]): Storyboard => ({ seed: 5, scenes: [...scenes, cta] }) as Storyboard;

describe("settleClips (Ben, 11/12)", () => {
  it("keeps ready clips and puts the others back on the brand's background", () => {
    const sb = board([{ type: "hook", seconds: 3, text: "Un compte rétabli", keyword: "", clip: 6 }, { type: "statement", seconds: 4, text: "Le support touche aux accès", keyword: "", clip: 7 }]);
    const out = settleClips(sb, new Set([6]))!;
    expect(out.scenes[0]!.clip).toBe(6);
    expect(out.scenes[1]!.clip ?? null).toBeNull();
    expect(out.scenes).toHaveLength(3);
  });

  it("turns a filmed plan without its clip into a statement with its words", () => {
    const sb = board([{ type: "hook", seconds: 3, text: "Un compte rétabli", keyword: "" }, { type: "shot", seconds: 4, clip: 7, caption: "", audio: { line: "Au support, ce geste dépasse le dépannage.", silence: false } }, { type: "statement", seconds: 4, text: "Les accès d'abord", keyword: "" }]);
    const out = settleClips(sb, new Set())!;
    expect(out.scenes[1]).toMatchObject({ type: "statement", text: "Au support, ce geste dépasse le dépannage.", seconds: 4 });
  });

  it("drops a filmed plan with no words, and gives up when too few scenes remain", () => {
    const sb = board([{ type: "hook", seconds: 3, text: "Un", keyword: "" }, { type: "shot", seconds: 4, clip: 7, caption: "" }, { type: "statement", seconds: 4, text: "Deux", keyword: "" }]);
    expect(settleClips(sb, new Set())!.scenes.map((s) => s.type)).toEqual(["hook", "statement", "cta"]);
    expect(settleClips(board([{ type: "shot", seconds: 4, clip: 7, caption: "" }, { type: "hook", seconds: 3, text: "Un", keyword: "" }]), new Set())).toBeNull();
  });

  it("waits only for clips neither ready nor failed", () => {
    const sb = board([{ type: "hook", seconds: 3, text: "Un", keyword: "", clip: 1 }, { type: "statement", seconds: 3, text: "Deux", keyword: "", clip: 2 }, { type: "statement", seconds: 3, text: "Trois", keyword: "", clip: 3 }]);
    expect(clipsStillComing(sb, [{ id: 1, status: "done", ready: true }, { id: 2, status: "failed", ready: false }, { id: 3, status: "processing", ready: false }])).toEqual([3]);
  });
});

// The chain itself, over a mocked database.
const db = vi.hoisted(() => ({
  marketingAnimation: {
    findUnique: vi.fn(async () => null as unknown),
    update: vi.fn(async (args: unknown) => args),
    updateMany: vi.fn(async () => ({ count: 1 })),
    findMany: vi.fn(async () => [] as unknown[]),
  },
  marketingVideo: { findMany: vi.fn(async () => [] as unknown[]) },
}));
vi.mock("@/lib/db", () => ({ prisma: db }));
vi.mock("@vercel/blob", () => ({ put: vi.fn(async (p: string) => ({ pathname: p })) }));
const minimax = vi.hoisted(() => ({ minimaxEnabled: vi.fn(() => true), startVideo: vi.fn(), syncVideo: vi.fn(async () => undefined), generateSpeech: vi.fn(async () => ({ ok: true, bytes: new Uint8Array([1]), seconds: 9 })) }));
vi.mock("@/lib/minimax", () => minimax);
const fetchMock = vi.fn();

import { advanceFinalVideo, updateAnimation } from "@/lib/marketing/motion/server";

const scenes = [{ type: "hook", seconds: 3, text: "Un compte rétabli", keyword: "" }, { type: "shot", seconds: 4, clip: 7, caption: "Quel enjeu ?" }, { type: "statement", seconds: 4, text: "Les accès d'abord", keyword: "" }, cta];
const row = (over: Record<string, unknown> = {}) => ({ id: 30, postId: 3, kind: "cert", format: "vertical", title: "T", storyboard: JSON.stringify({ seed: 5, scenes }), status: "draft", error: null, blobPathname: null, carouselPathname: null, renderRequestedAt: null, renderedAt: null, autoRender: "voice", createdBy: "admin", createdAt: new Date(), updatedAt: new Date(), ...over });

beforeEach(() => {
  vi.clearAllMocks();
  process.env.GITHUB_RENDER_TOKEN = "t";
  process.env.GITHUB_RENDER_REPO = "o/r";
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
});

describe("advanceFinalVideo", () => {
  it("waits while a clip is still being filmed", async () => {
    db.marketingAnimation.findUnique.mockResolvedValue(row());
    db.marketingVideo.findMany.mockResolvedValue([{ id: 7, status: "processing", error: null, blobPathname: null, prompt: "p" }]);
    expect(await advanceFinalVideo(30)).toMatchObject({ state: "filming" });
    expect(db.marketingAnimation.updateMany).not.toHaveBeenCalled();
  });

  it("mounts without a failed clip: voice read on the new scenes, render asked", async () => {
    // The database as it changes: the settled storyboard is what the render then reads.
    let current = row();
    db.marketingAnimation.findUnique.mockImplementation(async () => current);
    db.marketingAnimation.update.mockImplementation(async (args: unknown) => { current = { ...current, ...(args as { data: Record<string, unknown> }).data }; return current; });
    db.marketingVideo.findMany.mockResolvedValue([{ id: 7, status: "failed", error: "x", blobPathname: null, prompt: "p" }]);
    const r = await advanceFinalVideo(30);
    expect(r.state).toBe("rendering");
    const saved = JSON.parse((db.marketingAnimation.update.mock.calls[0] as unknown as [{ data: { storyboard: string } }])[0].data.storyboard) as Storyboard;
    expect(saved.scenes[1]).toMatchObject({ type: "statement", text: "Quel enjeu ?" });
    expect(minimax.generateSpeech).toHaveBeenCalled();
    expect(String(fetchMock.mock.calls.at(-1)![0])).toContain("render-animation.yml/dispatches");
  });

  it("does nothing for an animation not made by the button, or already claimed", async () => {
    db.marketingAnimation.findUnique.mockResolvedValue(row({ autoRender: null }));
    expect(await advanceFinalVideo(30)).toMatchObject({ state: "idle" });
    db.marketingAnimation.findUnique.mockResolvedValue(row());
    db.marketingVideo.findMany.mockResolvedValue([{ id: 7, status: "done", error: null, blobPathname: "v.mp4", prompt: "p" }]);
    db.marketingAnimation.updateMany.mockResolvedValueOnce({ count: 0 });
    expect(await advanceFinalVideo(30)).toMatchObject({ state: "idle" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("saving reads the voice-over (Ben, 11/12)", () => {
  const live = () => {
    let current = row({ autoRender: null });
    db.marketingAnimation.findUnique.mockImplementation(async () => current);
    db.marketingAnimation.update.mockImplementation(async (args: unknown) => { current = { ...current, ...(args as { data: Record<string, unknown> }).data }; return current; });
    db.marketingVideo.findMany.mockResolvedValue([]);
    return () => JSON.parse(current.storyboard) as Storyboard;
  };
  const words = { seed: 5, scenes: [{ type: "hook", seconds: 3, text: "Un compte rétabli", keyword: "" }, { type: "statement", seconds: 4, text: "Les accès d'abord", keyword: "" }, { type: "statement", seconds: 4, text: "Puis la preuve", keyword: "" }, cta] };

  it("reads new words at once, and not again when they did not change", async () => {
    const stored = live();
    await updateAnimation(30, { storyboard: words });
    // Read plan by plan (rapport studio vidéo, piste 2): one reading per plan that speaks.
    const calls = minimax.generateSpeech.mock.calls.length;
    expect(calls).toBe(words.scenes.length);
    expect(stored().voice).toMatchObject({ pathname: "", text: expect.stringContaining("Un compte rétabli") });
    expect(stored().voice?.lines).toHaveLength(words.scenes.length);
    await updateAnimation(30, { storyboard: { ...stored(), voice: stored().voice } });
    expect(minimax.generateSpeech).toHaveBeenCalledTimes(calls);
  });

  it("drops the voice and reads nothing when « Sans voix off » is chosen", async () => {
    const stored = live();
    await updateAnimation(30, { storyboard: { ...words, noVoice: true, voice: { pathname: "old.mp3", seconds: 4, text: "x" } } });
    expect(minimax.generateSpeech).not.toHaveBeenCalled();
    expect(stored().voice).toBeUndefined();
    expect(stored().noVoice).toBe(true);
  });
});
