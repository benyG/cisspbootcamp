import { describe, expect, it, vi } from "vitest";
const db = vi.hoisted(() => ({
  siteSetting: { findUnique: vi.fn() },
  mcpClient: { findUnique: vi.fn() },
  mcpRequest: { findUnique: vi.fn(), updateMany: vi.fn(), findUniqueOrThrow: vi.fn() },
  lead: { findUnique: vi.fn() },
  actionLog: { create: vi.fn() },
  $transaction: vi.fn(),
}));
vi.mock("@/lib/db", () => ({ prisma: db }));
vi.mock("@/lib/mcp/prepare", () => ({ fullName: (l: { firstName: string; lastName: string }) => l.firstName + " " + l.lastName, REVIEW_URL: () => "https://example.com/admin/mcp/demandes" }));
vi.mock("@/lib/env", () => ({ env: { NEXT_PUBLIC_APP_URL: "https://example.com" } }));
import { getPendingEmail, editPendingEmail, resolveEmailSupervisors, supervisionRefusal } from "@/lib/mcp/email-supervision";
const now = new Date("2026-12-13T08:00:00Z");
const row = { kind: "email", status: "pending", expiresAt: new Date("2026-12-20"), payload: { type: "followup", leadId: 1, subject: "Objet", text: "Bonjour, votre projet." } };
describe("supervision des relances", () => {
  it("ne donne aucune permission par défaut", () => {
    expect(resolveEmailSupervisors(null)).toEqual([]);
    expect(resolveEmailSupervisors({ client: true })).toEqual([]);
    expect(resolveEmailSupervisors(["client-a", "client-a"])).toEqual(["client-a"]);
  });
  it("accepte uniquement les relances commerciales en attente", () => {
    expect(supervisionRefusal(row, now)).toBeNull();
    expect(supervisionRefusal({ ...row, status: "done" }, now)).not.toBeNull();
    expect(supervisionRefusal({ ...row, expiresAt: now }, now)).not.toBeNull();
    expect(supervisionRefusal({ ...row, kind: "payment" }, now)).not.toBeNull();
    expect(supervisionRefusal({ ...row, payload: { type: "session_reminder" } }, now)).not.toBeNull();
  });
});

describe("MCP supervision workflow", () => {
  const ctx = { clientId: "chatgpt-authorized", clientName: "ChatGPT", now };
  const draft = { ...row, id: 12, clientName: "Pilote automatique", revisions: 0, humanReviewRequired: false, reviewNote: null };
  const lead = { firstName: "Awa", lastName: "K.", email: "awa@example.test", consentAt: now, unsubscribedAt: null };
  const setup = () => {
    vi.clearAllMocks();
    db.siteSetting.findUnique.mockResolvedValue({ value: [ctx.clientId] });
    db.mcpClient.findUnique.mockResolvedValue({ authorizedAt: now, readOnly: false });
    db.mcpRequest.findUnique.mockResolvedValue(draft);
    db.lead.findUnique.mockResolvedValue(lead);
  };
  it("denies non-supervisors before reading the draft", async () => {
    setup();
    db.siteSetting.findUnique.mockResolvedValueOnce({ value: [] });
    await expect(getPendingEmail.run({ requestId: 12 }, ctx)).rejects.toThrow("Permission");
    expect(db.mcpRequest.findUnique).not.toHaveBeenCalled();
  });
  it("retains recipient and original author, locks human approval and journals atomically", async () => {
    setup();
    const original = await getPendingEmail.run({ requestId: 12 }, ctx) as { version: string };
    const subject = "Votre projet";
    const text = "Bonjour Awa, votre projet est-il toujours d’actualité ?";
    db.$transaction.mockImplementation(async (fn: (tx: typeof db) => Promise<unknown>) => fn(db));
    db.mcpRequest.updateMany.mockResolvedValue({ count: 1 });
    db.mcpRequest.findUniqueOrThrow.mockResolvedValue({ ...draft, payload: { ...draft.payload, subject, text }, humanReviewRequired: true, revisions: 1 });
    const out = await editPendingEmail.run({ requestId: 12, expectedVersion: original.version, subject, text }, ctx);
    expect(out).toMatchObject({ demande: 12, auteur: "Pilote automatique", leadId: 1, modifiee: true, validationHumaineObligatoire: true, statut: "pending" });
    expect(db.mcpRequest.updateMany).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ payload: { ...draft.payload, subject, text }, humanReviewRequired: true }) }));
    expect(db.actionLog.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ type: "mcp_email_supervised" }) }));
  });
  it("rejects stale edits and non-actionable meeting proposals", async () => {
    setup();
    await expect(editPendingEmail.run({ requestId: 12, expectedVersion: "0".repeat(64), subject: "Objet", text: "Bonjour, je vous propose un échange de 10 minutes." }, ctx)).rejects.toThrow("a changé");
    const original = await getPendingEmail.run({ requestId: 12 }, ctx) as { version: string };
    await expect(editPendingEmail.run({ requestId: 12, expectedVersion: original.version, subject: "Objet", text: "Bonjour, je vous propose un échange de 10 minutes." }, ctx)).rejects.toThrow("calendrier");
    expect(db.mcpRequest.updateMany).not.toHaveBeenCalled();
  });
});
