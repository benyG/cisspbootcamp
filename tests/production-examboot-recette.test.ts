import { readFileSync } from "node:fs";

import { beforeEach, describe, expect, it, vi } from "vitest";

import { brandKitSha256 } from "@/lib/brand-kit/fingerprint";
import { productionMissionSchema } from "@/lib/production/mission";


/**
 * Recette of the first ExamBoot video mission (catalogue EBOS 1.1.0, 17/12),
 * end to end over a mocked database, writer and renderer, so nothing is
 * spent: reception → charter (named by its fingerprint, as imported through
 * the controlled import) → facts → brief → production → delivery →
 * fingerprint → cost → validation. Synthetic kit and facts only.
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
const motion = vi.hoisted(() => ({ EXTERNAL_KIND: "ext", requestRender: vi.fn(async (id: number) => { const a = store.animations.find((x) => x.id === id)!; a.status = "rendering"; return { ok: true, message: "Rendu lancé." }; }) }));
vi.mock("@/lib/marketing/motion/server", () => motion);
const requests = vi.hoisted(() => ({ createRequest: vi.fn(async () => ({ id: 501, expiresAt: new Date("2026-12-22") })) }));
const brands = vi.hoisted(() => ({ charterBySha: vi.fn(async () => null as unknown), recordMissionCharter: vi.fn(async () => undefined), brandFacts: vi.fn(async () => []), charterByVersionId: vi.fn(async () => null) }));
vi.mock("@/lib/brands/server", () => brands);
vi.mock("@/lib/mcp/requests", () => requests);
const later = vi.hoisted(() => ({ declareLater: vi.fn() }));
vi.mock("@/lib/production/declare-later", () => later);

import { deliverMission, getMission, measureMissionCost, missionContentSha256, onMissionRendered, receiveMission, renderMission } from "@/lib/production/server";


const kit = JSON.parse(readFileSync("tests/fixtures/brand-kits/examboot.synthetic.json", "utf8")) as Record<string, unknown>;
const sha = brandKitSha256(kit);
const client = { clientId: "client-ebos", clientName: "EBOS (production pour une autre marque)" };
const now = new Date("2026-12-17T10:00:00Z");
const MID = "ebos-examboot-video-0001";
const mission = (over: Record<string, unknown> = {}) => ({
  contract: "production-mission.v1",
  mission_id: MID,
  created_on: "2026-12-17T09:00:00Z",
  requested_by: { role: "direction_marketing" },
  capability: "video_motion",
  target_brand: "examboot",
  brand_kit_version: "0.1.0",
  brand_kit_sha256: sha,
  brief: { objective: "Show how candidates train for their certification exam.", audience: "Certification candidates", channel: "linkedin", max_duration_s: 30, language: "fr" },
  facts: [{ label: "Practice questions (at least)", value: 1000, unit: null, as_of: "2026-12-16", source_product: "examboot", source_tool: "publishable_figures" }],
  provider: { product: "formations", tool: "animations" },
  status: "requested",
  asset_ref: null,
  cost: { amount: null, currency: null, unknown: true },
  ...over,
});
const raw = (over: Record<string, unknown>) => ({ type: "hook", seconds: 4, text: "", keyword: "", value: "", label: "", title: "", items: [], caption: "", heading: "", rows: [], button: "", url: "", cells: [], trend: "up", answer: 0, shot: "", ...over });
const treatments = (unsourced = false) =>
  JSON.stringify({
    treatments: [
      {
        title: "Train for the exam",
        treatment: "Un candidat s'entraîne.",
        tone: "",
        music: "dynamique",
        scenes: [
          raw({ type: "hook", text: "Ready for exam day?", keyword: "ready" }),
          raw({ type: "figure", value: "1000+", label: "practice questions" }),
          ...(unsourced ? [raw({ type: "figure", value: "98%", label: "pass rate" })] : []),
          raw({ type: "steps", title: "How it works", items: ["Pick an exam", "Practise", "Review"] }),
          raw({ type: "cta", text: "Start practising", button: "Try it", url: "examboot.example.test" }),
        ].map((sc) => ({ ...sc, action: "", reveal: "", cut: "", voice: "", silence: true, transition: "" })),
      },
    ],
  });

beforeEach(() => {
  vi.clearAllMocks();
  store.missions = [];
  store.animations = [];
  store.logs = [];
  writer.writeText.mockImplementation(async (input: { attribution?: { mission: string } }) => {
    store.logs.push({ type: "ai_usage", payload: { feature: "motion", usd: 0.0042, mission: input.attribution?.mission } });
    return { ok: true, text: treatments(), provider: "openai", model: "gpt-test" };
  });
  // The charter ExamBoot published to the EBOS registry, imported in Admin › Marques: the mission names it by fingerprint only.
  brands.charterBySha.mockImplementation(async (...args: unknown[]) => (args[0] === "examboot" && args[1] === sha ? { rawKit: kit, profile: null } : null));
  brands.brandFacts.mockResolvedValue([]);
});

describe("first ExamBoot video mission, end to end, nothing spent (recette 17/12)", () => {
  it("reception → charter → facts → brief → production → delivery → fingerprint → cost → validation", async () => {
    // 3a. Facts: a scenario showing a figure ExamBoot's facts do not supply is refused at reception; EBOS sends the mission again.
    writer.writeText.mockImplementationOnce(async (input: { attribution?: { mission: string } }) => {
      store.logs.push({ type: "ai_usage", payload: { feature: "motion", usd: 0.0042, mission: input.attribution?.mission } });
      return { ok: true, text: treatments(true), provider: "openai", model: "gpt-test" };
    });
    expect(await receiveMission({ mission: mission(), client }, now)).toMatchObject({ ok: false, error: expect.stringContaining("Chiffres absents des faits de la marque : 98") });
    expect(motion.requestRender).not.toHaveBeenCalled();
    // 1. Reception: the catalogue 1.1.0 serves examboot; the charter is the stored version named by its fingerprint.
    const received = await receiveMission({ mission: mission(), client }, now);
    expect(received).toMatchObject({ ok: true });
    expect(brands.charterBySha).toHaveBeenCalledWith("examboot", sha);
    const row = store.missions[0]!;
    // 2. Charter: kept with the mission, by its fingerprint.
    expect(row).toMatchObject({ targetBrand: "examboot", brandKitSha256: sha, status: "requested" });
    // 3b. Facts: only ExamBoot's reach the screen.
    const written = JSON.stringify(store.animations.at(-1)?.storyboard ?? "");
    expect(written).toContain("1000");
    expect(written).not.toContain("98%");
    // 4. Brief: within the duration the brief allows.
    const scenes = (JSON.parse(String(store.animations.at(-1)!.storyboard)) as { scenes: Array<{ seconds: number }> }).scenes;
    expect(scenes.reduce((s, sc) => s + sc.seconds, 0)).toBeLessThanOrEqual(30);
    // 5. Production: the cost is said first and nothing is rendered without accept_cost; then once.
    const asked = await renderMission({ missionId: MID, acceptCost: false, client }, now);
    expect(asked).toMatchObject({ ok: true, rendered: false });
    expect(motion.requestRender).not.toHaveBeenCalled();
    expect(await renderMission({ missionId: MID, acceptCost: true, client }, now)).toMatchObject({ ok: true, rendered: true });
    expect(motion.requestRender).toHaveBeenCalledTimes(1);
    // 6. Delivery: the rendered file goes to Ben's validation, never published.
    const animation = store.animations.at(-1)!;
    Object.assign(animation, { status: "ready", blobPathname: "marketing/animations/70-a.mp4" });
    await onMissionRendered(animation.id as number, "marketing/animations/70-a.mp4", now);
    expect(requests.createRequest).toHaveBeenCalledWith("content_brand_delivery", expect.objectContaining({ missionId: MID }), expect.stringContaining("Rien n'est publié"), expect.anything(), now, "animations");
    const waiting = (await getMission(MID, now))!;
    expect(waiting.mission).toMatchObject({ status: "awaiting_validation", asset_ref: "formations:animation/70", target_brand: "examboot" });
    // 9. Validation: Ben's yes delivers that file only, with an opaque reference.
    expect(await deliverMission({ missionId: MID, animationId: animation.id as number, pathname: "marketing/animations/70-a.mp4" })).toMatchObject({ ok: true });
    expect(later.declareLater).toHaveBeenCalledWith(animation.id);
    const delivered = (await getMission(MID, now))!;
    expect(delivered.mission).toMatchObject({ status: "delivered", asset_ref: "formations:animation/70" });
    expect(productionMissionSchema.safeParse(delivered.mission).success).toBe(true);
    expect(JSON.stringify(delivered.mission)).not.toContain("marketing/animations");
    // 7. Fingerprint: the delivered mission still names the charter it was made with; its content has a stable hash.
    expect(delivered.mission).toMatchObject({ brand_kit_sha256: sha, brand_kit_version: "0.1.0" });
    expect(missionContentSha256(mission())).toBe(missionContentSha256({ ...mission(), status: "delivered" }));
    // 8. Cost: both writings (the refused one included) are billed to the mission; MiniMax 0; render and storage unmeasured, so the total stays unknown, never 0.
    const cost = await measureMissionCost(MID);
    expect(cost.parts.find((p) => p.what.includes("Rédaction"))?.usd).toBeCloseTo(0.0084);
    expect(cost.parts.find((p) => p.what.includes("MiniMax"))?.usd).toBe(0);
    expect(cost).toMatchObject({ amount: null, unknown: true });
  });

  it("refuses an ExamBoot mission whose charter fingerprint is not a stored version, before any paid call", async () => {
    const r = await receiveMission({ mission: mission({ brand_kit_sha256: "0".repeat(64) }), client }, now);
    expect(r).toMatchObject({ ok: false });
    expect(writer.writeText).not.toHaveBeenCalled();
    expect(store.missions).toEqual([]);
  });

  it("refuses facts from another product for ExamBoot, before any paid call", async () => {
    const r = await receiveMission({ mission: mission({ facts: [{ label: "Learners", value: 10, unit: null, as_of: "2026-12-16", source_product: "formations", source_tool: "ebos_leads" }] }), client }, now);
    expect(r).toMatchObject({ ok: false, error: expect.anything() });
    expect(writer.writeText).not.toHaveBeenCalled();
  });
});
