import { readFileSync } from "node:fs";

import { vi } from "vitest";

/**
 * Prisma held in memory for the EBOS missions tests: the two tables, the
 * OAuth clients and tokens, the site settings and the journal. No network,
 * no secret, synthetic plan only (EBOS's own fixture).
 */

export type EventRow = { id: number; ebosActionId: number; event: string; fromStatus: string | null; toStatus: string | null; kind: string | null; ref: string | null; note: string | null; actor: string; at: Date };
export type ActionRow = { id: number; actionId: string; planId: string; brandId: string; objectiveId: string; title: string; dueOn: string; content: unknown; approvalRef: string; approvedOn: string; status: string; verdict: string; verdictRef: string | null; verdictAt: Date | null };

export const store = {
  actions: [] as ActionRow[],
  events: [] as EventRow[],
  logs: [] as Array<{ type: string; payload: Record<string, unknown>; createdAt: Date }>,
  settings: new Map<string, unknown>(),
  clients: new Map<string, { name: string; readOnly: boolean }>(),
  tokens: new Map<string, { clientId: string }>(),
  failSettings: false,
  openParts: 0,
};

type Where = Record<string, unknown>;
function matches(row: Record<string, unknown>, where: Where | undefined): boolean {
  return Object.entries(where ?? {}).every(([key, want]) => {
    if (key === "OR") return (want as Where[]).some((w) => matches(row, w));
    const value = row[key];
    if (want && typeof want === "object") {
      const op = want as { in?: unknown[]; not?: unknown };
      if (op.in) return op.in.includes(value);
      if ("not" in op) return value !== op.not;
      throw new Error(`Filtre non géré : ${key}`);
    }
    return value === want;
  });
}

const withEvents = (row: ActionRow) => ({ ...row, events: store.events.filter((e) => e.ebosActionId === row.id).sort((a, b) => b.id - a.id) });
const addEvent = (data: Partial<EventRow>) => {
  const row: EventRow = { id: store.events.length + 1, ebosActionId: 0, event: "", fromStatus: null, toStatus: null, kind: null, ref: null, note: null, actor: "", at: new Date(), ...data };
  store.events.push(row);
  return row;
};

type NewAction = Omit<ActionRow, "id" | "status" | "verdict" | "verdictRef" | "verdictAt"> & { events: { create: Partial<EventRow> } };

export const db = {
  ebosAction: {
    findMany: vi.fn(async ({ where }: { where?: Where }) => store.actions.filter((a) => matches(a, where)).map(withEvents)),
    findUnique: vi.fn(async ({ where }: { where: Where }) => {
      const row = store.actions.find((a) => matches(a, where));
      return row ? { ...row } : null;
    }),
    create: vi.fn(async ({ data }: { data: NewAction }) => {
      if (store.actions.some((a) => a.actionId === data.actionId)) throw Object.assign(new Error("Unique constraint"), { code: "P2002" });
      const { events, ...fields } = data;
      const row: ActionRow = { status: "received", verdict: "pending", verdictRef: null, verdictAt: null, ...fields, id: store.actions.length + 1 };
      store.actions.push(row);
      addEvent({ ...events.create, ebosActionId: row.id });
      return row;
    }),
    updateMany: vi.fn(async ({ where, data }: { where: Where; data: Partial<ActionRow> }) => {
      const rows = store.actions.filter((a) => matches(a, where));
      for (const r of rows) Object.assign(r, data);
      return { count: rows.length };
    }),
  },
  ebosActionEvent: {
    create: vi.fn(async ({ data }: { data: Partial<EventRow> }) => addEvent(data)),
    count: vi.fn(async ({ where }: { where: Where }) => store.events.filter((e) => matches(e, where)).length),
  },
  // The team's parts of each mission: how many are still open is what holds a delivery.
  agentTask: {
    findMany: vi.fn(async (): Promise<unknown[]> => []),
    count: vi.fn(async () => store.openParts),
  },
  actionLog: {
    create: vi.fn(async ({ data }: { data: { type: string; payload: Record<string, unknown> } }) => {
      store.logs.push({ ...data, createdAt: new Date() });
      return {};
    }),
    count: vi.fn(async ({ where }: { where: { type: string; createdAt: { gte: Date } } }) => store.logs.filter((l) => l.type === where.type && l.createdAt >= where.createdAt.gte).length),
  },
  siteSetting: {
    findUnique: vi.fn(async ({ where }: { where: { key: string } }) => {
      if (store.failSettings) throw new Error("base indisponible");
      return store.settings.has(where.key) ? { key: where.key, value: store.settings.get(where.key) } : null;
    }),
    findMany: vi.fn(async ({ where }: { where: { key: { startsWith: string } } }) => [...store.settings.keys()].filter((k) => k.startsWith(where.key.startsWith)).map((key) => ({ key }))),
    upsert: vi.fn(async ({ where, create }: { where: { key: string }; create: { value: unknown } }) => {
      if (!store.settings.has(where.key)) store.settings.set(where.key, create.value);
      return {};
    }),
    deleteMany: vi.fn(async ({ where }: { where: { key: string } }) => ({ count: store.settings.delete(where.key) ? 1 : 0 })),
  },
  mcpToken: {
    findUnique: vi.fn(async ({ where }: { where: { hash: string } }): Promise<unknown> => {
      const token = store.tokens.get(where.hash);
      const client = token ? store.clients.get(token.clientId) : undefined;
      return token && client ? { id: 1, kind: "access", clientId: token.clientId, expiresAt: new Date("2099-01-01T00:00:00Z"), usedAt: null, client: { ...client, authorizedAt: new Date(), lastUsedAt: new Date() } } : null;
    }),
    create: vi.fn(async () => ({})),
    createMany: vi.fn(async () => ({})),
    update: vi.fn(async () => ({})),
    deleteMany: vi.fn(async () => ({})),
  },
  mcpClient: {
    findUnique: vi.fn(async ({ where }: { where: { clientId: string } }): Promise<unknown> => ({ clientId: where.clientId, redirectUris: ["https://ebos.example.test/cb"], secretHash: null, authorizedAt: new Date() })),
    update: vi.fn(async () => ({})),
    deleteMany: vi.fn(async ({ where }: { where: { clientId: string } }) => ({ count: store.clients.delete(where.clientId) ? 1 : 0 })),
  },
  $transaction: vi.fn(async (work: unknown): Promise<unknown> => (typeof work === "function" ? (work as (tx: unknown) => Promise<unknown>)(db) : Promise.all(work as Array<Promise<unknown>>))),
};

export function reset() {
  store.actions.length = 0;
  store.events.length = 0;
  store.logs.length = 0;
  store.settings.clear();
  store.clients.clear();
  store.tokens.clear();
  store.failSettings = false;
  store.openParts = 0;
}

type PlanAction = Record<string, unknown> & { action_id: string; kind: string };
const plan = JSON.parse(readFileSync("tests/fixtures/ebos/weekly-plan/plan-2026-w52-fixture.json", "utf8")) as { plan_id: string; brands: Array<{ brand_id: string; actions: PlanAction[] }> };
export const PLAN = plan.plan_id;

/** One product_action of EBOS's synthetic plan, as EBOS sends it. */
export function planAction(brand: string, patch: Record<string, unknown> = {}): PlanAction {
  const action = plan.brands.find((b) => b.brand_id === brand)!.actions.find((a) => a.kind === "product_action")!;
  return { ...structuredClone(action), ...patch } as PlanAction;
}

/** The body EBOS posts: the synthetic plan, approved, one brand. */
export function planBody(brand: string, patch: Record<string, unknown> = {}, actions: unknown[] = [planAction(brand)]): Record<string, unknown> {
  return {
    contract: "weekly-plan.v1",
    plan_id: PLAN,
    approval: { status: "approved", approved_by: "direction", approved_on: "2026-12-17", decision_ref: "decision:2026-12-17#plan-w52" },
    brands: [{ brand_id: brand, actions }],
    ...patch,
  };
}
