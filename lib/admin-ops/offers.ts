import { revalidatePath } from "next/cache";
import { z } from "zod";

import { QUOTE_SEQUENCE, formatQuoteNumber } from "@/lib/admin-records";
import { prisma } from "@/lib/db";
import { STATUSES as ENTERPRISE_STATUSES, type EnterpriseOffer, type Status as EnterpriseStatus, offerSchema as catalogSchema } from "@/lib/enterprise";
import { markDepositPaid, saveOffer } from "@/lib/enterprise-server";
import { nextFollowupAt } from "@/lib/followups";
import { offerSchema } from "@/lib/offer";
import { type QuoteStatus, STATUSES as QUOTE_STATUSES, deleteQuote, setQuoteStatus } from "@/lib/quotes";
import type { ServiceCode } from "@/lib/services";

import type { OpResult } from "./leads";

/**
 * Offers, quotes and leads: what the admin buttons of Conseil, Devis,
 * Entreprises IA, Témoignages and the queue do, once, for both the admin
 * forms and the MCP plug (docs/MCP.md). No session check here: the callers
 * own that.
 */

type OpResultWith<T> = ({ ok: true; message: string } & T) | { ok: false; error: string };

/** Pages that show these records publicly; refreshed when a change goes live. */
function refresh(...paths: string[]) {
  for (const p of paths) {
    try {
      revalidatePath(p);
    } catch {
      // Outside a request (scripts, tests): nothing is cached to refresh.
    }
  }
}

// ── Consulting services ─────────────────────────────────────────────────────

export type ServicePriceInput = { tier: string; amountUsdCents: number; netticketTicketCode: string | null };

/** Switches a service on or off and sets its price (and Netticket code) for the tiers given. */
export async function saveService(code: ServiceCode, input: { active?: boolean; prices: ServicePriceInput[] }): Promise<OpResult> {
  const service = await prisma.service.findUnique({ where: { code }, select: { code: true } });
  if (!service) return { ok: false, error: `Service inconnu : ${code}.` };
  const known = new Set((await prisma.pricingTier.findMany({ select: { code: true } })).map((t) => t.code));
  const unknown = input.prices.find((p) => !known.has(p.tier));
  if (unknown) return { ok: false, error: `Palier inconnu : ${unknown.tier}.` };
  if (input.active !== undefined) await prisma.service.update({ where: { code }, data: { active: input.active } });
  for (const p of input.prices) {
    await prisma.servicePrice.upsert({
      where: { serviceCode_tier: { serviceCode: code, tier: p.tier } },
      create: { serviceCode: code, tier: p.tier, amountUsd: p.amountUsdCents, netticketTicketCode: p.netticketTicketCode },
      update: { amountUsd: p.amountUsdCents, netticketTicketCode: p.netticketTicketCode },
    });
  }
  refresh("/conseil", "/");
  return { ok: true, message: "Service enregistré : la page Conseil affiche ces prix." };
}

/** After a consulting session: done, or the client did not show. */
export async function markSessionOutcome(bookingId: number, outcome: "done" | "no_show"): Promise<OpResultWith<{ leadId: number }>> {
  const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
  if (!booking || booking.kind !== "consulting") return { ok: false, error: `Aucune séance de conseil n°${bookingId}.` };
  await prisma.$transaction([
    prisma.booking.update({ where: { id: booking.id }, data: { status: outcome } }),
    prisma.actionLog.create({ data: { leadId: booking.leadId, type: "session_outcome", payload: { bookingId: booking.id, outcome } } }),
  ]);
  return { ok: true, message: outcome === "done" ? "Séance marquée faite." : "Séance marquée « absent ».", leadId: booking.leadId };
}

// ── CISSP company quotes (Devis) ────────────────────────────────────────────

export async function updateQuote(quoteId: number, status: QuoteStatus, note: string | null): Promise<OpResult> {
  if (!(status in QUOTE_STATUSES)) return { ok: false, error: `Statut inconnu : ${status}.` };
  const quote = await prisma.quoteRequest.findUnique({ where: { id: quoteId }, select: { id: true } });
  if (!quote) return { ok: false, error: `Aucune demande de devis n°${quoteId}.` };
  await setQuoteStatus(quoteId, status, note || null);
  return { ok: true, message: "Demande mise à jour." };
}

/** Personal data: a request is deleted on demand, with its note. */
export async function deleteQuoteRequest(quoteId: number): Promise<OpResult> {
  const quote = await prisma.quoteRequest.findUnique({ where: { id: quoteId }, select: { id: true } });
  if (!quote) return { ok: false, error: `Aucune demande de devis n°${quoteId}.` };
  await deleteQuote(quoteId);
  return { ok: true, message: "Demande supprimée." };
}

/** Keeps the offer prepared for a request; the first save gives it its DEV number, once. */
export async function saveQuoteOffer(quoteId: number, offer: unknown, markSent: boolean): Promise<OpResultWith<{ number: string }>> {
  const parsed = offerSchema.safeParse(offer);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Offre invalide." };
  const number = await prisma.$transaction(async (tx) => {
    const quote = await tx.quoteRequest.findUnique({ where: { id: quoteId }, select: { quoteNumber: true } });
    if (!quote) return null;
    let number = quote.quoteNumber;
    if (!number) {
      const seq = await tx.sequence.upsert({ where: { name: QUOTE_SEQUENCE }, create: { name: QUOTE_SEQUENCE, value: 1 }, update: { value: { increment: 1 } } });
      number = formatQuoteNumber(seq.value);
    }
    await tx.quoteRequest.update({ where: { id: quoteId }, data: { quoteNumber: number, offer: { ...parsed.data, reference: number }, ...(markSent ? { status: "sent" } : {}) } });
    return number;
  });
  if (!number) return { ok: false, error: "Demande introuvable." };
  return { ok: true, message: `Offre ${number} enregistrée${markSent ? ", demande marquée « devis envoyé »" : ""}.`, number };
}

// ── Bâtisseur IA enterprise requests ────────────────────────────────────────

export async function updateEnterpriseRequest(requestId: number, status: EnterpriseStatus, note: string | null): Promise<OpResult> {
  if (!(status in ENTERPRISE_STATUSES)) return { ok: false, error: `Statut inconnu : ${status}.` };
  const r = await prisma.enterpriseRequest.findUnique({ where: { id: requestId }, select: { id: true } });
  if (!r) return { ok: false, error: `Aucune demande entreprise n°${requestId}.` };
  await prisma.enterpriseRequest.update({ where: { id: requestId }, data: { status, note: note || null } });
  return { ok: true, message: "Demande mise à jour." };
}

/** A transfer received: Ben confirms it by hand, with the proof. Signs the request, issues the receipt, e-mails the client. */
export async function confirmEnterpriseDeposit(requestId: number, note: string, now = new Date()): Promise<OpResult> {
  const proof = z.string().trim().min(3).max(300).safeParse(note);
  if (!proof.success) return { ok: false, error: "Précisez la preuve du paiement (ex. : virement reçu le 24/11, réf. banque)." };
  const r = await prisma.enterpriseRequest.findUnique({ where: { id: requestId }, select: { depositReference: true, depositUsd: true, depositPaidAt: true } });
  if (!r) return { ok: false, error: `Aucune demande entreprise n°${requestId}.` };
  if (!r.depositReference || !r.depositUsd) return { ok: false, error: "Créez d’abord le lien d’acompte : il fixe le montant." };
  if (r.depositPaidAt) return { ok: true, message: "Acompte déjà confirmé : rien de plus n’a été fait." };
  const result = await markDepositPaid({ reference: r.depositReference, amountPaidUsdCents: r.depositUsd, paidAt: now, manualNote: proof.data });
  if (!result.ok) return result;
  return { ok: true, message: "Acompte confirmé : la demande est signée et le reçu est émis." };
}

/** Personal data: deleted on demand. A request with a paid deposit stays, tied to its receipt. */
export async function deleteEnterpriseRequest(requestId: number): Promise<OpResult> {
  const r = await prisma.enterpriseRequest.findUnique({ where: { id: requestId }, select: { depositPaidAt: true } });
  if (!r) return { ok: false, error: `Aucune demande entreprise n°${requestId}.` };
  if (r.depositPaidAt) return { ok: false, error: "Acompte payé : la demande reste liée à son reçu (obligation comptable)." };
  await prisma.enterpriseRequest.delete({ where: { id: requestId } });
  return { ok: true, message: "Demande supprimée." };
}

/** The Bâtisseur IA Entreprises catalogue: the steps and their public prices. */
export async function saveEnterpriseCatalog(raw: unknown): Promise<OpResultWith<{ offer: EnterpriseOffer }>> {
  const parsed = catalogSchema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, error: `${issue?.path.join(" › ")} : ${issue?.message}` };
  }
  await saveOffer(parsed.data);
  refresh("/ia/entreprises");
  return { ok: true, message: "Catalogue enregistré : la page publique affiche ces prix.", offer: parsed.data };
}

// ── The queue: visitors' questions, hot leads ───────────────────────────────

/** A visitor's question answered (by e-mail, by Ben): it leaves the queue. */
export async function markQuestionAnswered(questionId: number, now = new Date()): Promise<OpResult> {
  const q = await prisma.siteQuestion.findUnique({ where: { id: questionId }, select: { answeredAt: true } });
  if (!q) return { ok: false, error: `Aucune question n°${questionId}.` };
  if (q.answeredAt) return { ok: true, message: "Question déjà marquée répondue." };
  await prisma.siteQuestion.update({ where: { id: questionId }, data: { answeredAt: now } });
  return { ok: true, message: "Question marquée répondue : elle quitte la file." };
}

/** "Inviter à réserver" done: Ben sent the invitation himself (WhatsApp or e-mail); logged, relaunches restart. */
export async function recordInviteToBook(leadId: number, now = new Date()): Promise<OpResult> {
  const lead = await prisma.lead.findUnique({ where: { id: leadId }, select: { id: true } });
  if (!lead) return { ok: false, error: `Aucun prospect n°${leadId}.` };
  await prisma.$transaction([
    prisma.lead.update({ where: { id: leadId }, data: { status: "contacted", nextFollowupAt: nextFollowupAt("scanner", 0, now), followupCount: 0 } }),
    prisma.actionLog.create({ data: { leadId, type: "invited_to_book", channel: "whatsapp" } }),
  ]);
  return { ok: true, message: "Invitation notée : le prospect passe « contacté », relances programmées." };
}

// ── Testimonials ────────────────────────────────────────────────────────────

export const testimonialSchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  name: z.string().trim().min(1, "Prénom requis").max(120),
  role: z.string().trim().max(120).optional().or(z.literal("")),
  country: z.string().trim().max(2).optional().or(z.literal("")),
  text: z.string().trim().min(20, "Au moins deux phrases").max(1000),
  videoUrl: z.string().trim().max(255).optional().or(z.literal("")),
  published: z.coerce.boolean(),
  sortOrder: z.coerce.number().int().default(0),
});
export type TestimonialInput = z.output<typeof testimonialSchema>;

/** Creates (no id) or replaces (id) a testimonial; a published one shows on the home page. */
export async function saveTestimonial(input: TestimonialInput): Promise<OpResultWith<{ id: number }>> {
  const { id, ...data } = input;
  const clean = { ...data, role: data.role || null, country: data.country ? data.country.toUpperCase() : null, videoUrl: data.videoUrl || null };
  if (id && !(await prisma.testimonial.findUnique({ where: { id }, select: { id: true } }))) return { ok: false, error: `Aucun témoignage n°${id}.` };
  const row = id ? await prisma.testimonial.update({ where: { id }, data: clean, select: { id: true } }) : await prisma.testimonial.create({ data: clean, select: { id: true } });
  if (clean.published || id) refresh("/");
  return { ok: true, message: clean.published ? "Témoignage enregistré et publié." : "Témoignage enregistré, non publié.", id: row.id };
}

export async function deleteTestimonialRecord(id: number): Promise<OpResult> {
  const row = await prisma.testimonial.findUnique({ where: { id }, select: { id: true } });
  if (!row) return { ok: false, error: `Aucun témoignage n°${id}.` };
  await prisma.testimonial.delete({ where: { id } });
  refresh("/");
  return { ok: true, message: "Témoignage supprimé." };
}
