import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * EBOS's missions inside the product: the agents' two tools, what Ben does
 * on them, and his daily queue. Prisma in memory, synthetic plan.
 */

vi.mock("@/lib/db", async () => ({ prisma: (await import("./helpers/ebos-missions-db")).db }));

import { AGENTS } from "@/lib/agents/registry";
import { teamAllows } from "@/lib/agents/team";
import { type MissionBrand, readPlanPart } from "@/lib/ebos/missions";
import { listMissions, missionsDue, moveMission, readAccount, receiveMissions } from "@/lib/ebos/missions-server";
import { type ToolDef, ToolError } from "@/lib/mcp/protocol";
import { MISSIONS_TOOLS, weeklyMissionDeliver, weeklyMissions } from "@/lib/mcp/tools-missions";

import { PLAN, planBody, reset, store } from "./helpers/ebos-missions-db";

const CISSP = "act-2026w52-cissp-01";
const IA = "act-2026w52-ia-01";
const now = new Date("2026-12-22T09:00:00Z");

async function receive(brand: MissionBrand) {
  const read = readPlanPart(planBody(brand), { production: false });
  if (!read.ok) throw new Error(read.message);
  return receiveMissions(read.part, now);
}
const run = async (tool: ToolDef, args: object) => tool.run(tool.input.parse(args), { clientId: "dispatcher", clientName: "Dispatcher", now });

beforeEach(async () => {
  reset();
  vi.clearAllMocks();
  await receive("cissp");
  await receive("ia");
});

describe("weekly_missions", () => {
  it("shows one brand at a time, and the brand must be said", async () => {
    const text = JSON.stringify(await run(weeklyMissions, { brand: "ia" }));
    expect(text).toContain(IA);
    expect(text).not.toContain(CISSP);
    expect(() => weeklyMissions.input.parse({})).toThrow();
  });

  it("leaves out what is over, unless asked", async () => {
    await moveMission({ id: 1, to: "cancelled" }, now);
    expect(await run(weeklyMissions, { brand: "cissp" })).toMatchObject({ missions: [] });
    expect(await run(weeklyMissions, { brand: "cissp", all: true })).toMatchObject({ missions: [{ mission: CISSP, etat: "Annulée" }] });
  });

  it("belongs to the Dispatcher; no other agent writes on it", () => {
    for (const t of MISSIONS_TOOLS) expect(AGENTS.dispatcher.tools).toContain(t.name);
    // A writer reads its mission in its own part; the Strategist reads them all for its note.
    expect(teamAllows("strategist", weeklyMissions)).toBe(true);
    for (const id of ["copywriter", "seo-blogger", "videographer", "strategist"] as const) expect(teamAllows(id, weeklyMissionDeliver), id).toBe(false);
  });
});

describe("weekly_mission_deliver", () => {
  const deliver = (args: object) => run(weeklyMissionDeliver, { brand: "cissp", mission: CISSP, kind: "post", ...args });

  it("attaches what was made and starts the mission; it is not delivered by that alone", async () => {
    expect(await deliver({ ref: "marketing_post:12" })).toMatchObject({ etat: "Commencée" });
    expect(store.actions[0]).toMatchObject({ status: "started", verdict: "pending" });
    await deliver({ note: "Second post écrit" });
    expect(store.actions[0]!.status).toBe("started");
    const account = await readAccount({ brandId: "cissp", planId: PLAN }, now);
    expect(account.actions[0]!.deliverables.map((d) => d.ref ?? d.note)).toEqual(["marketing_post:12", "Second post écrit"]);
    // With something attached, Ben delivers in one click.
    expect(await moveMission({ id: 1, to: "delivered" }, now)).toMatchObject({ ok: true });
  });

  it("refuses the other brand's mission, an empty deliverable, personal data and a finished mission", async () => {
    await expect(deliver({ mission: IA, ref: "marketing_post:12" })).rejects.toThrow(ToolError);
    await expect(deliver({})).rejects.toThrow(ToolError);
    await expect(deliver({ note: "Écrit pour awa@example.com" })).rejects.toThrow(ToolError);
    await moveMission({ id: 1, to: "cancelled" }, now);
    await expect(deliver({ ref: "marketing_post:12" })).rejects.toThrow("terminée");
    expect(store.events.filter((e) => e.kind)).toHaveLength(0);
  });
});

describe("a mission whose parts are not all finished", () => {
  it("cannot be delivered, by the Dispatcher nor by Ben", async () => {
    await run(weeklyMissionDeliver, { brand: "cissp", mission: CISSP, kind: "post", ref: "marketing_post:12" });
    store.openParts = 1;
    expect(await moveMission({ id: 1, to: "delivered" }, now)).toMatchObject({ ok: false, error: expect.stringContaining("partie") });
    expect(store.actions[0]!.status).toBe("started");
    store.openParts = 0;
    expect(await moveMission({ id: 1, to: "delivered" }, now)).toMatchObject({ ok: true });
  });
});

describe("Ben's moves", () => {
  it("are kept with who made them, and refused when the rule says no", async () => {
    expect(await moveMission({ id: 1, to: "blocked" }, now)).toMatchObject({ ok: false });
    expect(await moveMission({ id: 1, to: "delivered" }, now)).toMatchObject({ ok: false });
    expect(await moveMission({ id: 99, to: "started" }, now)).toMatchObject({ ok: false });
    expect(await moveMission({ id: 1, to: "started" }, now)).toEqual({ ok: true, actionId: CISSP });
    expect(store.events.at(-1)).toMatchObject({ event: "started", fromStatus: "received", toStatus: "started", actor: "ben" });
    expect(store.logs.at(-1)).toMatchObject({ type: "ebos_mission_updated", payload: { action: CISSP, from: "received", to: "started", by: "ben" } });
  });

  it("the two brands stay apart on the page", async () => {
    expect((await listMissions("cissp")).map((m) => m.actionId)).toEqual([CISSP]);
    expect((await listMissions("ia")).map((m) => m.actionId)).toEqual([IA]);
  });
});

describe("the daily queue", () => {
  it("shows each brand's new missions, then only what is due", async () => {
    expect((await missionsDue(now)).map((m) => [m.brandId, m.reason])).toEqual([["cissp", "new"], ["ia", "new"]]);
    await moveMission({ id: 1, to: "started" }, now);
    expect((await missionsDue(now)).map((m) => m.brandId)).toEqual(["ia"]);
    // Both are due on 27/12.
    expect((await missionsDue(new Date("2026-12-24T09:00:00Z"))).map((m) => m.reason)).toEqual(["due", "new"]);
    expect((await missionsDue(new Date("2026-12-28T09:00:00Z"))).map((m) => m.reason)).toEqual(["late", "late"]);
  });
});
