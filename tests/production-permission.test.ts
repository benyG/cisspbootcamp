import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The write permission for productions (PR #193 review): granted by Ben per
 * client, distinct from the EBOS aggregates token, refused to a read-only
 * or aggregates client when granted and again at every call.
 */
const store = vi.hoisted(() => ({ settings: new Map<string, unknown>(), clients: new Map<string, { authorizedAt: Date | null; readOnly: boolean }>(), logs: [] as unknown[], fail: false }));
const db = vi.hoisted(() => ({
  siteSetting: {
    findUnique: vi.fn(async ({ where }: { where: { key: string } }) => {
      if (store.fail) throw new Error("db down");
      return store.settings.has(where.key) ? { key: where.key, value: store.settings.get(where.key) } : null;
    }),
    findMany: vi.fn(async ({ where }: { where: { key: { startsWith: string } } }) => [...store.settings.keys()].filter((k) => k.startsWith(where.key.startsWith)).map((key) => ({ key }))),
    upsert: vi.fn(async ({ where, create }: { where: { key: string }; create: { value: unknown } }) => { if (!store.settings.has(where.key)) store.settings.set(where.key, create.value); }),
    deleteMany: vi.fn(async ({ where }: { where: { key: string } }) => { store.settings.delete(where.key); return { count: 1 }; }),
  },
  mcpClient: { findUnique: vi.fn(async ({ where }: { where: { clientId: string } }) => store.clients.get(where.clientId) ?? null) },
  actionLog: { create: vi.fn(async ({ data }: { data: unknown }) => { store.logs.push(data); return data; }) },
}));
vi.mock("@/lib/db", () => ({ prisma: db }));

import { aggregateKey } from "@/lib/mcp/aggregate-access";
import { loadProductionAgents, producerRefusal, setProductionAgent } from "@/lib/production/permission";

beforeEach(() => {
  store.settings.clear();
  store.clients.clear();
  store.logs = [];
  store.fail = false;
  store.clients.set("agent", { authorizedAt: new Date(), readOnly: false });
  store.clients.set("reader", { authorizedAt: new Date(), readOnly: true });
  store.clients.set("ebos", { authorizedAt: new Date(), readOnly: false });
  store.settings.set(aggregateKey("ebos"), { since: "2026-12-01" });
});

describe("production permission", () => {
  it("is refused until Ben grants it, then allowed, then refused again once withdrawn", async () => {
    expect(await producerRefusal("agent")).toContain("Permission de production");
    expect(await setProductionAgent("agent", true)).toEqual({ ok: true });
    expect(await loadProductionAgents()).toEqual(["agent"]);
    expect(await producerRefusal("agent")).toBeNull();
    await setProductionAgent("agent", false);
    expect(await producerRefusal("agent")).toContain("Permission de production");
    expect(store.logs).toHaveLength(2);
  });

  it("can never be held by an aggregates client nor a read-only one", async () => {
    expect(await setProductionAgent("ebos", true)).toMatchObject({ ok: false, error: expect.stringContaining("Agrégats seulement") });
    expect(await setProductionAgent("reader", true)).toMatchObject({ ok: false });
    expect(await loadProductionAgents()).toEqual([]);
    // Granted first, listed as aggregates later: refused at the next call.
    await setProductionAgent("agent", true);
    store.settings.set(aggregateKey("agent"), { since: "2026-12-15" });
    expect(await producerRefusal("agent")).toContain("Agrégats seulement");
  });

  it("fails closed when the check cannot run", async () => {
    await setProductionAgent("agent", true);
    store.fail = true;
    expect(await producerRefusal("agent")).toContain("impossible");
  });
});
