import { beforeEach, describe, expect, it, vi } from "vitest";

/** The studio's orders end to end, with a simulated SPG and a studio that pays nothing. */
type Row = Record<string, unknown> & { id: number };
const store = vi.hoisted(() => ({ orders: [] as Row[], videos: [] as Row[], longs: [] as Row[], images: [] as Row[], logs: [] as Array<{ type: string; payload: Record<string, unknown>; createdAt: Date }>, settings: null as unknown }));
const db = vi.hoisted(() => {
  const fits = (v: unknown, c: unknown): boolean => {
    if (c === undefined) return true;
    if (c === null || typeof c !== "object" || c instanceof Date) return (v ?? null) === c;
    const w = c as { in?: unknown[]; not?: unknown; lt?: number | Date; gte?: Date };
    if (w.in && !w.in.includes(v)) return false;
    if ("not" in w && v === w.not) return false;
    if (w.lt !== undefined && !(v != null && (v as number) < (w.lt as number))) return false;
    if (w.gte !== undefined && !(v != null && (v as Date) >= w.gte)) return false;
    return true;
  };
  const matches = (row: Record<string, unknown>, where: Record<string, unknown> = {}): boolean => Object.entries(where).every(([k, c]) => (k === "OR" ? (c as Array<Record<string, unknown>>).some((w) => matches(row, w)) : fits(row[k], c)));
  const apply = (row: Record<string, unknown>, data: Record<string, unknown>) => {
    for (const [k, v] of Object.entries(data)) row[k] = v && typeof v === "object" && "increment" in v ? Number(row[k] ?? 0) + Number((v as { increment: number }).increment) : v;
    return row;
  };
  const blank = { status: "requested", told: "requested", note: null, estimateUsd: null, costUsd: null, attempts: 0, retries: 0, producingAt: null, animationId: null, longVideoId: null, imageId: null, assetRef: null, assetSha256: null, startedAt: null, finishedAt: null };
  const table = (rows: () => Row[], defaults: Record<string, unknown> = {}) => ({
    findUnique: async ({ where }: { where: Record<string, unknown> }) => { const r = rows().find((x) => matches(x, where)); return r ? { ...r } : null; },
    findFirst: async ({ where }: { where: Record<string, unknown> }) => { const r = rows().findLast((x) => matches(x, where)); return r ? { ...r } : null; },
    findMany: async ({ where }: { where?: Record<string, unknown> } = {}) => rows().filter((x) => matches(x, where)).map((x) => ({ ...x })),
    create: async ({ data }: { data: Record<string, unknown> }) => { const r = { id: rows().length + 1, createdAt: new Date("2026-12-26T09:00:00Z"), ...defaults, ...data } as Row; rows().push(r); return { ...r }; },
    createMany: async ({ data }: { data: Array<Record<string, unknown>> }) => { for (const d of data) if (!rows().some((r) => r.orderId === d.orderId)) rows().push({ id: rows().length + 1, createdAt: new Date("2026-12-26T09:00:00Z"), ...defaults, ...d } as Row); return { count: data.length }; },
    update: async ({ where, data }: { where: Record<string, unknown>; data: Record<string, unknown> }) => ({ ...apply(rows().find((x) => matches(x, where))!, data) }),
    updateMany: async ({ where, data }: { where: Record<string, unknown>; data: Record<string, unknown> }) => { const hit = rows().filter((x) => matches(x, where)); hit.forEach((r) => apply(r, data)); return { count: hit.length }; },
  });
  return {
    studioOrder: table(() => store.orders, blank),
    marketingAnimation: table(() => store.videos),
    longVideo: table(() => store.longs),
    studioImage: table(() => store.images),
    siteSetting: { findUnique: async () => (store.settings ? { value: store.settings } : null) },
    actionLog: {
      create: async ({ data }: { data: { type: string; payload: Record<string, unknown> } }) => { store.logs.push({ createdAt: new Date("2026-12-26T09:00:00Z"), ...data }); return data; },
      findMany: async ({ where }: { where: { type?: string; payload?: { path: string; equals: unknown }; OR?: Array<{ type: string; payload: { path: string; equals: unknown } }> } }) => {
        const one = (l: { type: string; payload: Record<string, unknown> }, w: { type?: string; payload?: { path: string; equals: unknown } }) => l.type === w.type && (!w.payload || l.payload[w.payload.path.slice(2)] === w.payload.equals);
        return store.logs.filter((l) => (where.OR ? where.OR.some((w) => one(l, w)) : one(l, where)));
      },
    },
  };
});
vi.mock("@/lib/db", () => ({ prisma: db }));

const kit = (id: string, languages: string[]) => ({ brand_id: id, signature: id, cta_url: `https://${id}.example.test`, voice: { languages } });
vi.mock("@/lib/brands/server", () => ({
  activeCharter: vi.fn(async (id: string) => (id === "inconnue" ? null : { versionId: id === "cissp" || id === "ia" ? null : 3, source: "import", kit: kit(id, id === "cissp" || id === "ia" ? ["fr"] : ["en", "fr"]), profile: null })),
}));
const studio = vi.hoisted(() => ({ produceVideo: vi.fn(), produceLongVideo: vi.fn(), produceFilm: vi.fn(async () => ({ ok: true, message: "" })), renderLongVideo: vi.fn(async () => ({ ok: true, message: "" })), minimax: true }));
vi.mock("@/lib/marketing/motion/autopilot", () => ({ produceVideo: studio.produceVideo, produceLongVideo: studio.produceLongVideo }));
vi.mock("@/lib/marketing/motion/server", () => ({ EXTERNAL_KIND: "ext", expireStaleRenders: vi.fn(async () => undefined), headlessRenderEnabled: () => true, mediaFor: vi.fn(async () => ({ brand: "cert", voice: {} })), produceFilm: studio.produceFilm }));
vi.mock("@/lib/marketing/motion/long-server", () => ({ drawingPrice: vi.fn(async () => null), renderLongVideo: studio.renderLongVideo }));
vi.mock("@/lib/marketing/motion/drawing-server", () => ({ loadDrawing: vi.fn(async () => ({ short: "claude-opus-5-5", long: "claude-sonnet-5-6" })) }));
const eye = vi.hoisted(() => ({ checkScenePhoto: vi.fn(async (): Promise<unknown> => ({ ok: true, value: { fits: true, why: "", better: "" } })) }));
vi.mock("@/lib/marketing/motion/film-server", () => ({ claudeReady: () => true, checkScenePhoto: eye.checkScenePhoto }));
vi.mock("@/lib/minimax", () => ({ minimaxEnabled: () => studio.minimax, readBytes: vi.fn(async () => new Uint8Array([1, 2, 3])) }));
vi.mock("@/lib/media/image-generator", () => ({ imageGeneratorReady: () => true, generateBrandPhoto: vi.fn(async () => ({ ok: true, bytes: new Uint8Array([1]), type: "image/png", prompt: "p", model: "m", provider: "minimax" })) }));
vi.mock("@vercel/blob", () => ({ put: vi.fn(async (name: string) => ({ pathname: name })) }));
vi.mock("@/lib/ai/writer", () => ({ writeText: vi.fn(async () => ({ ok: true, text: JSON.stringify({ scene: "A learner at a desk." }), provider: "openai", model: "t" })) }));
vi.mock("@/lib/ai-usage-server", () => ({ aiSpendThisMonth: vi.fn(async () => ({ spentUsd: 0, budgetUsd: 100 })) }));
vi.mock("@/lib/publishing/spg-media-server", () => ({ noteHandover: vi.fn(async () => undefined) }));
vi.mock("@/lib/studio/budget-server", () => ({ gateSpend: vi.fn(async () => ({ ok: true })) }));
const spgState = vi.hoisted(() => ({ client: null as unknown, declare: vi.fn() }));
vi.mock("@/lib/publishing/spg", async (orig) => ({ ...(await orig<typeof import("@/lib/publishing/spg")>()), spgClient: () => spgState.client }));
const texts = vi.hoisted(() => ({ preparePublication: vi.fn(async (): Promise<unknown> => ({ ok: true })) }));
vi.mock("@/lib/studio/publication-server", () => texts);
vi.mock("@/lib/studio/publish-server", () => ({ declareVideoToSpg: spgState.declare }));

import { SpgError, type SpgOrder, simulatedSpg } from "@/lib/publishing/spg";
import { advanceOrders, listOrders, placeOrder, produceOrder } from "@/lib/studio/orders-server";

const NOW = new Date("2026-12-26T12:00:00Z");
const later = (minutes: number) => new Date(NOW.getTime() + minutes * 60_000);
const SHA = "a".repeat(64);
const order = (over: Partial<SpgOrder> = {}): SpgOrder => ({ contract: "production-order.v1", order_id: "ord-examboot-0001", brand_id: "examboot", format: "short_video", language: "en", title: "Pass the first time", objective: "Bring sign-ups", audience: "Candidates", brief: "Tell how a mock exam helps.", source_url: null, source_text: "The article.", call_to_action: { label: "Try it", url: "https://examboot.example.test" }, networks: ["linkedin", "facebook"], due_on: null, requested_by: "copywriter", status: "requested", note: null, ...over });
const spgWith = (...orders: SpgOrder[]) => {
  const spg = simulatedSpg([], {}, { orders });
  spgState.client = spg;
  spgState.declare.mockImplementation(async (target: { animationId?: number; longVideoId?: number }) => {
    const ref = target.longVideoId ? `formations:long/${target.longVideoId}` : `formations:animation/${target.animationId}`;
    await spg.declareProduction({ asset_ref: ref, asset_sha256: SHA, media_type: "video/mp4", brand_id: orders[0]!.brand_id, title: "t", description: null, production_mission_id: null, view_url: null });
    return { ok: true, message: "", assetRef: ref, sha256: SHA };
  });
  return spg;
};

beforeEach(() => {
  vi.clearAllMocks();
  Object.assign(store, { orders: [], videos: [], longs: [], images: [], logs: [], settings: null });
  studio.minimax = true;
  studio.produceVideo.mockImplementation(async ({ by }: { by: string }) => {
    const row = { id: store.videos.length + 41, createdBy: by, longVideoId: null, status: "draft", autoRender: "voice", blobPathname: null, error: null };
    store.videos.push(row);
    return { ok: true, animation: { id: row.id }, steps: [] };
  });
  studio.produceLongVideo.mockImplementation(async ({ by }: { by: string }) => {
    const row = { id: store.longs.length + 5, createdBy: by, status: "planned", blobPathname: null, error: null, plan: { autopilot: { by, networks: [] } } };
    store.longs.push(row);
    return { ok: true, id: row.id, steps: [] };
  });
});

describe("an order of another product", () => {
  it("is taken, produced, declared then delivered with its cost, without any click", async () => {
    const spg = spgWith(order());
    expect(await advanceOrders(NOW)).toMatchObject({ produce: [1], note: null });
    // EBOS knows it is being made before anything is paid.
    expect(spg.told).toEqual(["ord-examboot-0001:in_production"]);
    expect(studio.produceVideo).not.toHaveBeenCalled();

    expect(await produceOrder(1, NOW)).toBe("lancée");
    // The order's own text goes to the writer; another product's video is never published from here.
    expect(studio.produceVideo.mock.calls[0]![0]).toMatchObject({ brand: "examboot", by: "auto:commande:1", networks: [], footage: false, order: { row: 1, doc: { source_text: "The article.", language: "en" } } });
    expect(await advanceOrders(later(15))).toMatchObject({ produce: [], finished: 0 });

    Object.assign(store.videos[0]!, { status: "ready", blobPathname: "marketing/v.mp4" });
    store.logs.push({ type: "ai_usage", payload: { mission: "commande-1", usd: 1.2 }, createdAt: NOW }, { type: "studio_spend", payload: { brand: "examboot", by: "auto:commande:1", usd: 0.05 }, createdAt: NOW }, { type: "ai_usage", payload: { mission: "commande-2", usd: 9 }, createdAt: NOW });
    expect(await advanceOrders(later(30))).toMatchObject({ finished: 1 });
    expect(spgState.declare).toHaveBeenCalledWith({ animationId: 41 }, later(30), { ordered: true });
    expect(spg.asked.get("ord-examboot-0001")).toMatchObject({ status: "delivered", asset_ref: "formations:animation/41", asset_sha256: SHA, cost_usd: 1.25 });
    // Nothing moves after that.
    await advanceOrders(later(45));
    expect(spg.told).toEqual(["ord-examboot-0001:in_production", "ord-examboot-0001:delivered"]);
    expect((await listOrders("examboot"))[0]).toMatchObject({ status: "delivered", costUsd: 1.25 });
  });

  it("is made once, whatever wakes the studio twice or cuts it half way", async () => {
    spgWith(order());
    await advanceOrders(NOW);
    await Promise.all([produceOrder(1, NOW), produceOrder(1, NOW)]);
    expect(studio.produceVideo).toHaveBeenCalledTimes(1);
    expect(await produceOrder(1, later(60))).toBe("déjà en cours");
    // The call was cut after the video was written, before it was noted.
    Object.assign(store.orders[0]!, { animationId: null });
    expect((await advanceOrders(later(5))).produce).toEqual([]);
    expect((await advanceOrders(later(15))).produce).toEqual([1]);
    await produceOrder(1, later(15));
    expect(studio.produceVideo).toHaveBeenCalledTimes(1);
    expect(store.orders[0]).toMatchObject({ animationId: 41 });
  });

  it("is never started when it was cancelled in the meantime", async () => {
    const spg = spgWith(order());
    const read = spg.orders.bind(spg);
    spg.orders = async (status) => { const list = await read(status); if (status === "requested") Object.assign(spg.asked.get("ord-examboot-0001")!, { status: "cancelled" }); return status === "cancelled" ? [] : list; };
    expect((await advanceOrders(NOW)).produce).toEqual([]);
    expect(store.orders[0]).toMatchObject({ status: "cancelled" });
  });

  it("waits when EBOS does not answer: nothing is paid without its agreement", async () => {
    const spg = spgWith(order());
    const post = spg.orderProgress.bind(spg);
    spg.orderProgress = async () => { throw new SpgError(0, "injoignable"); };
    expect((await advanceOrders(NOW)).produce).toEqual([]);
    expect(store.orders[0]).toMatchObject({ status: "requested", startedAt: null });
    spg.orderProgress = post;
    expect((await advanceOrders(later(15))).produce).toEqual([1]);
  });

  it("is declined with its reason above the ceiling, and waits for next month when the month is full", async () => {
    store.settings = { brands: { examboot: { short_usd: 0.2 } } };
    const spg = spgWith(order(), order({ order_id: "ord-inconnue-0001", brand_id: "inconnue" }));
    expect((await advanceOrders(NOW)).produce).toEqual([]);
    expect(spg.asked.get("ord-examboot-0001")).toMatchObject({ status: "declined", note: expect.stringContaining("plafond de la marque") });
    expect(spg.asked.get("ord-inconnue-0001")).toMatchObject({ status: "declined", note: expect.stringContaining("charte") });

    store.orders = [];
    store.settings = { brands: { examboot: { short_usd: 5 } } };
    store.logs.push({ type: "studio_spend", payload: { brand: "examboot", by: "mcp:Videographer", usd: 24.5 }, createdAt: NOW });
    const full = spgWith(order());
    expect((await advanceOrders(NOW)).produce).toEqual([]);
    expect(full.asked.get("ord-examboot-0001")).toMatchObject({ status: "accepted", note: expect.stringContaining("1 janvier") });
    store.logs = [];
    expect((await advanceOrders(later(15))).produce).toEqual([1]);
  });

  it("is not made silent while the voice is missing", async () => {
    studio.minimax = false;
    const spg = spgWith(order());
    expect((await advanceOrders(NOW)).produce).toEqual([]);
    expect(spg.asked.get("ord-examboot-0001")).toMatchObject({ status: "accepted", note: expect.stringContaining("voix") });
  });

  it("two are made at the same time, the others wait in order", async () => {
    store.settings = { brands: { examboot: { short_usd: 5 } } };
    const spg = spgWith(...[1, 2, 3].map((n) => order({ order_id: `ord-examboot-000${n}` })));
    expect((await advanceOrders(NOW)).produce).toEqual([1, 2]);
    expect(spg.asked.get("ord-examboot-0003")).toMatchObject({ status: "accepted", note: expect.stringContaining("file") });
  });

  it("starts again once by itself when its video fails, then says why", async () => {
    const spg = spgWith(order());
    await advanceOrders(NOW);
    await produceOrder(1, NOW);
    Object.assign(store.videos[0]!, { status: "failed", error: "Le rendu n'a pas abouti." });
    await advanceOrders(later(15));
    expect(studio.produceFilm).toHaveBeenCalledWith(41);
    expect(spg.asked.get("ord-examboot-0001")!.status).toBe("in_production");
    await advanceOrders(later(30));
    expect(spg.asked.get("ord-examboot-0001")).toMatchObject({ status: "declined", note: expect.stringContaining("Le rendu n'a pas abouti.") });
  });

  it("says why when the story could not be written twice", async () => {
    studio.produceVideo.mockResolvedValue({ ok: false, error: "Récit illisible." });
    const spg = spgWith(order());
    await advanceOrders(NOW);
    expect(await produceOrder(1, NOW)).toBe("Récit illisible.");
    expect((await advanceOrders(later(15))).produce).toEqual([1]);
    await produceOrder(1, later(15));
    await advanceOrders(later(30));
    expect(spg.asked.get("ord-examboot-0001")).toMatchObject({ status: "declined", note: expect.stringContaining("Récit illisible.") });
  });

  it("a long video stops on a quote above the ceiling, and a delivery EBOS missed is told again", async () => {
    const spg = spgWith(order({ format: "long_video" }));
    expect((await advanceOrders(NOW)).produce).toEqual([1]);
    await produceOrder(1, NOW);
    expect(studio.produceLongVideo.mock.calls[0]![0]).toMatchObject({ minutes: 5, by: "auto:commande:1", networks: [] });
    Object.assign(store.longs[0]!, { status: "ready", blobPathname: "marketing/l.mp4" });
    const post = spg.orderProgress.bind(spg);
    spg.orderProgress = async () => { throw new SpgError(503, "indisponible"); };
    await advanceOrders(later(15));
    expect(store.orders[0]).toMatchObject({ status: "delivered", told: "in_production" });
    spg.orderProgress = post;
    await advanceOrders(later(30));
    expect(spg.asked.get("ord-examboot-0001")!.status).toBe("delivered");

    Object.assign(store, { orders: [], longs: [] });
    const above = spgWith(order({ format: "long_video" }));
    await advanceOrders(NOW);
    await produceOrder(1, NOW);
    Object.assign(store.longs[0]!, { status: "written", error: "Devis de 6 USD : Au-delà du budget par vidéo (5 $ ; déjà 0 $, cette étape 6 $) : à faire valider par Ben." });
    await advanceOrders(later(15));
    expect(above.asked.get("ord-examboot-0001")).toMatchObject({ status: "declined", note: expect.stringContaining("Devis de 6 USD") });
  });

  it("a picture is photographed, looked at, declared and delivered", async () => {
    const spg = spgWith(order({ format: "image" }));
    expect((await advanceOrders(NOW)).produce).toEqual([1]);
    eye.checkScenePhoto.mockResolvedValueOnce({ ok: true, value: { fits: false, why: "empty room", better: "A learner smiling." } });
    await produceOrder(1, NOW);
    expect(eye.checkScenePhoto).toHaveBeenCalledTimes(2);
    expect(store.images).toHaveLength(1);
    await advanceOrders(later(15));
    expect(spg.asked.get("ord-examboot-0001")).toMatchObject({ status: "delivered", asset_ref: "formations:still/1" });
    expect(spg.productions.get("formations:still/1")).toMatchObject({ media_type: "image/png", brand_id: "examboot" });
  });

  it("an EBOS that does not know the orders yet breaks nothing", async () => {
    spgState.client = simulatedSpg([]);
    expect(await advanceOrders(NOW)).toEqual({ produce: [], finished: 0, note: expect.stringContaining("ne prend pas encore les commandes") });
    spgState.client = null;
    expect((await advanceOrders(NOW)).note).toContain("pas relié");
  });
});

describe("an order of this site's writers", () => {
  const own = { brandId: "cissp", format: "short_video" as const, title: "Réussir le CISSP", objective: "Amener à l'analyse", audience: "Candidats", brief: "Comment réviser.", networks: ["youtube" as const], by: "team:copywriter" };

  it("takes the same queue without EBOS, once, and its video keeps its networks", async () => {
    spgState.client = null;
    expect(await placeOrder(own, NOW)).toMatchObject({ ok: true, id: 1, already: false });
    expect(await placeOrder(own, NOW)).toMatchObject({ ok: true, id: 1, already: true });
    expect((await advanceOrders(NOW)).produce).toEqual([1]);
    await produceOrder(1, NOW);
    expect(studio.produceVideo.mock.calls[0]![0]).toMatchObject({ brand: "cissp", networks: ["youtube"], by: "auto:commande:1" });
    Object.assign(store.videos[0]!, { status: "ready", blobPathname: "marketing/v.mp4", renderedAt: NOW, publication: { state: "producing" } });
    // Its texts could not be written when it arrived: they are asked for again before it is closed.
    texts.preparePublication.mockResolvedValueOnce({ ok: false, error: "Textes inexploitables." });
    await advanceOrders(later(15));
    expect(store.orders[0]).toMatchObject({ status: "in_production" });
    await advanceOrders(later(30));
    expect(store.orders[0]).toMatchObject({ status: "delivered" });
    expect(spgState.declare).not.toHaveBeenCalled();
  });

  it("is for this site's brands only, and 20 at a time", async () => {
    expect(await placeOrder({ ...own, brandId: "ctffactory" }, NOW)).toMatchObject({ ok: false });
    for (let i = 0; i < 20; i++) expect((await placeOrder({ ...own, title: `Vidéo ${i}` }, NOW)).ok).toBe(true);
    expect(await placeOrder({ ...own, title: "Une de trop" }, NOW)).toMatchObject({ ok: false, error: expect.stringContaining("20 commandes") });
  });
});
