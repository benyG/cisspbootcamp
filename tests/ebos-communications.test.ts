import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * EBOS lot 1, P0-2 — communications and authorizations, end to end on
 * mocks: a prepared request is not a sent e-mail; only the decision runs
 * it, once, re-checking consent, with the unsubscribe link and a proof;
 * supervision keeps the recipient, the human validation and refuses stale
 * or concurrent edits; read-only clients, the pilot in trial and the pilot
 * itself cannot reach the supervision. Synthetic data only.
 */

const db = vi.hoisted(() => ({
  // create/update/upsert/updateMany: the once-only marks of prepared requests (lib/leases.ts), always free here.
  siteSetting: { findUnique: vi.fn(async () => null as unknown), create: vi.fn(async () => ({})), update: vi.fn(async () => ({})), upsert: vi.fn(async () => ({})), updateMany: vi.fn(async () => ({ count: 1 })) },
  mcpClient: { findUnique: vi.fn(async () => null as unknown) },
  mcpRequest: {
    create: vi.fn(async () => ({ id: 12, expiresAt: new Date("2026-12-20T08:00:00Z") })),
    updateMany: vi.fn(async () => ({ count: 1 })),
    findUnique: vi.fn(async () => null as unknown),
    findUniqueOrThrow: vi.fn(async () => null as unknown),
    update: vi.fn(async () => ({})),
  },
  lead: { findUnique: vi.fn(async () => null as unknown) },
  marketingPost: { findUnique: vi.fn(async () => null as unknown), update: vi.fn(async () => ({})) },
  actionLog: { create: vi.fn(async () => ({})) },
  $transaction: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) => fn(db)),
}));
vi.mock("@/lib/db", () => ({ prisma: db }));
// Delegation is tested in tests/mcp-delegation.test.ts: here every request waits for Ben.
vi.mock("@/lib/mcp/delegation-server", () => ({ applyDelegation: vi.fn(async () => ({ by: "ben", note: null })) }));
vi.mock("@/lib/registration", () => ({ markRegistrationPaid: vi.fn(), markBalancePaid: vi.fn(), registerByAdmin: vi.fn() }));
vi.mock("next/cache", () => ({ revalidateTag: vi.fn(), revalidatePath: vi.fn(), unstable_cache: (fn: unknown) => fn }));
const mail = vi.hoisted(() => ({ sendEmail: vi.fn<(i: { to: string; subject: string; text: string; fromName?: string }) => Promise<{ sent: true; id: string } | { sent: false; reason: string }>>(async () => ({ sent: true, id: "msg_synthetic_1" })) }));
vi.mock("@/lib/messaging/email", () => mail);

import { ALL_TOOLS } from "@/lib/mcp/catalog";
import { editPendingEmail, getPendingEmail } from "@/lib/mcp/email-supervision";
import { handleMessage } from "@/lib/mcp/protocol";
import { editRequest } from "@/lib/mcp/request-edit";
import { decideRequest } from "@/lib/mcp/requests";
import { pilotAllows } from "@/lib/pilot/rules";

const now = new Date("2026-12-13T08:00:00Z");
const APP = (process.env.NEXT_PUBLIC_APP_URL ?? "http://127.0.0.1:3000").replace(/\/$/, "");
const lead = { id: 3, firstName: "Awa", lastName: "K.", email: "awa@example.test", consentAt: new Date("2026-11-01T00:00:00Z"), unsubscribedAt: null as Date | null, unsubscribeToken: "u".repeat(32) };
const followup = { type: "followup", leadId: 3, subject: "Votre projet CISSP", text: "Bonjour Awa, où en est votre préparation depuis votre analyse ?" };
const pending = (over: Record<string, unknown> = {}) => ({ id: 12, kind: "email", status: "pending", expiresAt: new Date("2026-12-20T08:00:00Z"), payload: followup, clientName: "Pilote automatique", tool: "request_email", revisions: 0, humanReviewRequired: false, reviewNote: null, summary: "E-mail à un prospect", ...over });

const rpc = async (tools: typeof ALL_TOOLS, name: string, args: object, ctx = { clientId: "client-a", clientName: "Agent A", now }) => {
  const res = await handleMessage({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }, ctx, tools);
  if (res?.error) return { error: true, text: res.error.message };
  const r = res?.result as { content: Array<{ text: string }>; isError?: boolean };
  return { error: Boolean(r.isError), text: r.content[0]!.text };
};
const tool = (name: string) => ALL_TOOLS.find((t) => t.name === name)!;

beforeEach(() => {
  vi.clearAllMocks();
  db.siteSetting.findUnique.mockResolvedValue(null);
  db.mcpRequest.updateMany.mockResolvedValue({ count: 1 });
  db.$transaction.mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) => fn(db));
});

describe("droits : catalogue, lecture seule, pilote", () => {
  it("get_pending_email (lecture) et edit_pending_email (écriture) sont au catalogue, une seule fois", () => {
    expect(ALL_TOOLS.filter((t) => t.name === "get_pending_email").map((t) => t.level)).toEqual(["read"]);
    expect(ALL_TOOLS.filter((t) => t.name === "edit_pending_email").map((t) => t.level)).toEqual(["write"]);
  });

  it("un client en lecture seule ne voit pas edit_pending_email, et get_pending_email le refuse quand même", async () => {
    // Same filter as app/api/mcp/route.ts for a read-only client.
    const readOnlyTools = ALL_TOOLS.filter((t) => t.level === "read");
    expect((await rpc(readOnlyTools, "edit_pending_email", { requestId: 12, expectedVersion: "0".repeat(64), subject: "Objet", text: "Un texte assez long pour la relance." })).text).toContain("Outil inconnu");
    db.siteSetting.findUnique.mockResolvedValue({ value: ["client-a"] });
    db.mcpClient.findUnique.mockResolvedValue({ authorizedAt: now, readOnly: true });
    const out = await rpc(readOnlyTools, "get_pending_email", { requestId: 12 });
    expect(out).toEqual({ error: true, text: "Client non autorisé en lecture et actions." });
    expect(db.mcpRequest.findUnique).not.toHaveBeenCalled();
  });

  it("le pilote en essai n'a que la lecture ; il n'est jamais superviseur (pas d'application connectée)", async () => {
    // The Dispatcher coordinates: a pending e-mail is read by the application Ben authorized (26/12).
    expect(pilotAllows("on", tool("get_pending_email"))).toBe(false);
    expect(pilotAllows("trial", tool("edit_pending_email"))).toBe(false);
    expect(pilotAllows("trial", tool("request_email"))).toBe(false);
    expect(pilotAllows("off", tool("get_pending_email"))).toBe(false);
    for (const t of ALL_TOOLS) if (t.level !== "read") expect(pilotAllows("trial", t), t.name).toBe(false);
    // Even if « pilot » were stored as a supervisor, it has no authorized MCP client row.
    db.siteSetting.findUnique.mockResolvedValue({ value: ["pilot"] });
    db.mcpClient.findUnique.mockResolvedValue(null);
    await expect(getPendingEmail.run({ requestId: 12 }, { clientId: "pilot", clientName: "Pilote automatique", now })).rejects.toThrow("non autorisé");
    expect(db.mcpRequest.findUnique).not.toHaveBeenCalled();
  });
});

describe("demande → validation → exécution → preuve", () => {
  const args = { type: "followup", leadId: 3, subject: followup.subject, text: followup.text };

  it("request_email prépare seulement : rien n'est envoyé tant que Ben n'a pas validé", async () => {
    db.lead.findUnique.mockResolvedValue(lead);
    const out = await rpc(ALL_TOOLS, "request_email", args);
    expect(out.error).toBe(false);
    expect(JSON.parse(out.text)).toMatchObject({ demande: 12, statut: "en attente de validation par Ben" });
    expect(db.mcpRequest.create).toHaveBeenCalledTimes(1);
    expect(mail.sendEmail).not.toHaveBeenCalled();
  });

  it("request_email refuse une invitation sans lien de réservation et un rappel du consentement", async () => {
    db.lead.findUnique.mockResolvedValue(lead);
    expect((await rpc(ALL_TOOLS, "request_email", { ...args, text: "Bonjour Awa, je vous propose un échange de 15 minutes cette semaine." })).text).toContain("calendrier de réservation");
    expect((await rpc(ALL_TOOLS, "request_email", { ...args, text: "Bonjour Awa, vous nous avez autorisé à vous recontacter : où en êtes-vous ?" })).text).toContain("consentement");
    const booked = await rpc(ALL_TOOLS, "request_email", { ...args, text: `Bonjour Awa, je vous propose un échange de 15 minutes : ${APP}/rdv?type=gratuit` });
    expect(booked.error).toBe(false);
    expect(db.mcpRequest.create).toHaveBeenCalledTimes(1);
  });

  it("la validation envoie une fois, avec le lien de désinscription, et garde la preuve", async () => {
    db.mcpRequest.findUnique.mockResolvedValue(pending());
    db.lead.findUnique.mockResolvedValue(lead);
    const out = await decideRequest(12, true, now);
    expect(out).toEqual({ ok: true, message: "E-mail envoyé à Awa." });
    expect(mail.sendEmail).toHaveBeenCalledTimes(1);
    const sent = mail.sendEmail.mock.calls[0]![0];
    expect(sent.to).toBe("awa@example.test");
    expect(sent.text).toContain(`/desinscription/${lead.unsubscribeToken}`);
    expect(db.mcpRequest.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ id: 12, status: "pending" }), data: expect.objectContaining({ status: "running", decidedBy: "ben" }) }));
    expect(db.mcpRequest.update).toHaveBeenCalledWith({ where: { id: 12 }, data: { status: "done", result: "E-mail envoyé à Awa." } });
    expect(db.actionLog.create).toHaveBeenCalledWith({ data: expect.objectContaining({ leadId: 3, type: "marketing_followup_sent", channel: "email" }) });
    expect(db.actionLog.create).toHaveBeenCalledWith({ data: { type: "mcp_request_decided", payload: { requestId: 12, kind: "email", ok: true, by: "ben" } } });
    // A second click finds nothing to claim: no second e-mail.
    db.mcpRequest.updateMany.mockResolvedValueOnce({ count: 0 });
    expect(await decideRequest(12, true, now)).toEqual({ ok: false, error: "Demande déjà traitée ou expirée." });
    expect(mail.sendEmail).toHaveBeenCalledTimes(1);
  });

  it("une désinscription entre la préparation et la validation bloque l'envoi, et l'échec est gardé", async () => {
    db.mcpRequest.findUnique.mockResolvedValue(pending());
    db.lead.findUnique.mockResolvedValue({ ...lead, unsubscribedAt: new Date("2026-12-12T00:00:00Z") });
    const out = await decideRequest(12, true, now);
    expect(out.ok).toBe(false);
    expect(mail.sendEmail).not.toHaveBeenCalled();
    expect(db.mcpRequest.update).toHaveBeenCalledWith({ where: { id: 12 }, data: { status: "failed", result: "Cette personne n'a pas accepté d'être recontactée." } });
  });

  it("un échec du fournisseur d'e-mail est un échec, jamais « envoyé »", async () => {
    db.mcpRequest.findUnique.mockResolvedValue(pending());
    db.lead.findUnique.mockResolvedValue(lead);
    mail.sendEmail.mockResolvedValueOnce({ sent: false, reason: "RESEND_API_KEY manquante" });
    expect((await decideRequest(12, true, now)).ok).toBe(false);
    expect(db.mcpRequest.update).toHaveBeenCalledWith({ where: { id: 12 }, data: { status: "failed", result: "E-mail non envoyé : RESEND_API_KEY manquante" } });
    expect(db.actionLog.create).not.toHaveBeenCalledWith({ data: expect.objectContaining({ type: "marketing_followup_sent" }) });
  });

  it("refuser n'envoie rien", async () => {
    expect(await decideRequest(12, false, now)).toEqual({ ok: true, message: "Demande refusée : rien n’a été fait." });
    expect(db.mcpRequest.updateMany).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: "rejected" }) }));
    expect(mail.sendEmail).not.toHaveBeenCalled();
  });
});

describe("supervision et édition concurrente", () => {
  const ctxA = { clientId: "client-a", clientName: "Agent A", now };
  const ctxB = { clientId: "client-b", clientName: "Agent B", now };
  const supervise = () => {
    db.siteSetting.findUnique.mockResolvedValue({ value: ["client-a", "client-b"] });
    db.mcpClient.findUnique.mockResolvedValue({ authorizedAt: now, readOnly: false });
    db.mcpRequest.findUnique.mockResolvedValue(pending());
    db.lead.findUnique.mockResolvedValue(lead);
  };
  const edit = { subject: "Votre préparation", text: "Bonjour Awa, avez-vous pu avancer sur votre préparation ce mois-ci ?" };

  it("le destinataire ne se change pas : un argument de plus est refusé avant toute lecture", async () => {
    supervise();
    const out = await rpc([editPendingEmail], "edit_pending_email", { requestId: 12, expectedVersion: "0".repeat(64), ...edit, leadId: 99, to: "autre@example.test" });
    expect(out.error).toBe(true);
    expect(out.text).toMatch(/Paramètres invalides/);
    expect(db.mcpRequest.findUnique).not.toHaveBeenCalled();
  });

  it("un consentement retiré bloque la correction", async () => {
    supervise();
    const { version } = (await getPendingEmail.run({ requestId: 12 }, ctxA)) as { version: string; consentementValide: boolean };
    db.lead.findUnique.mockResolvedValue({ ...lead, unsubscribedAt: now });
    await expect(editPendingEmail.run({ requestId: 12, expectedVersion: version, ...edit }, ctxA)).rejects.toThrow("consentement");
    expect(db.mcpRequest.updateMany).not.toHaveBeenCalled();
  });

  it("deux superviseurs sur la même version : le premier passe, le second doit relire", async () => {
    supervise();
    const { version } = (await getPendingEmail.run({ requestId: 12 }, ctxA)) as { version: string };
    expect(((await getPendingEmail.run({ requestId: 12 }, ctxB)) as { version: string }).version).toBe(version);
    db.mcpRequest.findUniqueOrThrow.mockResolvedValue(pending({ payload: { ...followup, ...edit }, revisions: 1, humanReviewRequired: true }));
    const first = (await editPendingEmail.run({ requestId: 12, expectedVersion: version, ...edit }, ctxA)) as { modifiee: boolean; validationHumaineObligatoire: boolean; leadId: number };
    expect(first).toMatchObject({ modifiee: true, validationHumaineObligatoire: true, leadId: 3 });
    // The claim is conditional on the version read (revisions and note): optimistic concurrency.
    expect(db.mcpRequest.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ id: 12, status: "pending", revisions: 0, reviewNote: null }) }));
    // B still holds the old version; the row has moved on.
    db.mcpRequest.findUnique.mockResolvedValue(pending({ payload: { ...followup, ...edit }, revisions: 1, humanReviewRequired: true, reviewNote: "Supervision : modifiée par Agent A" }));
    await expect(editPendingEmail.run({ requestId: 12, expectedVersion: version, subject: "Autre objet", text: "Bonjour Awa, une autre version de la relance, plus longue." }, ctxB)).rejects.toThrow("a changé");
    expect(db.mcpRequest.updateMany).toHaveBeenCalledTimes(1);
    expect(mail.sendEmail).not.toHaveBeenCalled();
  });

  it("si la ligne change entre la lecture et l'écriture, rien n'est écrit ni journalisé", async () => {
    supervise();
    const { version } = (await getPendingEmail.run({ requestId: 12 }, ctxA)) as { version: string };
    db.mcpRequest.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(editPendingEmail.run({ requestId: 12, expectedVersion: version, ...edit }, ctxA)).rejects.toThrow("a changé ou a été traitée");
    expect(db.actionLog.create).not.toHaveBeenCalled();
  });

  it("une relance supervisée ne se réécrit plus par replaces et ne se décide plus sans Ben", async () => {
    db.mcpRequest.findUnique.mockResolvedValue(pending({ humanReviewRequired: true }));
    db.lead.findUnique.mockResolvedValue(lead);
    const out = await rpc(ALL_TOOLS, "request_email", { type: "followup", leadId: 3, subject: "Objet changé", text: "Bonjour Awa, une version que l'auteur voudrait imposer.", replaces: 12 }, { clientId: "pilot", clientName: "Pilote automatique", now });
    expect(out).toEqual({ error: true, text: expect.stringContaining("Demande verrouillée pour Ben") });
    expect(db.mcpRequest.updateMany).not.toHaveBeenCalled();
    for (const by of ["agent", "validator"] as const) {
      await decideRequest(12, true, now, by);
      expect(db.mcpRequest.updateMany).toHaveBeenLastCalledWith(expect.objectContaining({ where: expect.objectContaining({ humanReviewRequired: false }) }));
    }
  });

  it("une demande modifiée par Ben est verrouillée pour lui (correctif EBOS) : ni replaces ni délégation", async () => {
    db.mcpRequest.findUnique.mockResolvedValue(pending());
    expect(await editRequest(12, { subject: "Votre place en janvier", text: "Bonjour Awa, voici ce que je vous propose pour janvier." }, now)).toEqual({ ok: true, message: "Modification enregistrée.", revisions: 1 });
    expect(db.mcpRequest.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ id: 12, status: "pending", revisions: 0 }), data: expect.objectContaining({ humanReviewRequired: true, revisions: { increment: 1 } }) }));
  });
});
