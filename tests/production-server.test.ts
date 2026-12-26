import { readFileSync } from "node:fs";

import { beforeEach, describe, expect, it, vi } from "vitest";

import { brandKitSha256 } from "@/lib/brand-kit/fingerprint";
import { productionMissionSchema } from "@/lib/production/mission";

import type { RawFilm } from "@/lib/marketing/motion/film";

import { askedOf, claudeFilm, isStory } from "./helpers/claude-film";
import { syntheticMission } from "./helpers/production-fixtures";

/**
 * Productions for another brand (production-mission.v1, canonical) over a
 * mocked database and a mocked writer: checked before any paid call,
 * written with the brand's kit and facts only, never rendered on receipt,
 * rendered once after the cost is acknowledged, delivered only once Ben
 * validated the file he saw. Idempotent on mission_id and content.
 */
type Row = Record<string, unknown> & { id: number; missionId: string; status: string; animationId: number | null; requestId: number | null; error: string | null };
const store = vi.hoisted(() => ({ missions: [] as Row[], animations: [] as Array<Record<string, unknown>>, logs: [] as Array<{ type: string; payload: Record<string, unknown> }> }));
const matches = vi.hoisted(() => (row: Record<string, unknown>, where: Record<string, unknown>) => Object.entries(where).every(([k, v]) => row[k] === v));
const db = vi.hoisted(() => ({
  productionMission: {
    // A copy, as a database returns: a later write does not change a row already read.
    findUnique: vi.fn(async ({ where }: { where: Record<string, unknown> }) => { const m = store.missions.find((x) => matches(x, where)); return m ? { ...m } : null; }),
    findUniqueOrThrow: vi.fn(async ({ where }: { where: Record<string, unknown> }) => store.missions.find((m) => matches(m, where))!),
    findMany: vi.fn(async () => store.missions),
    create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
      if (store.missions.some((m) => m.missionId === data.missionId)) throw new Error("Unique constraint");
      const row = { id: store.missions.length + 1, animationId: null, requestId: null, assetRef: null, error: null, motionProfile: null, costUsd: null, costUnknown: true, costParts: null, createdAt: new Date(), updatedAt: new Date(), ...data } as unknown as Row;
      store.missions.push(row);
      return row;
    }),
    update: vi.fn(async ({ where, data }: { where: Record<string, unknown>; data: Record<string, unknown> }) => {
      const row = store.missions.find((m) => matches(m, where))!;
      Object.assign(row, data, { updatedAt: new Date() });
      return row;
    }),
    updateMany: vi.fn(async ({ where, data }: { where: Record<string, unknown>; data: Record<string, unknown> }) => {
      const rows = store.missions.filter((m) => matches(m, where));
      rows.forEach((r) => Object.assign(r, data, { updatedAt: new Date() }));
      return { count: rows.length };
    }),
  },
  marketingAnimation: {
    create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
      const row = { id: 70 + store.animations.length, status: "draft", blobPathname: null, ...data };
      store.animations.push(row);
      return row;
    }),
    findUnique: vi.fn(async ({ where }: { where: { id: number } }) => store.animations.find((a) => a.id === where.id) ?? null),
    update: vi.fn(async ({ where, data }: { where: { id: number }; data: Record<string, unknown> }) => Object.assign(store.animations.find((a) => a.id === where.id)!, data)),
  },
  actionLog: {
    create: vi.fn(async ({ data }: { data: { type: string; payload: Record<string, unknown> } }) => { store.logs.push(data); return data; }),
    findMany: vi.fn(async ({ where }: { where: { type: string; payload: { equals: string } } }) => store.logs.filter((l) => l.type === where.type && l.payload.mission === where.payload.equals)),
  },
  mcpRequest: { findUnique: vi.fn(async () => null) },
}));
vi.mock("@/lib/db", () => ({ prisma: db }));

const claude = vi.hoisted(() => ({ create: vi.fn(), record: vi.fn() }));
vi.mock("@anthropic-ai/sdk", () => ({ default: class { messages = { create: claude.create }; } }));
vi.mock("@/lib/ai-usage-server", () => ({ aiBudgetGate: vi.fn(async () => ({ ok: true })), recordAiUsage: claude.record }));
process.env.ANTHROPIC_API_KEY = "test";
const motion = vi.hoisted(() => ({ EXTERNAL_KIND: "ext", rewriteFilm: vi.fn(async (...args: unknown[]): Promise<unknown> => ({ ok: false, error: `inattendu ${args.length}` })), requestRender: vi.fn(async (id: number) => { const a = store.animations.find((x) => x.id === id)!; a.status = "rendering"; return { ok: true, message: "Rendu lancé." }; }) }));
vi.mock("@/lib/marketing/motion/server", () => motion);
const requests = vi.hoisted(() => ({ createRequest: vi.fn(async () => ({ id: 501, expiresAt: new Date("2026-12-22") })) }));
const brands = vi.hoisted(() => ({ charterBySha: vi.fn(async () => null as unknown), recordMissionCharter: vi.fn(async () => undefined), brandFacts: vi.fn(async () => []), charterByVersionId: vi.fn(async () => null) }));
vi.mock("@/lib/brands/server", () => brands);
vi.mock("@/lib/mcp/requests", () => requests);
const spg = vi.hoisted(() => ({ client: null as unknown, declareVideoToSpg: vi.fn(async (): Promise<{ ok: true; message: string } | { ok: false; error: string }> => ({ ok: true, message: "" })) }));
vi.mock("@/lib/publishing/spg", async (orig) => ({ ...(await orig<typeof import("@/lib/publishing/spg")>()), spgClient: () => spg.client }));
vi.mock("@/lib/studio/publish-server", () => ({ declareVideoToSpg: spg.declareVideoToSpg }));

import { checkMission, deliverMission, getMission, missionContentSha256, onExternalAnimationEdited, onMissionRendered, receiveMission, renderMission } from "@/lib/production/server";

const kit = JSON.parse(readFileSync("tests/fixtures/brand-kits/ctffactory.synthetic.json", "utf8")) as Record<string, unknown>;
const worldKit = JSON.parse(readFileSync("tests/fixtures/brand-kits/ctffactory.world.synthetic.json", "utf8")) as Record<string, unknown>;
const profile = JSON.parse(readFileSync("tests/fixtures/motion-profiles/ctffactory.synthetic.json", "utf8")) as Record<string, unknown>;
const sha = brandKitSha256(kit);
const client = { clientId: "client-prod", clientName: "Agent de production" };
const now = new Date("2026-12-15T10:00:00Z");
const MID = "ebos-mission-test-0001";
const told = (hook = "Your team, ready for the next CTF"): RawFilm => ({
  title: "Practise on real challenges", promise: "Practise before the real thing, for teams, try it.", idea: "Une équipe se prépare.", tone: "sobre", music: "dynamique",
  plans: [hook, "250+ teams already practise", "Pick a theme, then play"].map((screen) => ({ line: "Teams practise together.", screen, keyword: "", draw: "Une équipe devant ses écrans.", shot: "" })),
  end: { line: "Try it today.", screen: "Ready to train your team?", button: "Try it", draw: "Le bouton." },
});
const receive = (over: Record<string, unknown> = {}, extra: { motionProfile?: unknown; brandKit?: unknown } = {}) => receiveMission({ mission: { ...syntheticMission(sha), ...over }, brandKit: "brandKit" in extra ? extra.brandKit : kit, motionProfile: extra.motionProfile, client }, now);

beforeEach(() => {
  vi.clearAllMocks();
  store.missions = [];
  store.animations = [];
  store.logs = [];
  // Each call is billed to the mission; one story costs what this test says, its reading nothing.
  claude.record.mockImplementation(async (_feature: string, _response: unknown, _now: Date, attribution?: { mission: string }) => {
    store.logs.push({ type: "ai_usage", payload: { feature: "film", usd: store.logs.some((l) => l.type === "ai_usage") ? 0 : 0.0042, mission: attribution?.mission } });
  });
  claude.create.mockImplementation(claudeFilm({ story: told() }));
});

describe("checkMission", () => {
  it("accepts the EBOS synthetic fixture (kit + mission 001) as published", () => {
    const ebosKit = JSON.parse(readFileSync("tests/fixtures/ebos/brand-kits/ctffactory.json", "utf8")) as unknown;
    const ebosMission = JSON.parse(readFileSync("tests/fixtures/ebos/missions/example-ctf-video-001.json", "utf8")) as unknown;
    const r = checkMission(ebosMission, ebosKit, undefined, now);
    expect(r.ok ? [] : r.problems).toEqual([]);
    expect(r).toMatchObject({ ok: true, kitSha256: "3eef1804bda888a39da714af6acc20758adb803670ec96eb6d34fc2c1e6f26b7" });
  });

  it("refuses a profile of another brand, an unknown profile field, and a kit file the relay would refuse", () => {
    expect(checkMission(syntheticMission(sha), kit, { ...profile, brand_id: "examboot" }, now)).toMatchObject({ ok: false, problems: expect.arrayContaining([expect.stringContaining("profil motion est celui de « examboot »")]) });
    expect(checkMission(syntheticMission(sha), kit, { ...profile, palette: {} }, now)).toMatchObject({ ok: false, error: "Profil motion refusé." });
    const internal = { ...kit, logos: [{ usage: "small", format: "png", url: "https://files.internal/logo.png", background: "any" }] };
    expect(checkMission({ ...syntheticMission(brandKitSha256(internal)) }, internal, undefined, now)).toMatchObject({ ok: false, problems: expect.arrayContaining([expect.stringContaining("adresse refusée par le relais")]) });
  });

  it("fingerprints the kit as received: the same document reordered has the same hash, a changed field another", () => {
    const reordered = Object.fromEntries(Object.entries(kit).reverse());
    expect(brandKitSha256(reordered)).toBe(sha);
    expect(brandKitSha256({ ...kit, version: "0.1.1" })).not.toBe(sha);
  });
});

describe("receiveMission", () => {
  it("refuses an incoherent mission before any paid call, and stores nothing", async () => {
    const r = await receive({ brand_kit_sha256: "f".repeat(64) });
    expect(r).toMatchObject({ ok: false, error: expect.stringContaining("incohérente") });
    expect(claude.create).not.toHaveBeenCalled();
    expect(store.missions).toHaveLength(0);
    expect(store.logs.map((l) => l.type)).toEqual(["production_mission_refused"]);
  });

  it("writes the storyboard with the brand's kit and facts, and renders nothing on receipt", async () => {
    const r = await receive();
    expect(r.ok).toBe(true);
    const call = askedOf(claude.create.mock.calls[0]!);
    expect(claude.record.mock.calls[0]![3]).toEqual({ brand: "ctffactory", mission: MID });
    expect(call.system).toContain("Langue de tous les textes et de la voix : anglais");
    expect(call.prompt).toContain("FAITS PUBLIABLES DE LA MARQUE");
    expect(call.prompt).not.toMatch(/cohorte|CISSP Bootcamp/i);
    const animation = store.animations[0]!;
    expect(animation).toMatchObject({ postId: null, kind: "ext", format: "portrait" });
    const sb = JSON.parse(animation.storyboard as string) as { noVoice: boolean; scenes: Array<{ type: string }> };
    expect(sb.noVoice).toBe(true);
    expect(sb.scenes.map((s) => s.type)).not.toContain("domains");
    expect(motion.requestRender).not.toHaveBeenCalled();
    if (!r.ok) return;
    // The view is the canonical document, valid against production-mission.v1.
    expect(productionMissionSchema.safeParse(r.mission.mission).success).toBe(true);
    expect(r.mission.mission).toMatchObject({ mission_id: MID, status: "requested", asset_ref: null, cost: { amount: null, currency: null, unknown: true } });
    expect(r.mission.suivi).toMatchObject({ animation_id: animation.id, brand_kit_sha256: sha, motion_profile: false });
    // The writing is measured and billed to the brand; the render is not measured: unknown, never 0.
    expect(r.mission.suivi.cout_detail[0]).toMatchObject({ usd: 0.0042 });
    expect(r.mission.suivi.cout_detail.some((p) => p.usd === null)).toBe(true);
  });

  it("keeps the story when a figure the facts do not supply resists, holds its render, and takes that same story again when the mission comes back", async () => {
    claude.create.mockImplementation(claudeFilm({ story: told("98 % of teams finish faster") }));
    const r = await receive();
    expect(r).toMatchObject({ ok: true, message: expect.stringContaining("98") });
    expect(store.animations).toHaveLength(1);
    expect(store.missions[0]).toMatchObject({ status: "requested", animationId: 70, error: expect.stringContaining("98") });
    expect(await renderMission({ missionId: MID, acceptCost: true, client }, now)).toMatchObject({ ok: false, error: expect.stringContaining("98") });
    expect(motion.requestRender).not.toHaveBeenCalled();
    // The kept story put right (server.ts rewriteFilm), never a new one.
    motion.rewriteFilm.mockImplementationOnce(async () => {
      const board = JSON.parse(String(store.animations[0]!.storyboard));
      board.scenes[0].text = "Teams finish faster";
      delete board.figures;
      return { ok: true, animation: { storyboard: board } };
    });
    expect(await receive()).toMatchObject({ ok: true, message: expect.stringContaining("repris") });
    expect(motion.rewriteFilm).toHaveBeenCalledWith(70, "", now, { mission: true });
    expect(claude.create.mock.calls.filter(isStory)).toHaveLength(1);
    expect(store.animations).toHaveLength(1);
    expect(store.animations[0]!.storyboard).toContain("Teams finish faster");
    expect(store.missions[0]).toMatchObject({ error: null });
    expect(await receive()).toMatchObject({ ok: true, duplicate: true });
  });

  it("is idempotent: same content once, other content refused, a status change alone is the same mission", async () => {
    await receive();
    expect(await receive()).toMatchObject({ ok: true, duplicate: true });
    expect(await receive({ status: "draft" })).toMatchObject({ ok: true, duplicate: true });
    expect(await receive({ brief: { ...syntheticMission(sha).brief, objective: "Something else." } })).toMatchObject({ ok: false, error: expect.stringContaining("autre contenu") });
    expect(await receive({}, { motionProfile: profile })).toMatchObject({ ok: false, error: expect.stringContaining("autre contenu") });
    expect(claude.create.mock.calls.filter(isStory)).toHaveLength(1);
    expect(store.animations).toHaveLength(1);
    expect(missionContentSha256({ ...syntheticMission(sha), status: "draft", cost: { amount: 1, currency: "USD", unknown: false } })).toBe(missionContentSha256(syntheticMission(sha)));
  });

  it("stores the motion profile beside the kit; the story is drawn, never set in the former scenes", async () => {
    const worldSha = brandKitSha256(worldKit);
    const r = await receive({ brand_kit_sha256: worldSha }, { brandKit: worldKit, motionProfile: profile });
    expect(r.ok).toBe(true);
    expect(store.missions[0]!.motionProfile).toEqual(profile);
    expect(JSON.parse(String(store.animations[0]!.storyboard)).scenes.map((x: { type: string }) => x.type)).toEqual(["free", "free", "free", "cta"]);
  });
});

describe("render step", () => {
  it("says the cost first and launches nothing without accept_cost", async () => {
    await receive();
    const r = await renderMission({ missionId: MID, acceptCost: false, client }, now);
    expect(r).toMatchObject({ ok: true, rendered: false, estimate: { amount: null, unknown: true } });
    if (r.ok) expect(r.estimate.parts.find((p) => p.what.includes("MiniMax"))).toMatchObject({ usd: 0 });
    expect(motion.requestRender).not.toHaveBeenCalled();
  });

  it("renders once after acceptance, traced, and never twice", async () => {
    await receive();
    const r = await renderMission({ missionId: MID, acceptCost: true, client }, now);
    expect(r).toMatchObject({ ok: true, rendered: true });
    expect(motion.requestRender).toHaveBeenCalledTimes(1);
    expect(store.logs.find((l) => l.type === "production_mission_render_accepted")).toBeTruthy();
    expect(await renderMission({ missionId: MID, acceptCost: true, client }, now)).toMatchObject({ ok: false, error: expect.stringContaining("déjà en cours") });
    store.animations[0]!.status = "ready";
    expect(await renderMission({ missionId: MID, acceptCost: true, client }, now)).toMatchObject({ ok: false, error: expect.stringContaining("déjà fait") });
    expect(motion.requestRender).toHaveBeenCalledTimes(1);
  });

  it("renders once when two acceptances arrive at the same moment", async () => {
    await receive();
    const [a, b] = await Promise.all([renderMission({ missionId: MID, acceptCost: true, client }, now), renderMission({ missionId: MID, acceptCost: true, client }, now)]);
    expect([a.ok, b.ok].filter(Boolean)).toHaveLength(1);
    expect(motion.requestRender).toHaveBeenCalledTimes(1);
    expect(store.missions[0]).toMatchObject({ status: "requested", error: null });
  });
});

describe("validation and delivery", () => {
  it("asks Ben to validate the rendered file, and delivers only that file, with an opaque reference", async () => {
    await receive();
    const animation = store.animations[0]!;
    Object.assign(animation, { status: "ready", blobPathname: "marketing/animations/70-a.mp4" });
    await onMissionRendered(animation.id as number, "marketing/animations/70-a.mp4", now);
    expect(requests.createRequest).toHaveBeenCalledWith("content_brand_delivery", { missionId: MID, animationId: animation.id, pathname: "marketing/animations/70-a.mp4" }, expect.stringContaining("Rien n'est publié"), { clientId: "client-prod", clientName: "Agent de production" }, now, "animations");
    const waiting = (await getMission(MID, now))!;
    expect(waiting.mission).toMatchObject({ status: "awaiting_validation", asset_ref: "formations:animation/70" });
    expect(productionMissionSchema.safeParse(waiting.mission).success).toBe(true);
    expect(waiting.suivi.validation_request_id).toBe(501);

    // Edits stop once the deliverable waits for validation (no way back to requested in EBOS).
    expect(await onExternalAnimationEdited(animation.id as number, JSON.parse(String(animation.storyboard)) as never)).toContain("ne se modifie plus");

    // Re-rendered after the request: the old request cannot deliver the new file.
    Object.assign(animation, { blobPathname: "marketing/animations/70-b.mp4" });
    expect(await deliverMission({ missionId: MID, animationId: animation.id as number, pathname: "marketing/animations/70-a.mp4" })).toMatchObject({ ok: false });
    expect(await deliverMission({ missionId: MID, animationId: animation.id as number, pathname: "marketing/animations/70-b.mp4" })).toMatchObject({ ok: true });
    const delivered = (await getMission(MID, now))!;
    expect(delivered.mission).toMatchObject({ status: "delivered", asset_ref: "formations:animation/70" });
    expect(JSON.stringify(delivered.mission)).not.toContain("marketing/animations");
    // Terminal: never delivered twice.
    expect(await deliverMission({ missionId: MID, animationId: animation.id as number, pathname: "marketing/animations/70-b.mp4" })).toMatchObject({ ok: false });
  });

  it("declares the video to EBOS once delivered; a declaration that fails never holds the delivery back", async () => {
    spg.client = {};
    for (const answer of [{ ok: true as const, message: "" }, { ok: false as const, error: "SPG injoignable" }]) {
      store.missions.length = 0;
      store.animations.length = 0;
      spg.declareVideoToSpg.mockReset().mockResolvedValue(answer);
      await receive();
      const animation = store.animations[0]!;
      Object.assign(animation, { status: "ready", blobPathname: "marketing/animations/70-a.mp4" });
      await onMissionRendered(animation.id as number, "marketing/animations/70-a.mp4", now);
      expect(spg.declareVideoToSpg).not.toHaveBeenCalled();
      const r = await deliverMission({ missionId: MID, animationId: animation.id as number, pathname: "marketing/animations/70-a.mp4" });
      expect(r).toMatchObject({ ok: true, message: expect.stringContaining(answer.ok ? "Déclarée à EBOS" : "Pas encore déclarée à EBOS (SPG injoignable)") });
      expect(spg.declareVideoToSpg).toHaveBeenCalledWith({ animationId: animation.id });
      expect(store.missions[0]!.status).toBe("delivered");
    }
    spg.client = null;
  });

  it("stays requested, with the reason, when the validation request cannot be created", async () => {
    await receive();
    requests.createRequest.mockRejectedValueOnce(new Error("db down"));
    await onMissionRendered(70, "marketing/animations/70-a.mp4", now);
    expect(store.missions[0]).toMatchObject({ status: "requested", error: expect.stringContaining("Demande de validation non créée") });
  });

  it("reports a refused validation as rejected", async () => {
    await receive();
    Object.assign(store.missions[0]!, { status: "awaiting_validation", requestId: 501, assetRef: "formations:animation/70" });
    db.mcpRequest.findUnique.mockResolvedValueOnce({ status: "rejected", expiresAt: new Date("2026-12-22") } as never);
    const v = (await getMission(MID, now))!;
    expect(v.mission).toMatchObject({ status: "rejected", asset_ref: null });
    expect(productionMissionSchema.safeParse(v.mission).success).toBe(true);
  });
});

describe("a mission with the brand's stored charter (mission 2, piste 0)", () => {
  it("keeps the kit it came with for the brand's next productions", async () => {
    const r = await receive();
    expect(r.ok).toBe(true);
    expect(brands.recordMissionCharter).toHaveBeenCalledWith(expect.objectContaining({ sha256: sha, missionId: MID }), now);
  });

  it("may name its charter by fingerprint only, when that version is stored", async () => {
    brands.charterBySha.mockResolvedValueOnce({ rawKit: kit, profile: { brand_id: "ctffactory", grounds: ["dark"], budget: { short_usd: 1 } } });
    const r = await receive({}, { brandKit: undefined });
    expect(r.ok).toBe(true);
    expect(brands.charterBySha).toHaveBeenCalledWith("ctffactory", sha);
    expect(store.missions[0]).toMatchObject({ brandKitSha256: sha, brandKit: kit, motionProfile: { brand_id: "ctffactory", grounds: ["dark"] } });
    expect(brands.recordMissionCharter).not.toHaveBeenCalled();
  });

  it("is refused without a kit when no stored version has its fingerprint, and nothing is stored", async () => {
    const r = await receive({}, { brandKit: undefined });
    expect(r).toMatchObject({ ok: false, error: expect.stringContaining("Pas de charte") });
    expect(store.missions).toEqual([]);
  });
});
