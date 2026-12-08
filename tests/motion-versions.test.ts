import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  marketingAnimation: { findUnique: vi.fn(async () => null as unknown), create: vi.fn(async (args: { data: Record<string, unknown> }) => ({ id: 90, createdAt: new Date(), updatedAt: new Date(), status: "draft", error: null, blobPathname: null, renderRequestedAt: null, renderedAt: null, ...args.data })) },
  marketingImage: { create: vi.fn(async () => ({ id: 41 })) },
  marketingVideo: { findMany: vi.fn(async () => [] as unknown[]) },
}));
vi.mock("@/lib/db", () => ({ prisma: db }));
const blob = vi.hoisted(() => ({ put: vi.fn(async (path: string) => ({ pathname: `${path}-x` })) }));
vi.mock("@vercel/blob", () => blob);
vi.mock("@/lib/minimax", () => ({ minimaxEnabled: () => false, startVideo: vi.fn(), syncVideo: vi.fn() }));

import { animationVersions, saveSceneVisual } from "@/lib/marketing/motion/server";
import { distinctSeeds, planStyle, rng } from "@/lib/marketing/motion/style";

const storyboard = { seed: 1234, scenes: [
  { type: "hook", seconds: 3, text: "Trois risques, un budget", keyword: "budget" },
  { type: "riskmatrix", seconds: 5, title: "Probabilité × impact", cells: [{ label: "Rançongiciel", likelihood: 3, impact: 3 }], caption: "On traite le plus élevé d'abord." },
  { type: "cta", seconds: 3, text: "Faites l'analyse", button: "Je commence", url: "cisspbootcamp.online/scanner" },
] };
const row = (over: Record<string, unknown> = {}) => ({ id: 7, postId: 3, kind: "cert", format: "portrait", title: "Matrice", storyboard: JSON.stringify(storyboard), status: "draft", error: null, blobPathname: null, renderRequestedAt: null, renderedAt: null, createdBy: "admin", createdAt: new Date(), updatedAt: new Date(), ...over });
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...new Array(200).fill(1)]);

beforeEach(() => vi.clearAllMocks());

describe("3 versions (Ben, 08/12)", () => {
  it("draws seeds whose background and opening differ from the original and from each other", () => {
    const types = ["hook", "riskmatrix", "steps", "cta"] as const;
    for (let i = 1; i < 40; i++) {
      const seeds = distinctSeeds(types, 2, [i * 977], rng(i));
      expect(seeds).toHaveLength(2);
      const looks = [i * 977, ...seeds].map((s) => planStyle(types, s));
      expect(new Set(looks.map((l) => l.background)).size).toBe(3);
      for (const [x, y] of [[0, 1], [0, 2], [1, 2]] as const) {
        const same = looks[x]!.scenes.filter((sc, k) => looks[y]!.scenes[k]!.variant === sc.variant && looks[y]!.scenes[k]!.valign === sc.valign).length;
        expect(same).toBeLessThanOrEqual(2);
      }
    }
  });

  it("copies the animation with the same words, a new seed and a numbered title", async () => {
    db.marketingAnimation.findUnique.mockResolvedValueOnce(row());
    const r = await animationVersions(7, 2);
    expect(r.ok).toBe(true);
    expect(db.marketingAnimation.create).toHaveBeenCalledTimes(2);
    const made = db.marketingAnimation.create.mock.calls.map((c) => c[0].data as { title: string; storyboard: string; postId: number });
    expect(made.map((m) => m.title)).toEqual(["Matrice · style 2", "Matrice · style 3"]);
    for (const m of made) {
      const copy = JSON.parse(m.storyboard) as { seed: number; scenes: unknown[] };
      expect(copy.scenes).toEqual(storyboard.scenes);
      expect(copy.seed).not.toBe(1234);
      expect(m.postId).toBe(3);
    }
  });
});

describe("a scene as the post's visual (Ben, 08/12)", () => {
  it("keeps a valid PNG as a visual of the post, marked as a scene", async () => {
    db.marketingAnimation.findUnique.mockResolvedValueOnce(row());
    const r = await saveSceneVisual(7, 1, PNG);
    expect(r).toEqual({ ok: true, imageId: 41 });
    expect(blob.put).toHaveBeenCalledWith("marketing-images/post-3-scene.png", expect.anything(), expect.objectContaining({ access: "private", contentType: "image/png" }));
    expect(db.marketingImage.create).toHaveBeenCalledWith({ data: expect.objectContaining({ postId: 3, model: "scene", headline: "Probabilité × impact" }) });
  });

  it("refuses an animation without a post, a missing scene, or bytes that are not a PNG", async () => {
    db.marketingAnimation.findUnique.mockResolvedValueOnce(row({ postId: null }));
    expect(await saveSceneVisual(7, 0, PNG)).toMatchObject({ ok: false });
    db.marketingAnimation.findUnique.mockResolvedValueOnce(row());
    expect(await saveSceneVisual(7, 5, PNG)).toMatchObject({ ok: false });
    db.marketingAnimation.findUnique.mockResolvedValueOnce(row());
    expect(await saveSceneVisual(7, 0, new Uint8Array(300).fill(0xff))).toMatchObject({ ok: false });
    expect(blob.put).not.toHaveBeenCalled();
  });
});
