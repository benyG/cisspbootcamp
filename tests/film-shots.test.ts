import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * « On ne paye que ce qu'on a vraiment l'intention d'utiliser » (Ben, 24/12):
 * a filmed plan is ordered only when the photograph of its scene shows what
 * was asked; otherwise nothing is ordered and the plan is drawn.
 */
const store = vi.hoisted(() => ({ row: {} as Record<string, unknown> }));
vi.mock("@/lib/db", () => ({
  prisma: {
    marketingAnimation: { findUnique: vi.fn(async () => store.row), update: vi.fn(async ({ data }: { data: Record<string, unknown> }) => Object.assign(store.row, data)) },
    productionMission: { findUnique: vi.fn(async () => null) },
    brandVersion: { findUnique: vi.fn(async () => null) },
    studioImage: { create: vi.fn(async () => ({ id: 31 })), findUnique: vi.fn(async () => null), findFirst: vi.fn(async () => null) },
    marketingVideo: { findMany: vi.fn(async () => []) },
  },
}));
vi.mock("@vercel/blob", () => ({ put: vi.fn(async () => ({ pathname: "marketing/stills/x.jpg" })), del: vi.fn(), get: vi.fn(), head: vi.fn(), list: vi.fn() }));
const photo = vi.hoisted(() => vi.fn(async () => ({ ok: true, bytes: new Uint8Array([1, 2]), type: "image/jpeg", prompt: "p" })));
const startVideo = vi.hoisted(() => vi.fn(async () => ({ ok: true, id: 77 })));
vi.mock("@/lib/minimax", async (original) => ({ ...(await original<object>()), minimaxEnabled: () => true, generatePhoto: photo, startVideo }));
vi.mock("@/lib/brands/server", async (original) => ({ ...(await original<object>()), activeCharter: vi.fn(async () => null) }));
const gate = vi.hoisted(() => vi.fn(async (_: { usd: number }) => ({ ok: true })));
vi.mock("@/lib/studio/budget-server", async (original) => ({ ...(await original<object>()), gateSpend: gate }));
const check = vi.hoisted(() => vi.fn());
vi.mock("@/lib/marketing/motion/film-server", () => ({ claudeReady: () => true, checkScenePhoto: check }));

import { generateShots } from "@/lib/marketing/motion/server";
import { storyboardSchema } from "@/lib/marketing/motion/storyboard";

const free = (text: string, shot?: string) => ({ type: "free", full: true, seconds: 3, text, keyword: "", code: "", audio: { line: text }, ...(shot ? { shot } : {}) });
const board = (review?: object) => JSON.stringify(storyboardSchema.parse({ scenes: [free("One", "[Static shot] An office corridor during a fire drill"), free("Two"), { type: "cta", seconds: 3, text: "c", button: "d", url: "x.test" }], ...(review ? { review } : {}) }));
const saved = () => storyboardSchema.parse(JSON.parse(store.row.storyboard as string));

beforeEach(() => {
  vi.clearAllMocks();
  store.row = { id: 5, kind: "cert", title: "t", format: "vertical", status: "draft", storyboard: board(), postId: null, blogPostId: null, longVideoId: null, brandVersionId: null, createdBy: "admin", createdAt: new Date(), updatedAt: new Date(), autoRender: null, blobPathname: null, renderedAt: null, error: null, research: null, publication: null };
});

describe("a filmed plan", () => {
  it("is ordered from the photograph that shows its scene", async () => {
    check.mockResolvedValue({ ok: true, value: { fits: true, why: "", better: "" } });
    expect(await generateShots(5)).toMatchObject({ ok: true, started: [77] });
    expect(startVideo).toHaveBeenCalledTimes(1);
    expect((startVideo.mock.calls[0] as unknown[])[2]).toMatchObject({ type: "image/jpeg" });
    expect(saved().scenes[0]).toMatchObject({ clip: 77, image: 31 });
  });

  it("is never ordered when two photographs miss the scene: it is drawn", async () => {
    check.mockResolvedValue({ ok: true, value: { fits: false, why: "Une salle sombre.", better: "A bright corridor" } });
    const r = await generateShots(5);
    expect(r).toMatchObject({ ok: false, error: expect.stringContaining("Une salle sombre") });
    expect(photo).toHaveBeenCalledTimes(2);
    expect(startVideo).not.toHaveBeenCalled();
    expect(gate.mock.calls.every(([s]) => s.usd < 0.01)).toBe(true);
    expect(saved().scenes[0]!.shot).toBeUndefined();
  });

  it("is never ordered while the photograph cannot be checked", async () => {
    check.mockResolvedValue({ ok: false, error: "Claude n'a pas répondu." });
    expect((await generateShots(5)).ok).toBe(false);
    expect(startVideo).not.toHaveBeenCalled();
  });

  it("is never ordered, nor even photographed, while the story is not clear", async () => {
    store.row.storyboard = board({ clear: false, rounds: 2, understood: "", remarks: ["Qui est attaqué ?"] });
    expect(await generateShots(5)).toMatchObject({ ok: false, error: expect.stringContaining("Qui est attaqué ?") });
    expect(photo).not.toHaveBeenCalled();
    expect(startVideo).not.toHaveBeenCalled();
  });
});
