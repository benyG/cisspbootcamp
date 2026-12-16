import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod/v4";

// mcp_approval_challenges in memory, with the conditional updates the code relies on.
type Row = Record<string, unknown> & { id: string };
const store = vi.hoisted(() => ({ rows: new Map<string, Record<string, unknown> & { id: string }>(), logs: [] as { type: string; payload: unknown }[] }));
const matches = (row: Row, where: Record<string, unknown>) =>
  Object.entries(where).every(([k, cond]) => {
    const v = row[k];
    if (cond === null) return v === null || v === undefined;
    if (cond && typeof cond === "object" && !(cond instanceof Date)) {
      const c = cond as { in?: unknown[]; gt?: Date };
      if (c.in) return c.in.includes(v);
      if (c.gt) return v instanceof Date && v > c.gt;
    }
    if (cond instanceof Date) return v instanceof Date && v.getTime() === cond.getTime();
    return v === cond;
  });
const db = vi.hoisted(() => ({
  mcpClient: { findUnique: vi.fn(async () => ({ authorizedAt: new Date(), readOnly: false }) as unknown) },
  mcpRequest: { findMany: vi.fn(async () => [] as unknown[]) },
  mcpApprovalChallenge: {
    count: vi.fn(async ({ where }: { where: Record<string, unknown> }) => [...store.rows.values()].filter((r) => matches(r, where)).length),
    create: vi.fn(async ({ data }: { data: Row }) => (store.rows.set(data.id, { status: "pending", approvedAt: null, receiptHash: null, receiptExpiresAt: null, usedAt: null, revokedAt: null, ...data }), data)),
    findUnique: vi.fn(async ({ where }: { where: { id?: string; receiptHash?: string } }) => (where.id ? store.rows.get(where.id) ?? null : [...store.rows.values()].find((r) => r.receiptHash === where.receiptHash) ?? null)),
    updateMany: vi.fn(async ({ where, data }: { where: Record<string, unknown>; data: Record<string, unknown> }) => {
      let count = 0;
      for (const r of store.rows.values()) {
        if (!matches(r, where)) continue;
        Object.assign(r, data);
        count++;
      }
      return { count };
    }),
  },
  actionLog: { create: vi.fn(async ({ data }: { data: { type: string; payload: unknown } }) => (store.logs.push(data), data)) },
}));
vi.mock("@/lib/db", () => ({ prisma: db }));
vi.mock("@/lib/env", () => ({ env: { NEXT_PUBLIC_APP_URL: "https://www.example.test/" } }));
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
  return { loadDelegation: vi.fn(async () => resolveDelegation({ levels: deleg.levels })), autoDecidedToday: vi.fn(async () => 0), requestCeiling: vi.fn(async () => deleg.ceiling) };
});
vi.mock("@/lib/guardrails-server", () => ({ loadGuardrails: vi.fn(async () => ({ stopped: deleg.stopped })) }));
const decide = vi.hoisted(() => ({ decideRequest: vi.fn(async () => ({ ok: true, message: "Fait." }) as unknown) }));
vi.mock("@/lib/mcp/requests", async (orig) => ({ ...(await orig<typeof import("@/lib/mcp/requests")>()), decideRequest: decide.decideRequest }));

import { CHALLENGE_MINUTES, RECEIPT_MINUTES, challengeStatusFor, confirmChallenge, createChallenge, loadChallengeView, revokeAllChallenges, revokeChallenge, runWithReceipt, summarySha } from "@/lib/mcp/approval-challenge";
import { APPROVE_TOOLS } from "@/lib/mcp/approve";
import { ToolError } from "@/lib/mcp/protocol";

const t0 = new Date("2026-12-17T10:00:00Z");
const at = (minutes: number) => new Date(t0.getTime() + minutes * 60_000);
const agent = { clientId: "claude-ai", clientName: "Claude", now: t0 };
const SUMMARY = "Relance\nÀ Awa Diallo <awa@x.test>\nObjet : votre cohorte";
const row = (over: Record<string, unknown> = {}) => ({ id: 16, kind: "email", status: "pending", expiresAt: at(60 * 24), revisions: 1, summary: SUMMARY, payload: {}, humanReviewRequired: false, ...over });
const requests = (rows: unknown[]) => db.mcpRequest.findMany.mockResolvedValue(rows);

/** The whole happy path up to the receipt. */
async function approvedReceipt(ids = [16]) {
  const c = await createChallenge(ids, agent);
  expect(await confirmChallenge(c.id, "123456", at(1))).toEqual({ ok: true });
  const s = await challengeStatusFor(c.id, { ...agent, now: at(2) });
  return { id: c.id, receipt: (s as { recu: string }).recu };
}

describe("validation « Avec mon oui » sur une page de l'admin", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    store.rows.clear();
    store.logs = [];
    approval.state = "on";
    approval.consume.mockResolvedValue({ ok: true, step: 1 });
    deleg.levels = { email: "ben_chat", payment: "ben_chat", ops_availability_add: "agent" };
    deleg.stopped = false;
    deleg.ceiling = undefined;
    db.mcpClient.findUnique.mockResolvedValue({ authorizedAt: t0, readOnly: false });
    aggregate.isAggregateClient.mockResolvedValue(false);
    requests([row()]);
    decide.decideRequest.mockResolvedValue({ ok: true, message: "Fait." });
  });

  it("l'agent ne donne que des numéros : le serveur fige la version et l'empreinte lues en base", async () => {
    const c = await createChallenge([16], agent);
    expect(c.url).toBe(`https://www.example.test/admin/mcp/valider/${c.id}`);
    expect(c.id).toMatch(/^[0-9a-f]{32}$/);
    expect(c.expiresAt).toEqual(at(CHALLENGE_MINUTES));
    expect(store.rows.get(c.id)!.requests).toEqual([{ id: 16, revisions: 1, summarySha: summarySha(SUMMARY) }]);
    // No tool takes a code, a version or a fingerprint from the agent.
    for (const t of APPROVE_TOOLS) for (const key of ["code", "revisions", "summarySha", "benWords"]) expect(Object.keys((z.toJSONSchema(t.input) as { properties: object }).properties), t.name).not.toContain(key);
  });

  it("parcours complet : code tapé sur la page, reçu unique, exécution par le chemin de Ben", async () => {
    const { id, receipt } = await approvedReceipt();
    expect(receipt).toMatch(/^rcpt_[A-Za-z0-9_-]{32}$/);
    expect(approval.consume).toHaveBeenCalledWith("123456", at(1));
    // Stored as its sha256 only.
    expect(JSON.stringify([...store.rows.values()])).not.toContain(receipt);
    expect(await runWithReceipt(receipt, { ...agent, now: at(3) })).toEqual({ demandes: [{ demande: 16, statut: "exécutée", message: "Fait." }] });
    expect(decide.decideRequest).toHaveBeenCalledWith(16, true, at(3), "ben_chat", 1, { via: "code", clientId: "claude-ai", summarySha: summarySha(SUMMARY), words: null });
    expect(store.rows.get(id)!.status).toBe("used");
  });

  it("le reçu ne se remet qu'une fois et ne sert qu'une fois", async () => {
    const { id, receipt } = await approvedReceipt();
    expect(await challengeStatusFor(id, { ...agent, now: at(2) })).not.toHaveProperty("recu");
    await runWithReceipt(receipt, { ...agent, now: at(3) });
    await expect(runWithReceipt(receipt, { ...agent, now: at(3) })).rejects.toThrow(/déjà utilisé|expiré/);
    expect(decide.decideRequest).toHaveBeenCalledTimes(1);
  });

  it("deux appels simultanés avec le même reçu : une seule exécution", async () => {
    const { receipt } = await approvedReceipt();
    const out = await Promise.allSettled([runWithReceipt(receipt, { ...agent, now: at(3) }), runWithReceipt(receipt, { ...agent, now: at(3) })]);
    expect(out.filter((o) => o.status === "fulfilled")).toHaveLength(1);
    expect(decide.decideRequest).toHaveBeenCalledTimes(1);
  });

  it("deux confirmations simultanées : le code et la validation ne servent qu'une fois", async () => {
    const c = await createChallenge([16], agent);
    const out = await Promise.all([confirmChallenge(c.id, "123456", at(1)), confirmChallenge(c.id, "123456", at(1))]);
    expect(out.filter((o) => o.ok)).toHaveLength(1);
  });

  it("un autre agent ne voit ni n'utilise la validation", async () => {
    const { id, receipt } = await approvedReceipt();
    const other = { clientId: "other", clientName: "Autre", now: at(3) };
    await expect(challengeStatusFor(id, other)).rejects.toThrow("inconnue");
    await expect(runWithReceipt(receipt, other)).rejects.toThrow("inconnu");
    expect(decide.decideRequest).not.toHaveBeenCalled();
  });

  it("une demande modifiée après la demande de validation ne s'exécute pas", async () => {
    const c = await createChallenge([16], agent);
    requests([row({ revisions: 2, summary: `${SUMMARY} (corrigé)` })]);
    expect(await confirmChallenge(c.id, "123456", at(1))).toMatchObject({ ok: false, error: expect.stringContaining("modifiée") });
    expect(approval.consume).not.toHaveBeenCalled();
    expect((await loadChallengeView(c.id, at(1)))!.requests[0]!.changed).toContain("modifiée");
  });

  it("modifiée entre la confirmation et l'exécution : refusée au moment d'exécuter", async () => {
    const { receipt } = await approvedReceipt();
    requests([row({ summary: "Autre texte" })]);
    expect((await runWithReceipt(receipt, { ...agent, now: at(3) })).demandes[0]).toMatchObject({ statut: "échec", message: expect.stringContaining("modifiée") });
    expect(decide.decideRequest).not.toHaveBeenCalled();
  });

  it("un code faux ne valide rien", async () => {
    const c = await createChallenge([16], agent);
    approval.consume.mockResolvedValue({ ok: false, error: "Code incorrect : rien n’a été fait." });
    expect(await confirmChallenge(c.id, "000000", at(1))).toMatchObject({ ok: false });
    expect(store.rows.get(c.id)!.status).toBe("pending");
    expect(await challengeStatusFor(c.id, { ...agent, now: at(2) })).toMatchObject({ statut: "en attente de Ben" });
  });

  it("expirations : la validation après 15 min, le reçu après 10 min", async () => {
    const c = await createChallenge([16], agent);
    expect(await confirmChallenge(c.id, "123456", at(CHALLENGE_MINUTES))).toMatchObject({ ok: false });
    const { receipt } = await approvedReceipt();
    await expect(runWithReceipt(receipt, { ...agent, now: at(2 + RECEIPT_MINUTES) })).rejects.toThrow(/expiré/);
    expect(decide.decideRequest).not.toHaveBeenCalled();
  });

  it("révocation : refusée par Ben, ou toutes à la désactivation du code", async () => {
    const c = await createChallenge([16], agent);
    expect(await revokeChallenge(c.id, at(1))).toBe(true);
    expect(await confirmChallenge(c.id, "123456", at(1))).toMatchObject({ ok: false });
    const { receipt } = await approvedReceipt();
    expect(await revokeAllChallenges(at(3))).toBe(1);
    await expect(runWithReceipt(receipt, { ...agent, now: at(3) })).rejects.toThrow(/révoqué|expiré|utilisé/);
    expect(decide.decideRequest).not.toHaveBeenCalled();
  });

  it("arrêt d'urgence : rien ne se demande, ne se confirme ni ne s'exécute", async () => {
    const c = await createChallenge([16], agent);
    const { receipt } = await approvedReceipt();
    deleg.stopped = true;
    await expect(createChallenge([16], agent)).rejects.toThrow("Arrêt général");
    expect(await confirmChallenge(c.id, "123456", at(1))).toMatchObject({ ok: false, error: expect.stringContaining("Arrêt général") });
    await expect(runWithReceipt(receipt, { ...agent, now: at(3) })).rejects.toThrow("Arrêt général");
    expect(decide.decideRequest).not.toHaveBeenCalled();
  });

  it("refuse l'argent reçu, « Moi seul », une demande supervisée ou déjà traitée", async () => {
    requests([row({ kind: "payment" })]);
    await expect(createChallenge([16], agent)).rejects.toThrow("Avec mon oui");
    requests([row({ kind: "ops_availability_add" })]);
    await expect(createChallenge([16], agent)).rejects.toThrow("Avec mon oui");
    requests([row({ humanReviewRequired: true })]);
    await expect(createChallenge([16], agent)).rejects.toThrow("superviseur");
    requests([row({ status: "done" })]);
    await expect(createChallenge([16], agent)).rejects.toThrow("déjà traitée");
    requests([]);
    await expect(createChallenge([16], agent)).rejects.toThrow("introuvable");
    expect(store.rows.size).toBe(0);
  });

  it("refuse les clients lecture seule, non autorisés, agrégats et les agents internes", async () => {
    for (const client of [{ authorizedAt: t0, readOnly: true }, { authorizedAt: null, readOnly: false }, null]) {
      db.mcpClient.findUnique.mockResolvedValueOnce(client);
      await expect(createChallenge([16], agent)).rejects.toBeInstanceOf(ToolError);
    }
    aggregate.isAggregateClient.mockResolvedValueOnce(true);
    await expect(createChallenge([16], agent)).rejects.toThrow("agrégats");
  });

  it("validation par code désactivée ou verrouillée : rien ne se demande", async () => {
    approval.state = "off";
    await expect(createChallenge([16], agent)).rejects.toThrow("pas activée");
    approval.state = "locked";
    await expect(createChallenge([16], agent)).rejects.toThrow("verrouillée");
  });

  it("au plus 5 validations ouvertes par agent", async () => {
    for (let i = 0; i < 5; i++) await createChallenge([16], agent);
    await expect(createChallenge([16], agent)).rejects.toThrow("Déjà 5");
  });

  it("lot : tout est vérifié avant que le code serve, puis chaque demande s'exécute à part", async () => {
    const other = "Diagnostic\nÀ Jean";
    requests([row(), row({ id: 17, revisions: 0, summary: other })]);
    const { receipt } = await approvedReceipt([16, 17]);
    decide.decideRequest.mockResolvedValueOnce({ ok: true, message: "Envoyé." }).mockResolvedValueOnce({ ok: false, error: "Resend indisponible." });
    expect((await runWithReceipt(receipt, { ...agent, now: at(3) })).demandes).toEqual([
      { demande: 16, statut: "exécutée", message: "Envoyé." },
      { demande: 17, statut: "échec", message: "Resend indisponible." },
    ]);
    // One request that cannot go: nothing confirmed, the code not spent.
    requests([row(), row({ id: 17, kind: "payment", summary: other, revisions: 0 })]);
    const c = await createChallenge([16], agent);
    store.rows.get(c.id)!.requests = [{ id: 16, revisions: 1, summarySha: summarySha(SUMMARY) }, { id: 17, revisions: 0, summarySha: summarySha(other) }];
    approval.consume.mockClear();
    expect(await confirmChallenge(c.id, "123456", at(1))).toMatchObject({ ok: false, error: expect.stringContaining("n°17") });
    expect(approval.consume).not.toHaveBeenCalled();
  });

  it("ni code ni reçu dans le journal", async () => {
    const { receipt } = await approvedReceipt();
    await runWithReceipt(receipt, { ...agent, now: at(3) });
    const logs = JSON.stringify(store.logs);
    expect(logs).not.toContain("123456");
    expect(logs).not.toContain(receipt);
    expect(store.logs.map((l) => l.type)).toEqual(["mcp_approval_requested", "mcp_approval_confirmed", "mcp_request_approved_by_code"]);
  });
});

describe("the validator agent", () => {
  it("has no tool, no access to the code, the challenges or the secret", async () => {
    const { readFileSync } = await import("node:fs");
    const source = readFileSync("lib/mcp/validator.ts", "utf8");
    expect(source).not.toMatch(/from "[^"]*(approval|approve|catalog|totp|crypto)"/);
    expect(source).not.toMatch(/\btools\s*:/);
  });
});
