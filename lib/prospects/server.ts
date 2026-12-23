import { createHash, randomBytes } from "node:crypto";

import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { iaOrigin } from "@/lib/ia-domain";
import { sendEmail, textToHtml } from "@/lib/messaging/email";
import { readDocument } from "@/lib/onboarding";
import { fetchPublic } from "@/lib/production/safe-fetch";

import {
  type DossierInput,
  type FrozenAttachment,
  type ProspectBrand,
  B2B_COMPANY,
  B2B_EMAIL_COUNTRIES,
  MAX_SENDS_PER_DAY,
  RECIPIENT_KIND_LABEL,
  approachOf,
  isGenericMailbox,
  withSignature,
  ctaUrl,
  dedupeKey,
  dossierSchema,
  emailFingerprint,
  normalizeDomain,
  normalizeEmail,
  readiness,
  scoreOf,
  sha256,
  suppressionHashes,
  withOptOut,
} from "./rules";

/**
 * Outbound B2B prospect files (direction, 19/12/2026): research, contact
 * verification on a public page, approved attachments, readiness, then the
 * e-mail is prepared for Ben's approval (request « prospect_email ») and sent
 * only by its execution, with the exact recipient, subject, body and files he
 * approved (fingerprint). Never in bulk.
 */

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };
const BRAND_NAME: Record<ProspectBrand, string> = { cissp: "CISSP Bootcamp", ia: "Bâtisseur IA" };
/** Sender name: company to company (Ben, 23/12/2026). */
const FROM_NAME: Record<ProspectBrand, string> = { cissp: `${B2B_COMPANY} · ${BRAND_NAME.cissp}`, ia: `${B2B_COMPANY} · ${BRAND_NAME.ia}` };
const EDITABLE = ["research", "blocked", "ready"];

export async function saveDossier(raw: unknown, actor: string, now = new Date()): Promise<Result<{ id: number; created: boolean }>> {
  const parsed = dossierSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: `Dossier incomplet : ${parsed.error.issues.map((i) => i.path.join(".")).join(", ")}.` };
  const d: DossierInput = parsed.data;
  const key = dedupeKey(d.brand, d.domain, d.contactEmail ?? null, d.contactName ?? null);
  const existing = await prisma.prospect.findUnique({ where: { dedupeKey: key } });
  if (existing && !EDITABLE.includes(existing.status)) return { ok: false, error: `Dossier n°${existing.id} déjà ${existing.status === "pending" ? "en attente de Ben" : "envoyé"} : il ne se modifie plus.` };
  const emailChanged = existing && (existing.contactEmail ?? null) !== (d.contactEmail ?? null);
  const data = {
    brandId: d.brand,
    organization: d.organization,
    domain: normalizeDomain(d.domain),
    country: d.country,
    sector: d.sector ?? null,
    orgSourceUrl: d.orgSourceUrl,
    orgSourceDate: d.orgSourceDate,
    need: d.need,
    needStatus: d.needStatus,
    contactName: d.contactName ?? null,
    contactRole: d.contactRole ?? null,
    contactEmail: d.contactEmail ? normalizeEmail(d.contactEmail) : null,
    contactSourceUrl: d.contactSourceUrl ?? null,
    offerCode: d.offerCode ?? null,
    emailSubject: d.emailSubject ?? null,
    emailBody: d.emailBody ?? null,
    notes: d.notes ?? null,
    scoreReasons: {
      decisionMaker: d.decisionMaker,
      sectorMatch: d.sectorMatch,
      approach: { recipientKind: d.recipientKind ?? null, recipientInterest: d.recipientInterest ?? null, relayProposal: d.relayProposal ?? null, selfReview: d.selfReview ?? null },
    } as Prisma.InputJsonValue,
    // A changed address is verified again.
    ...(emailChanged ? { contactVerifiedAt: null, legalBasis: null } : {}),
  };
  try {
    const row = existing
      ? await prisma.prospect.update({ where: { id: existing.id }, data: { ...data, approvedHash: null } })
      : await prisma.prospect.create({ data: { ...data, dedupeKey: key, unsubscribeToken: randomBytes(24).toString("hex"), createdBy: actor.slice(0, 120), createdAt: now } });
    await check(row.id, now);
    await journal("prospect_saved", { prospect: row.id, brand: d.brand, by: actor, created: !existing });
    return { ok: true, id: row.id, created: !existing };
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return { ok: false, error: "Ce dossier vient d’être créé : relisez la liste." };
    throw e;
  }
}

/**
 * Verifies the contact address on the public page given as its source: the
 * page is read (public https only) and must show the address itself.
 */
export async function verifyContact(id: number, now = new Date(), deps: { fetch?: typeof fetchPublic } = {}): Promise<Result<{ verified: boolean; message: string }>> {
  const p = await prisma.prospect.findUnique({ where: { id } });
  if (!p) return { ok: false, error: `Aucun dossier n°${id}.` };
  if (!EDITABLE.includes(p.status)) return { ok: false, error: "Dossier déjà parti en validation ou envoyé." };
  if (!p.contactEmail || !p.contactSourceUrl) return { ok: false, error: "Donnez l’adresse et la page publique qui la montre." };
  const got = await (deps.fetch ?? fetchPublic)(p.contactSourceUrl, { maxBytes: 2_000_000, timeoutMs: 10_000 });
  if (!got.ok) return { ok: true, verified: false, message: `Page illisible : ${got.error} L’adresse reste non vérifiée.` };
  const text = new TextDecoder().decode(got.bytes).toLowerCase().replace(/&#64;|&commat;/g, "@");
  if (!text.includes(p.contactEmail)) return { ok: true, verified: false, message: "La page ne montre pas cette adresse : elle reste non vérifiée (ne jamais la deviner)." };
  const legal = (B2B_EMAIL_COUNTRIES as readonly string[]).includes(p.country) ? "b2b_legitimate_interest" : null;
  await prisma.prospect.update({ where: { id }, data: { contactVerifiedAt: now, legalBasis: legal } });
  await check(id, now);
  await journal("prospect_contact_verified", { prospect: id, source: p.contactSourceUrl, page_sha256: got.sha256.slice(0, 16) });
  return { ok: true, verified: true, message: `Adresse vue sur ${p.contactSourceUrl} le ${now.toISOString().slice(0, 10)}.` };
}

const brandOfProgram = (program: string): ProspectBrand => (program === "ia" ? "ia" : "cissp");

/** Attaches approved commercial documents of the same brand, frozen with their checksum and version. */
export async function attachDocuments(id: number, documentIds: number[], now = new Date()): Promise<Result<{ attached: FrozenAttachment[] }>> {
  const p = await prisma.prospect.findUnique({ where: { id } });
  if (!p) return { ok: false, error: `Aucun dossier n°${id}.` };
  if (!EDITABLE.includes(p.status)) return { ok: false, error: "Dossier déjà parti en validation ou envoyé." };
  const docs = documentIds.length ? await prisma.document.findMany({ where: { id: { in: documentIds } } }) : [];
  const out: FrozenAttachment[] = [];
  for (const docId of documentIds) {
    const d = docs.find((x) => x.id === docId);
    if (!d) return { ok: false, error: `Document n°${docId} introuvable.` };
    if (d.audience !== "commercial" || !d.approvedAt || !d.active || !d.sha256) return { ok: false, error: `« ${d.name} » n’est pas un document commercial approuvé.` };
    if (brandOfProgram(d.program) !== p.brandId) return { ok: false, error: `« ${d.name} » appartient à l’autre marque.` };
    out.push({ documentId: d.id, name: d.name, filename: d.filename, sha256: d.sha256, size: d.size, mimeType: d.mimeType, version: d.version });
  }
  await prisma.prospect.update({ where: { id }, data: { attachments: out as unknown as Prisma.InputJsonValue, approvedHash: null } });
  await check(id, now);
  return { ok: true, attached: out };
}

async function suppressed(email: string | null, domain: string): Promise<boolean> {
  return (await prisma.prospectSuppression.count({ where: { hash: { in: suppressionHashes(email, domain) } } })) > 0;
}

const frozenOf = (raw: unknown): FrozenAttachment[] => (Array.isArray(raw) ? (raw as FrozenAttachment[]) : []);

/** Recomputes score and readiness, and stores the reasons a file is blocked. */
export async function check(id: number, now = new Date()) {
  let p = await prisma.prospect.findUnique({ where: { id } });
  if (!p) return null;
  // A request Ben refused or let expire gives the file back for changes.
  if (p.status === "pending" && p.requestId) {
    const req = await prisma.mcpRequest.findUnique({ where: { id: p.requestId }, select: { status: true } });
    if (!req || req.status === "refused" || req.status === "expired") p = await prisma.prospect.update({ where: { id }, data: { status: "blocked", approvedHash: null, requestId: null } });
  }
  const flags = (p.scoreReasons ?? {}) as { decisionMaker?: boolean; sectorMatch?: boolean };
  const { score, reasons } = scoreOf({ needStatus: p.needStatus, decisionMaker: Boolean(flags.decisionMaker), contactVerified: Boolean(p.contactVerifiedAt), sectorMatch: Boolean(flags.sectorMatch), orgSourceDate: p.orgSourceDate }, now);
  const frozen = frozenOf(p.attachments);
  const docs = frozen.length ? await prisma.document.findMany({ where: { id: { in: frozen.map((a) => a.documentId) } }, select: { id: true, sha256: true, approvedAt: true, active: true, audience: true, version: true } }) : [];
  const attachmentsOk = frozen.every((a) => docs.some((d) => d.id === a.documentId && d.sha256 === a.sha256 && d.version === a.version && d.approvedAt && d.active && d.audience === "commercial"));
  const existingLead = p.contactEmail ? (await prisma.lead.count({ where: { email: p.contactEmail } })) > 0 : false;
  const blocked = readiness({
    brand: p.brandId as ProspectBrand,
    country: p.country,
    domain: p.domain,
    contactEmail: p.contactEmail,
    contactSourceUrl: p.contactSourceUrl,
    contactVerifiedAt: p.contactVerifiedAt,
    legalBasis: p.legalBasis,
    offerCode: p.offerCode,
    emailSubject: p.emailSubject,
    emailBody: p.emailBody,
    score,
    suppressed: await suppressed(p.contactEmail, p.domain),
    existingLead,
    attachmentsOk,
    approach: approachOf(p.scoreReasons),
  });
  const status = EDITABLE.includes(p.status) ? (blocked.length ? "blocked" : "ready") : p.status;
  return prisma.prospect.update({ where: { id }, data: { score, scoreReasons: { ...flags, reasons } as Prisma.InputJsonValue, blockedReasons: blocked as Prisma.InputJsonValue, status } });
}

/** The e-mail exactly as it will go: recipient, subject, body with the opt-out, CTA, files. */
export function composeEmail(p: { brandId: string; contactEmail: string | null; emailSubject: string | null; emailBody: string | null; unsubscribeToken: string; attachments: unknown }) {
  const brand = p.brandId as ProspectBrand;
  const app = env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");
  const unsubscribe = `${app}/desinscription/prospect?t=${p.unsubscribeToken}`;
  const cta = ctaUrl(brand, app, iaOrigin(app));
  // The company signs (never the writer), then the opt-out.
  const body = withOptOut(withSignature((p.emailBody ?? "").replace(/\{\{\s*lien\s*\}\}/g, cta), brand), unsubscribe);
  return { to: p.contactEmail ?? "", subject: p.emailSubject ?? "", body, cta, unsubscribe, attachments: frozenOf(p.attachments) };
}

export function fingerprintOf(p: Parameters<typeof composeEmail>[0]): string {
  const m = composeEmail(p);
  return emailFingerprint({ to: m.to, subject: m.subject, body: m.body, attachments: m.attachments });
}

/** What Ben reads in the request, and its fingerprint (the tool and Ben's edit share it). */
export function prospectEmailLines(p: Parameters<typeof composeEmail>[0] & { id: number; organization: string; country: string; score: number; contactRole: string | null; contactSourceUrl: string | null; need: string; needStatus: string; scoreReasons?: unknown }): { lines: string[]; hash: string } {
  const mail = composeEmail(p);
  const hash = fingerprintOf(p);
  const a = approachOf(p.scoreReasons);
  return {
    hash,
    lines: [
      `Marque : ${p.brandId} · ${p.organization} (${p.country}) · score ${p.score}`,
      `À : ${mail.to} (${p.contactRole ?? "contact"}, vu sur ${p.contactSourceUrl})`,
      `Besoin (${p.needStatus === "confirmed" ? "confirmé" : "hypothèse"}) : ${p.need.slice(0, 300)}`,
      ...(a.recipientKind ? [`Destinataire : ${RECIPIENT_KIND_LABEL[a.recipientKind]}`] : []),
      ...(a.recipientInterest ? [`Ce qu’il y gagne : ${a.recipientInterest.slice(0, 300)}`] : []),
      // A proposal to members commits Ben (a session, a rate): he reads it as such before validating.
      ...(a.relayProposal ? [`Proposition à ses membres (votre validation vous engage à la tenir) : ${a.relayProposal.slice(0, 300)}`] : []),
      ...(a.selfReview ? [`Relecture à sa place : ${a.selfReview.slice(0, 300)}`] : []),
      ...(isGenericMailbox(mail.to) ? ["Attention : boîte générique, souvent peu lue ; une personne nommée qui décide vaut mieux."] : []),
      `Objet : ${mail.subject}`,
      `Texte :\n${mail.body}`,
      `Pièces : ${mail.attachments.map((a) => `${a.name} v${a.version} (${a.sha256.slice(0, 12)})`).join(", ") || "aucune"}`,
      `Empreinte : ${hash.slice(0, 16)}`,
    ],
  };
}

/** Marks a ready file as waiting for Ben, with the fingerprint of what he reads. */
export async function markPending(id: number, hash: string, requestId: number): Promise<boolean> {
  const { count } = await prisma.prospect.updateMany({ where: { id, status: "ready" }, data: { status: "pending", approvedHash: hash, requestId } });
  return count === 1;
}

/**
 * Sends one approved prospecting e-mail (the request's execution, after
 * Ben's approval). Refused when anything changed since the approval, when the
 * address is now in opposition, or past the daily ceiling. Idempotent.
 */
export async function sendApproved(input: { prospectId: number; hash: string }, now = new Date(), deps: { send?: typeof sendEmail } = {}): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  const p = await prisma.prospect.findUnique({ where: { id: input.prospectId } });
  if (!p) return { ok: false, error: "Dossier introuvable." };
  if (p.sentAt) return { ok: true, message: `Déjà envoyé le ${p.sentAt.toISOString().slice(0, 10)}.` };
  if (p.status !== "pending" || p.approvedHash !== input.hash || fingerprintOf(p) !== input.hash) return { ok: false, error: "Le dossier a changé depuis la demande : l’accord ne vaut plus. Préparez une nouvelle demande." };
  if (p.contactEmail && (await suppressed(p.contactEmail, p.domain))) {
    await prisma.prospect.update({ where: { id: p.id }, data: { status: "closed", blockedReasons: ["Opposition enregistrée avant l’envoi."] } });
    return { ok: false, error: "Adresse en liste d’opposition depuis la demande : rien n’est envoyé." };
  }
  const since = new Date(now.getTime() - 86_400_000);
  if ((await prisma.prospect.count({ where: { sentAt: { gte: since } } })) >= MAX_SENDS_PER_DAY) return { ok: false, error: `Plafond de ${MAX_SENDS_PER_DAY} courriels de prospection par 24 h atteint : réessayez demain.` };
  const mail = composeEmail(p);
  const files: Array<{ filename: string; content: Buffer }> = [];
  for (const a of mail.attachments) {
    const doc = await prisma.document.findUnique({ where: { id: a.documentId }, select: { content: true, blobPathname: true } });
    const bytes = doc ? await readDocument(doc) : null;
    if (!bytes || createHash("sha256").update(bytes).digest("hex") !== a.sha256) return { ok: false, error: `La pièce « ${a.name} » ne correspond plus à la version approuvée : rien n’est envoyé.` };
    files.push({ filename: a.filename, content: bytes });
  }
  // Claim first: two clicks never send twice.
  const claim = await prisma.prospect.updateMany({ where: { id: p.id, sentAt: null, status: "pending" }, data: { sentAt: now, status: "sent" } });
  if (claim.count !== 1) return { ok: true, message: "Envoi déjà en cours ou fait." };
  const r = await (deps.send ?? sendEmail)({
    to: mail.to,
    subject: mail.subject,
    text: mail.body,
    // A plain letter, not the marketing template: a banner reads as mass mail (Ben, 23/12/2026).
    html: plainHtml(mail.body),
    attachments: files,
    fromName: FROM_NAME[p.brandId as ProspectBrand],
    replyTo: env.ADMIN_EMAIL,
    headers: { "List-Unsubscribe": `<${mail.unsubscribe}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
    idempotencyKey: `prospect-${p.id}-${input.hash.slice(0, 16)}`,
  });
  if (!r.sent) {
    await prisma.prospect.update({ where: { id: p.id }, data: { sentAt: null, status: "pending" } });
    return { ok: false, error: `Envoi non fait : ${r.reason}. La demande peut être validée de nouveau.` };
  }
  await prisma.prospect.update({ where: { id: p.id }, data: { providerId: r.id } });
  await journal("prospect_email_sent", { prospect: p.id, brand: p.brandId, provider: r.id, attachments: files.length, hash: input.hash.slice(0, 16) });
  return { ok: true, message: `Courriel envoyé à ${p.organization} (${p.contactRole ?? "contact"}).` };
}

/** The text as a plain e-mail: paragraphs and clickable links, no banner. */
export function plainHtml(text: string): string {
  return textToHtml(text).replace(/https?:\/\/[^\s<>"]+[^\s<>".,;:!?)]/g, (u) => `<a href="${u}">${u}</a>`);
}

/** One-click opt-out: the address is never contacted again (by any brand). */
export async function unsubscribeProspect(token: string, now = new Date()): Promise<boolean> {
  if (!/^[a-f0-9]{48}$/.test(token)) return false;
  const p = await prisma.prospect.findUnique({ where: { unsubscribeToken: token } });
  if (!p) return false;
  if (p.contactEmail) await suppress(p.contactEmail, "optout");
  await prisma.prospect.update({ where: { id: p.id }, data: { status: "closed", blockedReasons: [`Opposition le ${now.toISOString().slice(0, 10)}.`] } });
  await journal("prospect_unsubscribed", { prospect: p.id });
  return true;
}

export async function suppress(email: string, reason: "optout" | "bounce" | "complaint" | "ben"): Promise<void> {
  await prisma.prospectSuppression.upsert({ where: { hash: sha256(normalizeEmail(email)) }, create: { hash: sha256(normalizeEmail(email)), reason }, update: {} });
}

/** Resend's delivery events on a prospecting e-mail. Bounce and complaint add the address to the opposition list. */
export async function deliveryEvent(input: { providerId: string; type: string }): Promise<boolean> {
  const p = await prisma.prospect.findFirst({ where: { providerId: input.providerId } });
  if (!p) return false;
  const delivery = input.type === "email.delivered" ? "delivered" : input.type === "email.bounced" ? "bounced" : input.type === "email.complained" ? "complained" : null;
  if (!delivery) return false;
  await prisma.prospect.update({ where: { id: p.id }, data: { delivery } });
  if (p.contactEmail && delivery !== "delivered") await suppress(p.contactEmail, delivery === "bounced" ? "bounce" : "complaint");
  await journal("prospect_delivery", { prospect: p.id, delivery });
  return true;
}

export async function listProspects(brand?: ProspectBrand, take = 50) {
  return prisma.prospect.findMany({ where: brand ? { brandId: brand } : {}, orderBy: [{ updatedAt: "desc" }], take });
}

async function journal(type: string, payload: Record<string, unknown>) {
  await prisma.actionLog.create({ data: { type, payload: payload as Prisma.InputJsonValue } }).catch(() => undefined);
}
