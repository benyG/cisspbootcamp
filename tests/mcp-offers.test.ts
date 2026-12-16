import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => {
  const fn = (value: unknown = null) => vi.fn<(...args: unknown[]) => Promise<unknown>>(async () => value);
  const db = {
    service: { findUnique: fn(), findMany: fn([]), update: fn({}) },
    servicePrice: { upsert: fn({}) },
    serviceOrder: { findMany: fn([]) },
    pricingTier: { findMany: fn([{ code: "africa" }, { code: "intl" }]) },
    booking: { findUnique: fn(), update: fn({}) },
    actionLog: { create: fn({}), count: fn(0) },
    quoteRequest: { findUnique: fn(), findMany: fn([]), update: fn({}), delete: fn({}) },
    enterpriseRequest: { findUnique: fn(), findMany: fn([]), update: fn({}), delete: fn({}) },
    sequence: { upsert: fn({ value: 7 }) },
    siteSetting: { findUnique: fn(), create: fn({}), update: fn({}), upsert: fn({}) },
    siteQuestion: { findUnique: fn(), findMany: fn([]), update: fn({}) },
    lead: { findUnique: fn(), update: fn({}) },
    document: { findMany: fn([]) },
    promoCode: { findUnique: fn(), create: fn({}), update: fn({}), findMany: fn([]) },
    testimonial: { findUnique: fn(), findMany: fn([]), create: fn({ id: 31 }), update: fn({ id: 30 }), delete: fn({}) },
    mcpRequest: { create: fn({ id: 12, expiresAt: new Date("2026-12-05T10:00:00Z") }), updateMany: fn({ count: 1 }), findUnique: fn(), update: fn({}) },
    $transaction: vi.fn(async (arg: unknown): Promise<unknown> => (typeof arg === "function" ? (arg as (tx: unknown) => unknown)(db) : arg)),
  };
  return db;
});
vi.mock("@/lib/db", () => ({ prisma: db }));
// Delegation is tested in tests/mcp-delegation.test.ts: here every request waits for Ben.
vi.mock("@/lib/mcp/delegation-server", () => ({ applyDelegation: vi.fn(async () => ({ by: "ben", note: null })) }));
vi.mock("next/cache", () => ({ revalidateTag: vi.fn(), revalidatePath: vi.fn(), unstable_cache: (fn: unknown) => fn }));
vi.mock("@/lib/site-settings", () => ({ loadSiteSettings: async () => ({ company: { paymentTerms: "50 % à la commande." } }) }));
const onboarding = vi.hoisted(() => ({ sendOnboardingDocuments: vi.fn(async () => ({ ok: true, documents: 1 })) }));
vi.mock("@/lib/onboarding", () => onboarding);
const deposit = vi.hoisted(() => ({ markDepositPaid: vi.fn(async () => ({ ok: true, alreadyPaid: false })) }));
vi.mock("@/lib/enterprise-server", async (importOriginal) => ({ ...(await importOriginal<object>()), markDepositPaid: deposit.markDepositPaid }));
// Until the kinds are merged into the registry (lib/mcp/request-kinds/index.ts), register them here.
vi.mock("@/lib/mcp/request-kinds", async () => ({ DOMAIN_KINDS: (await import("@/lib/mcp/request-kinds/offers")).OFFERS_KINDS }));

import { DEFAULT_OFFER } from "@/lib/enterprise";
import { handleMessage, toolListing } from "@/lib/mcp/protocol";
import { OFFERS_KINDS, catalogSha } from "@/lib/mcp/request-kinds/offers";
import { decideRequest } from "@/lib/mcp/requests";
import { OFFERS_TOOLS } from "@/lib/mcp/tools-offers";

const now = new Date("2026-11-28T10:00:00Z");
const ctx = { clientId: "mcp_x", clientName: "Claude", now };
const call = async (name: string, args: object) => {
  const res = await handleMessage({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }, ctx, OFFERS_TOOLS);
  const r = res?.result as { content: Array<{ text: string }>; isError?: boolean };
  return { error: !!r.isError, text: r.content[0]!.text };
};
const saved = () => (db.mcpRequest.create.mock.calls.at(-1) as unknown as [{ data: { kind: string; summary: string; payload: object } }])[0].data;
/** Ben clicks « Valider » on the request just prepared. */
const approve = async () => {
  const { kind, payload } = saved();
  db.mcpRequest.findUnique.mockResolvedValueOnce({ kind, payload });
  return decideRequest(12, true, now);
};

const QUOTE = { id: 4, organization: "Banque Atlantique", country: "CI", contactName: "Awa Koné", jobTitle: "RSSI", email: "awa@banque.test", phone: null, certification: "cissp", format: "online", headcount: "6-10", timing: "3m", need: "Former l'équipe sécurité.", status: "new", note: "Ancienne note", offer: null, quoteNumber: null, createdAt: now };
const ENTERPRISE = { id: 9, token: "tok", leadId: 3, organization: "Orange Boutique", country: "SN", contactName: "Moussa Diop", jobTitle: null, email: "m@ob.test", size: "10-50", functions: ["service"], need: "Répondre plus vite", dataOnSite: false, status: "new", note: null, proposal: null, quoteNumber: null, depositUsd: null, depositReference: null, depositPaidAt: null, depositMethod: null, depositNote: null, createdAt: now, lead: { id: 3, bookings: [] } };

describe("MCP offers, quotes and leads", () => {
  beforeEach(() => vi.clearAllMocks());

  it("lists object schemas with the right level, and domain-prefixed kinds", () => {
    expect(OFFERS_TOOLS.length).toBe(17);
    expect(new Set(OFFERS_TOOLS.map((t) => t.name)).size).toBe(17);
    for (const t of toolListing(OFFERS_TOOLS)) {
      expect(t.inputSchema.type).toBe("object");
      expect(t.inputSchema).not.toHaveProperty("oneOf");
      expect(t.inputSchema).not.toHaveProperty("anyOf");
    }
    const level = Object.fromEntries(OFFERS_TOOLS.map((t) => [t.name, t.level]));
    for (const [name, l] of Object.entries(level)) expect(l === "request").toBe(name.startsWith("request_"));
    expect(["consulting_services", "company_requests", "site_questions", "list_testimonials"].map((n) => level[n])).toEqual(["read", "read", "read", "read"]);
    expect(Object.keys(OFFERS_KINDS).every((k) => k.startsWith("offers_"))).toBe(true);
    for (const n of ["testimonial_draft", "request_testimonial_publish"]) expect(OFFERS_TOOLS.find((t) => t.name === n)!.description).toContain("ne jamais en inventer");
  });

  it("request_promo_code only prepares a discount; Ben's yes creates or activates it", async () => {
    expect((await call("request_promo_code", { action: "create_partner", code: "x", label: "P", percent: 10 })).text).toContain("3 à 24");
    db.promoCode.findUnique.mockResolvedValueOnce({ active: true, percent: 10, label: "P" });
    expect((await call("request_promo_code", { action: "create_partner", code: "partner10", label: "P", percent: 10 })).text).toContain("existe déjà");
    const r = await call("request_promo_code", { action: "create_partner", code: "partner10", label: "Club Sécu", percent: 10, validUntil: "2027-01-31" });
    expect(r.error).toBe(false);
    expect(saved()).toMatchObject({ kind: "offers_promo_code", payload: { action: "create_partner", code: "PARTNER10", label: "Club Sécu", percent: 10, program: null, validUntil: "2027-01-31", maxUses: null } });
    expect(saved().summary).toContain("10 % de remise");
    expect(db.promoCode.create).not.toHaveBeenCalled();
    db.promoCode.findUnique.mockResolvedValueOnce(null);
    expect(await approve()).toEqual({ ok: true, message: "Code PARTNER10 créé." });
    expect(db.promoCode.create).toHaveBeenCalledWith({ data: expect.objectContaining({ code: "PARTNER10", percent: 10, kind: "partner" }) });

    db.promoCode.findUnique.mockResolvedValueOnce({ active: false, percent: 15, label: "Club" });
    expect((await call("request_promo_code", { action: "activate", code: "club15" })).error).toBe(false);
    expect(saved().payload).toEqual({ action: "activate", code: "CLUB15" });
    db.promoCode.findUnique.mockResolvedValueOnce({ id: 4, code: "CLUB15", active: false });
    expect(await approve()).toEqual({ ok: true, message: "Code CLUB15 activé." });
    expect(db.promoCode.update).toHaveBeenCalledWith({ where: { id: 4 }, data: { active: true } });
  });

  it("consulting_services lists services and refuses an unknown order", async () => {
    db.service.findMany.mockResolvedValueOnce([{ code: "bilan", name: "Bilan", active: true, sessions: 1, sessionMinutes: 60, creditable: true, prices: [{ tier: "africa", amountUsd: 5000, netticketTicketCode: "T1" }] }]);
    const r = await call("consulting_services", {});
    expect(r.error).toBe(false);
    expect(JSON.parse(r.text).services[0]).toMatchObject({ code: "bilan", prix: [{ palier: "africa", montant: "50 USD", codeNetticket: "T1" }] });
    expect((await call("consulting_services", { orderId: 5 })).text).toBe("Aucune commande de conseil n°5.");
  });

  it("company_requests shows the catalogue, a quote with its draft offer, and refuses an unknown request", async () => {
    expect(JSON.parse((await call("company_requests", { type: "catalog" })).text).marches).toHaveLength(5);
    db.quoteRequest.findUnique.mockResolvedValueOnce(QUOTE);
    const q = JSON.parse((await call("company_requests", { type: "quotes", id: 4 })).text);
    expect(q.offre).toMatchObject({ enregistree: false, organization: "Banque Atlantique", participants: 6, paymentTerms: "50 % à la commande." });
    expect((await call("company_requests", { type: "enterprise", id: 99 })).text).toBe("Aucune demande entreprise n°99.");
  });

  it("site_questions and list_testimonials read only", async () => {
    db.siteQuestion.findMany.mockResolvedValueOnce([{ id: 2, email: "x@y.test", question: "Le prix ?", createdAt: now, answeredAt: null }]);
    expect(JSON.parse((await call("site_questions", {})).text)[0]).toMatchObject({ questionId: 2, question: "Le prix ?" });
    expect(db.siteQuestion.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { answeredAt: null } }));
    db.testimonial.findMany.mockResolvedValueOnce([{ id: 1, name: "Awa", role: null, country: "CI", text: "x".repeat(30), videoUrl: null, published: true, sortOrder: 0, updatedAt: now }]);
    expect(JSON.parse((await call("list_testimonials", {})).text)[0]).toMatchObject({ id: 1, publie: true });
  });

  it("quotes: update keeps the note when absent, save_offer numbers the offer; refusals", async () => {
    db.quoteRequest.findUnique.mockResolvedValue(QUOTE);
    expect((await call("quotes", { action: "update", quoteId: 4, status: "sent" })).error).toBe(false);
    expect(db.quoteRequest.update).toHaveBeenCalledWith({ where: { id: 4 }, data: { status: "sent", note: "Ancienne note" } });
    const r = await call("quotes", { action: "save_offer", quoteId: 4, offer: { priceUsd: 1200 }, markSent: true });
    expect(r.error).toBe(false);
    expect(JSON.parse(r.text)).toMatchObject({ number: "DEV-000007", total: "7200 USD" });
    const data = (db.quoteRequest.update.mock.calls.at(-1) as unknown as [{ data: { status: string; offer: { priceUsd: number; reference: string } } }])[0].data;
    expect(data).toMatchObject({ status: "sent", offer: { priceUsd: 1200, reference: "DEV-000007" } });
    expect((await call("quotes", { action: "update", quoteId: 4 })).text).toBe("Donnez status et/ou note.");
    db.quoteRequest.findUnique.mockResolvedValue(null);
    expect((await call("quotes", { action: "update", quoteId: 8, note: "x" })).text).toBe("Aucune demande de devis n°8.");
  });

  it("enterprise_requests: save_proposal from the draft, prepare_deposit needs a saved proposal", async () => {
    db.enterpriseRequest.findUnique.mockResolvedValue(ENTERPRISE);
    const r = await call("enterprise_requests", { action: "save_proposal", requestId: 9, proposal: { lines: [{ code: "pilot", priceUsd: 4000 }] } });
    expect(r.error).toBe(false);
    expect(JSON.parse(r.text)).toMatchObject({ numero: "DEV-000007", totaux: { acompte: "2 000 USD" } });
    const data = (db.enterpriseRequest.update.mock.calls[0] as unknown as [{ data: { proposal: { lines: unknown[] }; status: string } }])[0].data;
    expect(data.proposal.lines).toEqual([{ code: "pilot", priceUsd: 400_000 }]);
    expect(data.status).toBe("proposal");
    expect((await call("enterprise_requests", { action: "prepare_deposit", requestId: 9 })).text).toBe("Enregistrez d’abord la proposition.");
  });

  it("consulting_session_outcome, mark_question_answered and record_invite_to_book use the shared code", async () => {
    db.booking.findUnique.mockResolvedValueOnce({ id: 6, leadId: 3, kind: "consulting" });
    expect((await call("consulting_session_outcome", { bookingId: 6, outcome: "no_show" })).error).toBe(false);
    expect(db.booking.update).toHaveBeenCalledWith({ where: { id: 6 }, data: { status: "no_show" } });
    db.booking.findUnique.mockResolvedValueOnce({ id: 7, leadId: 3, kind: "discovery" });
    expect((await call("consulting_session_outcome", { bookingId: 7, outcome: "done" })).text).toBe("Aucune séance de conseil n°7.");

    db.siteQuestion.findUnique.mockResolvedValueOnce({ answeredAt: null });
    expect((await call("mark_question_answered", { questionId: 2 })).error).toBe(false);
    expect(db.siteQuestion.update).toHaveBeenCalledWith({ where: { id: 2 }, data: { answeredAt: now } });
    expect((await call("mark_question_answered", { questionId: 3 })).text).toBe("Aucune question n°3.");

    db.lead.findUnique.mockResolvedValueOnce({ id: 3 });
    expect((await call("record_invite_to_book", { leadId: 3 })).error).toBe(false);
    expect(db.actionLog.create).toHaveBeenCalledWith({ data: { leadId: 3, type: "invited_to_book", channel: "whatsapp" } });
    expect((await call("record_invite_to_book", { leadId: 4 })).text).toBe("Aucun prospect n°4.");
  });

  it("testimonial_draft saves unpublished only, never touches a published one", async () => {
    const r = await call("testimonial_draft", { name: "Awa K.", text: "J'ai réussi le CISSP du premier coup grâce au bootcamp." });
    expect(r.error).toBe(false);
    expect(db.testimonial.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ published: false, name: "Awa K." }) }));
    db.testimonial.findUnique.mockResolvedValueOnce({ id: 30, published: true });
    expect((await call("testimonial_draft", { id: 30, name: "Awa K.", text: "Un autre texte assez long pour passer." })).text).toContain("request_testimonial_publish");
    expect(db.testimonial.update).not.toHaveBeenCalled();
  });

  it("request_service_update prepares, refuses an unknown tier, and runs on validation", async () => {
    db.service.findUnique.mockResolvedValue({ code: "bilan", name: "Bilan", active: true, prices: [{ tier: "africa", amountUsd: 5000, netticketTicketCode: "T1" }] });
    expect((await call("request_service_update", { code: "bilan", prices: [{ tier: "moon", amountUsd: 10 }] })).text).toContain("Palier inconnu : moon");
    const r = await call("request_service_update", { code: "bilan", prices: [{ tier: "africa", amountUsd: 60 }] });
    expect(r.error).toBe(false);
    expect(saved().summary).toContain("50 USD → 60 USD (Netticket T1)");
    expect(db.servicePrice.upsert).not.toHaveBeenCalled();
    expect(await approve()).toMatchObject({ ok: true });
    expect(db.servicePrice.upsert).toHaveBeenCalledWith(expect.objectContaining({ update: { amountUsd: 6000, netticketTicketCode: "T1" } }));
  });

  it("request_offers_deletion refuses a paid enterprise request, deletes a quote only once validated", async () => {
    db.enterpriseRequest.findUnique.mockResolvedValueOnce({ ...ENTERPRISE, depositPaidAt: now });
    expect((await call("request_offers_deletion", { target: "enterprise_request", id: 9 })).text).toContain("Acompte payé");
    db.quoteRequest.findUnique.mockResolvedValue(QUOTE);
    expect((await call("request_offers_deletion", { target: "quote", id: 4 })).error).toBe(false);
    expect(db.quoteRequest.delete).not.toHaveBeenCalled();
    expect(await approve()).toMatchObject({ ok: true });
    expect(db.quoteRequest.delete).toHaveBeenCalledWith({ where: { id: 4 } });
  });

  it("request_enterprise_deposit_confirmation needs a fixed deposit, and is refused if the amount changed", async () => {
    db.enterpriseRequest.findUnique.mockResolvedValueOnce(ENTERPRISE);
    expect((await call("request_enterprise_deposit_confirmation", { requestId: 9, note: "virement reçu" })).text).toContain("Créez d’abord le lien d’acompte");
    const fixed = { ...ENTERPRISE, quoteNumber: "DEV-000007", depositUsd: 200_000, depositReference: "CE-AAAA-BBBB" };
    db.enterpriseRequest.findUnique.mockResolvedValueOnce(fixed);
    expect((await call("request_enterprise_deposit_confirmation", { requestId: 9, note: "virement reçu le 27/11" })).error).toBe(false);
    expect(saved().summary).toContain("acompte de 2 000 USD");
    db.enterpriseRequest.findUnique.mockResolvedValueOnce({ depositUsd: 300_000 });
    expect(await approve()).toMatchObject({ ok: false, error: expect.stringContaining("a changé") });
    expect(deposit.markDepositPaid).not.toHaveBeenCalled();
  });

  it("request_enterprise_catalog_update prepares a price change and refuses a catalogue edited since", async () => {
    expect((await call("request_enterprise_catalog_update", {})).text).toBe("Rien à changer.");
    const r = await call("request_enterprise_catalog_update", { packages: [{ code: "pilot", africaUsd: 4500 }] });
    expect(r.error).toBe(false);
    expect(saved().summary).toContain("prix Afrique 4 000 USD → 4 500 USD");
    expect((saved().payload as { baseSha: string }).baseSha).toBe(catalogSha(DEFAULT_OFFER));
    db.siteSetting.findUnique.mockResolvedValueOnce({ value: { ...DEFAULT_OFFER, showSovereign: false } });
    expect(await approve()).toMatchObject({ ok: false, error: expect.stringContaining("a changé") });
    expect(db.siteSetting.upsert).not.toHaveBeenCalled();
  });

  it("request_onboarding_send needs a paid seat and documents of the right library", async () => {
    db.lead.findUnique.mockResolvedValueOnce({ id: 3, firstName: "Awa", lastName: "K.", email: "a@x.test", registrations: [] });
    expect((await call("request_onboarding_send", { leadId: 3 })).text).toContain("pas de place payée");
    const paid = { id: 3, firstName: "Awa", lastName: "K.", email: "a@x.test", registrations: [{ cohort: { program: "cc", name: "Mars" } }] };
    db.lead.findUnique.mockResolvedValue(paid);
    db.document.findMany.mockResolvedValue([{ id: 21, name: "Guide CC" }]);
    expect((await call("request_onboarding_send", { leadId: 3, documentIds: [99] })).text).toContain("21 « Guide CC »");
    expect((await call("request_onboarding_send", { leadId: 3, documentIds: [21] })).error).toBe(false);
    expect(onboarding.sendOnboardingDocuments).not.toHaveBeenCalled();
    expect(await approve()).toMatchObject({ ok: true });
    expect(onboarding.sendOnboardingDocuments).toHaveBeenCalledWith({ leadId: 3, documentIds: [21] });
  });

  it("request_testimonial_publish prepares a publication, and sends unpublished drafts to testimonial_draft", async () => {
    expect((await call("request_testimonial_publish", { name: "Awa", text: "Un texte assez long pour un témoignage.", published: false })).text).toContain("testimonial_draft");
    const r = await call("request_testimonial_publish", { name: "Awa K.", country: "CI", text: "J'ai réussi le CISSP du premier coup grâce au bootcamp." });
    expect(r.error).toBe(false);
    expect(saved().summary).toContain("Nouveau témoignage publié : Awa K. (CI)");
    expect(db.testimonial.create).not.toHaveBeenCalled();
    expect(await approve()).toMatchObject({ ok: true });
    expect(db.testimonial.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ published: true, country: "CI" }) }));
  });

  it("enterprise_requests leaves a proposal alone once a deposit is asked", async () => {
    db.enterpriseRequest.findUnique.mockResolvedValue({ ...ENTERPRISE, depositUsd: 150000, status: "proposal" });
    const r = await call("enterprise_requests", { action: "save_proposal", requestId: ENTERPRISE.id, proposal: { validDays: 30 } });
    expect(r.error).toBe(true);
    expect(r.text).toContain("acompte est déjà demandé");
    expect(db.enterpriseRequest.update).not.toHaveBeenCalled();
  });
});
