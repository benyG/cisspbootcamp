import type { Prisma } from "@prisma/client";
import { z } from "zod/v4";

import { type OpResult } from "@/lib/admin-ops/leads";
import { markQuestionAnswered, markSessionOutcome, recordInviteToBook, saveQuoteOffer, saveTestimonial, updateEnterpriseRequest, updateQuote } from "@/lib/admin-ops/offers";
import { usdCents } from "@/lib/ads";
import { prisma } from "@/lib/db";
import { PARTICIPANTS } from "@/lib/documents";
import { ALL_CODES, type EnterpriseOffer, FUNCTIONS, type FunctionKey, LEVELS, SIZES, type SizeKey, STATUSES as ENTERPRISE_STATUSES, type Status as EnterpriseStatus, ZONE_LABEL, draftProposal, findPackage, formatUsd, priceLabel, proposalTotals } from "@/lib/enterprise";
import { loadOffer, prepareDeposit, readProposal, saveProposal, zoneOf } from "@/lib/enterprise-server";
import { draftOffer, offerLines, offerSchema } from "@/lib/offer";
import { PROGRAMS, PROGRAM_CODES, type ProgramCode } from "@/lib/programs";
import { CERTIFICATIONS, FORMATS, HEADCOUNTS, type QuoteStatus, STATUSES as QUOTE_STATUSES, TIMINGS, countryLabel, quoteSummary } from "@/lib/quotes";
import { MAX_PERCENT, normalizeCode } from "@/lib/promo";
import { SERVICE_CODES } from "@/lib/services";
import { loadSiteSettings } from "@/lib/site-settings";

import { type ToolDef, ToolError, defineTool } from "./protocol";
import { fullName, prepare } from "./prepare";
import { catalogSha } from "./request-kinds/offers";

/**
 * MCP parity for offers, quotes and leads (Ben 28/11): consulting services
 * and orders, CISSP company quotes, Bâtisseur IA enterprise requests, the
 * visitors' questions and the testimonials. Each tool calls the same code
 * as the admin button (lib/admin-ops/offers.ts); what changes a public
 * price or page, confirms money, e-mails someone or deletes is only
 * prepared, for Ben to validate.
 */

const DAY_MS = 86_400_000;
const keys = <T extends Record<string, string>>(o: T) => Object.keys(o) as [keyof T & string, ...Array<keyof T & string>];
const programName = (p: string) => PROGRAMS[p as ProgramCode]?.name ?? p;
const done = <T extends OpResult>(r: T): Extract<T, { ok: true }> => {
  if (!r.ok) throw new ToolError(r.error);
  return r as Extract<T, { ok: true }>;
};
const QUOTE_STATUS_KEYS = keys(QUOTE_STATUSES);
const ENTERPRISE_STATUS_KEYS = keys(ENTERPRISE_STATUSES);
const LEVEL_KEYS = keys(LEVELS);
const TESTIMONIAL_RULE = "Un témoignage doit venir d'un vrai participant, avec ses propres mots, fournis par Ben : ne jamais en inventer, en reformuler au point d'en changer le sens, ni en compléter un.";

// ── Read ────────────────────────────────────────────────────────────────────

export const consultingServices = defineTool({
  name: "consulting_services",
  title: "Conseil : services et commandes",
  description: "Les services de conseil (bilan, mentorat…) : actif ou non, prix et code Netticket par palier de pays. Et les commandes : à confirmer (paiement manuel en attente), payées avec des séances encore à réserver, ou une commande précise (orderId) avec ses séances. Lecture seule.",
  level: "read",
  input: z.object({ orderId: z.number().int().positive().optional().describe("Détail d'une commande"), days: z.number().int().min(1).max(365).default(90).describe("Commandes créées sur cette période") }),
  run: async ({ orderId, days }, { now }) => {
    const orderInclude = { lead: { select: { id: true, firstName: true, lastName: true } }, service: { select: { name: true } }, bookings: { orderBy: { startsAt: "asc" as const }, select: { id: true, startsAt: true, status: true } } };
    const loadOrders = (where: Prisma.ServiceOrderWhereInput) => prisma.serviceOrder.findMany({ where, orderBy: { createdAt: "desc" }, take: 100, include: orderInclude });
    const row = (o: Awaited<ReturnType<typeof loadOrders>>[number]) => {
      const booked = o.bookings.filter((b) => b.status === "scheduled" || b.status === "done").length;
      return {
        orderId: o.id, reference: o.reference, prospect: { id: o.lead.id, nom: fullName(o.lead) }, service: o.service.name, palier: o.tier, montant: usdCents(o.amountUsd), moyen: o.method, statut: o.status,
        creeLe: o.createdAt, payeLe: o.paidAt, seances: { achetees: o.sessionsTotal, reservees: booked, aReserver: o.status === "paid" ? Math.max(0, o.sessionsTotal - booked) : null },
        rendezVous: o.bookings.map((b) => ({ bookingId: b.id, debut: b.startsAt, statut: b.status })),
      };
    };
    if (orderId) {
      const [o] = await loadOrders({ id: orderId });
      if (!o) throw new ToolError(`Aucune commande de conseil n°${orderId}.`);
      return row(o);
    }
    const since = new Date(now.getTime() - days * DAY_MS);
    const [services, toConfirm, paid] = await Promise.all([
      prisma.service.findMany({ orderBy: { sortOrder: "asc" }, include: { prices: true } }),
      loadOrders({ status: "pending_manual" }),
      loadOrders({ status: "paid", createdAt: { gte: since } }),
    ]);
    const paidRows = paid.map(row);
    return {
      services: services.map((s) => ({
        code: s.code, nom: s.name, actif: s.active, duree: `${s.sessions} × ${s.sessionMinutes} min`, deductibleDuBootcamp: s.creditable,
        prix: s.prices.map((p) => ({ palier: p.tier, montant: usdCents(p.amountUsd), codeNetticket: p.netticketTicketCode })),
      })),
      aConfirmer: toConfirm.map(row),
      payeesAvecSeancesAReserver: paidRows.filter((r) => (r.seances.aReserver ?? 0) > 0),
      payees: paidRows.length,
    };
  },
});

async function quoteDetail(id: number, now: Date) {
  const q = await prisma.quoteRequest.findUnique({ where: { id } });
  if (!q) throw new ToolError(`Aucune demande de devis n°${id}.`);
  const saved = q.offer ? offerSchema.safeParse(q.offer) : null;
  const offer = saved?.success ? saved.data : draftOffer({ quote: q, countryLabel, paymentTerms: (await loadSiteSettings()).company.paymentTerms, today: now });
  return { q, offer, saved: Boolean(saved?.success) };
}

async function enterpriseDetail(id: number) {
  const r = await prisma.enterpriseRequest.findUnique({ where: { id }, include: { lead: { select: { id: true, bookings: { where: { kind: "enterprise" }, orderBy: { startsAt: "desc" }, take: 3, select: { id: true, startsAt: true, status: true, meetUrl: true } } } } } });
  if (!r) throw new ToolError(`Aucune demande entreprise n°${id}.`);
  const [catalog, zone] = await Promise.all([loadOffer(), zoneOf(r.country)]);
  const functions = Array.isArray(r.functions) ? (r.functions as string[]) : [];
  const saved = readProposal(r.proposal);
  const proposal = saved ?? draftProposal({ contactName: r.contactName, jobTitle: r.jobTitle, need: r.need, functions, zone, dataOnSite: r.dataOnSite }, catalog);
  return { r, catalog, zone, functions, proposal, saved: Boolean(saved) };
}

const catalogView = (o: EnterpriseOffer) => ({
  marches: o.packages.map((p) => ({ code: p.code, nom: p.name, duree: p.duration, contenu: p.items, resultat: p.outcome, afrique: priceLabel(p, "africa"), international: priceLabel(p, "intl"), miseEnAvant: p.featured })),
  iaSouveraine: { affichee: o.showSovereign, offres: o.sovereign.map((p) => ({ code: p.code, nom: p.name, duree: p.duration, contenu: p.items, resultat: p.outcome, afrique: priceLabel(p, "africa"), international: priceLabel(p, "intl") })) },
  options: o.options,
});

export const companyRequests = defineTool({
  name: "company_requests",
  title: "Demandes des entreprises",
  description: "Les demandes des entreprises. type quotes : demandes de devis de formation CISSP/CC/IA (formulaire Devis), avec l'offre enregistrée ou le brouillon qu'en ferait l'admin et son total. type enterprise : demandes Bâtisseur IA Entreprises, avec l'appel de cadrage, la proposition (enregistrée ou brouillon), ses totaux et l'acompte (montant, lien de paiement, réglé ou non). type catalog : le catalogue public Bâtisseur IA Entreprises (marches et prix par zone). Sans id : la liste (filtrable par status) ; avec id : le détail. Lecture seule.",
  level: "read",
  input: z.object({
    type: z.enum(["quotes", "enterprise", "catalog"]),
    id: z.number().int().positive().optional(),
    status: z.string().max(10).optional().describe(`quotes : ${QUOTE_STATUS_KEYS.join(", ")} ; enterprise : ${ENTERPRISE_STATUS_KEYS.join(", ")}`),
    limit: z.number().int().min(1).max(100).default(30),
  }),
  run: async ({ type, id, status, limit }, { now }) => {
    if (type === "catalog") return catalogView(await loadOffer());
    if (type === "quotes") {
      if (id) {
        const { q, offer, saved } = await quoteDetail(id, now);
        const { lines, totalUsd } = offerLines(offer);
        return {
          id: q.id, entreprise: q.organization, contact: { nom: q.contactName, poste: q.jobTitle, email: q.email, telephone: q.phone, pays: countryLabel(q.country) },
          besoin: quoteSummary(q as Parameters<typeof quoteSummary>[0]), detail: q.need, statut: QUOTE_STATUSES[q.status as QuoteStatus] ?? q.status, note: q.note, numero: q.quoteNumber, recuLe: q.createdAt,
          offre: { enregistree: saved, ...offer, lignes: lines.map((l) => ({ ...l, unitUsd: `${l.unitUsd} USD`, totalUsd: `${l.totalUsd} USD` })), total: `${totalUsd} USD` },
        };
      }
      const rows = await prisma.quoteRequest.findMany({ where: status ? { status } : {}, orderBy: { createdAt: "desc" }, take: limit });
      return rows.map((q) => ({ id: q.id, entreprise: q.organization, contact: q.contactName, pays: countryLabel(q.country), formation: CERTIFICATIONS[q.certification as keyof typeof CERTIFICATIONS] ?? q.certification, format: FORMATS[q.format as keyof typeof FORMATS] ?? q.format, effectif: HEADCOUNTS[q.headcount as keyof typeof HEADCOUNTS] ?? q.headcount, echeance: TIMINGS[q.timing as keyof typeof TIMINGS] ?? q.timing, statut: q.status, numero: q.quoteNumber, recuLe: q.createdAt }));
    }
    if (id) {
      const { r, catalog, zone, functions, proposal, saved } = await enterpriseDetail(id);
      const totals = proposalTotals(proposal, catalog);
      return {
        id: r.id, leadId: r.leadId, entreprise: r.organization, contact: { nom: r.contactName, poste: r.jobTitle, email: r.email, pays: countryLabel(r.country) }, zone: ZONE_LABEL[zone],
        taille: SIZES[r.size as SizeKey] ?? r.size, aTraiter: functions.map((f) => FUNCTIONS[f as FunctionKey] ?? f), besoin: r.need, donneesSurSite: r.dataOnSite,
        statut: ENTERPRISE_STATUSES[r.status as EnterpriseStatus] ?? r.status, note: r.note, numero: r.quoteNumber, recueLe: r.createdAt,
        appels: r.lead?.bookings.map((b) => ({ bookingId: b.id, debut: b.startsAt, statut: b.status, meet: b.meetUrl })) ?? [],
        proposition: {
          enregistree: saved, ...proposal,
          lignes: proposal.lines.map((l) => ({ code: l.code, nom: findPackage(catalog, l.code)?.name ?? l.code, prix: formatUsd(l.priceUsd) })),
          materielIndicatif: formatUsd(proposal.hardwareUsd),
          totaux: { unique: formatUsd(totals.onceUsd), mensuel: formatUsd(totals.monthlyUsd), acompte: formatUsd(totals.depositUsd), solde: formatUsd(totals.balanceUsd) },
        },
        // The deposit link is the client's own access (it also books their call): only prepare_deposit returns it.
        acompte: r.depositUsd ? { montant: formatUsd(r.depositUsd), reference: r.depositReference, regleLe: r.depositPaidAt, moyen: r.depositMethod, note: r.depositNote } : null,
      };
    }
    const rows = await prisma.enterpriseRequest.findMany({ where: status ? { status } : {}, orderBy: { createdAt: "desc" }, take: limit });
    return rows.map((r) => ({ id: r.id, entreprise: r.organization, contact: r.contactName, pays: countryLabel(r.country), taille: SIZES[r.size as SizeKey] ?? r.size, statut: r.status, numero: r.quoteNumber, acompte: r.depositUsd ? formatUsd(r.depositUsd) : null, acompteRegle: Boolean(r.depositPaidAt), recueLe: r.createdAt }));
  },
});

export const siteQuestions = defineTool({
  name: "site_questions",
  title: "Questions des visiteurs",
  description: "Les questions laissées par les visiteurs à l'assistant du site (e-mail, question, date). Par défaut celles sans réponse, les plus anciennes d'abord. Lecture seule : la réponse part de la messagerie de Ben ; mark_question_answered la retire ensuite de la file.",
  level: "read",
  input: z.object({ includeAnswered: z.boolean().default(false), limit: z.number().int().min(1).max(100).default(30) }),
  run: async ({ includeAnswered, limit }) => {
    const rows = await prisma.siteQuestion.findMany({ where: includeAnswered ? {} : { answeredAt: null }, orderBy: { createdAt: includeAnswered ? "desc" : "asc" }, take: limit });
    return rows.map((q) => ({ questionId: q.id, email: q.email, question: q.question, poseeLe: q.createdAt, reponduLe: q.answeredAt }));
  },
});

export const listTestimonials = defineTool({
  name: "list_testimonials",
  title: "Témoignages",
  description: "Les témoignages : publiés (affichés sur la page d'accueil, les 3 premiers par ordre) et brouillons, avec texte, rôle, pays, vidéo, ordre et date de modification (updatedAt, à reprendre pour une modification). Lecture seule.",
  level: "read",
  input: z.object({}),
  run: async () => {
    const rows = await prisma.testimonial.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }] });
    return rows.map((t) => ({ id: t.id, nom: t.name, role: t.role, pays: t.country, texte: t.text, video: t.videoUrl, publie: t.published, ordre: t.sortOrder, updatedAt: t.updatedAt.toISOString() }));
  },
});

// ── Write ───────────────────────────────────────────────────────────────────

const offerPatch = z.object({
  issuedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  validDays: z.number().int().min(1).max(365).optional(),
  organization: z.string().trim().min(1).max(160).optional(),
  contactName: z.string().trim().max(120).optional(),
  jobTitle: z.string().trim().max(120).optional(),
  country: z.string().trim().max(80).optional(),
  email: z.string().trim().max(180).optional(),
  program: z.enum(["cissp", "cc", "both", "ia"]).optional(),
  format: z.enum(["onsite", "online", "mixed"]).optional(),
  location: z.string().trim().max(200).optional(),
  participants: z.number().int().min(1).max(500).optional(),
  priceUsd: z.number().int().min(0).max(100_000).optional().describe("CISSP, par participant, en USD"),
  ccPriceUsd: z.number().int().min(0).max(100_000).optional().describe("CC, par participant, en USD"),
  iaPriceUsd: z.number().int().min(0).max(100_000).optional().describe("Bâtisseur IA, par participant, en USD"),
  schedule: z.string().trim().max(600).optional(),
  objectives: z.string().trim().max(2000).optional(),
  includeReplays: z.boolean().optional(),
  includeEvaluations: z.boolean().optional(),
  paymentTerms: z.string().trim().max(400).optional(),
  extraTerms: z.string().trim().max(1000).optional(),
});

export const quotes = defineTool({
  name: "quotes",
  title: "Devis de formation",
  description: "Les demandes de devis de formation (CISSP, CC, IA) des entreprises. update : change le statut (new, sent, won, lost) et/ou la note interne (note vide = effacée ; absente = gardée). save_offer : enregistre l'offre de service de la demande — les champs de offer donnés remplacent ceux de l'offre déjà enregistrée, ou du brouillon de l'admin ; le premier enregistrement lui donne son numéro DEV ; markSent passe la demande en « devis envoyé ». Rien n'est envoyé à l'entreprise : Ben imprime l'offre en PDF (Admin › Devis) et l'envoie lui-même. Ne supprime rien (voir request_offers_deletion).",
  level: "write",
  input: z.object({
    action: z.enum(["update", "save_offer"]),
    quoteId: z.number().int().positive(),
    status: z.enum(QUOTE_STATUS_KEYS).optional(),
    note: z.string().trim().max(4000).optional(),
    offer: offerPatch.optional(),
    markSent: z.boolean().default(false),
  }),
  run: async ({ action, quoteId, status, note, offer, markSent }, { now }) => {
    if (action === "update") {
      if (!status && note === undefined) throw new ToolError("Donnez status et/ou note.");
      const q = await prisma.quoteRequest.findUnique({ where: { id: quoteId }, select: { status: true, note: true } });
      if (!q) throw new ToolError(`Aucune demande de devis n°${quoteId}.`);
      return done(await updateQuote(quoteId, status ?? (q.status as QuoteStatus), note === undefined ? q.note : note || null));
    }
    const { offer: base } = await quoteDetail(quoteId, now);
    const r = done(await saveQuoteOffer(quoteId, { ...base, ...(offer ?? {}) }, markSent));
    const saved = offerSchema.parse({ ...base, ...(offer ?? {}), reference: r.number });
    return { ...r, total: `${offerLines(saved).totalUsd} USD`, imprimer: `Admin › Devis › offre (id ${quoteId})` };
  },
});

const proposalPatch = z.object({
  zone: z.enum(["africa", "intl"]).optional(),
  contact: z.string().trim().min(1).max(120).optional(),
  role: z.string().trim().max(120).optional(),
  heard: z.array(z.string().trim().min(1).max(200)).min(1).max(5).optional().describe("Ce que le client a dit, avec ses mots : une ligne chacun"),
  goals: z.array(z.object({ title: z.string().trim().min(1).max(40), text: z.string().trim().min(1).max(200) })).min(1).max(3).optional(),
  processes: z.array(z.object({ name: z.string().trim().min(1).max(80), before: z.enum(LEVEL_KEYS), after: z.enum(LEVEL_KEYS), local: z.boolean().default(false) })).max(8).optional(),
  lines: z.array(z.object({ code: z.enum(ALL_CODES), priceUsd: z.number().min(0).max(1_000_000).describe("Prix convenu, en USD") })).min(1).max(ALL_CODES.length).optional(),
  hosting: z.enum(["cloud", "hybrid", "onsite"]).optional(),
  hardwareUsd: z.number().min(0).max(1_000_000).optional().describe("Matériel indicatif, en USD (hors total et acompte)"),
  validDays: z.number().int().min(7).max(90).optional(),
  start: z.string().trim().max(60).optional(),
  issuedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export const enterpriseRequests = defineTool({
  name: "enterprise_requests",
  title: "Demandes Bâtisseur IA Entreprises",
  description: "Les demandes Bâtisseur IA Entreprises. update : statut (new, call, proposal, won, lost) et/ou note interne (note vide = effacée ; absente = gardée) ; « won » n'encaisse rien. save_proposal : enregistre la proposition — les champs de proposal donnés remplacent ceux de la proposition enregistrée ou du brouillon de l'admin (prix en USD) ; le premier enregistrement lui donne son numéro DEV et la demande passe « proposition envoyée ». prepare_deposit : fixe l'acompte d'après la proposition enregistrée et renvoie le lien de paiement par carte. Une fois l'acompte demandé (ou la demande gagnée ou perdue), save_proposal et prepare_deposit sont refusés : seul Ben change alors la proposition. Rien n'est envoyé au client : Ben envoie la proposition (PDF) et le lien lui-même. Ne confirme aucun paiement (voir request_enterprise_deposit_confirmation) et ne supprime rien.",
  level: "write",
  input: z.object({
    action: z.enum(["update", "save_proposal", "prepare_deposit"]),
    requestId: z.number().int().positive(),
    status: z.enum(ENTERPRISE_STATUS_KEYS).optional(),
    note: z.string().trim().max(4000).optional(),
    proposal: proposalPatch.optional(),
  }),
  run: async ({ action, requestId, status, note, proposal }) => {
    if (action === "update") {
      if (!status && note === undefined) throw new ToolError("Donnez status et/ou note.");
      const r = await prisma.enterpriseRequest.findUnique({ where: { id: requestId }, select: { status: true, note: true } });
      if (!r) throw new ToolError(`Aucune demande entreprise n°${requestId}.`);
      return done(await updateEnterpriseRequest(requestId, status ?? (r.status as EnterpriseStatus), note === undefined ? r.note : note || null));
    }
    // Once a deposit is asked, the client may hold its link and the page reads the proposal live:
    // the prices and the amount charged only change through Ben, in the admin.
    const current = await prisma.enterpriseRequest.findUnique({ where: { id: requestId }, select: { depositUsd: true, status: true } });
    if (!current) throw new ToolError(`Aucune demande entreprise n°${requestId}.`);
    if (current.depositUsd || current.status === "won" || current.status === "lost") {
      throw new ToolError("Un acompte est déjà demandé (ou la demande est close) : le client peut avoir le lien, qui affiche la proposition. Changer la proposition ou l'acompte se fait par Ben, dans Admin › Entreprises IA.");
    }
    if (action === "prepare_deposit") {
      const out = await prepareDeposit(requestId, await loadOffer());
      if (!out.ok) throw new ToolError(out.error);
      return { ok: true, acompte: out.amount, lien: out.url, rappel: "Rien n'a été envoyé : Ben transmet ce lien au client avec la proposition." };
    }
    const { proposal: base, catalog } = await enterpriseDetail(requestId);
    const cents = (usd: number) => Math.round(usd * 100);
    const merged = {
      ...base,
      ...(proposal ?? {}),
      lines: proposal?.lines ? proposal.lines.map((l) => ({ code: l.code, priceUsd: cents(l.priceUsd) })) : base.lines,
      hardwareUsd: proposal?.hardwareUsd !== undefined ? cents(proposal.hardwareUsd) : base.hardwareUsd,
    };
    const out = await saveProposal(requestId, merged);
    if (!out.ok) throw new ToolError(out.error);
    const t = proposalTotals(merged, catalog);
    return { ok: true, numero: out.number, totaux: { unique: formatUsd(t.onceUsd), mensuel: formatUsd(t.monthlyUsd), acompte: formatUsd(t.depositUsd) }, rappel: "Proposition enregistrée ; rien n'a été envoyé au client." };
  },
});

export const consultingSessionOutcome = defineTool({
  name: "consulting_session_outcome",
  title: "Issue d'une séance de conseil",
  description: "Après une séance de conseil (bookingId vu dans consulting_services ou get_lead) : done (faite) ou no_show (le client n'est pas venu). Journalisé sur la fiche. N'envoie rien et ne rembourse rien.",
  level: "write",
  input: z.object({ bookingId: z.number().int().positive(), outcome: z.enum(["done", "no_show"]) }),
  run: async ({ bookingId, outcome }) => done(await markSessionOutcome(bookingId, outcome)),
});

export const markQuestionAnsweredTool = defineTool({
  name: "mark_question_answered",
  title: "Question de visiteur répondue",
  description: "Marque une question de visiteur (questionId vu dans site_questions) comme répondue : elle quitte la file. À faire une fois que Ben a répondu ; n'envoie aucune réponse.",
  level: "write",
  input: z.object({ questionId: z.number().int().positive() }),
  run: async ({ questionId }, { now }) => done(await markQuestionAnswered(questionId, now)),
});

export const recordInviteToBookTool = defineTool({
  name: "record_invite_to_book",
  title: "Invitation à réserver faite",
  description: "Le bouton « Fait » des prospects chauds dans la file : Ben a envoyé lui-même l'invitation à réserver un appel (lien WhatsApp ou e-mail préparés dans action_queue). Le prospect passe « contacté », l'échange est journalisé et les relances repartent du début. N'envoie rien.",
  level: "write",
  input: z.object({ leadId: z.number().int().positive() }),
  run: async ({ leadId }, { now }) => done(await recordInviteToBook(leadId, now)),
});

const testimonialFields = {
  name: z.string().trim().min(1).max(120).describe("Prénom (et initiale) du participant"),
  role: z.string().trim().max(120).optional(),
  country: z.string().trim().length(2).optional().describe("Code pays ISO, ex. CI"),
  text: z.string().trim().min(20).max(1000).describe("Les mots du participant, tels que Ben les a fournis"),
  videoUrl: z.string().trim().max(255).optional(),
  sortOrder: z.number().int().min(-1000).max(1000).optional(),
};

export const testimonialDraft = defineTool({
  name: "testimonial_draft",
  title: "Témoignage en brouillon",
  description: `Crée (sans id) ou modifie (id) un témoignage NON publié : il reste invisible sur le site. Refuse un témoignage déjà publié (voir request_testimonial_publish). ${TESTIMONIAL_RULE}`,
  level: "write",
  input: z.object({ id: z.number().int().positive().optional(), ...testimonialFields }),
  run: async ({ id, ...t }) => {
    const current = id ? await prisma.testimonial.findUnique({ where: { id } }) : null;
    if (id && !current) throw new ToolError(`Aucun témoignage n°${id}.`);
    if (current?.published) throw new ToolError("Ce témoignage est publié : toute modification passe par request_testimonial_publish.");
    return done(await saveTestimonial({ id, name: t.name, role: t.role ?? current?.role ?? "", country: t.country ?? current?.country ?? "", text: t.text, videoUrl: t.videoUrl ?? current?.videoUrl ?? "", published: false, sortOrder: t.sortOrder ?? current?.sortOrder ?? 0 }));
  },
});

// ── Request (Ben validates) ─────────────────────────────────────────────────

export const requestServiceUpdate = defineTool({
  name: "request_service_update",
  title: "Préparer un changement de service de conseil",
  description: "Prépare l'activation ou la désactivation d'un service de conseil (visible et achetable sur /conseil) et/ou le changement de ses prix par palier (amountUsd en dollars entiers ; netticketTicketCode : code du ticket Netticket, null pour carte seule, absent = gardé). Seuls les paliers donnés changent. Ben valide dans l'admin.",
  level: "request",
  input: z.object({
    code: z.enum(SERVICE_CODES),
    active: z.boolean().optional(),
    prices: z.array(z.object({ tier: z.string().trim().min(1).max(32), amountUsd: z.number().int().min(0).max(1_000_000), netticketTicketCode: z.string().trim().max(64).nullable().optional() })).max(20).default([]),
  }),
  run: async ({ code, active, prices }, ctx) => {
    if (active === undefined && prices.length === 0) throw new ToolError("Donnez active et/ou prices.");
    const service = await prisma.service.findUnique({ where: { code }, include: { prices: true } });
    if (!service) throw new ToolError(`Service inconnu : ${code}.`);
    const tiers = (await prisma.pricingTier.findMany({ select: { code: true } })).map((t) => t.code);
    const unknown = prices.find((p) => !tiers.includes(p.tier));
    if (unknown) throw new ToolError(`Palier inconnu : ${unknown.tier}. Paliers : ${tiers.join(", ")}.`);
    const resolved = prices.map((p) => {
      const current = service.prices.find((x) => x.tier === p.tier);
      return { tier: p.tier, amountUsd: p.amountUsd, netticketTicketCode: p.netticketTicketCode === undefined ? current?.netticketTicketCode ?? null : p.netticketTicketCode || null, current };
    });
    const lines = [
      ...(active === undefined || active === service.active ? [] : [`${service.name} : ${active ? "activé (visible et achetable sur /conseil)" : "désactivé (retiré de /conseil)"}`]),
      ...resolved.map((p) => `${service.name}, palier ${p.tier} : ${p.current ? usdCents(p.current.amountUsd) : "pas de prix"} → ${usdCents(p.amountUsd * 100)}${p.netticketTicketCode ? ` (Netticket ${p.netticketTicketCode})` : " (carte seule)"}`),
    ];
    if (!lines.length) throw new ToolError("Rien ne change.");
    return prepare("offers_service_update", { code, active, prices: resolved.map((p) => ({ tier: p.tier, amountUsd: p.amountUsd, netticketTicketCode: p.netticketTicketCode })) }, lines, ctx);
  },
});

export const requestOffersDeletion = defineTool({
  name: "request_offers_deletion",
  title: "Préparer une suppression (devis, entreprise, témoignage)",
  description: "Prépare la suppression définitive d'une demande de devis (target quote, données personnelles, avec sa note et son offre), d'une demande Bâtisseur IA Entreprises (enterprise_request ; refusée si l'acompte est payé : elle reste liée à son reçu ; le prospect lié reste) ou d'un témoignage (testimonial, retiré du site). Irréversible une fois validé par Ben.",
  level: "request",
  input: z.object({ target: z.enum(["quote", "enterprise_request", "testimonial"]), id: z.number().int().positive() }),
  run: async ({ target, id }, ctx) => {
    if (target === "quote") {
      const q = await prisma.quoteRequest.findUnique({ where: { id } });
      if (!q) throw new ToolError(`Aucune demande de devis n°${id}.`);
      return prepare("offers_deletion", { target, id }, [`Supprimer la demande de devis de ${q.organization} (${q.contactName} <${q.email}>)${q.quoteNumber ? `, offre ${q.quoteNumber}` : ""}. Irréversible.`], ctx);
    }
    if (target === "enterprise_request") {
      const r = await prisma.enterpriseRequest.findUnique({ where: { id } });
      if (!r) throw new ToolError(`Aucune demande entreprise n°${id}.`);
      if (r.depositPaidAt) throw new ToolError("Acompte payé : la demande reste liée à son reçu (obligation comptable).");
      return prepare("offers_deletion", { target, id }, [`Supprimer la demande Bâtisseur IA de ${r.organization} (${r.contactName} <${r.email}>)${r.quoteNumber ? `, proposition ${r.quoteNumber}` : ""}. Le prospect lié reste. Irréversible.`], ctx);
    }
    const t = await prisma.testimonial.findUnique({ where: { id } });
    if (!t) throw new ToolError(`Aucun témoignage n°${id}.`);
    return prepare("offers_deletion", { target, id }, [`Supprimer le témoignage de ${t.name}${t.published ? " (publié : il disparaît de la page d'accueil)" : " (brouillon)"} : « ${t.text.slice(0, 120)}${t.text.length > 120 ? "…" : ""} ». Irréversible.`], ctx);
  },
});

export const requestDepositConfirmation = defineTool({
  name: "request_enterprise_deposit_confirmation",
  title: "Préparer la confirmation d'un acompte entreprise",
  description: "Prépare la confirmation manuelle de l'acompte d'une demande Bâtisseur IA Entreprises reçu hors carte (virement…). note : la preuve (ex. « virement reçu le 24/11, réf. banque »). À la validation par Ben : la demande passe « signée », le reçu est émis et le client reçoit l'e-mail « acompte reçu ». L'acompte doit avoir été fixé avant (enterprise_requests prepare_deposit).",
  level: "request",
  input: z.object({ requestId: z.number().int().positive(), note: z.string().trim().min(3).max(200) }),
  run: async ({ requestId, note }, ctx) => {
    const r = await prisma.enterpriseRequest.findUnique({ where: { id: requestId } });
    if (!r) throw new ToolError(`Aucune demande entreprise n°${requestId}.`);
    if (r.depositPaidAt) throw new ToolError("L’acompte est déjà réglé.");
    if (!r.depositReference || !r.depositUsd) throw new ToolError("Créez d’abord le lien d’acompte (enterprise_requests prepare_deposit) : il fixe le montant.");
    return prepare("offers_deposit_confirm", { requestId, note, depositUsdCents: r.depositUsd }, [
      `${r.organization} · proposition ${r.quoteNumber ?? "—"} · acompte de ${formatUsd(r.depositUsd)} · réf. ${r.depositReference}`,
      `Preuve : ${note}`,
      `Effets : demande signée, reçu émis, e-mail « acompte reçu » à ${r.contactName} <${r.email}>.`,
    ], ctx);
  },
});

const packagePatch = z.object({
  code: z.enum(ALL_CODES),
  name: z.string().trim().min(1).max(80).optional(),
  duration: z.string().trim().min(1).max(60).optional(),
  items: z.array(z.string().trim().min(1).max(140)).min(1).max(6).optional(),
  outcome: z.string().trim().min(1).max(160).optional(),
  africaUsd: z.number().min(0).max(1_000_000).optional().describe("Prix Afrique francophone, en USD"),
  intlUsd: z.number().min(0).max(1_000_000).optional().describe("Prix international, en USD"),
  from: z.boolean().optional(),
  monthly: z.boolean().optional(),
  weeks: z.number().int().min(0).max(52).optional(),
  featured: z.boolean().optional(),
});

export const requestCatalogUpdate = defineTool({
  name: "request_enterprise_catalog_update",
  title: "Préparer une modification du catalogue Bâtisseur IA Entreprises",
  description: "Prépare la modification du catalogue public Bâtisseur IA Entreprises (page /ia/entreprises, et base des propositions) : packages (code + champs à changer, prix en USD), showSovereign, options (remplacent toute la liste, 4 au plus). Les marches gardent leur ordre. Ben valide dans l'admin ; si le catalogue a changé entre-temps, rien n'est enregistré.",
  level: "request",
  input: z.object({
    packages: z.array(packagePatch).max(ALL_CODES.length).default([]),
    showSovereign: z.boolean().optional(),
    options: z.array(z.object({ name: z.string().trim().min(1).max(80), text: z.string().trim().min(1).max(300) })).max(4).optional(),
  }),
  run: async ({ packages, showSovereign, options }, ctx) => {
    if (!packages.length && showSovereign === undefined && !options) throw new ToolError("Rien à changer.");
    const current = await loadOffer();
    const lines: string[] = [];
    const apply = (list: EnterpriseOffer["packages"]) =>
      list.map((p) => {
        const patch = packages.find((x) => x.code === p.code);
        if (!patch) return p;
        const { africaUsd, intlUsd, ...rest } = patch;
        const next = { ...p, ...Object.fromEntries(Object.entries(rest).filter(([k, v]) => k !== "code" && v !== undefined)), ...(africaUsd !== undefined ? { africaUsd: Math.round(africaUsd * 100) } : {}), ...(intlUsd !== undefined ? { intlUsd: Math.round(intlUsd * 100) } : {}) };
        const changed = (Object.keys(next) as Array<keyof typeof next>).filter((k) => JSON.stringify(next[k]) !== JSON.stringify(p[k]));
        if (changed.length) lines.push(`${p.name} : ${changed.map((k) => (k === "africaUsd" || k === "intlUsd" ? `${k === "africaUsd" ? "prix Afrique" : "prix international"} ${formatUsd(p[k])} → ${formatUsd(next[k] as number)}` : String(k))).join(", ")}`);
        return next;
      });
    const featured = packages.find((p) => p.featured)?.code;
    let offer: EnterpriseOffer = { ...current, packages: apply(current.packages), sovereign: apply(current.sovereign) };
    // One package is highlighted at most, as in the admin form.
    if (featured) offer = { ...offer, packages: offer.packages.map((p) => ({ ...p, featured: p.code === featured })), sovereign: offer.sovereign.map((p) => ({ ...p, featured: p.code === featured })) };
    if (showSovereign !== undefined && showSovereign !== current.showSovereign) {
      offer = { ...offer, showSovereign };
      lines.push(`Section « IA privée et souveraine » : ${showSovereign ? "affichée" : "masquée"}`);
    }
    if (options) {
      offer = { ...offer, options };
      lines.push(`Options : ${options.map((o) => o.name).join(", ") || "aucune"}`);
    }
    if (!lines.length) throw new ToolError("Rien ne change par rapport au catalogue actuel.");
    return prepare("offers_catalog_update", { offer, baseSha: catalogSha(current) }, [...lines, "Effet : la page publique /ia/entreprises affiche ces prix dès la validation."], ctx);
  },
});

export const requestOnboardingSend = defineTool({
  name: "request_onboarding_send",
  title: "Préparer l'envoi des documents de préparation",
  description: "Prépare l'e-mail de préparation à un inscrit payé (leadId) avec les documents choisis (documentIds, de la bibliothèque « participants » de son programme ; joints ou en lien de téléchargement selon la taille). Pour le CISSP, l'e-mail commence toujours par le plan de lecture : documentIds peut être vide. Sans documentIds valides, l'erreur liste les documents disponibles. Ben valide avant l'envoi.",
  level: "request",
  input: z.object({ leadId: z.number().int().positive(), documentIds: z.array(z.number().int().positive()).max(50).default([]) }),
  run: async ({ leadId, documentIds }, ctx) => {
    const lead = await prisma.lead.findUnique({ where: { id: leadId }, include: { registrations: { where: { status: "paid" }, orderBy: { createdAt: "desc" }, take: 1, include: { cohort: true } } } });
    if (!lead) throw new ToolError(`Aucun prospect n°${leadId}.`);
    const registration = lead.registrations[0];
    if (!registration) throw new ToolError("Ce prospect n'a pas de place payée : les documents de préparation sont réservés aux inscrits.");
    const library = await prisma.document.findMany({ where: { program: registration.cohort.program, active: true, audience: PARTICIPANTS }, select: { id: true, name: true }, orderBy: { createdAt: "asc" } });
    const chosen = library.filter((d) => documentIds.includes(d.id));
    const unknown = documentIds.filter((x) => !library.some((d) => d.id === x));
    const available = `Documents disponibles : ${library.map((d) => `${d.id} « ${d.name} »`).join(", ") || "aucun"}.`;
    if (unknown.length) throw new ToolError(`Document(s) hors de la bibliothèque ${programName(registration.cohort.program)} : ${unknown.join(", ")}. ${available}`);
    const withPlan = registration.cohort.program === "cissp";
    if (!chosen.length && !withPlan) throw new ToolError(`Choisissez au moins un document. ${available}`);
    const prior = await prisma.actionLog.count({ where: { leadId, type: "onboarding_sent" } });
    return prepare("offers_onboarding_send", { leadId, documentIds: chosen.map((d) => d.id) }, [
      `À ${fullName(lead)} <${lead.email}>, inscrit(e) à ${programName(registration.cohort.program)} — ${registration.cohort.name}`,
      `${withPlan ? "Plan de lecture daté pour la cohorte" : ""}${withPlan && chosen.length ? " + " : ""}${chosen.map((d) => `« ${d.name} »`).join(", ")}`,
      ...(prior ? [`Attention : ${prior} envoi(s) de préparation déjà journalisé(s) pour ce prospect.`] : []),
    ], ctx);
  },
});

export const requestTestimonialPublish = defineTool({
  name: "request_testimonial_publish",
  title: "Préparer la publication d'un témoignage",
  description: `Prépare la publication d'un témoignage sur la page d'accueil : un nouveau (sans id) ou un brouillon existant (id) avec published true, ou la modification d'un témoignage déjà publié (published false le retire du site). Les champs absents gardent leur valeur. Pour un simple brouillon non publié, utilisez testimonial_draft. ${TESTIMONIAL_RULE}`,
  level: "request",
  input: z.object({ id: z.number().int().positive().optional(), ...testimonialFields, name: testimonialFields.name.optional(), text: testimonialFields.text.optional(), published: z.boolean().default(true) }),
  run: async ({ id, published, ...t }, ctx) => {
    const current = id ? await prisma.testimonial.findUnique({ where: { id } }) : null;
    if (id && !current) throw new ToolError(`Aucun témoignage n°${id}.`);
    if (!published && !current?.published) throw new ToolError("Un témoignage non publié se gère avec testimonial_draft.");
    const name = t.name ?? current?.name;
    const text = t.text ?? current?.text;
    if (!name || !text) throw new ToolError("name et text requis pour un nouveau témoignage.");
    const payload = {
      ...(id ? { id } : {}), name, text, published,
      role: t.role ?? current?.role ?? "", country: t.country ?? current?.country ?? "", videoUrl: t.videoUrl ?? current?.videoUrl ?? "", sortOrder: t.sortOrder ?? current?.sortOrder ?? 0,
      ...(current ? { baseUpdatedAt: current.updatedAt.toISOString() } : {}),
    };
    const what = !current ? "Nouveau témoignage publié" : current.published && !published ? `Retirer du site le témoignage n°${id}` : current.published ? `Modifier le témoignage publié n°${id}` : `Publier le brouillon n°${id}`;
    return prepare("offers_testimonial_save", payload, [
      `${what} : ${name}${payload.role ? `, ${payload.role}` : ""}${payload.country ? ` (${payload.country})` : ""}`,
      `« ${text} »`,
      ...(payload.videoUrl ? [`Vidéo : ${payload.videoUrl}`] : []),
      "Ben vérifie que ce sont bien les mots du participant, avec son accord.",
    ], ctx);
  },
});

const promoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "AAAA-MM-JJ");

export const requestPromoCode = defineTool({
  name: "request_promo_code",
  title: "Préparer un code promo",
  description: `Prépare la création d'un code partenaire (create_partner : code, label, percent 1-${MAX_PERCENT}, program ou vide pour tous, validUntil AAAA-MM-JJ, maxUses), des codes de parrainage des anciens d'un programme (create_referrals : program, percent), ou l'activation d'un code existant (activate : code). Une remise baisse le prix payé : Ben valide. Pour désactiver un code, promo_codes le fait tout de suite.`,
  level: "request",
  input: z.object({
    action: z.enum(["create_partner", "create_referrals", "activate"]),
    code: z.string().trim().max(24).optional(),
    label: z.string().trim().max(120).optional().describe("Nom du partenaire"),
    percent: z.number().int().min(1).max(MAX_PERCENT).optional(),
    program: z.enum(PROGRAM_CODES).optional().describe("Vide = tous les programmes"),
    validUntil: promoDay.optional(),
    maxUses: z.number().int().min(1).max(10_000).optional(),
  }),
  run: async ({ action, code, label, percent, program, validUntil, maxUses }, ctx) => {
    const programName = (p?: ProgramCode) => (p ? PROGRAMS[p].name : "tous les programmes");
    if (action === "create_referrals") {
      if (!program || !percent) throw new ToolError("program et percent requis.");
      return prepare("offers_promo_code", { action, program, percent }, [`Codes de parrainage pour les anciens ${programName(program)} : ${percent} % de remise chacun.`, "Un code par ancien qui n'en a pas encore."], ctx);
    }
    const normalized = normalizeCode(code);
    if (!normalized) throw new ToolError("code : 3 à 24 lettres, chiffres ou tirets.");
    const existing = await prisma.promoCode.findUnique({ where: { code: normalized }, select: { active: true, percent: true, label: true } });
    if (action === "activate") {
      if (!existing) throw new ToolError(`Code promo introuvable : ${normalized}.`);
      if (existing.active) throw new ToolError(`Le code ${normalized} est déjà actif.`);
      return prepare("offers_promo_code", { action, code: normalized }, [`Activer le code ${normalized} (${existing.label}) : ${existing.percent} % de remise.`], ctx);
    }
    if (existing) throw new ToolError(`Le code ${normalized} existe déjà.`);
    if (!label || !percent) throw new ToolError("label et percent requis.");
    return prepare(
      "offers_promo_code",
      { action, code: normalized, label, percent, program: program ?? null, validUntil: validUntil ?? null, maxUses: maxUses ?? null },
      [`Code partenaire ${normalized} pour ${label} : ${percent} % de remise sur ${programName(program)}.`, `${validUntil ? `Valable jusqu'au ${validUntil} inclus` : "Sans date de fin"}, ${maxUses ? `${maxUses} utilisation(s) au plus` : "sans limite d'utilisations"}.`],
      ctx,
    );
  },
});

export const OFFERS_TOOLS: readonly ToolDef[] = [
  consultingServices,
  companyRequests,
  siteQuestions,
  listTestimonials,
  quotes,
  enterpriseRequests,
  consultingSessionOutcome,
  markQuestionAnsweredTool,
  recordInviteToBookTool,
  testimonialDraft,
  requestServiceUpdate,
  requestPromoCode,
  requestOffersDeletion,
  requestDepositConfirmation,
  requestCatalogUpdate,
  requestOnboardingSend,
  requestTestimonialPublish,
];
