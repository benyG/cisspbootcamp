import { beforeEach, describe, expect, it, vi } from "vitest";

// site_settings in memory with its primary key (the dedupe marks, lib/leases.ts).
const marks = vi.hoisted(() => new Map<string, { key: string; value: unknown; updatedAt: Date }>());
const db = vi.hoisted(() => ({
  siteSetting: {
    findUnique: vi.fn(async ({ where }: { where: { key: string } }) => marks.get(where.key) ?? null),
    create: vi.fn(async ({ data }: { data: { key: string; value: unknown } }) => {
      if (marks.has(data.key)) throw Object.assign(new Error("Unique constraint"), { code: "P2002" });
      marks.set(data.key, { ...data, updatedAt: new Date() });
      return {};
    }),
    updateMany: vi.fn(async ({ where, data }: { where: { key: string; updatedAt: Date }; data: { value: unknown } }) => {
      const row = marks.get(where.key);
      if (!row || row.updatedAt !== where.updatedAt) return { count: 0 };
      marks.set(where.key, { ...row, value: data.value, updatedAt: new Date(row.updatedAt.getTime() + 1) });
      return { count: 1 };
    }),
    update: vi.fn(async ({ where, data }: { where: { key: string }; data: { value: unknown } }) => {
      const row = marks.get(where.key);
      if (!row) throw Object.assign(new Error("Record not found"), { code: "P2025" });
      marks.set(where.key, { ...row, value: data.value, updatedAt: new Date(row.updatedAt.getTime() + 1) });
      return {};
    }),
    findMany: vi.fn(async ({ where }: { where: { key: { in: string[] } } }) => where.key.in.flatMap((k) => marks.get(k) ?? [])),
    deleteMany: vi.fn(async ({ where }: { where: { key: string; updatedAt?: Date } }) => {
      const row = marks.get(where.key);
      if (!row || (where.updatedAt && row.updatedAt !== where.updatedAt)) return { count: 0 };
      marks.delete(where.key);
      return { count: 1 };
    }),
    upsert: vi.fn(async ({ where, create, update }: { where: { key: string }; create: { key: string; value: unknown }; update: { value: unknown } }) => {
      const row = marks.get(where.key);
      marks.set(where.key, row ? { ...row, value: update.value, updatedAt: new Date(row.updatedAt.getTime() + 1) } : { ...create, updatedAt: new Date() });
      return {};
    }),
  },
  registration: { findUnique: vi.fn(async () => null as unknown) },
  lead: { findUnique: vi.fn(async () => null as unknown) },
  cohort: { findUnique: vi.fn(async () => null as unknown) },
  mcpRequest: {
    create: vi.fn(async () => ({ id: 12, expiresAt: new Date("2026-11-16T10:00:00Z") })),
    updateMany: vi.fn(async () => ({ count: 1 })),
    findUnique: vi.fn(async () => null as unknown),
    update: vi.fn(async () => ({})),
  },
  actionLog: { create: vi.fn(async () => ({})) },
  $transaction: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) => fn(db)),
}));
vi.mock("@/lib/db", () => ({ prisma: db }));
// Delegation is tested in tests/mcp-delegation.test.ts: here every request waits for Ben.
vi.mock("@/lib/mcp/delegation-server", () => ({ applyDelegation: vi.fn(async () => ({ by: "ben", note: null })) }));
const reg = vi.hoisted(() => ({ markRegistrationPaid: vi.fn(async () => ({ ok: true })), markBalancePaid: vi.fn(), registerByAdmin: vi.fn() }));
vi.mock("@/lib/registration", () => reg);
vi.mock("next/cache", () => ({ revalidateTag: vi.fn(), revalidatePath: vi.fn(), unstable_cache: (fn: unknown) => fn }));

import { ALL_TOOLS, REQUEST_TOOLS } from "@/lib/mcp/catalog";
import { handleMessage, toolListing } from "@/lib/mcp/protocol";
import { REQUEST_REGISTRY, decideRequest } from "@/lib/mcp/requests";
import { COHORTS_KINDS } from "@/lib/mcp/request-kinds/cohorts";
import { CONTENT_KINDS } from "@/lib/mcp/request-kinds/content";
import { OFFERS_KINDS } from "@/lib/mcp/request-kinds/offers";
import { OPS_KINDS } from "@/lib/mcp/request-kinds/ops";

const now = new Date("2026-11-09T10:00:00Z");
const ctx = { clientId: "mcp_x", clientName: "Claude", now };
const call = async (name: string, args: object) => {
  const res = await handleMessage({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }, ctx, REQUEST_TOOLS);
  const r = res?.result as { content: Array<{ text: string }>; isError?: boolean };
  return { error: !!r.isError, text: r.content[0]!.text };
};
const registration = { id: 7, leadId: 3, reference: "CB-7", status: "pending_manual", amountUsd: 45_000, balanceUsd: 0, balancePaidAt: null, lead: { firstName: "Awa", lastName: "K." }, cohort: { program: "cissp", name: "Janvier" } };

describe("MCP requests (lot 3)", () => {
  beforeEach(() => vi.clearAllMocks());

  it("the catalogue has 112 tools with unique names and object schemas", () => {
    expect(ALL_TOOLS.length).toBe(113);
    expect(new Set(ALL_TOOLS.map((t) => t.name)).size).toBe(ALL_TOOLS.length);
    for (const t of toolListing(ALL_TOOLS)) {
      expect(t.inputSchema.type).toBe("object");
      expect(t.inputSchema).not.toHaveProperty("oneOf");
    }
  });

  it("request_approval and approval_status: never to a read-only or aggregate client, nor to the in-process agents; no code tool anymore", async () => {
    const { toolsFor } = await import("@/lib/mcp/catalog");
    const { PILOT_EXCLUDED_TOOLS, pilotAllows } = await import("@/lib/pilot/rules");
    const names = (tools: readonly { name: string }[]) => tools.map((t) => t.name);
    for (const tool of ["request_approval", "approval_status"]) {
      expect(names(toolsFor({ readOnly: false, aggregate: false }))).toContain(tool);
      expect(names(toolsFor({ readOnly: true, aggregate: false }))).not.toContain(tool);
      expect(names(toolsFor({ readOnly: false, aggregate: true }))).not.toContain(tool);
      expect(PILOT_EXCLUDED_TOOLS.has(tool)).toBe(true);
      expect(pilotAllows("on", { name: tool, level: "write" })).toBe(false);
    }
    expect(names(toolsFor({ readOnly: false, aggregate: false }))).not.toContain("approve_request");
  });

  it("a request tool is named request_* (or lists requests) and every request kind is unique", () => {
    for (const t of REQUEST_TOOLS) expect(t.name.startsWith("request_")).toBe(true);
    const domainKinds = [COHORTS_KINDS, OFFERS_KINDS, CONTENT_KINDS, OPS_KINDS].flatMap((k) => Object.keys(k));
    expect(new Set(domainKinds).size).toBe(domainKinds.length);
    for (const k of domainKinds) expect(REQUEST_REGISTRY[k]).toBeDefined();
    // mcp_requests.kind is VARCHAR(48).
    for (const k of Object.keys(REQUEST_REGISTRY)) expect(k.length).toBeLessThanOrEqual(48);
    expect(REQUEST_REGISTRY.payment).toBeDefined();
  });

  it("a payment request is only prepared: summary stored, nothing paid", async () => {
    db.registration.findUnique.mockResolvedValueOnce(registration);
    const r = await call("request_payment_confirmation", { target: "registration", id: 7, note: "virement 123" });
    expect(r.error).toBe(false);
    expect(JSON.parse(r.text)).toMatchObject({ demande: 12, statut: "en attente de validation par Ben" });
    const saved = (db.mcpRequest.create.mock.calls[0] as unknown as [{ data: { kind: string; summary: string; payload: object } }])[0].data;
    expect(saved.kind).toBe("payment");
    expect(saved.summary).toContain("Awa K. · CISSP");
    expect(saved.summary).toContain("450 USD");
    expect(saved.payload).toEqual({ target: "registration", id: 7, note: "virement 123" });
    expect(reg.markRegistrationPaid).not.toHaveBeenCalled();
  });

  it("at « Avec mon oui », says what to present to Ben and what to pass to request_approval", async () => {
    const { applyDelegation } = await import("@/lib/mcp/delegation-server");
    marks.clear();
    vi.mocked(applyDelegation).mockResolvedValueOnce({ by: "ben_chat", note: null });
    db.registration.findUnique.mockResolvedValueOnce(registration);
    const r = JSON.parse((await call("request_payment_confirmation", { target: "registration", id: 7, note: "lu à Ben" })).text);
    const summary = (db.mcpRequest.create.mock.calls[0] as unknown as [{ data: { summary: string } }])[0].data.summary;
    const { sha256 } = await import("@/lib/mcp/oauth");
    expect(r).toMatchObject({ demande: 12, statut: "attend le oui de Ben", revisions: 0, summarySha: sha256(summary), aValider: expect.stringContaining("/admin/mcp/demandes") });
    expect(r.aLireABen).toContain("450 USD");
    expect(r.rappel).toContain("request_approval");
    expect(r.rappel).toContain("Ne lui demandez jamais de code");
    expect(reg.markRegistrationPaid).not.toHaveBeenCalled();
  });

  it("refuses to prepare what cannot happen", async () => {
    db.registration.findUnique.mockResolvedValueOnce({ ...registration, status: "paid" });
    expect((await call("request_payment_confirmation", { target: "registration", id: 7 })).text).toBe("Cette inscription est déjà payée.");
    db.lead.findUnique.mockResolvedValueOnce({ id: 3, firstName: "Awa", lastName: "K.", email: "a@x.test", consentAt: null, unsubscribedAt: null });
    expect((await call("request_email", { type: "followup", leadId: 3, subject: "Votre place", text: "Bonjour Awa, voici la suite de notre échange." })).text).toContain("pas accepté");
    db.cohort.findUnique.mockResolvedValueOnce({ id: 5, program: "cc", name: "Mars", _count: { registrations: 2 } });
    expect((await call("request_deletion", { target: "cohort", id: 5 })).text).toContain("moveToCohortId");
    expect(db.mcpRequest.create).not.toHaveBeenCalled();
  });

  it("Ben's click runs it once, through the shared code", async () => {
    db.mcpRequest.findUnique.mockResolvedValueOnce({ kind: "payment", payload: { target: "registration", id: 7 } });
    db.registration.findUnique.mockResolvedValueOnce(registration);
    const out = await decideRequest(12, true, now);
    expect(out).toEqual({ ok: true, message: "Paiement confirmé (CB-7)." });
    expect(db.mcpRequest.updateMany).toHaveBeenCalledWith({ where: { id: 12, status: "pending", expiresAt: { gt: now } }, data: { status: "running", decidedAt: now, decidedBy: "ben" } });
    expect(reg.markRegistrationPaid).toHaveBeenCalledTimes(1);
    expect(db.mcpRequest.update).toHaveBeenCalledWith({ where: { id: 12 }, data: { status: "done", result: "Paiement confirmé (CB-7)." } });
  });

  it("a second click, a refusal or a lapsed request runs nothing", async () => {
    db.mcpRequest.updateMany.mockResolvedValueOnce({ count: 0 });
    expect(await decideRequest(12, true, now)).toEqual({ ok: false, error: "Demande déjà traitée ou expirée." });
    expect(await decideRequest(12, false, now)).toEqual({ ok: true, message: "Demande refusée : rien n’a été fait." });
    expect(reg.markRegistrationPaid).not.toHaveBeenCalled();
    expect(db.mcpRequest.findUnique).not.toHaveBeenCalled();
  });

  it("automated decisions cannot claim supervised drafts", async () => {
    db.mcpRequest.updateMany.mockResolvedValueOnce({ count: 0 });
    expect((await decideRequest(12, true, now, "agent")).ok).toBe(false);
    expect(db.mcpRequest.updateMany).toHaveBeenCalledWith({ where: { id: 12, status: "pending", expiresAt: { gt: now }, humanReviewRequired: false }, data: { status: "running", decidedAt: now, decidedBy: "agent" } });
    expect(db.mcpRequest.findUnique).not.toHaveBeenCalled();
  });

  it("Ben's yes on a presented validation (ben_chat) cannot claim a supervised draft, runs only the exact text he saw, and traces how he approved", async () => {
    db.mcpRequest.updateMany.mockResolvedValueOnce({ count: 0 });
    const approval = { via: "owner" as const, clientId: "claude-ai", summarySha: "a".repeat(64), summary: "Le texte lu" };
    expect((await decideRequest(12, true, now, "ben_chat", 2, approval)).ok).toBe(false);
    expect(db.mcpRequest.updateMany).toHaveBeenCalledWith({
      where: { id: 12, status: "pending", expiresAt: { gt: now }, revisions: 2, summary: "Le texte lu", humanReviewRequired: false },
      data: { status: "running", decidedAt: now, decidedBy: "ben_chat", approvedVia: "owner", approvalClientId: "claude-ai", approvalSummarySha: "a".repeat(64) },
    });
    db.mcpRequest.updateMany.mockResolvedValueOnce({ count: 0 });
    await decideRequest(12, true, now, "ben", undefined, { via: "admin" });
    expect(db.mcpRequest.updateMany).toHaveBeenLastCalledWith({ where: { id: 12, status: "pending", expiresAt: { gt: now } }, data: { status: "running", decidedAt: now, decidedBy: "ben", approvedVia: "admin" } });
    // A refusal is not an approval: nothing traced.
    await decideRequest(12, false, now, "ben", undefined, { via: "admin" });
    expect(db.mcpRequest.updateMany).toHaveBeenLastCalledWith({ where: { id: 12, status: "pending", expiresAt: { gt: now } }, data: { status: "rejected", decidedAt: now, decidedBy: "ben" } });
  });

  it("a failure is stored as such", async () => {
    db.mcpRequest.findUnique.mockResolvedValueOnce({ kind: "payment", payload: { target: "registration", id: 7 } });
    db.registration.findUnique.mockRejectedValueOnce(new Error("db down"));
    const out = await decideRequest(12, true, now);
    expect(out.ok).toBe(false);
    expect(db.mcpRequest.update).toHaveBeenCalledWith({ where: { id: 12 }, data: { status: "failed", result: "L’action a échoué côté serveur." } });
  });
});

describe("MCP requests keep what Ben read", () => {
  beforeEach(() => vi.clearAllMocks());

  it("a LinkedIn post edited after the request is not published", async () => {
    const { sha256 } = await import("@/lib/mcp/oauth");
    db.mcpRequest.findUnique.mockResolvedValueOnce({ kind: "linkedin", payload: { postId: 4, textSha: sha256("Texte relu par Ben") } });
    (db as unknown as { marketingPost: unknown }).marketingPost = { findUnique: vi.fn(async () => ({ text: "Texte changé ensuite" })) };
    const out = await decideRequest(12, true, now);
    expect(out.ok).toBe(false);
    expect(db.mcpRequest.update).toHaveBeenCalledWith({ where: { id: 12 }, data: { status: "failed", result: expect.stringContaining("Le post a changé") } });
  });

  describe("an agent amends its own pending request (Ben, 13/12)", () => {
    const lead = { id: 3, firstName: "Awa", lastName: "K.", email: "awa@x.test", consentAt: new Date(), unsubscribedAt: null };
    const pending = (over: Record<string, unknown> = {}) => ({ status: "pending", expiresAt: new Date("2026-11-16T10:00:00Z"), clientName: "Claude", kind: "email", tool: "request_email", reviewNote: null, revisions: 0, ...over });
    const args = { type: "followup", leadId: 3, subject: "Votre place, corrigée", text: "Bonjour Awa, voici la suite corrigée de notre échange." };
    // Request n°12 was prepared by the authenticated client mcp_x (« Claude »).
    const authoredBy = (clientId: string) => marks.set("lease:mcpauthor:12", { key: "lease:mcpauthor:12", value: { clientId, clientName: "Claude" }, updatedAt: new Date() });
    beforeEach(() => {
      marks.clear();
      authoredBy("mcp_x");
    });

    it("advertises replaces on every request tool", () => {
      for (const t of toolListing(REQUEST_TOOLS)) expect(((t.inputSchema as { properties?: Record<string, unknown> }).properties ?? {}).replaces).toBeDefined();
    });

    it("rewrites the same request with the new words, checked again, and says it was amended", async () => {
      db.lead.findUnique.mockResolvedValueOnce(lead);
      db.mcpRequest.findUnique.mockResolvedValueOnce(pending());
      const out = await call("request_email", { ...args, replaces: 12 });
      expect(out.error).toBe(false);
      expect(JSON.parse(out.text)).toMatchObject({ demande: 12, modifiee: true, statut: "en attente de validation par Ben" });
      expect(db.mcpRequest.create).not.toHaveBeenCalled();
      const update = (db.mcpRequest.updateMany.mock.calls[0] as unknown as [{ where: object; data: Record<string, unknown> }])[0];
      expect(update.where).toEqual({ id: 12, status: "pending", humanReviewRequired: false, expiresAt: { gt: now }, revisions: 0 });
      expect(update.data).toMatchObject({ summary: expect.stringContaining("Votre place, corrigée"), revisions: { increment: 1 }, reviewNote: expect.stringContaining("Modifiée par l'agent Claude") });
      expect(update.data.payload).toMatchObject({ subject: "Votre place, corrigée" });
      // Its new words are its dedupe mark: the same call again is this request, not a second one.
      expect([...marks.values()].some((m) => m.key.startsWith("lease:mcpreq:") && (m.value as { requestId: number }).requestId === 12)).toBe(true);
    });

    it("refuses another agent's request, a decided one, another kind, and replaces on a tool that prepares nothing", async () => {
      db.lead.findUnique.mockResolvedValue(lead);
      authoredBy("mcp_other");
      db.mcpRequest.findUnique.mockResolvedValueOnce(pending());
      expect((await call("request_email", { ...args, replaces: 12 })).text).toContain("seul son auteur");
      authoredBy("mcp_x");
      db.mcpRequest.findUnique.mockResolvedValueOnce(pending({ status: "done" }));
      expect((await call("request_email", { ...args, replaces: 12 })).text).toContain("n'est plus en attente");
      db.mcpRequest.findUnique.mockResolvedValueOnce(pending({ kind: "payment", tool: "request_payment_confirmation" }));
      expect((await call("request_email", { ...args, replaces: 12 })).text).toContain("request_payment_confirmation");
      expect(db.mcpRequest.updateMany).not.toHaveBeenCalled();
      const read = await handleMessage({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "list_requests", arguments: { replaces: 12 } } }, ctx, ALL_TOOLS);
      expect((read?.result as { isError?: boolean }).isError).toBe(true);
      db.lead.findUnique.mockReset();
    });

    it("knows the author by its authenticated client id, never by its name (EBOS identity)", async () => {
      db.lead.findUnique.mockResolvedValue(lead);
      const as = async (clientId: string, clientName: string) => {
        const res = await handleMessage({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "request_email", arguments: { ...args, replaces: 12 } } }, { ...ctx, clientId, clientName }, REQUEST_TOOLS);
        return (res?.result as { content: Array<{ text: string }> }).content[0]!.text;
      };
      // Another app that took the same name.
      db.mcpRequest.findUnique.mockResolvedValueOnce(pending());
      expect(await as("mcp_y", "Claude")).toContain("seul son auteur");
      // An app named « Pilote automatique » does not amend the pilot's requests.
      authoredBy("pilot");
      db.mcpRequest.findUnique.mockResolvedValueOnce(pending({ clientName: "Pilote automatique" }));
      expect(await as("mcp_x", "Pilote automatique")).toContain("seul son auteur");
      // A request whose author was not recorded is not amended.
      marks.clear();
      db.mcpRequest.findUnique.mockResolvedValueOnce(pending());
      expect(await as("mcp_x", "Claude")).toContain("non enregistré");
      // An author that cannot be read: refused, not let through (fail-closed).
      db.mcpRequest.findUnique.mockResolvedValueOnce(pending());
      db.siteSetting.findUnique.mockRejectedValueOnce(new Error("connexion perdue"));
      expect(await as("mcp_x", "Claude")).toContain("non vérifiable");
      expect(db.mcpRequest.updateMany).not.toHaveBeenCalled();
      db.lead.findUnique.mockReset();
    });

    it("never amends a request into the twin of another pending one, and frees its old words (EBOS)", async () => {
      marks.clear();
      db.lead.findUnique.mockResolvedValue(lead);
      const x = { ...args, subject: "Objet X" };
      const y = { ...args, subject: "Objet Y" };
      const z = { ...args, subject: "Objet Z" };
      const payloadOf = (a: typeof args) => ({ ...a });
      // n°12 says X, n°13 says Y, both from mcp_x and waiting for Ben.
      expect(JSON.parse((await call("request_email", x)).text)).toMatchObject({ demande: 12 });
      db.mcpRequest.create.mockResolvedValueOnce({ id: 13, expiresAt: new Date("2026-11-16T10:00:00Z") });
      expect(JSON.parse((await call("request_email", y)).text)).toMatchObject({ demande: 13 });
      // Amend n°12 into Y: refused, it would be n°13's twin; nothing written.
      db.mcpRequest.findUnique.mockResolvedValueOnce(pending({ payload: payloadOf(x) }));
      db.mcpRequest.findUnique.mockResolvedValueOnce({ status: "pending", expiresAt: new Date("2026-11-16T10:00:00Z") });
      const twin = await call("request_email", { ...y, replaces: 12 });
      expect(twin.error).toBe(true);
      expect(twin.text).toContain("n°13");
      expect(db.mcpRequest.updateMany).not.toHaveBeenCalled();
      // Y still points to n°13: the same call again is n°13, not a third request.
      db.mcpRequest.findUnique.mockResolvedValueOnce({ status: "pending", expiresAt: new Date("2026-11-16T10:00:00Z") });
      db.mcpRequest.findUnique.mockResolvedValueOnce({ id: 13, expiresAt: new Date("2026-11-16T10:00:00Z") });
      expect(JSON.parse((await call("request_email", y)).text)).toMatchObject({ demande: 13, doublon: true });
      // Amend n°12 into Z: allowed; Z now points to n°12 and X is free again.
      db.mcpRequest.findUnique.mockResolvedValueOnce(pending({ payload: payloadOf(x) }));
      expect(JSON.parse((await call("request_email", { ...z, replaces: 12 })).text)).toMatchObject({ demande: 12, modifiee: true });
      db.mcpRequest.create.mockResolvedValueOnce({ id: 14, expiresAt: new Date("2026-11-16T10:00:00Z") });
      expect(JSON.parse((await call("request_email", x)).text)).toMatchObject({ demande: 14 });
      db.mcpRequest.findUnique.mockResolvedValueOnce({ status: "pending", expiresAt: new Date("2026-11-16T10:00:00Z") });
      db.mcpRequest.findUnique.mockResolvedValueOnce({ id: 12, expiresAt: new Date("2026-11-16T10:00:00Z") });
      expect(JSON.parse((await call("request_email", z)).text)).toMatchObject({ demande: 12, doublon: true });
      // Amending n°12 to the words it already has is not a collision with itself.
      db.mcpRequest.findUnique.mockResolvedValueOnce(pending({ payload: payloadOf(z) }));
      expect(JSON.parse((await call("request_email", { ...z, replaces: 12 })).text)).toMatchObject({ demande: 12, modifiee: true });
      // A dedupe store that fails: the amendment is refused, not applied blind.
      db.mcpRequest.findUnique.mockResolvedValueOnce(pending({ payload: payloadOf(z) }));
      db.siteSetting.create.mockRejectedValueOnce(new Error("connexion perdue"));
      const down = await call("request_email", { ...y, subject: "Objet W", replaces: 12 });
      expect(down.text).toContain("anti-doublon indisponible");
      expect(db.mcpRequest.create).toHaveBeenCalledTimes(3);
      expect(db.mcpRequest.updateMany).toHaveBeenCalledTimes(2);
      db.lead.findUnique.mockReset();
      db.mcpRequest.findUnique.mockReset();
    });

    it("tells the agent that Ben decided it meanwhile", async () => {
      db.lead.findUnique.mockResolvedValueOnce(lead);
      db.mcpRequest.findUnique.mockResolvedValueOnce(pending());
      db.mcpRequest.updateMany.mockResolvedValueOnce({ count: 0 });
      expect((await call("request_email", { ...args, replaces: 12 })).text).toContain("vient de traiter");
    });
  });

  describe("the same request prepared twice is one request (EBOS P0-1)", () => {
    const lead = { id: 3, firstName: "Awa", lastName: "K.", email: "awa@x.test", consentAt: new Date(), unsubscribedAt: null };
    const args = { type: "followup", leadId: 3, subject: "Votre place", text: "Bonjour Awa, voici la suite de notre échange." };
    beforeEach(() => marks.clear());

    it("returns the request already waiting instead of a second one, and lets a new one through once it is decided", async () => {
      db.lead.findUnique.mockResolvedValue(lead);
      expect(JSON.parse((await call("request_email", args)).text)).toMatchObject({ demande: 12 });
      db.mcpRequest.findUnique.mockResolvedValueOnce({ status: "pending", expiresAt: new Date("2026-11-16T10:00:00Z") });
      db.mcpRequest.findUnique.mockResolvedValueOnce({ id: 12, expiresAt: new Date("2026-11-16T10:00:00Z") });
      const again = JSON.parse((await call("request_email", { ...args })).text);
      expect(again).toMatchObject({ demande: 12, doublon: true });
      expect(db.mcpRequest.create).toHaveBeenCalledTimes(1);
      // Other words: another request.
      db.mcpRequest.create.mockResolvedValueOnce({ id: 13, expiresAt: new Date("2026-11-16T10:00:00Z") });
      expect(JSON.parse((await call("request_email", { ...args, subject: "Autre objet" })).text)).toMatchObject({ demande: 13 });
      // Ben decided n°12: the same words may be asked again.
      db.mcpRequest.findUnique.mockResolvedValueOnce({ status: "done", expiresAt: new Date("2026-11-16T10:00:00Z") });
      db.mcpRequest.create.mockResolvedValueOnce({ id: 14, expiresAt: new Date("2026-11-16T10:00:00Z") });
      expect(JSON.parse((await call("request_email", args)).text)).toMatchObject({ demande: 14 });
      expect(db.mcpRequest.create).toHaveBeenCalledTimes(3);
      db.lead.findUnique.mockReset();
      db.mcpRequest.findUnique.mockReset();
    });

    it("records the authenticated author with the request, and keys the duplicate check on it", async () => {
      db.lead.findUnique.mockResolvedValue(lead);
      expect(JSON.parse((await call("request_email", args)).text)).toMatchObject({ demande: 12 });
      expect(marks.get("lease:mcpauthor:12")?.value).toMatchObject({ clientId: "mcp_x", clientName: "Claude" });
      // Another app with the same name, same words: its own request, not « yours ».
      db.mcpRequest.create.mockResolvedValueOnce({ id: 13, expiresAt: new Date("2026-11-16T10:00:00Z") });
      const res = await handleMessage({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "request_email", arguments: args } }, { ...ctx, clientId: "mcp_y" }, REQUEST_TOOLS);
      expect(JSON.parse((res?.result as { content: Array<{ text: string }> }).content[0]!.text)).toMatchObject({ demande: 13 });
      expect(marks.get("lease:mcpauthor:13")?.value).toMatchObject({ clientId: "mcp_y" });
      // list_requests: « modifiable » only on the caller's own requests, by id.
      const waiting = { kind: "email", summary: "Courriel\nA\nB", payload: args, status: "pending", result: null, createdAt: now, decidedAt: null, decidedBy: null, reviewNote: null, expiresAt: new Date("2026-11-16T10:00:00Z"), clientName: "Claude", tool: "request_email", revisions: 0 };
      (db.mcpRequest as unknown as { findMany: unknown }).findMany = vi.fn(async () => [{ ...waiting, id: 12 }, { ...waiting, id: 13 }]);
      const list = await handleMessage({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "list_requests", arguments: {} } }, ctx, ALL_TOOLS);
      const rows = JSON.parse((list?.result as { content: Array<{ text: string }> }).content[0]!.text).demandes as Array<{ demande: number; modifiable?: boolean }>;
      expect(rows.map((r) => [r.demande, !!r.modifiable])).toEqual([[12, true], [13, false]]);
      db.lead.findUnique.mockReset();
    });

    it("refuses to prepare when the duplicate check fails (fail-closed, EBOS)", async () => {
      db.lead.findUnique.mockResolvedValue(lead);
      db.siteSetting.create.mockRejectedValueOnce(new Error("connexion perdue"));
      const out = await call("request_email", args);
      expect(out.error).toBe(true);
      expect(out.text).toContain("anti-doublon indisponible");
      expect(db.mcpRequest.create).not.toHaveBeenCalled();
      // A call without an authenticated identity prepares nothing either.
      const anon = await handleMessage({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "request_email", arguments: args } }, { ...ctx, clientId: "" }, REQUEST_TOOLS);
      expect((anon?.result as { content: Array<{ text: string }> }).content[0]!.text).toContain("Agent non identifié");
      expect(db.mcpRequest.create).not.toHaveBeenCalled();
      db.lead.findUnique.mockReset();
    });

    it("two identical calls at the same time make one request", async () => {
      db.lead.findUnique.mockResolvedValue(lead);
      const [a, b] = await Promise.all([call("request_email", args), call("request_email", args)]);
      expect(db.mcpRequest.create).toHaveBeenCalledTimes(1);
      expect([a.error, b.error].filter(Boolean)).toHaveLength(1);
      expect([a.text, b.text].join(" ")).toContain("en cours de préparation");
      db.lead.findUnique.mockReset();
    });
  });
});
