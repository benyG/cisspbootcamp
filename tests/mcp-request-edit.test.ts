import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  mcpRequest: { findUnique: vi.fn(), update: vi.fn(async () => ({})), updateMany: vi.fn(async () => ({ count: 1 })) },
  marketingPost: { findUnique: vi.fn(), update: vi.fn(async () => ({})) },
  actionLog: { create: vi.fn(async () => ({})) },
  $transaction: vi.fn(async (fn: (tx: unknown) => unknown) => fn(db)),
}));
vi.mock("@/lib/db", () => ({ prisma: db }));
vi.mock("next/cache", () => ({ revalidateTag: vi.fn(), revalidatePath: vi.fn(), unstable_cache: (fn: unknown) => fn }));

import { sha256 } from "@/lib/mcp/oauth";
import { editRequest, editableFields, editedSummary } from "@/lib/mcp/request-edit";

/** Ben edits an agent's request before validating it (13/12/2026). */

const now = new Date("2026-12-13T10:00:00Z");
type Data = { payload: Record<string, unknown>; summary: string; reviewNote: string };
const updated = () => (db.mcpRequest.updateMany.mock.calls as unknown as Array<[{ data: Data }]>)[0]![0].data;
const logged = () => (db.actionLog.create.mock.calls as unknown as Array<[{ data: unknown }]>)[0]![0].data;
const pending = (over: Record<string, unknown>) => ({ id: 4, status: "pending", expiresAt: new Date("2026-12-20T00:00:00Z"), reviewNote: null, revisions: 0, ...over });

describe("modifier une demande avant de la valider", () => {
  beforeEach(() => vi.clearAllMocks());

  it("ne propose de modifier que les textes destinés à quelqu'un", () => {
    expect(editableFields("email", { type: "followup" }).map((f) => f.key)).toEqual(["subject", "text"]);
    expect(editableFields("email", { type: "session_reminder" })).toEqual([]);
    expect(editableFields("diagnosis", { decision: "set_aside" })).toEqual([]);
    expect(editableFields("linkedin", {}).map((f) => f.key)).toEqual(["text"]);
    expect(editableFields("price", { amountUsd: 10 })).toEqual([]);
    expect(editableFields("payment", {})).toEqual([]);
  });

  it("remplace l'ancien texte dans le résumé", () => {
    expect(editedSummary("À Awa\nObjet : Bonjour\n\nVieux texte", { subject: "Bonjour", text: "Vieux texte" }, { subject: "Bonsoir", text: "Nouveau texte" })).toBe("À Awa\nObjet : Bonsoir\n\nNouveau texte");
  });

  it("enregistre un e-mail modifié, le revalide, garde les deux versions au journal et retire la délégation", async () => {
    db.mcpRequest.findUnique.mockResolvedValue(pending({ kind: "email", payload: { type: "followup", leadId: 3, subject: "Bonjour", text: "Un texte de relance assez long pour passer." }, summary: "À Awa\nObjet : Bonjour\n\nUn texte de relance assez long pour passer." }));
    const r = await editRequest(4, { subject: "Votre place en janvier", text: "Bonjour Awa, il reste deux places dans la cohorte de janvier." }, now);
    expect(r).toEqual({ ok: true, message: "Modification enregistrée.", revisions: 1 });
    const data = updated();
    expect(data.payload).toMatchObject({ type: "followup", leadId: 3, subject: "Votre place en janvier" });
    expect(data.summary).toContain("Objet : Votre place en janvier");
    expect(data.reviewNote).toMatch(/Modifiée par Ben.*délégation ne s’applique plus/);
    expect(logged()).toMatchObject({ type: "mcp_request_edited", payload: { before: { subject: "Bonjour" }, after: { subject: "Votre place en janvier" } } });
  });

  it("refuse un texte trop court comme pour l'agent, sans rien changer", async () => {
    db.mcpRequest.findUnique.mockResolvedValue(pending({ kind: "email", payload: { type: "followup", leadId: 3, subject: "Bonjour", text: "Un texte de relance assez long pour passer." }, summary: "" }));
    const r = await editRequest(4, { subject: "Bonjour", text: "Trop court" }, now);
    expect(r.ok).toBe(false);
    expect(db.mcpRequest.updateMany).not.toHaveBeenCalled();
  });

  it("modifie le texte d'un post LinkedIn et met à jour son empreinte", async () => {
    const old = "Le texte du post proposé par l'agent.";
    db.mcpRequest.findUnique.mockResolvedValue(pending({ kind: "linkedin", payload: { postId: 9, textSha: sha256(old) }, summary: `Post n°9\n\n${old}` }));
    db.marketingPost.findUnique.mockResolvedValue({ text: old });
    const r = await editRequest(4, { text: "Le texte corrigé par Ben avant publication." }, now);
    expect(r.ok).toBe(true);
    expect(db.marketingPost.update).toHaveBeenCalledWith({ where: { id: 9 }, data: { text: "Le texte corrigé par Ben avant publication." } });
    expect(updated().payload.textSha).toBe(sha256("Le texte corrigé par Ben avant publication."));
  });

  it("refuse de modifier une demande traitée ou sans texte", async () => {
    db.mcpRequest.findUnique.mockResolvedValue(pending({ kind: "email", status: "done", payload: { type: "followup" }, summary: "" }));
    expect((await editRequest(4, {}, now)).ok).toBe(false);
    db.mcpRequest.findUnique.mockResolvedValue(pending({ kind: "price", payload: { program: "cc", tier: "a", amountUsd: 10 }, summary: "" }));
    expect(await editRequest(4, { amountUsd: "1" }, now)).toEqual({ ok: false, error: expect.stringMatching(/ne se modifie pas/) });
  });
});
