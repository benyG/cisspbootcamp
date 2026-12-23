import { createHash } from "node:crypto";

import { z } from "zod";

import { ALL_CODES } from "@/lib/enterprise";

/**
 * Outbound B2B prospecting (direction, 19/12/2026, COM-R01), within the
 * exception written in CLAUDE.md: one organisation at a time, a professional
 * contact published on a public page and verified there (never guessed), a
 * legal basis noted per country, an opt-out in every e-mail, each e-mail
 * approved by Ben before it goes, never in bulk, never scraped. Pure: every
 * rule here is tested. Ben adjusts the constants.
 */

export const PROSPECT_BRANDS = ["cissp", "ia"] as const;
export type ProspectBrand = (typeof PROSPECT_BRANDS)[number];

/** Offers a prospect file may name, by brand: the catalogue, nothing invented. */
export const CISSP_OFFERS = { cissp_team: "Formation CISSP pour une équipe", cc_team: "Formation CC (débutants) pour une équipe" } as const;
export function offerAllowed(brand: ProspectBrand, code: string | null | undefined): boolean {
  if (!code) return false;
  return brand === "cissp" ? code in CISSP_OFFERS : (ALL_CODES as readonly string[]).includes(code);
}

/**
 * Countries where a B2B e-mail to a professional address, about the person's
 * job, may go without prior consent if it carries an opt-out (legitimate
 * interest or equivalent). Elsewhere the file stays blocked until Ben checks
 * the local rule. To adjust with a lawyer when a new country matters.
 */
export const B2B_EMAIL_COUNTRIES = ["FR", "BE", "LU", "CH", "CA", "US", "GB", "IE", "DE", "NL", "ES", "IT", "PT"] as const;

/** Free mailbox providers: never a professional address. */
const PERSONAL_DOMAINS = ["gmail.com", "yahoo.com", "yahoo.fr", "hotmail.com", "hotmail.fr", "outlook.com", "outlook.fr", "live.com", "live.fr", "icloud.com", "aol.com", "orange.fr", "free.fr", "laposte.net", "gmx.com", "protonmail.com", "proton.me"];

export const MAX_SENDS_PER_DAY = 10;
export const MIN_SCORE_TO_SEND = 50;

/* Score: what the file actually shows, each reason worth points (0-100). */
export const SCORE_RULES = {
  need_confirmed: 30,
  need_hypothesis: 10,
  decision_maker: 25,
  contact_verified: 20,
  sector_match: 15,
  recent_source: 10,
} as const;

export const normalizeDomain = (d: string) => d.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "");
export const normalizeEmail = (e: string) => e.trim().toLowerCase();
export const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
export const suppressionHashes = (email: string | null, domain: string) => [...(email ? [sha256(normalizeEmail(email))] : []), sha256(`@${normalizeDomain(domain)}`)];

/** One file per brand, organisation and contact. */
export function dedupeKey(brand: ProspectBrand, domain: string, email: string | null, contactName: string | null): string {
  const who = email ? normalizeEmail(email) : (contactName ?? "").trim().toLowerCase().replace(/\s+/g, " ") || "-";
  return `${brand}:${normalizeDomain(domain)}:${who}`.slice(0, 255);
}

const httpsUrl = z.string().trim().max(500).regex(/^https:\/\/[^\s<>"]+$/);
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const dossierSchema = z.object({
  brand: z.enum(PROSPECT_BRANDS),
  organization: z.string().trim().min(2).max(160),
  domain: z.string().trim().min(3).max(120),
  country: z.string().trim().length(2).transform((c) => c.toUpperCase()),
  sector: z.string().trim().max(120).optional(),
  orgSourceUrl: httpsUrl,
  orgSourceDate: day,
  need: z.string().trim().min(10).max(2000),
  needStatus: z.enum(["hypothesis", "confirmed"]).default("hypothesis"),
  contactName: z.string().trim().min(2).max(120).optional(),
  contactRole: z.string().trim().min(2).max(120).optional(),
  contactEmail: z.string().trim().email().max(180).optional(),
  contactSourceUrl: httpsUrl.optional(),
  sectorMatch: z.boolean().default(false),
  decisionMaker: z.boolean().default(false),
  offerCode: z.string().trim().max(40).optional(),
  emailSubject: z.string().trim().min(5).max(160).optional(),
  emailBody: z.string().trim().min(80).max(4000).optional(),
  notes: z.string().trim().max(2000).optional(),
});
export type DossierInput = z.infer<typeof dossierSchema>;

export function scoreOf(input: { needStatus: string; decisionMaker: boolean; contactVerified: boolean; sectorMatch: boolean; orgSourceDate: string }, now: Date): { score: number; reasons: string[] } {
  const reasons: string[] = [];
  let score = 0;
  const add = (key: keyof typeof SCORE_RULES, why: string) => {
    score += SCORE_RULES[key];
    reasons.push(`+${SCORE_RULES[key]} ${why}`);
  };
  if (input.needStatus === "confirmed") add("need_confirmed", "besoin confirmé par une source");
  else add("need_hypothesis", "besoin supposé (hypothèse, à confirmer à l’appel)");
  if (input.decisionMaker) add("decision_maker", "le contact décide ou prescrit la formation");
  if (input.contactVerified) add("contact_verified", "adresse professionnelle vérifiée sur une page publique");
  if (input.sectorMatch) add("sector_match", "secteur visé par l’offre");
  if (now.getTime() - Date.parse(`${input.orgSourceDate}T00:00:00Z`) < 90 * 86_400_000) add("recent_source", "source de moins de 3 mois");
  return { score: Math.min(100, score), reasons };
}

/** The contact address is professional and belongs to the organisation's domain. */
export function contactProblem(email: string | null | undefined, domain: string): string | null {
  if (!email) return "Aucune adresse professionnelle publique trouvée : continuer la recherche (jamais deviner une adresse).";
  const host = normalizeEmail(email).split("@")[1] ?? "";
  if (PERSONAL_DOMAINS.includes(host)) return "Adresse personnelle (messagerie grand public) : interdit en prospection.";
  const d = normalizeDomain(domain);
  if (host !== d && !host.endsWith(`.${d}`)) return `L’adresse n’est pas au domaine de l’organisation (${d}).`;
  return null;
}

/** The CTA: our own page for this brand, with the campaign parameters. */
export function ctaUrl(brand: ProspectBrand, appUrl: string, iaOrigin: string): string {
  const base = brand === "ia" ? `${iaOrigin.replace(/\/+$/, "")}/ia/entreprises` : `${appUrl.replace(/\/+$/, "")}/entreprises`;
  return `${base}?utm_source=prospection&utm_medium=email&utm_campaign=b2b-${brand}`;
}

export type FrozenAttachment = { documentId: number; name: string; filename: string; sha256: string; size: number; mimeType: string; version: number };

/** What Ben approves, as one fingerprint: any change after it voids the approval. */
export function emailFingerprint(input: { to: string; subject: string; body: string; attachments: readonly FrozenAttachment[] }): string {
  const canon = JSON.stringify({ to: normalizeEmail(input.to), subject: input.subject, body: input.body, attachments: input.attachments.map((a) => [a.documentId, a.sha256, a.version]).sort() });
  return sha256(canon);
}

/**
 * How a prospecting e-mail is written (Ben, 23/12/2026: « pourquoi ce
 * courriel-ci mérite que je fasse un pas en avant ? »). Given to the agent
 * that writes the file (prospects save) and to the one that corrects it
 * (get_request). The reader decides in a few seconds: the first lines are
 * about them, the offer comes after the reason.
 */
export const PROSPECT_WRITING = [
  "Le lecteur reçoit des dizaines de courriels : en trois lignes, il doit voir que celui-ci parle de lui et pourquoi y répondre maintenant.",
  "1. Ouverture : un fait précis et daté tiré de la source publique (ce que l'organisation a annoncé, publié, recruté, lancé), en une phrase, sans compliment générique.",
  "2. Enjeu : ce que ce fait implique pour lui, concrètement (la difficulté, le risque ou l'occasion qui en découle). Un besoin non confirmé se formule en question, jamais en certitude.",
  "3. Apport : ce que la marque fait de précis pour cet enjeu, en une ou deux phrases concrètes (format, durée, ce que l'équipe saura faire à la fin). Aucune liste de caractéristiques.",
  "4. Une seule demande, petite et facile : un échange de 20 minutes, avec {{lien}}. Pas de seconde option.",
  "Forme : 90 à 150 mots, vouvoiement, phrases courtes, paragraphes de une à trois phrases, ton d'un professionnel qui écrit à un pair. Pas de liste à puces, pas de « je me permets », « n'hésitez pas », « solution innovante », pas de majuscules d'insistance ni d'emoji.",
  "Objet : 4 à 9 mots, propre à ce destinataire (son fait ou son enjeu), sans promesse ni point d'exclamation.",
  "Vérité : aucun chiffre, résultat, client ou témoignage inventé ; aucune promesse de réussite. Bâtisseur IA ne nomme jamais Ben et signe « L'équipe Bâtisseur IA » ; CISSP Bootcamp signe « Ben — CISSP Bootcamp ».",
  "La ligne de désinscription est ajoutée d'office à la fin : ne l'écrivez pas.",
].join("\n");

/** The opt-out line every prospecting e-mail ends with. */
export function withOptOut(body: string, unsubscribeUrl: string, brandName: string): string {
  return `${body.trim()}\n\n—\nVous recevez ce message car votre adresse professionnelle est publiée par votre organisation et que ${brandName} pense pouvoir vous être utile. Pour ne plus jamais être contacté : ${unsubscribeUrl}`;
}

/** Why a file may not be proposed for sending: an empty list means ready. */
export function readiness(p: {
  brand: ProspectBrand;
  country: string;
  domain: string;
  contactEmail: string | null;
  contactSourceUrl: string | null;
  contactVerifiedAt: Date | null;
  legalBasis: string | null;
  offerCode: string | null;
  emailSubject: string | null;
  emailBody: string | null;
  score: number;
  suppressed: boolean;
  existingLead: boolean;
  attachmentsOk: boolean;
}): string[] {
  const out: string[] = [];
  const contact = contactProblem(p.contactEmail, p.domain);
  if (contact) out.push(contact);
  else if (!p.contactSourceUrl || !p.contactVerifiedAt) out.push("Adresse non vérifiée : lancez verify_contact avec la page publique qui la montre.");
  if (!(B2B_EMAIL_COUNTRIES as readonly string[]).includes(p.country)) out.push(`Base légale non établie pour ${p.country} : Ben vérifie la règle locale avant tout courriel (les autres canaux restent possibles).`);
  else if (!p.legalBasis) out.push("Base légale non notée.");
  if (p.suppressed) out.push("Adresse ou domaine en liste d’opposition : ne jamais contacter.");
  if (p.existingLead) out.push("Déjà en relation (prospect entrant ou participant) : passer par le suivi habituel, pas par la prospection.");
  if (!offerAllowed(p.brand, p.offerCode)) out.push("Offre absente du catalogue de la marque.");
  if (!p.emailSubject || !p.emailBody) out.push("Courriel à écrire (objet et texte personnalisés).");
  if (!p.attachmentsOk) out.push("Une pièce jointe n’est pas un document commercial approuvé de cette marque.");
  if (p.score < MIN_SCORE_TO_SEND) out.push(`Score ${p.score} < ${MIN_SCORE_TO_SEND} : dossier trop faible pour un premier contact.`);
  return out;
}
