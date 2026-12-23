import { z } from "zod";

import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { AUTONOMY, IA_COURSES, type IaDiagnosis, type IaPersonalDiagnosis, diagnose, diagnosePersonal, diagnosisSummary, firstGoal, hoursPerYear, personalSummary } from "@/lib/ia-diagnostic";
import { iaAnswersSchema, iaPersonalAnswersSchema } from "@/lib/ia-diagnostic-schema";
import { sendEmail } from "@/lib/messaging/email";
import { resolveTierCode } from "@/lib/pricing";
import { COUNTRIES } from "@/lib/scanner/questions";
import { createToken } from "@/lib/tokens";
import { IA_SENDER, IA_SIGNATURE } from "@/lib/ia-brand";
import { iaUrl } from "@/lib/ia-domain";

/**
 * Records a Bâtisseur IA diagnostic: the person sees the result right away
 * and receives it by e-mail; Ben is told. Consent is explicit and dated
 * (CLAUDE.md, données personnelles); an existing lead keeps their name.
 */

const contactSchema = z.object({
  firstName: z.string().trim().min(1, "Votre prénom est nécessaire.").max(80),
  email: z.string().trim().toLowerCase().email("E-mail invalide.").max(180),
  country: z.string().length(2).refine((value) => COUNTRIES.some((c) => c.value === value), "Choisissez votre pays."),
  whatsapp: z.string().trim().regex(/^\+[1-9]\d{6,14}$/, "Numéro WhatsApp au format international, ex. +221771234567").optional().or(z.literal("")),
  /** Must be literally true: an unchecked box never reaches the server as consent. */
  consent: z.literal(true, { errorMap: () => ({ message: "Votre accord est nécessaire pour recevoir votre résultat." }) }),
  /** Honeypot: people never see it, robots fill it. */
  website: z.string().max(0).optional().or(z.literal("")),
});

const utmField = z.string().trim().max(120).optional();
/** First-touch campaign of the visitor, so the studio's tracked links count diagnostics (Ben, 04/11). */
const utmSchema = z.object({ source: utmField, medium: utmField, campaign: utmField, content: utmField }).partial().optional().catch(undefined);

export const submissionSchema = z.object({ answers: iaAnswersSchema, contact: contactSchema, utm: utmSchema });
/** The second way (Ben, 22/12): same contact and campaign, other answers. */
export const personalSubmissionSchema = z.object({ answers: iaPersonalAnswersSchema, contact: contactSchema, utm: utmSchema });
const isPersonal = (raw: unknown) => typeof raw === "object" && raw !== null && (raw as { answers?: { path?: unknown } }).answers?.path === "perso";
export type IaSubmission = z.input<typeof submissionSchema>;
export type IaSubmitResult = { ok: true; token: string } | { ok: false; error: string };

const appUrl = () => env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
export const resultUrl = (token: string) => iaUrl(`/ia/diagnostic/resultat/${token}`, appUrl());

/**
 * The e-mail after a diagnostic (Ben, 22/12), written like a good advisor's
 * follow-up: their goal first, the time at stake from their own answers,
 * their three things to build with the journée where each is built, the
 * course that fits, then one main link (their result) and one lighter one
 * (10 minutes with us). No price: it comes on the formation's page, once the
 * value is clear. No clock time, no promised saving.
 */
export function resultEmail(firstName: string, d: IaDiagnosis | IaPersonalDiagnosis, token: string, unsubscribeToken: string): { subject: string; text: string } {
  const kind = d.kind ?? "entreprise";
  const course = IA_COURSES[kind];
  const year = hoursPerYear(d.hoursPhrase);
  const where = kind === "perso" ? "votre travail" : kind === "processus" ? "les processus de votre entreprise" : d.kind !== "perso" && d.project ? "votre projet d’entreprise" : "votre activité";
  const start = d.kind === "perso" ? d.start : AUTONOMY[d.autonomy];
  return {
    subject: `${firstName}, ce que l’IA peut changer pour ${where}`,
    text: [
      `Bonjour ${firstName},`,
      "",
      `Merci d’avoir pris trois minutes pour le diagnostic Bâtisseur IA. Voici l’essentiel pour ${where}.`,
      "",
      `Ce que vous cherchez : ${course.gain(firstGoal(d))}`,
      year ? `Le temps en jeu : ${d.hoursPhrase} par semaine, soit ${year} sur une année de travail.` : `Le temps en jeu : ${d.hoursPhrase} par semaine.`,
      "",
      "Ce que vous construiriez, et la journée de formation où vous le construisez :",
      ...d.priorities.map((p, i) => `${i + 1}. ${p.title}. ${p.how}${p.day ? ` (J${p.day})` : ""}`),
      "",
      `Votre point de départ : ${start.label}. ${start.text}`,
      ...(d.kind !== "perso" ? [d.toolsNote] : []),
      d.ready
        ? "Votre aisance avec l’ordinateur suffit pour démarrer directement à la J1."
        : "Avant la J1, une séance d’accueil d’une heure vous aide à prendre en main les outils.",
      "",
      `Le parcours qui vous correspond : ${course.name}. ${course.text} Sans savoir coder, en direct le week-end, puis 30 jours de suivi.`,
      "",
      `Revoir votre résultat et votre parcours : ${resultUrl(token)}`,
      "",
      `Une question avant de décider ? Échangeons 10 minutes, gratuitement, en visio : ${iaUrl(`/ia/rdv?motif=formation&d=${token}`, appUrl())}`,
      "",
      IA_SIGNATURE,
      "",
      "—",
      `Pour ne plus recevoir de messages : ${appUrl()}/desinscription/${unsubscribeToken}`,
    ].join("\n"),
  };
}

export async function submitIaDiagnostic(raw: unknown, now = new Date()): Promise<IaSubmitResult> {
  const parsed = isPersonal(raw) ? personalSubmissionSchema.safeParse(raw) : submissionSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Réponses incomplètes." };
  const { answers, contact, utm } = parsed.data;
  if (contact.website) return { ok: false, error: "Envoi refusé." };

  const tiers = await prisma.pricingTier.findMany({ select: { code: true, countries: true } });
  const tier = resolveTierCode(contact.country, tiers.map((t) => ({ code: t.code, countries: Array.isArray(t.countries) ? (t.countries as string[]) : [] })));
  const result = answers.path === "perso" ? diagnosePersonal(answers) : diagnose(answers);
  const token = createToken();

  const lead = await prisma.lead.upsert({
    where: { email: contact.email },
    create: { firstName: contact.firstName, lastName: "", email: contact.email, whatsapp: contact.whatsapp || null, country: contact.country, tier, consentAt: now, source: "ia_diagnostic", utmSource: utm?.source || null, utmMedium: utm?.medium || null, utmCampaign: utm?.campaign || null, utmContent: utm?.content || null, unsubscribeToken: createToken() },
    update: { whatsapp: contact.whatsapp || undefined, country: contact.country, tier, consentAt: now, unsubscribedAt: null },
  });
  await prisma.iaDiagnostic.create({ data: { leadId: lead.id, answers, result: JSON.parse(JSON.stringify(result)), token } });

  const mail = resultEmail(lead.firstName || contact.firstName, result, token, lead.unsubscribeToken);
  await Promise.all([
    sendEmail({ to: contact.email, ...mail, fromName: IA_SENDER }).catch(() => undefined),
    sendEmail({
      to: env.ADMIN_EMAIL,
      subject: `Diagnostic IA : ${contact.firstName}, ${result.ready ? "démarrage direct" : "séance d’accueil"}`,
      text: [`${contact.firstName} · ${contact.email}${contact.whatsapp ? ` · ${contact.whatsapp}` : ""} · ${contact.country}`, "", answers.path === "perso" ? personalSummary(answers) : diagnosisSummary(answers), "", `Fiche : ${appUrl()}/admin/leads/${lead.id}`].join("\n"),
    }).catch(() => undefined),
  ]);
  return { ok: true, token };
}

/** The stored diagnostic behind a result link, or null. */
export async function diagnosticByToken(token: string) {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return null;
  const row = await prisma.iaDiagnostic.findUnique({ where: { token }, include: { lead: { select: { firstName: true, country: true, tier: true } } } });
  if (!row) return null;
  const personal = iaPersonalAnswersSchema.safeParse(row.answers);
  if (personal.success) return { id: row.id, createdAt: row.createdAt, lead: row.lead, answers: personal.data, result: diagnosePersonal(personal.data) };
  const answers = iaAnswersSchema.safeParse(row.answers);
  if (!answers.success) return null;
  return { id: row.id, createdAt: row.createdAt, lead: row.lead, answers: answers.data, result: diagnose(answers.data) };
}
