import { readFileSync } from "node:fs";

import { beforeEach, describe, expect, it, vi } from "vitest";

import { brandKitSha256 } from "@/lib/brand-kit/fingerprint";
import { brandKitSchema } from "@/lib/brand-kit/schema";

import { syntheticMission } from "./helpers/production-fixtures";

/**
 * Productions for another brand (production-mission.v1) over a mocked
 * database and a mocked writer: checked before any paid call, written with
 * the brand's kit and facts only, never tied to a post, cost billed to the
 * brand, delivered only once Ben validated the file he saw.
 */
type Mission = Record<string, unknown> & { missionId: string; status: string; animationId: number | null; requestId: number | null; mission: unknown; costUsd: unknown; costUnknown: boolean; costParts: unknown; assetRef: string | null; error: string | null };
const store = vi.hoisted(() => ({ missions: [] as Mission[], animations: [] as Array<Record<string, unknown>>, logs: [] as Array<{ type: string; payload: Record<string, unknown> }> }));
const db = vi.hoisted(() => ({
  productionMission: {
    findUnique: vi.fn(async ({ where }: { where: { missionId?: string; animationId?: number } }) => store.missions.find((m) => (where.missionId ? m.missionId === where.missionId : m.animationId === where.animationId)) ?? null),
    findUniqueOrThrow: vi.fn(async ({ where }: { where: { missionId: string } }) => store.missions.find((m) => m.missionId === where.missionId)!),
    findMany: vi.fn(async () => store.missions),
    create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
      const row = { id: store.missions.length + 1, animationId: null, requestId: null, assetRef: null, error: null, costUsd: null, costUnknown: true, costParts: null, createdAt: new Date(), updatedAt: new Date(), ...data } as unknown as Mission;
      store.missions.push(row);
      return row;
    }),
    update: vi.fn(async ({ where, data }: { where: { missionId?: string; id?: number }; data: Record<string, unknown> }) => {
      const row = store.missions.find((m) => (where.missionId ? m.missionId === where.missionId : m.id === where.id))!;
      Object.assign(row, data);
      return row;
    }),
    updateMany: vi.fn(async () => ({ count: 0 })),
  },
  marketingAnimation: {
    create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
      const row = { id: 70 + store.animations.length, status: "draft", blobPathname: null, ...data };
      store.animations.push(row);
      return row;
    }),
    findUnique: vi.fn(async ({ where }: { where: { id: number } }) => store.animations.find((a) => a.id === where.id) ?? null),
  },
  actionLog: {
    create: vi.fn(async ({ data }: { data: { type: string; payload: Record<string, unknown> } }) => { store.logs.push(data); return data; }),
    findMany: vi.fn(async ({ where }: { where: { type: string; payload: { equals: string } } }) => store.logs.filter((l) => l.type === where.type && l.payload.mission === where.payload.equals)),
  },
  mcpRequest: { findUnique: vi.fn(async () => null) },
}));
vi.mock("@/lib/db", () => ({ prisma: db }));

const writer = vi.hoisted(() => ({ writeText: vi.fn() }));
vi.mock("@/lib/ai/writer", () => writer);
const motion = vi.hoisted(() => ({ EXTERNAL_KIND: "ext", requestRender: vi.fn(async () => ({ ok: true, message: "Rendu lancé." })) }));
vi.mock("@/lib/marketing/motion/server", () => motion);
const requests = vi.hoisted(() => ({ createRequest: vi.fn(async () => ({ id: 501, expiresAt: new Date("2026-12-22") })) }));
vi.mock("@/lib/mcp/requests", () => requests);

import { deliverMission, getMission, onMissionRendered, receiveMission } from "@/lib/production/server";

const kit = JSON.parse(readFileSync("tests/fixtures/brand-kits/ctffactory.synthetic.json", "utf8")) as Record<string, unknown>;
const sha = brandKitSha256(brandKitSchema.parse(kit));
const client = { clientId: "client-prod", clientName: "Agent de production" };
const now = new Date("2026-12-15T10:00:00Z");
const raw = (over: Record<string, unknown>) => ({ type: "hook", seconds: 4, text: "", keyword: "", value: "", label: "", title: "", items: [], caption: "", heading: "", rows: [], button: "", url: "", cells: [], trend: "up", answer: 0, shot: "", ...over });
const storyboard = (hook = "Your team, ready for the next CTF") => JSON.stringify({
  title: "Practise on real challenges",
  music: "dynamique",
  scenes: [
    raw({ type: "hook", text: hook, keyword: "ready" }),
    raw({ type: "figure", value: "250+", label: "teams already practise" }),
    raw({ type: "domains", title: "CISSP wheel", answer: 3, caption: "x" }),
    raw({ type: "steps", title: "How it works", items: ["Pick a theme", "Generate", "Play"] }),
    raw({ type: "cta", text: "Ready to train your team?", button: "Try it", url: "ctffactory.example.test" }),
  ],
});

beforeEach(() => {
  vi.clearAllMocks();
  store.missions = [];
  store.animations = [];
  store.logs = [];
  writer.writeText.mockImplementation(async (input: { attribution?: { mission: string } }) => {
    store.logs.push({ type: "ai_usage", payload: { feature: "motion", usd: 0.0042, mission: input.attribution?.mission } });
    return { ok: true, text: storyboard(), provider: "openai", model: "gpt-test" };
  });
});

describe("receiveMission", () => {
  it("refuses an incoherent mission before any paid call, and stores nothing", async () => {
    const r = await receiveMission({ mission: { ...syntheticMission(sha), brand_kit_sha256: "f".repeat(64) }, brandKit: kit, client }, now);
    expect(r).toMatchObject({ ok: false, error: expect.stringContaining("incohérente") });
    expect(writer.writeText).not.toHaveBeenCalled();
    expect(store.missions).toHaveLength(0);
    expect(store.logs.map((l) => l.type)).toEqual(["production_mission_refused"]);
  });

  it("writes the video with the brand's kit and facts, without post, voice or this platform's scenes", async () => {
    const r = await receiveMission({ mission: syntheticMission(sha), brandKit: kit, client, render: true }, now);
    expect(r.ok).toBe(true);
    const call = writer.writeText.mock.calls[0]![0] as { system: string; prompt: string; attribution: unknown };
    expect(call.attribution).toEqual({ brand: "ctffactory", mission: "ebos-mission-test-0001" });
    expect(call.system).toContain("Textes à l'écran en anglais");
    expect(call.prompt).toContain("FAITS PUBLIABLES DE LA MARQUE");
    expect(call.prompt).not.toMatch(/cohorte|CISSP Bootcamp/i);
    const animation = store.animations[0]!;
    expect(animation).toMatchObject({ postId: null, kind: "ext", format: "portrait" });
    const sb = JSON.parse(animation.storyboard as string) as { noVoice: boolean; scenes: Array<{ type: string }> };
    expect(sb.noVoice).toBe(true);
    expect(sb.scenes.map((s) => s.type)).not.toContain("domains");
    expect(motion.requestRender).toHaveBeenCalledWith(animation.id, now);
    if (!r.ok) return;
    expect(r.mission).toMatchObject({ mission_id: "ebos-mission-test-0001", target_brand: "ctffactory", brand_kit_version: "0.1.0", brand_kit_sha256: sha, status: "requested", animation_id: animation.id, asset_ref: null });
    // The writing is measured and billed to the brand; the render is not measured: unknown, never 0.
    expect(r.mission.cost).toMatchObject({ amount: null, unknown: true });
    expect(r.mission.cost.parts[0]).toMatchObject({ usd: 0.0042 });
  });

  it("refuses a figure the facts do not supply, and renders nothing", async () => {
    writer.writeText.mockResolvedValueOnce({ ok: true, text: storyboard("98 % of teams finish faster"), provider: "openai", model: "gpt-test" });
    const r = await receiveMission({ mission: syntheticMission(sha), brandKit: kit, client, render: true }, now);
    expect(r).toMatchObject({ ok: false, error: expect.stringContaining("98") });
    expect(store.animations).toHaveLength(0);
    expect(motion.requestRender).not.toHaveBeenCalled();
    expect(store.missions[0]).toMatchObject({ status: "failed" });
  });

  it("never produces the same mission twice", async () => {
    await receiveMission({ mission: syntheticMission(sha), brandKit: kit, client }, now);
    const again = await receiveMission({ mission: syntheticMission(sha), brandKit: kit, client }, now);
    expect(again).toMatchObject({ ok: true, duplicate: true });
    expect(writer.writeText).toHaveBeenCalledTimes(1);
    expect(store.animations).toHaveLength(1);
  });
});

describe("validation and delivery", () => {
  it("asks Ben to validate the rendered file, and delivers only that file", async () => {
    await receiveMission({ mission: syntheticMission(sha), brandKit: kit, client }, now);
    const animation = store.animations[0]!;
    Object.assign(animation, { status: "ready", blobPathname: "marketing/animations/70-a.mp4" });
    await onMissionRendered(animation.id as number, "marketing/animations/70-a.mp4", now);
    expect(requests.createRequest).toHaveBeenCalledWith("content_brand_delivery", { missionId: "ebos-mission-test-0001", animationId: animation.id, pathname: "marketing/animations/70-a.mp4" }, expect.stringContaining("Rien n'est publié"), { clientId: "client-prod", clientName: "Agent de production" }, now, "animations");
    expect((await getMission("ebos-mission-test-0001", now))).toMatchObject({ status: "awaiting_validation", validation_request_id: 501, asset_ref: null });

    // Re-rendered after the request: the old request cannot deliver the new file.
    Object.assign(animation, { blobPathname: "marketing/animations/70-b.mp4" });
    expect(await deliverMission({ missionId: "ebos-mission-test-0001", animationId: animation.id as number, pathname: "marketing/animations/70-a.mp4" })).toMatchObject({ ok: false });
    expect(await deliverMission({ missionId: "ebos-mission-test-0001", animationId: animation.id as number, pathname: "marketing/animations/70-b.mp4" })).toMatchObject({ ok: true });
    expect(await getMission("ebos-mission-test-0001", now)).toMatchObject({ status: "delivered", asset_ref: "marketing/animations/70-b.mp4" });
  });

  it("reports a refused validation as rejected", async () => {
    await receiveMission({ mission: syntheticMission(sha), brandKit: kit, client }, now);
    store.missions[0]!.status = "awaiting_validation";
    store.missions[0]!.requestId = 501;
    db.mcpRequest.findUnique.mockResolvedValueOnce({ status: "rejected", expiresAt: new Date("2026-12-22") } as never);
    expect(await getMission("ebos-mission-test-0001", now)).toMatchObject({ status: "rejected", asset_ref: null });
  });
});
