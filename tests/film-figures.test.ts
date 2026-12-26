import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The production of a film whose story still tells a figure its sources do
 * not hold (Ben, 26/12): only those sentences are taken again, once per
 * production; a figure that resists stops it before anything is ordered,
 * and the story stays.
 */
const store = vi.hoisted(() => ({ row: {} as Record<string, unknown> }));
vi.mock("@/lib/db", () => ({
  prisma: {
    marketingAnimation: {
      findUnique: vi.fn(async () => store.row),
      update: vi.fn(async ({ data }: { data: Record<string, unknown> }) => Object.assign(store.row, data)),
      updateMany: vi.fn(async ({ data }: { data: Record<string, unknown> }) => { Object.assign(store.row, data); return { count: 1 }; }),
    },
    productionMission: { findUnique: vi.fn(async () => null), updateMany: vi.fn(async () => ({ count: 0 })) },
    marketingVideo: { findMany: vi.fn(async () => []) },
  },
}));
vi.mock("@vercel/blob", () => ({ put: vi.fn(), del: vi.fn(), get: vi.fn(), head: vi.fn(), list: vi.fn() }));
const speech = vi.hoisted(() => vi.fn());
const startVideo = vi.hoisted(() => vi.fn());
vi.mock("@/lib/minimax", async (original) => ({ ...(await original<object>()), minimaxEnabled: () => false, generateSpeech: speech, startVideo }));
vi.mock("@/lib/brands/server", async (original) => ({ ...(await original<object>()), activeCharter: vi.fn(async () => null) }));
const improve = vi.hoisted(() => vi.fn());
vi.mock("@/lib/marketing/motion/film-server", () => ({ claudeReady: () => true, FILM_ROUNDS: 4, improveFilm: improve }));

import { advanceFinalVideo, updateAnimation } from "@/lib/marketing/motion/server";
import { storyboardSchema } from "@/lib/marketing/motion/storyboard";

const free = (text: string) => ({ type: "free", full: true, seconds: 3, text, keyword: "", code: "", audio: { line: "" , silence: true } });
const board = (first: string, figures?: string[]) => storyboardSchema.parse({ noVoice: true, scenes: [free(first), free("Deux idées"), { type: "cta", seconds: 3, text: "c", button: "d", url: "x.test" }], ...(figures ? { figures } : {}) });
const saved = () => storyboardSchema.parse(JSON.parse(store.row.storyboard as string));

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("fetch", vi.fn(async () => new Response("{}")));
  store.row = { id: 5, kind: "cert", title: "t", format: "vertical", status: "draft", storyboard: JSON.stringify(board("87 % ont réussi", ["87"])), postId: null, blogPostId: null, longVideoId: null, brandVersionId: null, createdBy: "admin", createdAt: new Date(), updatedAt: new Date(), autoRender: "silent", blobPathname: null, renderedAt: null, error: null, research: null, publication: null };
});

describe("a figure without a source", () => {
  it("is written out before anything is ordered, then the production goes on", async () => {
    improve.mockResolvedValue({ ok: true, storyboard: board("Beaucoup ont réussi") });
    expect(await advanceFinalVideo(5)).toMatchObject({ state: "writing", message: expect.stringContaining("réécrites") });
    expect(improve).toHaveBeenCalledTimes(1);
    expect(saved().figures).toBeUndefined();
    expect(store.row.autoRender).toBe("silent");
  });

  it("that resists stops the production, said, with the story kept", async () => {
    improve.mockResolvedValue({ ok: true, storyboard: board("87 % ont réussi", ["87"]) });
    expect(await advanceFinalVideo(5)).toMatchObject({ state: "failed", message: expect.stringContaining("87") });
    expect(improve).toHaveBeenCalledTimes(1);
    expect(saved().scenes[0]).toMatchObject({ text: "87 % ont réussi" });
    expect(startVideo).not.toHaveBeenCalled();
    expect(store.row.autoRender).toBeNull();
  });

  it("stays marked when another plan is edited, and is cleared once Ben takes it out", async () => {
    const edited = { ...board("87 % ont réussi"), scenes: [free("87 % ont réussi"), free("Autre chose"), board("x").scenes[2]] };
    expect((await updateAnimation(5, { storyboard: edited })).ok).toBe(true);
    expect(saved().figures).toEqual(["87"]);
    expect((await updateAnimation(5, { storyboard: { ...edited, scenes: [free("La plupart ont réussi"), ...edited.scenes.slice(1)] } })).ok).toBe(true);
    expect(saved().figures).toBeUndefined();
  });
});
