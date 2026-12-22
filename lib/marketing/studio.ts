import { z } from "zod";

import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { examBootEnabled } from "@/lib/examboot/client";
import { ACTIVITIES, HOURS, TASKS, TOOLS, diagnose } from "@/lib/ia-diagnostic";
import { iaAnswersSchema } from "@/lib/ia-diagnostic-schema";
import { iaUrl } from "@/lib/ia-domain";
import { type NewsItem, type TopicIdea, type Variant, draftFollowup, generateVariants, searchNews, suggestTopics } from "@/lib/marketing/ai";
import { SHEET_FIELDS, type TopicSheet } from "@/lib/marketing/instructions";
import { activePillars, editorialForModel, loadEditorial } from "@/lib/marketing/editorial";
import { audienceInsights, cohortFacts, factsForModel, recentPosts, recentTestStats } from "@/lib/marketing/data";
import { ALL_DESTINATIONS, ALL_PILLARS, CHANNELS, FORMATS, IA_SEGMENTS, type MarketingKind, POST_CODE_PATTERN, type SegmentKey, destinationsFor, marketingKind, newPostCode, pillarOf, pillarsFor, trackedLink, withLink } from "@/lib/marketing/plan";
import { loadMarketingSettings } from "@/lib/marketing/settings";
import { bookingLinkProblems, followupNextStep, followupTextProblems, historyForFollowup } from "./followup-policy";

/**
 * The marketing Studio's work (topic ideas, posts, personal follow-ups),
 * for the admin page and the MCP plug (docs/MCP.md). Nothing is sent or
 * published here; the callers check the session.
 */

const channel = z.enum(Object.keys(CHANNELS) as [keyof typeof CHANNELS, ...Array<keyof typeof CHANNELS>]);
const pillar = z.enum(Object.keys(ALL_PILLARS) as [keyof typeof ALL_PILLARS, ...Array<keyof typeof ALL_PILLARS>]);
const format = z.enum(Object.keys(FORMATS) as [keyof typeof FORMATS, ...Array<keyof typeof FORMATS>]);
const destination = z.enum(Object.keys(ALL_DESTINATIONS) as [keyof typeof ALL_DESTINATIONS, ...Array<keyof typeof ALL_DESTINATIONS>]);
const id = z.coerce.number().int().positive();
/** The subject sheet, field by field (lib/marketing/instructions.ts). */
const sheetSchema = z.object(Object.fromEntries(SHEET_FIELDS.map((f) => [f.key, z.string().trim().max(600).default("")])) as Record<keyof TopicSheet, z.ZodDefault<z.ZodString>>);

export type StudioVariant = Variant & { code: string; link: string; destination: keyof typeof ALL_DESTINATIONS };

/** A pillar and a destination belong to one audience: an IA post never links to the CISSP scanner. */
function audienceError(kind: MarketingKind, p: string, dest: string): string | null {
  if (!(p in pillarsFor(kind))) return "Ce pilier ne correspond pas à ce programme : rechargez la page.";
  if (!(dest in destinationsFor(kind))) return "Cette destination ne correspond pas à ce programme : rechargez la page.";
  return null;
}

/**
 * Ten subject ideas (Ben, 29/09): from what prospects say and do, what was
 * already published this month, and, when asked, the news found on the web.
 */
export async function topicIdeas(input: { cohortId: number; withNews: boolean }): Promise<{ ok: true; ideas: TopicIdea[]; news: NewsItem[]; newsError: string | null } | { ok: false; error: string }> {
  const parsed = z.object({ cohortId: id, withNews: z.boolean() }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "Demande invalide." };
  const settings = await loadMarketingSettings();
  const cohort = await prisma.cohort.findUnique({ where: { id: parsed.data.cohortId }, select: { program: true } });
  if (!cohort) return { ok: false, error: "Cohorte introuvable." };
  const kind = marketingKind(cohort.program);
  const [facts, tests, insights, recent, news, line] = await Promise.all([
    cohortFacts(parsed.data.cohortId),
    recentTestStats(settings.testThreshold),
    audienceInsights(new Date(), kind),
    recentPosts(new Date(), kind),
    parsed.data.withNews ? searchNews(kind) : Promise.resolve(null),
    loadEditorial(kind),
  ]);
  if (!facts) return { ok: false, error: "Cohorte introuvable." };
  const newsItems = news?.ok ? news.items : [];
  const active = activePillars(line);
  const result = await suggestTopics({
    kind,
    program: cohort.program,
    editorial: editorialForModel(line),
    pillarKeys: active.map((p) => p.key),
    facts: factsForModel(facts, tests.stats),
    insights,
    recent: recent.map((p) => `- ${line.pillars[pillarOf(p, kind)]?.label ?? ALL_PILLARS[pillarOf(p, kind)].label} · ${p.format ?? "standard"} · ${p.topic ?? p.text.split("\n")[0].slice(0, 120)}`).join("\n"),
    news: newsItems.map((n) => `- ${n.title} (${n.date}) — ${n.url} — ${n.why}`).join("\n"),
  });
  if (!result.ok) return result;
  // Each pillar's link goes where Ben decided (Ligne éditoriale).
  const ideas = result.ideas.map((i) => ({ ...i, destination: (line.pillars[i.pillar]?.destination ?? i.destination) as TopicIdea["destination"] }));
  return { ok: true, ideas, news: newsItems, newsError: news && !news.ok ? news.error : null };
}

/** Three variants for a channel, a pillar, a format and a subject, each with its own tracked link. */
export async function generateStudioPosts(input: { cohortId: number; channel: string; pillar: string; format: string; topic: string; destination: string; brief: string; sheet?: Partial<TopicSheet> }): Promise<{ ok: true; variants: StudioVariant[] } | { ok: false; error: string }> {
  const parsed = z.object({ cohortId: id, channel, pillar, format, topic: z.string().trim().max(600), destination, brief: z.string().trim().max(1200), sheet: sheetSchema.optional() }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "Choisissez un canal, un pilier, un format et une destination." };
  const d = parsed.data;
  if (!(FORMATS[d.format].channels as readonly string[]).includes(d.channel)) return { ok: false, error: `Le format « ${FORMATS[d.format].label} » ne convient pas à ${CHANNELS[d.channel].label}.` };
  if (d.destination === "test" && !examBootEnabled()) return { ok: false, error: "Le test d'entraînement n'est pas activé sur le site : choisissez une autre destination." };
  if (!d.topic && !d.brief && !d.sheet) return { ok: false, error: "Donnez un sujet (ou choisissez une idée), ou écrivez ce que vous voulez dire." };
  const settings = await loadMarketingSettings();
  const [facts, tests] = await Promise.all([cohortFacts(d.cohortId), recentTestStats(settings.testThreshold)]);
  if (!facts) return { ok: false, error: "Cohorte introuvable." };
  const kind = marketingKind(facts.program);
  const mismatch = audienceError(kind, d.pillar, d.destination);
  if (mismatch) return { ok: false, error: mismatch };
  const line = await loadEditorial(kind);
  const result = await generateVariants({ kind, program: facts.program, editorial: editorialForModel(line), pillarLine: line.pillars[d.pillar], facts: factsForModel(facts, kind === "ia" ? null : tests.stats), channel: d.channel, pillar: d.pillar, format: d.format, topic: d.topic, sheet: d.sheet, destination: d.destination, brief: d.brief });
  if (!result.ok) return result;
  return {
    ok: true,
    variants: result.variants.map((v) => {
      const code = newPostCode(d.channel);
      const link = trackedLink(env.NEXT_PUBLIC_APP_URL, d.channel, facts.id, code, d.destination);
      return { ...v, code, link, destination: d.destination, text: withLink(v.text, link) };
    }),
  };
}

export const saveSchema = z.object({
  cohortId: id,
  channel,
  pillar,
  format,
  topic: z.string().trim().max(240),
  destination,
  code: z.string().regex(POST_CODE_PATTERN),
  text: z.string().trim().min(10).max(6000),
  visual: z.object({ format: z.string(), scene: z.string(), onScreenText: z.string(), keyword: z.string().max(60).optional(), direction: z.string(), imagePrompt: z.string().max(2000).optional() }),
  video: z.object({ scenes: z.array(z.object({ seconds: z.number(), image: z.string(), voiceover: z.string(), onScreen: z.string() })), minimaxPrompt: z.string() }).nullable(),
});

/** Keeps a variant (as Ben edited it) in the cohort's library. */
export async function saveStudioPost(input: z.input<typeof saveSchema>): Promise<{ ok: boolean; error?: string }> {
  const parsed = saveSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Contenu invalide." };
  const d = parsed.data;
  const cohort = await prisma.cohort.findUnique({ where: { id: d.cohortId }, select: { program: true } });
  if (!cohort) return { ok: false, error: "Cohorte introuvable." };
  const mismatch = audienceError(marketingKind(cohort.program), d.pillar, d.destination);
  if (mismatch) return { ok: false, error: mismatch };
  await prisma.marketingPost.upsert({
    where: { code: d.code },
    create: { cohortId: d.cohortId, channel: d.channel, angle: d.pillar, pillar: d.pillar, format: d.format, topic: d.topic || null, destination: d.destination, code: d.code, text: d.text, visualBrief: JSON.stringify(d.visual), video: d.video && d.video.scenes.length ? JSON.stringify(d.video) : null },
    update: { text: d.text },
  });
  return { ok: true };
}

const SEGMENT_REASON: Record<SegmentKey, string> = {
  called: "Elle a fait l'appel découverte avec Ben mais ne s'est pas inscrite.",
  test_high: "Bon score au test d'entraînement, sans place réservée : elle peut viser l'examen plus vite avec la méthode et le rythme du bootcamp.",
  test_low: "Score au test d'entraînement sous le seuil, sans place réservée : le bootcamp travaille justement ces angles morts, avec un coach.",
  hot: "Profil chaud (forte intention), pas encore testé : le test de 5 questions est le prochain pas naturel.",
  associate: "Profil éligible via le titre Associate of ISC² : elle peut passer l'examen dès maintenant.",
  conseil: "Son échéance est plus courte que le délai estimé par l'analyse : un échange de conseil d'abord, pour bâtir un plan réaliste.",
  cc: "Le diagnostic recommande la certification CC d’ISC² comme piste avant le CISSP ; ce n’est pas forcément un débutant. Valider la pertinence avec lui.",
  ia_ready: "Diagnostic effectué, pas d’inscription confirmée : explorer un besoin concret et la pertinence de la formation.",
  ia_prepare: "Diagnostic effectué, besoin possible d’accompagnement sur les outils : en parler sans présumer une inscription.",
};

const segmentKey = z.enum(["called", "test_high", "test_low", "hot", "associate", "conseil", "cc", "ia_ready", "ia_prepare"]);
const isIaSegment = (s: SegmentKey) => (IA_SEGMENTS as readonly string[]).includes(s);

const followupContext = {
  actions: { orderBy: { createdAt: "desc" as const }, take: 20, select: { type: true, createdAt: true, payload: true } },
  bookings: { orderBy: { startsAt: "desc" as const }, take: 5, select: { kind: true, startsAt: true, status: true, outcome: true } },
  registrations: { select: { cohortId: true, status: true } },
} as const;

async function cohortOpenForFollowup(cohortId: number) {
  const cohort = await prisma.cohort.findUnique({ where: { id: cohortId }, select: { status: true } });
  return cohort?.status === "open";
}

function followupFacts(facts: Awaited<ReturnType<typeof cohortFacts>> & {}, direct: boolean) {
  return factsForModel(facts).split("\n").filter((line) => direct || !/^(Tarif|Places|Clôture)/.test(line)).join("\n");
}

function formatFollowupDraft(text: string, link: string | null, channel: "whatsapp" | "email", fallback: string, meeting: boolean) {
  let subject: string | null = null;
  const match = /^Objet\s*:\s*(.+)\n+/i.exec(text);
  if (match) { subject = match[1].trim(); text = text.slice(match[0].length); }
  if (channel === "email" && !subject) return { ok: false as const, error: "Objet de la relance manquant." };
  const problems = followupTextProblems(text, link ? "placeholder" : "reply");
  if (problems.length) return { ok: false as const, error: problems.join(" ; ") };
  const message = link ? withLink(text, link) : text;
  const calendarPages = [`${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/rdv`, iaUrl("/ia/rdv", env.NEXT_PUBLIC_APP_URL)];
  const bookingProblems = bookingLinkProblems(message, calendarPages, meeting);
  if (bookingProblems.length) return { ok: false as const, error: bookingProblems.join(" ; ") };
  return { ok: true as const, text: message, subject: channel === "email" ? subject ?? fallback : null };
}

/** A personal follow-up for one consenting prospect. Nothing is sent here. */
export async function draftLeadFollowup(input: { leadId: number; cohortId: number; channel: "whatsapp" | "email"; segment: string }): Promise<{ ok: true; text: string; subject: string | null } | { ok: false; error: string }> {
  const parsed = z.object({ leadId: id, cohortId: id, channel: z.enum(["whatsapp", "email"]), segment: segmentKey }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "Demande invalide." };
  if (isIaSegment(parsed.data.segment)) return draftIaFollowup(parsed.data as { leadId: number; cohortId: number; channel: "whatsapp" | "email"; segment: SegmentKey });
  const [lead, facts] = await Promise.all([
    prisma.lead.findUnique({
      where: { id: parsed.data.leadId },
      include: {
        ...followupContext,
        scannerResponses: { orderBy: { createdAt: "desc" }, take: 1, select: { resultToken: true, analysis: true, answers: true } },
        practiceTests: { where: { status: "completed", percent: { not: null } }, orderBy: { finishedAt: "desc" }, take: 1, select: { percent: true, correct: true, questions: true } },
      },
    }),
    cohortFacts(parsed.data.cohortId),
  ]);
  if (!lead || !facts) return { ok: false, error: "Introuvable." };
  if (!lead.consentAt || lead.unsubscribedAt) return { ok: false, error: "Cette personne n'a pas accepté d'être recontactée." };
  if (facts.program === "ia") return { ok: false, error: "Choisissez une cohorte CISSP ou CC." };
  const scan = lead.scannerResponses[0];
  const analysis = scan?.analysis as { headline?: string; timeline?: { label?: string } } | undefined;
  const test = lead.practiceTests[0];
  const person = [
    `Prénom : ${lead.firstName}`,
    lead.jobTitle ? `Poste : ${lead.jobTitle}` : null,
    `Pays : ${lead.country}`,
    lead.readiness ? `Verdict de l'analyse : ${lead.readiness}${analysis?.headline ? ` — ${analysis.headline}` : ""}` : null,
    analysis?.timeline?.label ? `Délai estimé, accompagné : ${analysis.timeline.label}` : null,
    test ? `Test d'entraînement : ${test.correct} bonne${(test.correct ?? 0) > 1 ? "s" : ""} réponse${(test.correct ?? 0) > 1 ? "s" : ""} sur ${test.questions} (${test.percent} %).` : "Test d'entraînement : pas encore fait.",
    lead.goals ? `Ses objectifs, écrits par elle : « ${lead.goals} »` : null,
    historyForFollowup(lead),
  ].filter(Boolean).join("\n");

  // The next step is selected from actual relationship evidence, not a cohort target.
  const step = followupNextStep({ program: facts.program, cohortId: facts.id, open: await cohortOpenForFollowup(facts.id) && facts.pace.remaining > 0 && facts.pace.daysLeft > 0, status: lead.status, bookings: lead.bookings, registrations: lead.registrations });
  if (step === "skip") return { ok: false, error: "Un rendez-vous est déjà prévu ou cette personne ne doit pas recevoir cette relance." };
  const app = env.NEXT_PUBLIC_APP_URL;
  const token = scan?.resultToken;
  const direct = step === "registration" && facts.program === "cissp" && Boolean(token);
  const link = direct ? `${app}/inscription?t=${token}` : step === "reply" ? null : token ? `${app}/rdv?type=gratuit&t=${encodeURIComponent(token)}` : `${app}/rdv?type=gratuit`;
  const offer = direct ? "Finaliser l'inscription déjà commencée, sans pression." : step === "reply" ? "Poser une question simple par retour de courriel, sans proposer de rendez-vous ni présumer que l'appel a eu lieu." : "Proposer un échange gratuit de 10 minutes avec Ben, sans engagement, pour faire le point sur son projet et les options adaptées (CISSP ou CC selon le profil).";
  const result = await draftFollowup({ facts: followupFacts(facts, direct), channel: parsed.data.channel, person, segment: SEGMENT_REASON[parsed.data.segment], offer, link: direct ? "la page d'inscription CISSP" : link ? "la réservation d'un appel gratuit de 10 minutes" : null });
  if (!result.ok) return result;
  return formatFollowupDraft(result.text, link, parsed.data.channel, `${lead.firstName}, faisons le point`, Boolean(link && !direct));
}

/**
 * A personal follow-up after the automation diagnostic (Ben, 04/11). The
 * default is a short discovery call, with the person already known.
 * Nothing is sent here.
 */
async function draftIaFollowup(input: { leadId: number; cohortId: number; channel: "whatsapp" | "email"; segment: SegmentKey }): Promise<{ ok: true; text: string; subject: string | null } | { ok: false; error: string }> {
  const [lead, facts] = await Promise.all([
    prisma.lead.findUnique({ where: { id: input.leadId }, include: { ...followupContext, iaDiagnostics: { orderBy: { createdAt: "desc" }, take: 1, select: { token: true, answers: true } } } }),
    cohortFacts(input.cohortId),
  ]);
  if (!lead || !facts) return { ok: false, error: "Introuvable." };
  if (facts.program !== "ia") return { ok: false, error: "Choisissez une entrée du Bâtisseur IA pour cette relance." };
  if (!lead.consentAt || lead.unsubscribedAt) return { ok: false, error: "Cette personne n'a pas accepté d'être recontactée." };
  const diagnostic = lead.iaDiagnostics[0];
  if (!diagnostic) return { ok: false, error: "Pas de diagnostic pour cette personne." };
  const parsed = iaAnswersSchema.safeParse(diagnostic.answers);
  const answers = parsed.success ? parsed.data : undefined;
  const first = answers ? diagnose(answers).priorities[0] : undefined;
  const person = [
    `Prénom : ${lead.firstName}`,
    `Pays : ${lead.country}`,
    answers ? `Activité : ${ACTIVITIES[answers.activity]}` : null,
    answers ? `Tâches qui lui prennent du temps : ${answers.tasks.map((t) => TASKS[t].label).join(", ")}` : null,
    answers ? `Temps déclaré sur ces tâches : ${HOURS[answers.hours].toLowerCase()} par semaine` : null,
    answers ? `Outils actuels : ${TOOLS[answers.tools]}` : null,
    first ? `Première piste à examiner : ${first.title}` : null,
    historyForFollowup(lead),
  ].filter(Boolean).join("\n");
  const step = followupNextStep({ program: "ia", cohortId: facts.id, open: await cohortOpenForFollowup(facts.id) && facts.pace.remaining > 0 && facts.pace.daysLeft > 0, status: lead.status, bookings: lead.bookings, registrations: lead.registrations });
  if (step === "skip") return { ok: false, error: "Un rendez-vous est déjà prévu ou cette personne ne doit pas recevoir cette relance." };
  const direct = step === "registration";
  const link = direct
    ? iaUrl(`/ia/inscription?t=${diagnostic.token}&entree=${facts.id}`, env.NEXT_PUBLIC_APP_URL)
    : step === "reply" ? null : iaUrl(`/ia/rdv?motif=formation&d=${diagnostic.token}`, env.NEXT_PUBLIC_APP_URL);
  const offer = direct ? "Finaliser l'inscription déjà commencée, sans pression." : step === "reply" ? "Poser une question simple par retour de courriel, sans proposer de rendez-vous ni présumer le résultat d'un appel." : "Proposer un échange gratuit de 10 minutes en visio avec l'équipe Bâtisseur IA, sans engagement, sur une priorité concrète du diagnostic et ce que la formation permet d'apprendre à construire.";
  const draft = await draftFollowup({ kind: "ia", facts: followupFacts(facts, direct), channel: input.channel, person, segment: SEGMENT_REASON[input.segment], offer, link: direct ? "l'inscription Bâtisseur IA déjà commencée, date présélectionnée" : link ? "la réservation d'un échange gratuit de 10 minutes sur la formation" : null });
  if (!draft.ok) return draft;
  return formatFollowupDraft(draft.text, link, input.channel, `${lead.firstName}, parlons de votre projet`, Boolean(link && !direct));
}
