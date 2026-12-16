import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  mcpClient: { findUnique: vi.fn(async () => ({ authorizedAt: new Date(), readOnly: false }) as unknown) },
  mcpRequest: { findMany: vi.fn(async () => [] as unknown[]) },
  actionLog: { create: vi.fn(async () => ({})) },
}));
vi.mock("@/lib/db", () => ({ prisma: db }));
const aggregate = vi.hoisted(() => ({ isAggregateClient: vi.fn(async () => false) }));
vi.mock("@/lib/mcp/aggregate-access", () => aggregate);
const approval = vi.hoisted(() => ({ state: "on" as "on" | "off" | "locked", consume: vi.fn(async () => ({ ok: true, step: 1 }) as unknown) }));
vi.mock("@/lib/mcp/approval", () => ({
  approvalStatus: vi.fn(async () => ({ state: approval.state, enabledAt: null, lockedUntil: null, enrolling: false })),
  consumeApprovalCode: approval.consume,
}));
const deleg = vi.hoisted(() => ({ levels: {} as Record<string, string>, stopped: false, ceiling: undefined as string | undefined }));
vi.mock("@/lib/mcp/delegation-server", async () => {
  const { resolveDelegation } = await import("@/lib/mcp/delegation");
  return {
    loadDelegation: vi.fn(async () => resolveDelegation({ levels: deleg.levels })),
    autoDecidedToday: vi.fn(async () => 0),
    requestCeiling: vi.fn(async () => deleg.ceiling),
  };
});
vi.mock("@/lib/guardrails-server", () => ({ loadGuardrails: vi.fn(async () => ({ stopped: deleg.stopped })) }));
const decide = vi.hoisted(() => ({ decideRequest: vi.fn(async () => ({ ok: true, message: "Fait." }) as unknown) }));
vi.mock("@/lib/mcp/requests", async (orig) => ({ ...(await orig<typeof import("@/lib/mcp/requests")>()), decideRequest: decide.decideRequest }));

import { approveByCode } from "@/lib/mcp/approve";
import { summarySha } from "@/lib/mcp/prepare";
import { ToolError } from "@/lib/mcp/protocol";

const now = new Date("2026-12-16T10:00:00Z");
const ctx = { clientId: "claude-ai", now };
const SUMMARY = "Relance\nÀ Awa Diallo <awa@x.test>\nObjet : votre cohorte";
const row = (over: Record<string, unknown> = {}) => ({ id: 16, kind: "email", status: "pending", expiresAt: new Date(now.getTime() + 3600_000), revisions: 1, summary: SUMMARY, payload: {}, humanReviewRequired: false, ...over });
const input = (over: Record<string, unknown> = {}) => ({ code: "123456", requests: [{ id: 16, revisions: 1, summarySha: summarySha(SUMMARY) }], benWords: "Oui, vas-y, 123456", ...over });
const refused = async (msg: RegExp | string) => {
  const p = approveByCode(input(), ctx);
  await expect(p).rejects.toBeInstanceOf(ToolError);
  await expect(approveByCode(input(), ctx)).rejects.toThrow(msg);
};

describe("approve_request", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    approval.state = "on";
    approval.consume.mockResolvedValue({ ok: true, step: 1 });
    deleg.levels = { email: "ben_chat", payment: "ben_chat", ops_availability_add: "agent" };
    deleg.stopped = false;
    deleg.ceiling = undefined;
    db.mcpClient.findUnique.mockResolvedValue({ authorizedAt: now, readOnly: false });
    aggregate.isAggregateClient.mockResolvedValue(false);
    db.mcpRequest.findMany.mockResolvedValue([row()]);
    decide.decideRequest.mockResolvedValue({ ok: true, message: "Fait." });
  });

  it("runs the version read to Ben through his path, marked ben_chat and traced", async () => {
    expect(await approveByCode(input(), ctx)).toEqual({ demandes: [{ demande: 16, statut: "exécutée", message: "Fait." }] });
    expect(approval.consume).toHaveBeenCalledWith("123456", now);
    expect(decide.decideRequest).toHaveBeenCalledWith(16, true, now, "ben_chat", 1, { via: "code", clientId: "claude-ai", summarySha: summarySha(SUMMARY), words: "Oui, vas-y, 123456" });
    expect(db.actionLog.create).toHaveBeenCalledWith({ data: { type: "mcp_request_approved_by_code", payload: expect.objectContaining({ requestId: 16, clientId: "claude-ai", summarySha: summarySha(SUMMARY) }) } });
  });

  it("one code for several requests, spent once", async () => {
    const other = "Diagnostic\nÀ Jean";
    db.mcpRequest.findMany.mockResolvedValue([row(), row({ id: 17, revisions: 0, summary: other })]);
    const out = await approveByCode(input({ requests: [{ id: 16, revisions: 1, summarySha: summarySha(SUMMARY) }, { id: 17, revisions: 0, summarySha: summarySha(other) }] }), ctx);
    expect(out.demandes.map((d) => d.demande)).toEqual([16, 17]);
    expect(approval.consume).toHaveBeenCalledTimes(1);
    expect(decide.decideRequest).toHaveBeenCalledTimes(2);
  });

  it("a wrong, reused or locked code runs nothing", async () => {
    approval.consume.mockResolvedValue({ ok: false, error: "Code incorrect : rien n’a été fait." });
    await refused("Code incorrect");
    approval.consume.mockResolvedValue({ ok: false, error: "Ce code a déjà servi.", locked: false });
    await refused("déjà servi");
    approval.consume.mockResolvedValue({ ok: false, error: "verrouillée", locked: true });
    await refused("verrouillée");
    expect(decide.decideRequest).not.toHaveBeenCalled();
  });

  it("the code validation off or locked: refused before reading the code", async () => {
    approval.state = "off";
    await refused("pas activée");
    approval.state = "locked";
    await refused("verrouillée");
    expect(approval.consume).not.toHaveBeenCalled();
  });

  it("refuses read-only, unauthorised, aggregate and in-process clients", async () => {
    db.mcpClient.findUnique.mockResolvedValue({ authorizedAt: now, readOnly: true });
    await refused("lecture et actions");
    db.mcpClient.findUnique.mockResolvedValue({ authorizedAt: null, readOnly: false });
    await refused("lecture et actions");
    // The pilot and the team agents have no OAuth client row.
    db.mcpClient.findUnique.mockResolvedValue(null);
    await expect(approveByCode(input(), { clientId: "pilot", now })).rejects.toThrow("lecture et actions");
    db.mcpClient.findUnique.mockResolvedValue({ authorizedAt: now, readOnly: false });
    aggregate.isAggregateClient.mockResolvedValue(true);
    await refused("agrégats");
    expect(approval.consume).not.toHaveBeenCalled();
  });

  it("a request amended since it was read, or another summary: refused, the code not spent", async () => {
    db.mcpRequest.findMany.mockResolvedValue([row({ revisions: 2 })]);
    await refused("modifiée depuis");
    db.mcpRequest.findMany.mockResolvedValue([row({ summary: `${SUMMARY} (corrigé)` })]);
    await refused("modifiée depuis");
    expect(approval.consume).not.toHaveBeenCalled();
  });

  it("expired, already decided or missing: refused", async () => {
    db.mcpRequest.findMany.mockResolvedValue([row({ expiresAt: now })]);
    await refused("expirée");
    db.mcpRequest.findMany.mockResolvedValue([row({ status: "done" })]);
    await refused("déjà traitée");
    db.mcpRequest.findMany.mockResolvedValue([]);
    await refused("introuvable");
  });

  it("a level 4 kind is refused even with a good code (money received)", async () => {
    db.mcpRequest.findMany.mockResolvedValue([row({ kind: "payment" })]);
    await refused("Avec mon oui");
    expect(approval.consume).not.toHaveBeenCalled();
  });

  it("a kind left at « Moi seul », or above « Avec mon oui », is refused", async () => {
    deleg.levels = { email: "ben" };
    await refused("Avec mon oui");
    db.mcpRequest.findMany.mockResolvedValue([row({ kind: "ops_availability_add" })]);
    await refused("Avec mon oui");
  });

  it("an IA date with people on it, moved: approvable with the code even when its kind is « Avec contrôle »", async () => {
    deleg.levels = { cohorts_ia_day_update: "checked" };
    deleg.ceiling = "ben_chat";
    db.mcpRequest.findMany.mockResolvedValue([row({ kind: "cohorts_ia_day_update" })]);
    expect((await approveByCode(input(), ctx)).demandes[0]!.statut).toBe("exécutée");
  });

  it("is not suspended by the general stop", async () => {
    deleg.stopped = true;
    expect((await approveByCode(input(), ctx)).demandes[0]!.statut).toBe("exécutée");
  });

  it("a draft a supervisor edited stays with Ben's click", async () => {
    db.mcpRequest.findMany.mockResolvedValue([row({ humanReviewRequired: true })]);
    await refused("superviseur");
    expect(approval.consume).not.toHaveBeenCalled();
  });

  it("all or nothing: one bad request in the list runs none", async () => {
    db.mcpRequest.findMany.mockResolvedValue([row(), row({ id: 17, kind: "payment" })]);
    await expect(approveByCode(input({ requests: [{ id: 16, revisions: 1, summarySha: summarySha(SUMMARY) }, { id: 17, revisions: 1, summarySha: summarySha(SUMMARY) }] }), ctx)).rejects.toThrow("n°17");
    expect(decide.decideRequest).not.toHaveBeenCalled();
  });

  it("the code never appears in the journal", async () => {
    await approveByCode(input({ benWords: "oui" }), ctx);
    expect(JSON.stringify(db.actionLog.create.mock.calls)).not.toContain("123456");
  });
});

describe("approve_request input", () => {
  it("takes six digits, one to five distinct requests, Ben's words up to 500 characters", async () => {
    const { approveInput } = await import("@/lib/mcp/approve");
    const ok = input();
    expect(approveInput.safeParse(ok).success).toBe(true);
    expect(approveInput.safeParse({ ...ok, code: "12345" }).success).toBe(false);
    expect(approveInput.safeParse({ ...ok, code: "12345a" }).success).toBe(false);
    expect(approveInput.safeParse({ ...ok, requests: [] }).success).toBe(false);
    expect(approveInput.safeParse({ ...ok, requests: Array.from({ length: 6 }, (_, i) => ({ ...ok.requests[0]!, id: i + 1 })) }).success).toBe(false);
    expect(approveInput.safeParse({ ...ok, requests: [ok.requests[0], ok.requests[0]] }).success).toBe(false);
    expect(approveInput.safeParse({ ...ok, benWords: "x".repeat(501) }).success).toBe(false);
  });
});

describe("the validator agent", () => {
  it("has no tool, no access to the code or its secret", async () => {
    const { readFileSync } = await import("node:fs");
    const source = readFileSync("lib/mcp/validator.ts", "utf8");
    expect(source).not.toMatch(/from "[^"]*(approval|approve|catalog|totp|crypto)"/);
    expect(source).not.toMatch(/\btools\s*:/);
  });
});
