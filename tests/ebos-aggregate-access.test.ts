import { createHash } from "node:crypto";

import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * EBOS 2D (#188): who sees what at /api/mcp. An identity authorized
 * « Agrégats seulement » sees the five ebos_* tools and nothing else; any
 * other tool, mutation or individual record is refused; the scope says so;
 * a lookup that fails refuses the call; revoking one client leaves the
 * others as they were. Prisma is held in memory; no network, no secret.
 */

const store = vi.hoisted(() => ({
  settings: new Map<string, unknown>(),
  failSettings: false,
  clients: new Map<string, { name: string; readOnly: boolean; authorizedAt: Date | null }>(),
  tokens: new Map<string, { kind: string; clientId: string; expiresAt: Date }>(),
}));
const db = vi.hoisted(() => {
  const later = new Date("2099-01-01T00:00:00Z");
  return {
    later,
    siteSetting: {
      findUnique: vi.fn(async ({ where }: { where: { key: string } }) => {
        if (store.failSettings) throw new Error("base indisponible");
        return store.settings.has(where.key) ? { key: where.key, value: store.settings.get(where.key), updatedAt: new Date() } : null;
      }),
      findMany: vi.fn(async ({ where }: { where: { key: { startsWith: string } } }) => [...store.settings.keys()].filter((k) => k.startsWith(where.key.startsWith)).map((key) => ({ key }))),
      upsert: vi.fn(async ({ where, create }: { where: { key: string }; create: { value: unknown } }) => {
        if (!store.settings.has(where.key)) store.settings.set(where.key, create.value);
        return {};
      }),
      deleteMany: vi.fn(async ({ where }: { where: { key: string } }) => ({ count: store.settings.delete(where.key) ? 1 : 0 })),
    },
    mcpToken: {
      findUnique: vi.fn(async ({ where }: { where: { hash: string } }) => {
        const t = store.tokens.get(where.hash);
        if (!t) return null;
        const c = store.clients.get(t.clientId);
        return c ? { ...t, client: { ...c, lastUsedAt: new Date() } } : null;
      }),
      createMany: vi.fn(async () => ({})),
      create: vi.fn(async () => ({})),
      update: vi.fn(async () => ({})),
      deleteMany: vi.fn(async () => ({})),
    },
    mcpClient: {
      update: vi.fn(async () => ({})),
      findUnique: vi.fn(async ({ where }: { where: { clientId: string } }) => (store.clients.has(where.clientId) ? { secretHash: null, authorizedAt: new Date() } : null)),
      deleteMany: vi.fn(async ({ where }: { where: { clientId: string } }) => {
        store.clients.delete(where.clientId);
        for (const [h, t] of store.tokens) if (t.clientId === where.clientId) store.tokens.delete(h);
        return { count: 1 };
      }),
    },
    actionLog: { create: vi.fn(async () => ({})), findMany: vi.fn(async () => [] as unknown[]) },
    registration: { findMany: vi.fn(async () => [] as unknown[]) },
    serviceOrder: { findMany: vi.fn(async () => [] as unknown[]) },
    enterpriseRequest: { findMany: vi.fn(async () => [] as unknown[]) },
    lead: { findMany: vi.fn(async () => [] as unknown[]), findUnique: vi.fn(async () => null) },
    pilotRun: { findMany: vi.fn(async () => [] as unknown[]) },
    mcpRequest: { findMany: vi.fn(async () => [] as unknown[]) },
    adCampaign: { findMany: vi.fn(async () => [] as unknown[]) },
    weeklyCycle: { findUnique: vi.fn(async () => null) },
  };
});
vi.mock("@/lib/db", () => ({ prisma: db }));
vi.mock("next/cache", () => ({ revalidateTag: vi.fn(), revalidatePath: vi.fn(), unstable_cache: (fn: unknown) => fn }));
// Cohorts: the admin's own loaders, returning names and sources that must not come out.
vi.mock("@/lib/cohorts-admin", () => ({
  listCohortsWithGauge: vi.fn(async () => [{ id: 7, program: "cissp", name: "Promo de Jean Dupont", status: "open", startsAt: new Date("2099-02-01T08:00:00Z"), endsAt: new Date("2099-02-20T17:00:00Z"), capacity: 10, gauge: { confirmed: 3, held: 1, preEngaged: 2, remaining: 6 } }]),
}));
vi.mock("@/lib/pilotage-server", () => ({
  loadPilotCohorts: vi.fn(async () => [{ id: 7, name: "Promo de Jean Dupont", pilot: { goal: 10, expected: 4, state: "late", weeklyPace: 1, paid: 3 }, pendingRecent: 1, held: 1, sources: [{ source: "awa@x.test", count: 1 }] }]),
}));
const auth = vi.hoisted(() => ({ auth: vi.fn(async () => ({ user: { email: "coach@example.test" } })) }));
vi.mock("@/auth", () => auth);
const nav = vi.hoisted(() => ({ redirect: vi.fn((url: string) => { throw Object.assign(new Error("NEXT_REDIRECT"), { url }); }) }));
vi.mock("next/navigation", () => nav);

import { POST } from "@/app/api/mcp/route";
import { approveMcpAccess } from "@/app/admin/mcp/actions";
import { ALL_TOOLS, READ_TOOLS, toolsFor } from "@/lib/mcp/catalog";
import { aggregateKey } from "@/lib/mcp/aggregate-access";
import { sha256 } from "@/lib/mcp/oauth";
import { exchangeCode, revokeClient } from "@/lib/mcp/oauth-server";
import { AGGREGATE_TOOLS } from "@/lib/mcp/tools-aggregate";

const EBOS = ["ebos_cohorts", "ebos_costs", "ebos_leads", "ebos_operations", "ebos_revenue"];

function client(id: string, opts: { readOnly: boolean; aggregate?: boolean; token: string }) {
  store.clients.set(id, { name: `Client ${id}`, readOnly: opts.readOnly, authorizedAt: new Date() });
  store.tokens.set(sha256(opts.token), { kind: "access", clientId: id, expiresAt: db.later });
  if (opts.aggregate) store.settings.set(aggregateKey(id), { since: "2026-12-14T00:00:00.000Z" });
}

async function rpc(token: string, method: string, params?: object) {
  const res = await POST(new Request("http://127.0.0.1:3000/api/mcp", { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, ...(params ? { params } : {}) }) }));
  return { status: res.status, body: (await res.json()) as { result?: { tools?: Array<{ name: string; annotations: { readOnlyHint: boolean } }>; content?: Array<{ text: string }>; isError?: boolean }; error?: { code: number; message: string } } };
}
const call = (token: string, name: string, args: object = {}) => rpc(token, "tools/call", { name, arguments: args });

beforeEach(() => {
  store.settings.clear();
  store.clients.clear();
  store.tokens.clear();
  store.failSettings = false;
  vi.clearAllMocks();
  client("mcp_ebos", { readOnly: true, aggregate: true, token: "t-ebos" });
  client("mcp_read", { readOnly: true, token: "t-read" });
  client("mcp_full", { readOnly: false, token: "t-full" });
});

describe("aggregate identity at /api/mcp (EBOS 2D)", () => {
  it("lists the five ebos_* tools only, all read-only", async () => {
    const { body } = await rpc("t-ebos", "tools/list");
    expect(body.result!.tools!.map((t) => t.name).sort()).toEqual(EBOS);
    expect(body.result!.tools!.every((t) => t.annotations.readOnlyHint)).toBe(true);
    // Each publishes its strict output schema (MCP 2025-06-18).
    for (const t of body.result!.tools! as Array<{ name: string; outputSchema?: { type: string; additionalProperties: boolean } }>) expect(t.outputSchema, t.name).toMatchObject({ type: "object", additionalProperties: false });
    expect(AGGREGATE_TOOLS.every((t) => t.level === "read")).toBe(true);
  });

  it("refuses every other tool: individual records, mutations, requests, external probes", async () => {
    for (const name of ["search_leads", "get_lead", "payments_overview", "pilot_runs", "weekly_cycle", "company_requests", "upcoming_calls", "health_check", "free_slots", "seo_audit", "add_lead_note", "schedule_post", "request_email", "request_payment_confirmation", "edit_pending_email", "blog_publish"]) {
      const { status, body } = await call("t-ebos", name, {});
      expect(status, name).toBe(200);
      expect(body.error, name).toMatchObject({ code: -32602, message: `Outil inconnu : ${name}` });
    }
    // Nothing ran: no record was read for those calls.
    expect(db.lead.findUnique).not.toHaveBeenCalled();
  });

  it("answers aggregates without selecting a name, an e-mail or a free text", async () => {
    const out = await call("t-ebos", "ebos_revenue", { days: 30 });
    expect(out.body.result!.isError).toBeUndefined();
    expect(JSON.parse(out.body.result!.content![0]!.text)).toMatchObject({ contract: "cisspbootcamp.aggregate.v1", tool: "ebos_revenue", currency: "USD", unit: "cents" });
    // The same object, structured, as ExamBoot's aggregates.
    expect((out.body.result as { structuredContent?: unknown }).structuredContent).toEqual(JSON.parse(out.body.result!.content![0]!.text));
    for (const name of ["ebos_leads", "ebos_operations", "ebos_costs"]) expect((await call("t-ebos", name, {})).body.result!.isError, name).toBeUndefined();
    const cohorts = JSON.parse((await call("t-ebos", "ebos_cohorts")).body.result!.content![0]!.text);
    expect(cohorts.cohorts).toEqual([expect.objectContaining({ cohortId: 7, program: "cissp", paid: 3, pilotState: "late" })]);
    expect(JSON.stringify(cohorts)).not.toMatch(/Jean|Dupont|awa@/);
    const selects = [...db.registration.findMany.mock.calls, ...db.serviceOrder.findMany.mock.calls, ...db.lead.findMany.mock.calls, ...db.pilotRun.findMany.mock.calls, ...db.mcpRequest.findMany.mock.calls, ...db.enterpriseRequest.findMany.mock.calls].map((c) => JSON.stringify((c as unknown as [{ select: unknown }])[0].select));
    for (const s of selects) expect(s).not.toMatch(/firstName|lastName|"email"|phone|whatsapp|organization|contactName|"report"|"error"|"summary"|"payload"|"reference"/);
    // Test addresses and the administrator are filtered in the query, never returned.
    expect(JSON.stringify(db.lead.findMany.mock.calls[0])).toContain("@example.com");
  });

  it("keeps the other clients as they were: read-only reads, full client acts, neither sees ebos_*", async () => {
    const read = (await rpc("t-read", "tools/list")).body.result!.tools!.map((t) => t.name);
    expect(read.sort()).toEqual(READ_TOOLS.map((t) => t.name).sort());
    expect(read.some((n) => n.startsWith("ebos_"))).toBe(false);
    const full = (await rpc("t-full", "tools/list")).body.result!.tools!.map((t) => t.name);
    expect(full).toHaveLength(ALL_TOOLS.length);
    expect((await call("t-read", "ebos_revenue")).body.error).toMatchObject({ code: -32602 });
    // The other tools keep their envelope: text only, no outputSchema.
    expect((await rpc("t-read", "tools/list")).body.result!.tools!.some((t) => "outputSchema" in t)).toBe(false);
    expect(toolsFor({ readOnly: false, aggregate: true })).toBe(AGGREGATE_TOOLS);
  });

  it("refuses the call when the identity cannot be established, instead of guessing an ordinary client", async () => {
    store.failSettings = true;
    for (const token of ["t-ebos", "t-read"]) {
      const { status, body } = await rpc(token, "tools/list");
      expect(status).toBe(503);
      expect(body.error).toMatchObject({ code: -32603 });
    }
    // An unknown token stays a plain 401: no client, nothing to decide.
    expect((await rpc("unknown", "tools/list")).status).toBe(401);
  });

  it("revocation cuts that client only: tokens and listing gone, the others untouched", async () => {
    client("mcp_ebos2", { readOnly: true, aggregate: true, token: "t-ebos2" });
    await revokeClient("mcp_ebos");
    expect((await rpc("t-ebos", "tools/list")).status).toBe(401);
    expect(store.settings.has(aggregateKey("mcp_ebos"))).toBe(false);
    expect(store.settings.has(aggregateKey("mcp_ebos2"))).toBe(true);
    expect((await rpc("t-ebos2", "tools/list")).body.result!.tools!.map((t) => t.name).sort()).toEqual(EBOS);
    expect((await rpc("t-full", "tools/list")).body.result!.tools).toHaveLength(ALL_TOOLS.length);
  });

  it("the token's scope says « aggregate » for an aggregate identity, « admin » otherwise", async () => {
    const verifier = "dBjftJeZ4CVP-mJ92K1kGq9VYgkNPWHEX6oVw3fLKUq";
    const challenge = createHash("sha256").update(verifier).digest("base64url");
    const code = (clientId: string) => ({ id: 1, kind: "code", clientId, usedAt: null, expiresAt: db.later, codeChallenge: challenge, redirectUri: "https://claude.ai/cb" });
    db.mcpToken.findUnique.mockResolvedValueOnce(code("mcp_ebos") as never);
    expect(await exchangeCode({ code: "c", verifier })).toMatchObject({ scope: "aggregate" });
    db.mcpToken.findUnique.mockResolvedValueOnce(code("mcp_read") as never);
    expect(await exchangeCode({ code: "c", verifier })).toMatchObject({ scope: "admin" });
  });
});

describe("consent « Agrégats seulement »", () => {
  const form = (access: string, clientId = "mcp_new") => {
    const f = new FormData();
    for (const [k, v] of Object.entries({ response_type: "code", client_id: clientId, redirect_uri: "https://claude.ai/cb", code_challenge: "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM", code_challenge_method: "S256", state: "s", access })) f.set(k, v);
    return f;
  };
  beforeEach(() => {
    db.mcpClient.findUnique.mockImplementation((async ({ where }: { where: { clientId: string } }) => ({ clientId: where.clientId, redirectUris: ["https://claude.ai/cb"], secretHash: null, authorizedAt: new Date() })) as never);
  });
  const approve = async (access: string, clientId?: string) => {
    const order: string[] = [];
    db.siteSetting.upsert.mockImplementationOnce((async ({ where }: { where: { key: string } }) => { order.push("listed"); store.settings.set(where.key, {}); return {}; }) as never);
    (db as unknown as { $transaction: unknown }).$transaction = vi.fn(async () => { order.push("code"); return []; });
    await approveMcpAccess(form(access, clientId)).catch((e: { url?: string }) => { if (!e.url) throw e; });
    return order;
  };

  it("lists the client before its code exists, so a failure never leaves it wider", async () => {
    expect(await approve("aggregate")).toEqual(["listed", "code"]);
    expect(store.settings.has(aggregateKey("mcp_new"))).toBe(true);
  });

  it("a later « Lecture seule » consent unlists it, only once its new code exists", async () => {
    store.settings.set(aggregateKey("mcp_new"), {});
    await approve("read");
    expect(store.settings.has(aggregateKey("mcp_new"))).toBe(false);
    expect(store.settings.has(aggregateKey("mcp_ebos"))).toBe(true);
  });
});
