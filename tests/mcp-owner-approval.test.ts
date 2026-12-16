import { beforeEach, describe, expect, it, vi } from "vitest";

import { sha256 } from "@/lib/mcp/oauth";

/**
 * « Avec mon oui » after the security review of #198: the agent presents
 * requests, Ben approves on his authenticated page. The validation is bound
 * to ids, versions and fingerprints; it serves once; it can be refused,
 * revoked, stopped; no code ever goes through an agent.
 */
type Ch = { ref: string; clientId: string; clientName: string; items: unknown; digest: string; status: string; expiresAt: Date; decidedAt: Date | null; results: unknown; createdAt: Date };
const mem = vi.hoisted(() => ({
  settings: new Map<string, unknown>(),
  challenges: new Map<string, Ch>(),
  requests: new Map<number, { id: number; kind: string; status: string; expiresAt: Date; revisions: number; summary: string; payload: unknown; humanReviewRequired: boolean }>(),
  logs: [] as Array<{ type: string; payload: unknown }>,
  stopped: false,
  aggregate: false,
  client: { authorizedAt: new Date("2026-12-01"), readOnly: false } as { authorizedAt: Date | null; readOnly: boolean } | null,
}));

const matches = (c: Ch, where: Record<string, unknown>) =>
  Object.entries(where).every(([k, v]) => (k === "expiresAt" ? c.expiresAt > (v as { gt: Date }).gt : (c as unknown as Record<string, unknown>)[k] === v));

vi.mock("@/lib/db", () => ({
  prisma: {
    siteSetting: {
      findUnique: vi.fn(async ({ where }: { where: { key: string } }) => (mem.settings.has(where.key) ? { key: where.key, value: mem.settings.get(where.key) } : null)),
      upsert: vi.fn(async ({ where, create }: { where: { key: string }; create: { value: unknown } }) => void mem.settings.set(where.key, create.value)),
      deleteMany: vi.fn(async ({ where }: { where: { key: string } }) => ({ count: mem.settings.delete(where.key) ? 1 : 0 })),
    },
    mcpClient: { findUnique: vi.fn(async () => mem.client) },
    mcpRequest: { findMany: vi.fn(async ({ where }: { where: { id: { in: number[] } } }) => where.id.in.flatMap((id) => (mem.requests.has(id) ? [structuredClone(mem.requests.get(id)!)] : []))) },
    mcpApprovalChallenge: {
      create: vi.fn(async ({ data }: { data: Omit<Ch, "status" | "decidedAt" | "results" | "createdAt"> }) => void mem.challenges.set(data.ref, { ...data, status: "open", decidedAt: null, results: null, createdAt: new Date() })),
      findUnique: vi.fn(async ({ where }: { where: { ref: string } }) => (mem.challenges.has(where.ref) ? structuredClone(mem.challenges.get(where.ref)!) : null)),
      // As the database does it: the row changes only if it still matches.
      updateMany: vi.fn(async ({ where, data }: { where: Record<string, unknown>; data: Partial<Ch> }) => {
        let count = 0;
        for (const c of mem.challenges.values()) {
          if (!matches(c, where)) continue;
          Object.assign(c, data);
          count++;
        }
        return { count };
      }),
      update: vi.fn(async ({ where, data }: { where: { ref: string }; data: Partial<Ch> }) => void Object.assign(mem.challenges.get(where.ref)!, data)),
    },
    actionLog: { create: vi.fn(async ({ data }: { data: { type: string; payload: unknown } }) => void mem.logs.push(data)) },
  },
}));
vi.mock("@/lib/guardrails-server", () => ({ loadGuardrails: vi.fn(async () => ({ stopped: mem.stopped })) }));
vi.mock("@/lib/mcp/aggregate-access", () => ({ isAggregateClient: vi.fn(async () => mem.aggregate) }));
vi.mock("@/lib/mcp/delegation-server", () => ({ loadDelegation: vi.fn(async () => ({ levels: {}, dailyCap: 5 })), autoDecidedToday: vi.fn(async () => 0), requestCeiling: vi.fn(async () => undefined) }));
vi.mock("@/lib/mcp/delegation", () => ({ decider: (_k: string, _d: unknown, s: { approval?: string }) => ({ level: s.approval === "on" ? "ben_chat" : "ben", reason: null }) }));
const decideRequest = vi.hoisted(() => vi.fn(async (id: number) => (id === 13 ? { ok: false, error: "L'envoi a échoué." } : { ok: true, message: `Demande ${id} faite.` })));
vi.mock("@/lib/mcp/requests", () => ({ decideRequest, KIND_LABEL: { email: "E-mail" } }));

import { disableOwnerApproval, enableOwnerApproval, receiptFor, revokeOpenChallenges } from "@/lib/mcp/approval";
import { APPROVE_TOOLS, challengeOutcome, decideChallenge, openChallenge } from "@/lib/mcp/approve";

const now = new Date("2026-12-17T10:00:00Z");
const ctx = { clientId: "claude-ai", clientName: "Claude", now };
const req = (id: number, over: Partial<{ revisions: number; summary: string; status: string; humanReviewRequired: boolean }> = {}) => ({ id, kind: "email", status: "pending", expiresAt: new Date("2026-12-20"), revisions: 1, summary: `Relance n°${id}\nÀ Awa`, payload: {}, humanReviewRequired: false, ...over });
const asked = (id: number) => ({ id, revisions: mem.requests.get(id)!.revisions, summarySha: sha256(mem.requests.get(id)!.summary) });

beforeEach(async () => {
  mem.settings.clear();
  mem.challenges.clear();
  mem.requests.clear();
  mem.logs.length = 0;
  mem.stopped = false;
  mem.aggregate = false;
  mem.client = { authorizedAt: new Date("2026-12-01"), readOnly: false };
  decideRequest.mockClear();
  for (const id of [12, 13, 14]) mem.requests.set(id, req(id));
  await enableOwnerApproval(now);
});

describe("presenting requests to Ben", () => {
  it("is off until Ben switches it on, and closed to read-only and aggregate identities and during the emergency stop", async () => {
    await disableOwnerApproval(now);
    await expect(openChallenge({ requests: [asked(12)] }, ctx)).rejects.toThrow("pas activée");
    await enableOwnerApproval(now);
    mem.client = { authorizedAt: new Date(), readOnly: true };
    await expect(openChallenge({ requests: [asked(12)] }, ctx)).rejects.toThrow("non autorisé");
    mem.client = { authorizedAt: new Date(), readOnly: false };
    mem.aggregate = true;
    await expect(openChallenge({ requests: [asked(12)] }, ctx)).rejects.toThrow("agrégats");
    mem.aggregate = false;
    mem.stopped = true;
    await expect(openChallenge({ requests: [asked(12)] }, ctx)).rejects.toThrow("Arrêt général");
    expect(mem.challenges.size).toBe(0);
  });

  it("binds the validation to each request's id, version and fingerprint; a stale or supervised one opens nothing", async () => {
    await expect(openChallenge({ requests: [{ ...asked(12), revisions: 0 }] }, ctx)).rejects.toThrow("modifiée");
    await expect(openChallenge({ requests: [{ ...asked(12), summarySha: "0".repeat(64) }] }, ctx)).rejects.toThrow("modifiée");
    mem.requests.set(14, req(14, { humanReviewRequired: true }));
    await expect(openChallenge({ requests: [asked(12), asked(14)] }, ctx)).rejects.toThrow("superviseur");
    expect(mem.challenges.size).toBe(0);
    const out = await openChallenge({ requests: [asked(12), asked(13)] }, ctx);
    expect(out.lien).toMatch(/\/admin\/mcp\/validation\/[A-Za-z0-9_-]{24}$/);
    expect(out.suite).toContain("Ne demandez jamais de code");
    const ch = mem.challenges.get(out.validation)!;
    expect(ch.items).toEqual([{ id: 12, kind: "email", revisions: 1, summarySha: sha256("Relance n°12\nÀ Awa") }, { id: 13, kind: "email", revisions: 1, summarySha: sha256("Relance n°13\nÀ Awa") }]);
    expect(ch.digest).toMatch(/^[0-9a-f]{64}$/);
  });

  it("no tool takes a code, and nothing journaled carries one", async () => {
    for (const t of APPROVE_TOOLS) expect(Object.keys((t.input as unknown as { shape: Record<string, unknown> }).shape)).not.toContain("code");
    const out = await openChallenge({ requests: [asked(12)] }, ctx);
    await decideChallenge(out.validation, true, mem.challenges.get(out.validation)!.digest, now);
    expect(JSON.stringify(mem.logs)).not.toMatch(/"code"|\b\d{6}\b/);
  });
});

describe("Ben's decision on his page", () => {
  it("runs exactly what was presented, through decideRequest bound to version and text, once", async () => {
    const out = await openChallenge({ requests: [asked(12)] }, ctx);
    const digest = mem.challenges.get(out.validation)!.digest;
    expect(await decideChallenge(out.validation, true, "f".repeat(64), now)).toMatchObject({ ok: false, error: expect.stringContaining("rechargez") });
    expect(decideRequest).not.toHaveBeenCalled();
    expect(await decideChallenge(out.validation, true, digest, now)).toMatchObject({ ok: true });
    expect(decideRequest).toHaveBeenCalledWith(12, true, now, "ben_chat", 1, { via: "owner", clientId: "claude-ai", summarySha: sha256("Relance n°12\nÀ Awa"), summary: "Relance n°12\nÀ Awa" });
    expect(await decideChallenge(out.validation, true, digest, now)).toMatchObject({ ok: false, error: "Déjà validée." });
    expect(decideRequest).toHaveBeenCalledTimes(1);
  });

  it("three clicks at once (two tabs, a replay): the batch runs once", async () => {
    const out = await openChallenge({ requests: [asked(12), asked(14)] }, ctx);
    const digest = mem.challenges.get(out.validation)!.digest;
    const results = await Promise.all([1, 2, 3].map(() => decideChallenge(out.validation, true, digest, now)));
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(decideRequest).toHaveBeenCalledTimes(2);
  });

  it("a request changed after its presentation runs nothing, and the validation is closed", async () => {
    const out = await openChallenge({ requests: [asked(12), asked(14)] }, ctx);
    mem.requests.set(14, req(14, { revisions: 2, summary: "Relance n°14\nÀ quelqu'un d'autre" }));
    expect(await decideChallenge(out.validation, true, mem.challenges.get(out.validation)!.digest, now)).toMatchObject({ ok: false, error: expect.stringContaining("modifiée") });
    expect(decideRequest).not.toHaveBeenCalled();
    expect(mem.challenges.get(out.validation)!.status).toBe("cancelled");
  });

  it("expires, can be refused, revoked, switched off, and stops with the emergency stop", async () => {
    const a = await openChallenge({ requests: [asked(12)] }, ctx);
    expect(await decideChallenge(a.validation, true, mem.challenges.get(a.validation)!.digest, new Date("2026-12-17T11:00:00Z"))).toMatchObject({ ok: false, error: expect.stringContaining("Expirée") });
    const b = await openChallenge({ requests: [asked(12)] }, ctx);
    expect(await decideChallenge(b.validation, false, mem.challenges.get(b.validation)!.digest, now)).toMatchObject({ ok: true });
    expect(await decideChallenge(b.validation, true, mem.challenges.get(b.validation)!.digest, now)).toMatchObject({ ok: false, error: "Déjà refusée." });
    const c = await openChallenge({ requests: [asked(12)] }, ctx);
    expect(await revokeOpenChallenges(now)).toBe(2);
    expect(await decideChallenge(c.validation, true, mem.challenges.get(c.validation)!.digest, now)).toMatchObject({ ok: false });
    const d = await openChallenge({ requests: [asked(12)] }, ctx);
    mem.stopped = true;
    expect(await decideChallenge(d.validation, true, mem.challenges.get(d.validation)!.digest, now)).toMatchObject({ ok: false, error: expect.stringContaining("Arrêt général") });
    mem.stopped = false;
    await disableOwnerApproval(now);
    expect(mem.challenges.get(d.validation)!.status).toBe("cancelled");
    expect(decideRequest).not.toHaveBeenCalled();
  });

  it("a batch is not a transaction: each request runs on its own and keeps its result", async () => {
    const out = await openChallenge({ requests: [asked(12), asked(13), asked(14)] }, ctx);
    const r = await decideChallenge(out.validation, true, mem.challenges.get(out.validation)!.digest, now);
    expect(r).toMatchObject({ ok: true, message: expect.stringContaining("1 en échec") });
    expect(decideRequest).toHaveBeenCalledTimes(3);
    expect(mem.challenges.get(out.validation)!.results).toEqual([
      { demande: 12, statut: "exécutée", message: "Demande 12 faite." },
      { demande: 13, statut: "échec", message: "L'envoi a échoué." },
      { demande: 14, statut: "exécutée", message: "Demande 14 faite." },
    ]);
  });
});

describe("what the agent gets back", () => {
  it("its own validation's outcome and an opaque receipt, which no tool accepts", async () => {
    const out = await openChallenge({ requests: [asked(12)] }, ctx);
    expect(await challengeOutcome(out.validation, "claude-ai", now)).toMatchObject({ statut: "en attente de Ben", lien: out.lien });
    await expect(challengeOutcome(out.validation, "another-app", now)).rejects.toThrow("introuvable");
    const ch = mem.challenges.get(out.validation)!;
    await decideChallenge(out.validation, true, ch.digest, now);
    const done = await challengeOutcome(out.validation, "claude-ai", now);
    expect(done).toMatchObject({ statut: "validée", recu: receiptFor(out.validation, ch.digest, now) });
    expect((done as { recu: string }).recu).toMatch(/^rcpt_[A-Za-z0-9_-]{32}$/);
    for (const t of APPROVE_TOOLS) expect(Object.keys((t.input as unknown as { shape: Record<string, unknown> }).shape)).not.toContain("recu");
  });
});
