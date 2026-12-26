import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Recette 16/12: an agent's spend is checked and recorded in one locked
 * transaction; a client brand of EBOS missions is never spent on by an
 * agent; another brand needs Ben's production grant, named or reached
 * through a topic of the bank.
 */
const db = vi.hoisted(() => {
  const logs: Array<{ type: string; payload: Record<string, unknown> }> = [];
  const state = { mission: null as unknown, media: null as unknown, txOptions: null as unknown, locked: [] as string[] };
  const actionLog = {
    findMany: vi.fn(async () => logs.map((l) => ({ payload: l.payload }))),
    create: vi.fn(async (a: { data: { type: string; payload: Record<string, unknown> } }) => void logs.push(a.data)),
  };
  const sequence = { createMany: vi.fn(async () => ({ count: 1 })), update: vi.fn(async (a: { where: { name: string } }) => void state.locked.push(a.where.name)) };
  return {
    logs,
    state,
    prisma: {
      actionLog,
      sequence,
      siteSetting: { findUnique: vi.fn(async () => (state.media ? { value: state.media } : null)) },
      productionMission: { findFirst: vi.fn(async () => state.mission) },
      topic: { findUnique: vi.fn(async () => ({ brandId: "acme" })) },
      $transaction: vi.fn(async (fn: (tx: unknown) => Promise<unknown>, options: unknown) => {
        state.txOptions = options;
        return fn({ actionLog, sequence });
      }),
    },
  };
});
vi.mock("@/lib/db", () => ({ prisma: db.prisma }));
vi.mock("@/lib/brands/server", () => ({ activeCharter: vi.fn(async () => null) }));
vi.mock("@/lib/production/permission", () => ({ producerRefusal: vi.fn(async () => "Pas d'autorisation de production pour cette application.") }));

describe("the budget gate", () => {
  beforeEach(() => {
    db.logs.length = 0;
    db.state.mission = null;
    db.state.media = null;
    db.state.locked = [];
  });

  it("checks and records an agent's spend inside one locked READ COMMITTED transaction", async () => {
    const { gateSpend } = await import("@/lib/studio/budget-server");
    expect(await gateSpend({ brand: "cissp", usd: 1.5, what: "plans", by: "mcp:Videographer", animationId: 3 })).toEqual({ ok: true });
    expect(db.state.locked).toEqual(["spend:cissp"]);
    expect(db.state.txOptions).toMatchObject({ isolationLevel: "ReadCommitted" });
    expect(db.logs).toHaveLength(1);
    expect(await gateSpend({ brand: "cissp", usd: 1, what: "voix", by: "mcp:Videographer", animationId: 3 })).toMatchObject({ ok: false });
    expect(db.logs).toHaveLength(1);
  });

  it("never lets an agent spend on a client brand of EBOS missions; Ben stays free", async () => {
    const { gateSpend } = await import("@/lib/studio/budget-server");
    db.state.mission = { id: 1 };
    expect(await gateSpend({ brand: "ctffactory", usd: 0.5, what: "plans", by: "mcp:Videographer" })).toMatchObject({ ok: false, error: expect.stringContaining("missions EBOS") });
    expect(db.logs).toHaveLength(0);
    expect(await gateSpend({ brand: "ctffactory", usd: 0.5, what: "plans", by: "admin" })).toEqual({ ok: true });
  });

  it("lets an agent spend on a client brand Ben opened, within its ceilings (24/12)", async () => {
    const { gateSpend } = await import("@/lib/studio/budget-server");
    db.state.mission = { id: 1 };
    db.state.media = { brands: ["ctffactory"] };
    expect(await gateSpend({ brand: "ctffactory", usd: 0.56, what: "plans", by: "mcp:Videographer", animationId: 9 })).toEqual({ ok: true });
    expect(await gateSpend({ brand: "ctffactory", usd: 1.9, what: "plans", by: "mcp:Videographer", animationId: 9 })).toMatchObject({ ok: false });
    expect(await gateSpend({ brand: "examboot", usd: 0.1, what: "plans", by: "mcp:Videographer" })).toMatchObject({ ok: false, error: expect.stringContaining("missions EBOS") });
  });

  it("an order spends for a client brand without that opening, within the ceilings set for the brand", async () => {
    const { gateSpend } = await import("@/lib/studio/budget-server");
    db.state.mission = { id: 1 };
    db.state.media = { brands: { ctffactory: { on: true, short_usd: 1 } } };
    expect(await gateSpend({ brand: "ctffactory", usd: 0.6, what: "voix", by: "auto:commande:7", animationId: 9 })).toEqual({ ok: true });
    expect(await gateSpend({ brand: "ctffactory", usd: 0.6, what: "voix", by: "auto:commande:7", animationId: 9 })).toMatchObject({ ok: false, error: expect.stringContaining("budget par vidéo (1 $") });
  });

  it("fails closed for an agent when the spend cannot be recorded", async () => {
    const { gateSpend } = await import("@/lib/studio/budget-server");
    db.prisma.$transaction.mockRejectedValueOnce(new Error("lock wait timeout"));
    expect(await gateSpend({ brand: "cissp", usd: 0.2, what: "plans", by: "mcp:Videographer" })).toMatchObject({ ok: false, error: expect.stringContaining("Budget illisible") });
  });

  it("asks the production grant for a brand reached through a topic, as for a named one", async () => {
    const { handleMessage } = await import("@/lib/mcp/protocol");
    const { WRITE_TOOLS } = await import("@/lib/mcp/tools-write");
    const res = await handleMessage({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "studio_produce", arguments: { topicId: 12 } } }, { clientId: "mcp_x", clientName: "Agent", now: new Date() }, WRITE_TOOLS);
    const r = res?.result as { content: Array<{ text: string }>; isError?: boolean };
    expect(r.isError).toBe(true);
    expect(r.content[0]!.text).toContain("autorisation de production");
  });
});
