import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The three routes EBOS calls (app/api/ebos/v1) and the identity that opens
 * them, alone. Prisma in memory, synthetic plan, no network, no secret.
 */

vi.mock("@/lib/db", async () => ({ prisma: (await import("./helpers/ebos-missions-db")).db }));
vi.mock("next/cache", () => ({ revalidateTag: vi.fn(), revalidatePath: vi.fn(), unstable_cache: (fn: unknown) => fn }));
vi.mock("@/auth", () => ({ auth: vi.fn(async () => ({ user: { email: "coach@example.test" } })) }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw Object.assign(new Error("NEXT_REDIRECT"), { url });
  }),
}));

import { approveMcpAccess } from "@/app/admin/mcp/actions";
import { POST as validation } from "@/app/api/ebos/v1/actions/[actionId]/validation/route";
import { GET as actions } from "@/app/api/ebos/v1/actions/route";
import { POST as plans } from "@/app/api/ebos/v1/plans/route";
import { POST as mcp } from "@/app/api/mcp/route";
import { CALLS_PER_MINUTE } from "@/lib/ebos/missions-route";
import { moveMission } from "@/lib/ebos/missions-server";
import { aggregateKey } from "@/lib/mcp/aggregate-access";
import { toolsFor } from "@/lib/mcp/catalog";
import { missionsKey } from "@/lib/mcp/missions-access";
import { sha256 } from "@/lib/mcp/oauth";
import { exchangeCode, revokeClient } from "@/lib/mcp/oauth-server";

import { PLAN, db, planAction, planBody, reset, store } from "./helpers/ebos-missions-db";
import { schemaProblems } from "./helpers/json-schema";

const schema = JSON.parse(readFileSync("contracts/ebos/strategy/product-action-account.v1.schema.json", "utf8")) as Record<string, unknown>;
const BASE = "http://127.0.0.1:3000/api/ebos/v1";
const CISSP = "act-2026w52-cissp-01";
const IA = "act-2026w52-ia-01";

type Json = Record<string, unknown> & { actions: Array<{ action_id: string; status: string; validation: { verdict: string; decision_ref: string | null }; events: unknown[] }> };
const headers = (token: string | null): Record<string, string> => ({ "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) });
const read = async (res: Response) => ({ status: res.status, headers: res.headers, body: (await res.json()) as Json });

const deposit = async (body: unknown, token: string | null = "t-missions") => read(await plans(new Request(`${BASE}/plans`, { method: "POST", headers: headers(token), body: typeof body === "string" ? body : JSON.stringify(body) })));
const account = async (brand: string, token: string | null = "t-missions", plan = PLAN) => read(await actions(new Request(`${BASE}/actions?plan_id=${plan}&brand_id=${brand}`, { headers: headers(token) })));
const judge = async (id: string, body: unknown, token: string | null = "t-missions") =>
  read(await validation(new Request(`${BASE}/actions/${id}/validation`, { method: "POST", headers: headers(token), body: JSON.stringify(body) }), { params: Promise.resolve({ actionId: id }) }));
const verdict = (brand: string, value = "validated") => ({ brand_id: brand, verdict: value, decision_ref: "decision:2026-12-28#verdict" });

function client(id: string, token: string, opts: { readOnly?: boolean; missions?: boolean; aggregate?: boolean } = {}) {
  store.clients.set(id, { name: `Client ${id}`, readOnly: opts.readOnly ?? true });
  store.tokens.set(sha256(token), { clientId: id });
  if (opts.missions) store.settings.set(missionsKey(id), {});
  if (opts.aggregate) store.settings.set(aggregateKey(id), {});
}

beforeEach(() => {
  reset();
  vi.clearAllMocks();
  vi.stubEnv("VERCEL_ENV", "preview");
  client("mcp_missions", "t-missions", { missions: true });
  client("mcp_aggregate", "t-aggregate", { aggregate: true });
  client("mcp_read", "t-read");
  client("mcp_full", "t-full", { readOnly: false });
});
afterEach(() => vi.unstubAllEnvs());

describe("POST /plans", () => {
  it("imports once, then says it already knows: the first version stays, nothing is written twice", async () => {
    expect(await deposit(planBody("cissp"))).toMatchObject({ status: 200, body: { accepted: [CISSP], already_known: [], rejected: [] } });
    const again = await deposit(planBody("cissp", {}, [planAction("cissp", { title: "Autre titre" })]));
    expect(again).toMatchObject({ status: 200, body: { accepted: [], already_known: [CISSP], rejected: [] } });
    expect(store.actions).toHaveLength(1);
    expect(store.events.map((e) => e.event)).toEqual(["received"]);
    expect(store.actions[0]!.title).toBe(planAction("cissp").title);
    expect(store.actions[0]).toMatchObject({ approvalRef: "decision:2026-12-17#plan-w52", status: "received", verdict: "pending" });
  });

  it("answers the same when two deposits cross", async () => {
    await deposit(planBody("cissp"));
    db.ebosAction.findMany.mockResolvedValueOnce([]);
    expect((await deposit(planBody("cissp"))).body).toEqual({ accepted: [], already_known: [CISSP], rejected: [] });
  });

  it("refuses a plan that is not approved, and stores nothing", async () => {
    const out = await deposit(planBody("cissp", { approval: { status: "not_approved", approved_by: null, approved_on: null, decision_ref: null } }));
    expect(out).toMatchObject({ status: 422, body: { error: "plan_not_approved" } });
    expect(store.actions).toHaveLength(0);
  });

  it("refuses a brand that is not of this product, a body that is not JSON, one that is too large", async () => {
    expect((await deposit(planBody("examboot"))).status).toBe(422);
    expect((await deposit("{")).status).toBe(422);
    expect((await deposit(`${JSON.stringify(planBody("cissp"))}${" ".repeat(70_000)}`)).status).toBe(422);
    expect(store.actions).toHaveLength(0);
  });

  it("names every action sent exactly once, the refused ones with a reason", async () => {
    const sent = [planAction("cissp"), planAction("ia"), planAction("cissp", { action_id: "act-2026w52-cissp-02", brief: "Voir https://example.com" })];
    const { body } = await deposit(planBody("cissp", {}, sent));
    expect(body).toEqual({ accepted: [CISSP], already_known: [], rejected: [{ action_id: IA, reason: "other_brand" }, { action_id: "act-2026w52-cissp-02", reason: "forbidden_content" }] });
  });

  it("refuses a synthetic plan in production", async () => {
    vi.stubEnv("VERCEL_ENV", "production");
    expect(await deposit(planBody("cissp"))).toMatchObject({ status: 422, body: { error: "fixture_in_production" } });
  });
});

describe("GET /actions", () => {
  it("gives one brand's missions, conforming to product-action-account.v1", async () => {
    await deposit(planBody("cissp"));
    await deposit(planBody("ia"));
    for (const [brand, id] of [["cissp", CISSP], ["ia", IA]] as const) {
      const out = await account(brand);
      expect(out.status).toBe(200);
      expect(schemaProblems(schema, out.body)).toEqual([]);
      expect(out.body.brand_id).toBe(brand);
      expect(out.body.actions.map((a) => a.action_id)).toEqual([id]);
    }
    expect((await account("cissp", "t-missions", "plan-2026-w51-live")).body.actions).toEqual([]);
  });

  it("asks for a valid plan and a brand of this product", async () => {
    expect((await account("cissp", "t-missions", "w52")).status).toBe(422);
    expect((await account("ctffactory")).status).toBe(422);
    expect((await account("")).status).toBe(422);
  });

  it("follows Ben's moves, without saying who made them", async () => {
    await deposit(planBody("cissp"));
    expect(await moveMission({ id: 1, to: "blocked", note: "Budget à décider" })).toMatchObject({ ok: true });
    const { body } = await account("cissp");
    expect(schemaProblems(schema, body)).toEqual([]);
    expect(body.actions[0]).toMatchObject({ status: "blocked", blocked_reason: "Budget à décider", plan_approved: true });
    expect(JSON.stringify(body)).not.toMatch(/"ben"|actor/);
  });
});

describe("POST /actions/{id}/validation", () => {
  it("refuses a verdict before the delivery", async () => {
    await deposit(planBody("cissp"));
    expect(await judge(CISSP, verdict("cissp"))).toMatchObject({ status: 409, body: { error: "not_delivered" } });
    expect(store.actions[0]!.verdict).toBe("pending");
  });

  it("records it on a delivered mission, closes nothing, and replays to the same answer", async () => {
    await deposit(planBody("cissp"));
    await moveMission({ id: 1, to: "delivered", ref: "marketing_post:12" });
    const first = await judge(CISSP, verdict("cissp"));
    expect(first.status).toBe(200);
    expect(schemaProblems(schema, first.body)).toEqual([]);
    expect(first.body.actions).toHaveLength(1);
    expect(first.body.actions[0]).toMatchObject({ action_id: CISSP, status: "delivered", validation: { verdict: "validated", decision_ref: "decision:2026-12-28#verdict" } });
    const events = store.events.length;
    const again = await judge(CISSP, verdict("cissp"));
    expect(again.status).toBe(200);
    expect(again.body.actions).toEqual(first.body.actions);
    expect(store.events).toHaveLength(events);
  });

  it("lets a refused delivery be taken up again; the new one waits for a new verdict", async () => {
    await deposit(planBody("cissp"));
    await moveMission({ id: 1, to: "delivered", note: "Première version" });
    expect((await judge(CISSP, verdict("cissp", "rejected"))).body.actions[0]).toMatchObject({ status: "delivered", validation: { verdict: "rejected" } });
    expect(await moveMission({ id: 1, to: "started" })).toMatchObject({ ok: true });
    await moveMission({ id: 1, to: "delivered", note: "Seconde version" });
    expect((await account("cissp")).body.actions[0]!.validation).toEqual({ verdict: "pending", decision_ref: null, at: null });
    expect((await judge(CISSP, verdict("cissp"))).body.actions[0]!.validation.verdict).toBe("validated");
    // Validated by EBOS: Ben closes it, or leaves it; it is not reopened.
    expect(await moveMission({ id: 1, to: "started" })).toMatchObject({ ok: false });
  });

  it("does not know a mission of the other brand, nor an unknown one", async () => {
    await deposit(planBody("cissp"));
    await moveMission({ id: 1, to: "delivered", note: "Fait" });
    expect(await judge(CISSP, verdict("ia"))).toMatchObject({ status: 404, body: { error: "unknown_action" } });
    expect((await judge("act-2026w52-cissp-09", verdict("cissp"))).status).toBe(404);
    expect((await judge("autre", verdict("cissp"))).status).toBe(404);
    expect(store.actions[0]!.verdict).toBe("pending");
  });

  it("refuses a verdict it does not know", async () => {
    await deposit(planBody("cissp"));
    for (const body of [verdict("cissp", "pending"), verdict("examboot"), { brand_id: "cissp", verdict: "validated" }, { ...verdict("cissp"), comment: "bravo" }]) expect((await judge(CISSP, body)).status).toBe(422);
  });
});

describe("who opens these routes", () => {
  const all = (token: string | null) => Promise.all([deposit(planBody("cissp"), token), account("cissp", token), judge(CISSP, verdict("cissp"), token)]);

  it("no token, or an unknown one: 401", async () => {
    for (const token of [null, "unknown"]) for (const out of await all(token)) expect(out.status).toBe(401);
  });

  it("the aggregate identity, a read-only client and a full client: 403, nothing stored", async () => {
    for (const token of ["t-aggregate", "t-read", "t-full"]) for (const out of await all(token)) expect(out, token).toMatchObject({ status: 403, body: { error: "insufficient_scope" } });
    expect(store.actions).toHaveLength(0);
  });

  it("an identity listed both ways opens nothing here: the two never add up", async () => {
    client("mcp_both", "t-both", { missions: true, aggregate: true });
    for (const out of await all("t-both")) expect(out.status).toBe(403);
  });

  it("the missions identity opens no MCP tool", async () => {
    const res = await mcp(new Request("http://127.0.0.1:3000/api/mcp", { method: "POST", headers: headers("t-missions"), body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }) }));
    expect(res.status).toBe(403);
    expect(toolsFor({ readOnly: false, aggregate: false, missions: true })).toEqual([]);
    expect(toolsFor({ readOnly: true, aggregate: true, missions: true })).toEqual([]);
  });

  it("an identity that cannot be established is refused, not guessed", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    store.failSettings = true;
    for (const out of await all("t-missions")) {
      expect(out.status).toBe(503);
      expect(out.headers.get("retry-after")).toBe("30");
    }
    error.mockRestore();
  });

  it("limits the calls of a minute", async () => {
    for (let i = 0; i < CALLS_PER_MINUTE; i++) store.logs.push({ type: "ebos_missions_call", payload: {}, createdAt: new Date() });
    const out = await deposit(planBody("cissp"));
    expect(out).toMatchObject({ status: 429, body: { error: "rate_limited" } });
    expect(out.headers.get("retry-after")).toBe("60");
    expect(store.actions).toHaveLength(0);
  });

  it("keeps each call in the journal, without a text of the plan", async () => {
    await deposit(planBody("cissp"));
    await account("cissp");
    expect(store.logs.filter((l) => l.type === "ebos_missions_call").map((l) => l.payload)).toEqual([
      expect.objectContaining({ route: "plans", status: 200, brand: "cissp", accepted: 1, clientId: "mcp_missions" }),
      expect.objectContaining({ route: "actions", status: 200, brand: "cissp", actions: 1 }),
    ]);
    const action = planAction("cissp");
    for (const text of [action.title, action.brief, action.deliverable]) expect(JSON.stringify(store.logs)).not.toContain(String(text));
  });

  it("a database error says nothing of the plan, not even in the server log", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    db.ebosAction.create.mockRejectedValueOnce(new Error("Invalid value: Texte du plan"));
    const out = await deposit(planBody("cissp"));
    expect(out.status).toBe(503);
    expect(JSON.stringify([out.body, error.mock.calls])).not.toContain("Texte du plan");
    error.mockRestore();
  });
});

describe("how the owner grants it", () => {
  const consent = async (access: string) => {
    const form = new FormData();
    for (const [k, v] of Object.entries({ response_type: "code", client_id: "mcp_new", redirect_uri: "https://ebos.example.test/cb", code_challenge: "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM", code_challenge_method: "S256", state: "s", access })) form.set(k, v);
    await approveMcpAccess(form).catch((e: { url?: string }) => {
      if (!e.url) throw e;
    });
  };

  it("« Missions EBOS seulement » lists the client before its code exists, never in « lecture et actions »", async () => {
    let listedFirst = false;
    db.$transaction.mockImplementationOnce(async () => {
      listedFirst = store.settings.has(missionsKey("mcp_new"));
      return [];
    });
    await consent("missions");
    expect(listedFirst).toBe(true);
    expect(db.mcpClient.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ readOnly: true }) }));
    expect(store.settings.has(missionsKey("mcp_new"))).toBe(true);
    expect(store.settings.has(aggregateKey("mcp_new"))).toBe(false);
  });

  it("another consent takes it away", async () => {
    for (const access of ["read", "full", "aggregate"]) {
      store.settings.set(missionsKey("mcp_new"), {});
      await consent(access);
      expect(store.settings.has(missionsKey("mcp_new")), access).toBe(false);
    }
  });

  it("the token's scope says ebos_missions", async () => {
    const verifier = "dBjftJeZ4CVP-mJ92K1kGq9VYgkNPWHEX6oVw3fLKUq";
    const codeChallenge = createHash("sha256").update(verifier).digest("base64url");
    for (const [clientId, scope] of [["mcp_missions", "ebos_missions"], ["mcp_aggregate", "aggregate"], ["mcp_read", "admin"]] as const) {
      db.mcpToken.findUnique.mockResolvedValueOnce({ id: 1, kind: "code", clientId, usedAt: null, expiresAt: new Date("2099-01-01T00:00:00Z"), codeChallenge, redirectUri: "https://ebos.example.test/cb" });
      expect(await exchangeCode({ code: "c", verifier })).toMatchObject({ scope });
    }
  });

  it("disconnecting the application removes the right", async () => {
    await revokeClient("mcp_missions");
    expect(store.settings.has(missionsKey("mcp_missions"))).toBe(false);
    expect((await account("cissp")).status).toBe(401);
  });
});
