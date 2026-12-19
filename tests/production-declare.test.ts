import { createHash } from "node:crypto";

import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ProductionDeclaration } from "@/lib/publishing/spg";

/**
 * A video made for another product's brand, declared to EBOS's SPG once
 * validated (direction 19/12), over a mocked database, storage and SPG.
 * Nothing here reaches a network.
 */
type Log = { id: number; type: string; payload: Record<string, unknown>; createdAt: Date };
const store = vi.hoisted(() => ({ rows: new Map<number, unknown>(), logs: [] as Log[], bytes: null as Uint8Array | null }));
const db = vi.hoisted(() => ({
  marketingAnimation: {
    findUnique: vi.fn(async ({ where }: { where: { id: number } }) => store.rows.get(where.id) ?? null),
    findMany: vi.fn(async (input: { where: { id: { notIn: number[] } }; take: number }) => [...store.rows.keys()].filter((id) => !input.where.id.notIn.includes(id)).slice(0, input.take).map((id) => ({ id }))),
  },
  actionLog: {
    create: vi.fn(async ({ data }: { data: { type: string; payload: Record<string, unknown> } }) => {
      const log = { id: store.logs.length + 1, createdAt: new Date("2026-12-19T10:00:00Z"), ...data };
      store.logs.push(log);
      return log;
    }),
    findMany: vi.fn(async ({ where }: { where: { OR: Array<{ type: string; createdAt?: { gte: Date } }> } }) => store.logs.filter((l) => where.OR.some((o) => o.type === l.type && (!o.createdAt || l.createdAt >= o.createdAt.gte)))),
    findFirst: vi.fn(async ({ where }: { where: { type: string; payload: { equals: number } } }) => store.logs.filter((l) => l.type === where.type && l.payload.animationId === where.payload.equals).at(-1) ?? null),
  },
}));
vi.mock("@/lib/db", () => ({ prisma: db }));
vi.mock("@/lib/env", () => ({ env: { NEXT_PUBLIC_APP_URL: "https://www.formations.example/" } }));
vi.mock("@/lib/minimax", () => ({ readBytes: vi.fn(async () => store.bytes) }));
const spg = vi.hoisted(() => ({ on: true, declareProduction: vi.fn() }));
vi.mock("@/lib/publishing/spg", () => ({ spgClient: () => (spg.on ? { declareProduction: spg.declareProduction } : null) }));

import { DECLARED, DECLARE_FAILED, declarationOf, declareValidatedVideos, declareVideo, studioPageUrl } from "@/lib/production/declare";

const MP4 = new Uint8Array([1, 2, 3]);
const brief = { objective: "Montrer l'entraînement.", audience: "candidats", channel: "linkedin", max_duration_s: 30 };
const delivered = { missionId: "ebos-examboot-video-0001", targetBrand: "examboot", status: "delivered", mission: { brief } };
const missionVideo = (over: Record<string, unknown> = {}) => ({
  title: "ExamBoot · Révisez autrement",
  blobPathname: "marketing/animations/70-a.mp4",
  renderedAt: new Date("2026-12-18T10:00:00Z"),
  publication: null,
  longVideoId: null,
  mission: delivered,
  brandVersion: null,
  ...over,
});
const brandVideo = (brandId: string, state: string) => missionVideo({ mission: null, brandVersion: { brand: { brandId } }, publication: { state, by: "admin", networks: ["youtube"], final: { youtubeTitle: "T", youtube: "Ce que montre la vidéo.", instagram: "I", tiktok: "K" } } });

beforeEach(() => {
  vi.clearAllMocks();
  store.rows = new Map();
  store.logs = [];
  store.bytes = MP4;
  spg.on = true;
  spg.declareProduction.mockImplementation(async (p: ProductionDeclaration) => ({ studio: "formations", asset_ref: p.asset_ref, asset_sha256: p.asset_sha256, brand_id: p.brand_id, declared_at: "2026-12-19T10:00:00Z" }));
});

describe("declaring a delivered video", () => {
  it("gives its reference, the fingerprint of the served bytes, its brand, its mission and the studio page", async () => {
    store.rows.set(70, missionVideo());
    expect(await declareVideo(70)).toMatchObject({ ok: true });
    expect(spg.declareProduction).toHaveBeenCalledWith({
      asset_ref: "formations:animation/70",
      asset_sha256: createHash("sha256").update(MP4).digest("hex"),
      media_type: "video/mp4",
      brand_id: "examboot",
      title: "ExamBoot · Révisez autrement",
      description: "Montrer l'entraînement. Public : candidats. Canal : linkedin.",
      production_mission_id: "ebos-examboot-video-0001",
      view_url: "https://www.formations.example/admin/marketing/animations/70",
    });
    expect(store.logs.map((l) => l.type)).toEqual([DECLARED]);
    expect(await declarationOf(70)).toMatchObject({ outdated: false, error: null });
  });

  it("keeps the reason when the SPG is down, not configured, or the file is missing, and never throws", async () => {
    store.rows.set(70, missionVideo());
    spg.declareProduction.mockRejectedValueOnce(new Error("SPG injoignable"));
    expect(await declareVideo(70)).toMatchObject({ ok: false, error: expect.stringContaining("SPG injoignable") });
    spg.on = false;
    expect(await declareVideo(70)).toMatchObject({ ok: false, error: expect.stringContaining("SPG_URL") });
    spg.on = true;
    store.bytes = null;
    expect(await declareVideo(70)).toMatchObject({ ok: false, error: expect.stringContaining("introuvable") });
    expect(store.logs.map((l) => l.type)).toEqual([DECLARE_FAILED, DECLARE_FAILED, DECLARE_FAILED]);
    expect(await declarationOf(70)).toMatchObject({ declaredAt: null, error: expect.stringContaining("introuvable") });
  });

  it("only declares what a person validated, for another product's brand", async () => {
    store.rows.set(1, missionVideo({ mission: { ...delivered, status: "awaiting_validation" } }));
    store.rows.set(2, missionVideo({ mission: { ...delivered, targetBrand: "cissp" } }));
    store.rows.set(3, missionVideo({ mission: null }));
    store.rows.set(4, missionVideo({ blobPathname: null }));
    store.rows.set(5, brandVideo("ctffactory", "awaiting"));
    for (const id of [1, 2, 3, 4, 5, 999]) expect(await declareVideo(id), String(id)).toMatchObject({ ok: false });
    expect(spg.declareProduction).not.toHaveBeenCalled();
    expect(store.logs).toEqual([]);
    expect(await declarationOf(3)).toBeNull();
  });

  it("declares a video of a stored brand once its publication was validated, without a mission", async () => {
    store.rows.set(8, brandVideo("ctffactory", "handed"));
    expect(await declareVideo(8)).toMatchObject({ ok: true });
    expect(await declarationOf(8)).toMatchObject({ alreadyOn: [] });
    expect(spg.declareProduction).toHaveBeenCalledWith(expect.objectContaining({ brand_id: "ctffactory", production_mission_id: null, description: "Ce que montre la vidéo." }));
  });

  it("says where the studio once posted it itself, so that declaring it stays Ben's choice", async () => {
    const video = brandVideo("ctffactory", "partial");
    store.rows.set(8, { ...video, publication: { ...(video.publication as unknown as object), results: [{ network: "youtube", ok: true }, { network: "tiktok", ok: false, error: "x" }, { network: "instagram", ok: false, uncertain: true }] } });
    expect(await declarationOf(8)).toMatchObject({ declaredAt: null, alreadyOn: ["youtube", "instagram"] });
  });

  it("keeps the description within 1 000 characters", async () => {
    store.rows.set(70, missionVideo({ mission: { ...delivered, mission: { brief: { ...brief, objective: "é".repeat(1200) } } } }));
    await declareVideo(70);
    expect((spg.declareProduction.mock.calls[0]![0] as ProductionDeclaration).description).toHaveLength(1000);
  });

  it("says when the video was rendered again since its declaration", async () => {
    store.rows.set(70, missionVideo());
    await declareVideo(70);
    store.rows.set(70, missionVideo({ renderedAt: new Date("2026-12-19T11:00:00Z") }));
    expect(await declarationOf(70)).toMatchObject({ outdated: true });
  });

  it("gives no page when this site has no plain https address", () => {
    expect(studioPageUrl(7, "http://127.0.0.1:3000")).toBeNull();
    expect(studioPageUrl(7, "https://www.formations.example")).toBe("https://www.formations.example/admin/marketing/animations/7");
  });
});

describe("the cron", () => {
  it("declares what EBOS does not know yet, a few at a time, then leaves it alone", async () => {
    for (const id of [1, 2, 3, 4]) store.rows.set(id, missionVideo());
    expect(await declareValidatedVideos(new Date("2026-12-19T10:15:00Z"))).toBe(3);
    expect(await declareValidatedVideos(new Date("2026-12-19T10:30:00Z"))).toBe(1);
    expect(await declareValidatedVideos(new Date("2026-12-19T10:45:00Z"))).toBe(0);
    expect(spg.declareProduction).toHaveBeenCalledTimes(4);
  });

  it("tries a failed one again a day later, not at every pass", async () => {
    store.rows.set(1, missionVideo());
    spg.declareProduction.mockRejectedValueOnce(new Error("SPG injoignable"));
    expect(await declareValidatedVideos(new Date("2026-12-19T10:00:00Z"))).toBe(0);
    expect(await declareValidatedVideos(new Date("2026-12-19T10:15:00Z"))).toBe(0);
    expect(spg.declareProduction).toHaveBeenCalledTimes(1);
    expect(await declareValidatedVideos(new Date("2026-12-20T10:15:00Z"))).toBe(1);
  });

  it("does nothing while the SPG is not configured", async () => {
    store.rows.set(1, missionVideo());
    spg.on = false;
    expect(await declareValidatedVideos()).toBe(0);
    expect(db.marketingAnimation.findMany).not.toHaveBeenCalled();
  });
});
