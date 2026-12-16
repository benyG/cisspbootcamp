import { beforeEach, describe, expect, it, vi } from "vitest";

// site_settings in memory with its primary key: the author marks, the dedupe marks and the supervisors' list.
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
    update: vi.fn(async () => ({})),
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
  mcpClient: { findUnique: vi.fn(async () => ({ authorizedAt: new Date("2026-12-01"), readOnly: false }) as unknown) },
  mcpRequest: {
    findUnique: vi.fn(async () => null as unknown),
    updateMany: vi.fn(async () => ({ count: 1 })),
    update: vi.fn(async () => ({})),
    create: vi.fn(),
  },
  lead: { findUnique: vi.fn(async () => null as unknown) },
  actionLog: { create: vi.fn(async () => ({})) },
  $transaction: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) => fn(db)),
}));
vi.mock("@/lib/db", () => ({ prisma: db }));
vi.mock("@/lib/mcp/delegation-server", () => ({ applyDelegation: vi.fn(async () => ({ by: "ben", note: null })) }));
vi.mock("@/lib/registration", () => ({ markRegistrationPaid: vi.fn(), markBalancePaid: vi.fn(), registerByAdmin: vi.fn() }));
vi.mock("next/cache", () => ({ revalidateTag: vi.fn(), revalidatePath: vi.fn(), unstable_cache: (fn: unknown) => fn }));

import { itemRefusal } from "@/lib/mcp/approve";
import { ALL_TOOLS } from "@/lib/mcp/catalog";
import { handleMessage } from "@/lib/mcp/protocol";
import { isRequestSupervisor, resolveRequestSupervisors } from "@/lib/mcp/request-supervisors";
import { changedFields, refuseRequestByAgent, requestMarkName, reviseRequest } from "@/lib/mcp/requests";
import { pilotAllows } from "@/lib/pilot/rules";

/**
 * Ben, 16/12/2026: « pourquoi est-ce que tu n'arrives pas à refuser toi-même ? »
 * and « si je pouvais juste aller quelque part et puis te donner le privilège ».
 * Only a request's author could amend it, and no agent could refuse one: the
 * only way out of another agent's draft was Ben's click.
 */

const now = new Date("2026-12-16T18:00:00Z");
const author = { clientId: "mcp_author", clientName: "Agent auteur" };
const sup = { clientId: "mcp_sup", clientName: "Agent superviseur" };
const payload = { type: "followup", leadId: 3, subject: "Votre place", text: "Bonjour Awa, voici la suite de notre échange." };
const pending = (over: Record<string, unknown> = {}) => ({ id: 12, status: "pending", expiresAt: new Date("2026-12-20T00:00:00Z"), kind: "email", tool: "request_email", payload, clientName: "Agent auteur", reviewNote: null, revisions: 0, humanReviewRequired: false, ...over });
const set = (key: string, value: unknown) => marks.set(key, { key, value, updatedAt: new Date() });
const grant = (...ids: string[]) => set("mcp_request_supervisors", ids);
const updateData = () => (db.mcpRequest.updateMany.mock.calls as unknown as Array<[{ where: Record<string, unknown>; data: Record<string, unknown> }]>)[0]![0];
const logged = (type: string) => (db.actionLog.create.mock.calls as unknown as Array<[{ data: { type: string; payload: Record<string, unknown> } }]>).map((c) => c[0].data).find((d) => d.type === type);

beforeEach(() => {
  vi.clearAllMocks();
  marks.clear();
  set("lease:mcpauthor:12", { clientId: author.clientId, clientName: author.clientName });
  db.mcpClient.findUnique.mockResolvedValue({ authorizedAt: new Date("2026-12-01"), readOnly: false });
});

describe("le droit de supervision des demandes", () => {
  it("n'est accordé à personne par défaut", async () => {
    expect(resolveRequestSupervisors(null)).toEqual([]);
    expect(resolveRequestSupervisors({ mcp_sup: true })).toEqual([]);
    expect(await isRequestSupervisor(sup.clientId)).toBe(false);
  });

  it("vaut dès l'appel suivant, sans reconnexion, et cesse dès qu'il est retiré", async () => {
    grant(sup.clientId);
    expect(await isRequestSupervisor(sup.clientId)).toBe(true);
    grant();
    expect(await isRequestSupervisor(sup.clientId)).toBe(false);
  });

  it("ne vaut pas pour une application en lecture seule ou déconnectée, ni pour le pilote", async () => {
    grant(sup.clientId, "pilot");
    db.mcpClient.findUnique.mockResolvedValueOnce({ authorizedAt: new Date("2026-12-01"), readOnly: true });
    expect(await isRequestSupervisor(sup.clientId)).toBe(false);
    db.mcpClient.findUnique.mockResolvedValueOnce({ authorizedAt: null, readOnly: false });
    expect(await isRequestSupervisor(sup.clientId)).toBe(false);
    db.mcpClient.findUnique.mockResolvedValueOnce(null);
    expect(await isRequestSupervisor("pilot")).toBe(false);
  });
});

describe("modifier la demande d'un autre agent", () => {
  const changed = { ...payload, leadId: 4, subject: "Votre place, corrigée" };

  it("reste refusé sans le droit de supervision", async () => {
    db.mcpRequest.findUnique.mockResolvedValueOnce(pending());
    const out = await reviseRequest(12, "email", changed, "E-mail", sup, now, "request_email");
    expect(out).toEqual({ ok: false, error: expect.stringContaining("seul son auteur") });
    expect(db.mcpRequest.updateMany).not.toHaveBeenCalled();
  });

  it("est permis au superviseur, verrouille la demande pour le clic de Ben et dit ce qui a changé", async () => {
    grant(sup.clientId);
    db.mcpRequest.findUnique.mockResolvedValueOnce(pending());
    const out = await reviseRequest(12, "email", changed, "E-mail corrigé", sup, now, "request_email");
    expect(out).toMatchObject({ ok: true, row: { id: 12, revisions: 1, humanReviewRequired: true } });
    const { where, data } = updateData();
    expect(where).toMatchObject({ id: 12, status: "pending", humanReviewRequired: false, revisions: 0 });
    expect(data).toMatchObject({ humanReviewRequired: true, revisions: { increment: 1 } });
    expect(String(data.reviewNote)).toContain("Modifiée par le superviseur Agent superviseur");
    expect(String(data.reviewNote)).toContain("Destinataire ou cible changé : leadId");
    // The author stays recorded, and the dedupe key stays its author's.
    expect((marks.get("lease:mcpauthor:12")!.value as { clientId: string }).clientId).toBe(author.clientId);
    expect((marks.get(`lease:${requestMarkName("email", author.clientId, changed)}`)?.value as { requestId: number }).requestId).toBe(12);
    expect(logged("mcp_request_supervised")?.payload).toMatchObject({ requestId: 12, clientId: sup.clientId, authorClientId: author.clientId, changed: ["leadId", "subject"] });
  });

  it("ne se valide plus sur un lien présenté par un agent une fois supervisée", () => {
    const row = { id: 12, kind: "email", status: "pending", expiresAt: new Date("2026-12-20"), revisions: 1, summary: "E-mail corrigé", humanReviewRequired: true };
    expect(itemRefusal(row, { id: 12, revisions: 1, summarySha: "0".repeat(64) }, "ben_chat", now)).toBeTruthy();
  });

  it("laisse l'auteur modifier la sienne sans la verrouiller", async () => {
    db.mcpRequest.findUnique.mockResolvedValueOnce(pending());
    const out = await reviseRequest(12, "email", changed, "E-mail", author, now, "request_email");
    expect(out).toMatchObject({ ok: true });
    expect(updateData().data.humanReviewRequired).toBeUndefined();
    expect(String(updateData().data.reviewNote)).toContain("Modifiée par l'agent Agent auteur");
  });

  it("refuse à l'auteur une demande déjà verrouillée, mais la laisse corriger au superviseur", async () => {
    db.mcpRequest.findUnique.mockResolvedValueOnce(pending({ humanReviewRequired: true }));
    expect((await reviseRequest(12, "email", changed, "E-mail", author, now, "request_email")).ok).toBe(false);
    grant(sup.clientId);
    db.mcpRequest.findUnique.mockResolvedValueOnce(pending({ humanReviewRequired: true }));
    expect((await reviseRequest(12, "email", changed, "E-mail", sup, now, "request_email")).ok).toBe(true);
    expect(updateData().where).toMatchObject({ humanReviewRequired: true });
  });

  it("nomme les arguments changés", () => {
    expect(changedFields(payload, payload)).toEqual([]);
    expect(changedFields(payload, { ...payload, text: "autre" })).toEqual(["text"]);
  });
});

describe("refuser une demande en attente", () => {
  it("permet à l'auteur de refuser la sienne, avec la raison gardée et journalisée", async () => {
    db.mcpRequest.findUnique.mockResolvedValueOnce(pending());
    const out = await refuseRequestByAgent(12, "Le prospect a déjà répondu.", author, now);
    expect(out).toMatchObject({ ok: true, message: expect.stringContaining("Refus définitif") });
    const { where, data } = updateData();
    expect(where).toMatchObject({ id: 12, status: "pending", expiresAt: { gt: now } });
    expect(data).toMatchObject({ status: "rejected", decidedBy: "agent_refusal", result: expect.stringContaining("Le prospect a déjà répondu.") });
    expect(logged("mcp_request_refused_by_agent")?.payload).toMatchObject({ requestId: 12, clientId: author.clientId, own: true, supervisor: false, reason: "Le prospect a déjà répondu." });
  });

  it("refuse de refuser la demande d'un autre agent sans le droit, et l'accepte avec", async () => {
    db.mcpRequest.findUnique.mockResolvedValue(pending());
    expect(await refuseRequestByAgent(12, "Doublon d'une autre relance.", sup, now)).toEqual({ ok: false, error: expect.stringContaining("supervision des demandes") });
    expect(db.mcpRequest.updateMany).not.toHaveBeenCalled();
    grant(sup.clientId);
    expect((await refuseRequestByAgent(12, "Doublon d'une autre relance.", sup, now)).ok).toBe(true);
    expect(String(updateData().data.result)).toContain("Refusée par le superviseur Agent superviseur");
  });

  it("exige une raison et ne touche pas une demande déjà traitée ou expirée", async () => {
    db.mcpRequest.findUnique.mockResolvedValue(pending());
    expect((await refuseRequestByAgent(12, "  ", author, now)).ok).toBe(false);
    db.mcpRequest.findUnique.mockResolvedValueOnce(pending({ status: "done" }));
    expect((await refuseRequestByAgent(12, "Plus utile.", author, now)).ok).toBe(false);
    db.mcpRequest.findUnique.mockResolvedValueOnce(pending({ expiresAt: now }));
    expect((await refuseRequestByAgent(12, "Plus utile.", author, now)).ok).toBe(false);
    expect(db.mcpRequest.updateMany).not.toHaveBeenCalled();
  });

  it("ne refuse rien si l'auteur ne peut pas être lu (fail-closed)", async () => {
    db.mcpRequest.findUnique.mockResolvedValueOnce(pending());
    db.siteSetting.findUnique.mockRejectedValueOnce(new Error("connexion perdue"));
    expect(await refuseRequestByAgent(12, "Plus utile.", author, now)).toEqual({ ok: false, error: expect.stringContaining("non vérifiable") });
    expect(db.mcpRequest.updateMany).not.toHaveBeenCalled();
  });

  it("est un outil d'écriture du catalogue, appelable par un agent connecté, jamais par le pilote", async () => {
    const tool = ALL_TOOLS.find((t) => t.name === "refuse_request");
    expect(tool?.level).toBe("write");
    expect(pilotAllows("on", tool!)).toBe(false);
    db.mcpRequest.findUnique.mockResolvedValueOnce(pending());
    const res = await handleMessage({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "refuse_request", arguments: { requestId: 12, reason: "Le prospect a déjà répondu." } } }, { ...author, now }, ALL_TOOLS);
    const r = res?.result as { content: Array<{ text: string }>; isError?: boolean };
    expect(r.isError).toBeFalsy();
    expect(JSON.parse(r.content[0]!.text)).toMatchObject({ demande: 12, statut: "refusée" });
  });
});
