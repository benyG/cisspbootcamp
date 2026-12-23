import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  mcpRequest: { findUnique: vi.fn(), updateMany: vi.fn(async () => ({ count: 1 })) },
  prospect: { findUnique: vi.fn(), updateMany: vi.fn(async () => ({ count: 1 })) },
  marketingPost: { findUnique: vi.fn(), update: vi.fn(async () => ({})) },
  actionLog: { create: vi.fn(async () => ({})) },
  $transaction: vi.fn(async (fn: (tx: unknown) => unknown) => fn(db)),
}));
const who = vi.hoisted(() => ({ author: "client-auteur", supervisor: false }));
vi.mock("@/lib/db", () => ({ prisma: db }));
vi.mock("next/cache", () => ({ revalidateTag: vi.fn(), revalidatePath: vi.fn(), unstable_cache: (fn: unknown) => fn }));
vi.mock("@/lib/mcp/request-supervisors", () => ({ isRequestSupervisor: vi.fn(async () => who.supervisor) }));
vi.mock("@/lib/mcp/requests", async (orig) => ({ ...(await orig<typeof import("@/lib/mcp/requests")>()), requestAuthors: vi.fn(async (ids: number[]) => new Map(ids.map((i) => [i, who.author]))) }));

import { editRequest, editRequestByAgent, editableFields } from "@/lib/mcp/request-edit";
import { editRequestTool } from "@/lib/mcp/tools-request-edit";
import { fingerprintOf } from "@/lib/prospects/server";

/** Ben, 23/12/2026: every request with text can be corrected, by him or by an AI with the rights. */

const now = new Date("2026-12-23T10:00:00Z");
const BODY = "Bonjour,\n\nVotre article du 11 juin parle de l'IA dans les PME. Nous proposons un diagnostic des usages, puis un plan simple. Échange de 20 minutes : {{lien}}\n\nL'équipe Bâtisseur IA";
const file = (over: Record<string, unknown> = {}) => {
  const base = {
    id: 7, brandId: "ia", status: "pending", organization: "Org", domain: "org.example", country: "BE", score: 65, contactRole: "Info", contactSourceUrl: "https://org.example/",
    contactEmail: "info@org.example", need: "Aider les PME", needStatus: "confirmed", emailSubject: "Votre article sur l'IA", emailBody: BODY, unsubscribeToken: "a".repeat(48), attachments: [], requestId: 40, ...over,
  };
  return { ...base, approvedHash: fingerprintOf(base) };
};
const request = (over: Record<string, unknown> = {}) => ({ id: 40, kind: "prospect_email", status: "pending", expiresAt: new Date("2026-12-30T00:00:00Z"), reviewNote: null, revisions: 0, humanReviewRequired: false, summary: "Courriel de prospection B2B\nObjet : Votre article sur l'IA", ...over });
type Data = { payload: Record<string, unknown>; summary: string; reviewNote: string; humanReviewRequired?: boolean };
const updated = () => (db.mcpRequest.updateMany.mock.calls as unknown as Array<[{ data: Data }]>)[0]![0].data;
const NEW_BODY = "Bonjour,\n\nLe 11 juin, vous encouragiez vos membres à passer à l'IA. Beaucoup ne savent pas par où commencer : un diagnostic de deux heures leur donne trois usages concrets. Vingt minutes pour en parler ? {{lien}}\n\nL'équipe Bâtisseur IA";

describe("corriger le texte d'une demande", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    who.author = "client-auteur";
    who.supervisor = false;
    const f = file();
    db.prospect.findUnique.mockResolvedValue(f);
    db.mcpRequest.findUnique.mockResolvedValue(request({ payload: { prospectId: 7, hash: f.approvedHash } }));
  });

  it("le courriel de prospection se modifie (objet et texte)", () => {
    expect(editableFields("prospect_email", {}).map((f) => f.key)).toEqual(["subject", "text"]);
    expect(editableFields("cohorts_personal_refuse", {}).map((f) => f.key)).toEqual(["note"]);
  });

  it("Ben corrige un courriel de prospection : texte du dossier, empreinte recalculée des deux côtés, résumé refait", async () => {
    const r = await editRequest(40, { subject: "Vos membres et l'IA", text: NEW_BODY }, now, 0);
    expect(r).toMatchObject({ ok: true, revisions: 1 });
    const hash = fingerprintOf({ ...file(), emailSubject: "Vos membres et l'IA", emailBody: NEW_BODY });
    expect(updated().payload).toEqual({ prospectId: 7, hash });
    expect(updated().summary).toContain("Objet : Vos membres et l'IA");
    expect(updated().summary).toContain(`Empreinte : ${hash.slice(0, 16)}`);
    expect(updated().humanReviewRequired).toBe(true);
    expect(db.prospect.updateMany).toHaveBeenCalledWith({ where: { id: 7, status: "pending", requestId: 40, approvedHash: file().approvedHash }, data: { emailSubject: "Vos membres et l'IA", emailBody: NEW_BODY, approvedHash: hash } });
  });

  it("refuse un texte trop court, et un dossier changé depuis la demande", async () => {
    expect((await editRequest(40, { subject: "Vos membres et l'IA", text: "Trop court {{lien}}" }, now)).ok).toBe(false);
    db.prospect.findUnique.mockResolvedValue({ ...file(), approvedHash: "b".repeat(64) });
    expect(await editRequest(40, { subject: "Vos membres et l'IA", text: NEW_BODY }, now)).toMatchObject({ ok: false, error: expect.stringMatching(/dossier a changé/) });
    expect(db.mcpRequest.updateMany).not.toHaveBeenCalled();
  });

  it("l'agent auteur corrige sa demande : elle reste décidable comme avant", async () => {
    const r = await editRequestByAgent(40, { subject: "Vos membres et l'IA", text: NEW_BODY }, 0, { clientId: "client-auteur", clientName: "Claude" }, now);
    expect(r.ok).toBe(true);
    expect(updated().humanReviewRequired).toBeUndefined();
    expect(updated().reviewNote).toMatch(/Texte corrigé par Claude/);
  });

  it("un autre agent ne corrige qu'avec la supervision, et la demande attend alors le clic de Ben", async () => {
    const actor = { clientId: "autre", clientName: "Autre IA" };
    expect(await editRequestByAgent(40, { subject: "Vos membres et l'IA", text: NEW_BODY }, 0, actor, now)).toMatchObject({ ok: false, error: expect.stringMatching(/supervision des demandes/) });
    expect(db.mcpRequest.updateMany).not.toHaveBeenCalled();
    who.supervisor = true;
    expect((await editRequestByAgent(40, { subject: "Vos membres et l'IA", text: NEW_BODY }, 0, actor, now)).ok).toBe(true);
    expect(updated().humanReviewRequired).toBe(true);
    expect(updated().reviewNote).toMatch(/validation de Ben obligatoire/);
  });

  it("une demande verrouillée pour Ben ne se corrige qu'avec la supervision, même par son auteur", async () => {
    db.mcpRequest.findUnique.mockResolvedValue(request({ humanReviewRequired: true, payload: { prospectId: 7, hash: file().approvedHash } }));
    expect(await editRequestByAgent(40, { subject: "Vos membres et l'IA", text: NEW_BODY }, 0, { clientId: "client-auteur", clientName: "Claude" }, now)).toMatchObject({ ok: false, error: expect.stringMatching(/verrouillée/) });
  });

  it("une version périmée n'écrase rien", async () => {
    expect(await editRequestByAgent(40, { subject: "Vos membres et l'IA", text: NEW_BODY }, 3, { clientId: "client-auteur", clientName: "Claude" }, now)).toMatchObject({ ok: false, error: expect.stringMatching(/relisez-la/) });
  });

  it("edit_request ne touche ni au destinataire ni aux champs qui ne sont pas du texte", async () => {
    await expect(editRequestTool.run({ requestId: 40, version: 0, champs: { to: "x@y.z" } }, { clientId: "client-auteur", clientName: "Claude", now })).rejects.toThrow(/non modifiable/);
    db.mcpRequest.findUnique.mockResolvedValue(request({ kind: "price", payload: { program: "cc", tier: "a", amountUsd: 10 } }));
    await expect(editRequestTool.run({ requestId: 40, version: 0, champs: { amountUsd: "1" } }, { clientId: "client-auteur", clientName: "Claude", now })).rejects.toThrow(/Champs possibles : aucun/);
  });
});
