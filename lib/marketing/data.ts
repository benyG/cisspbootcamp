import { admissionClosesAt, formatCohortMonth } from "@/lib/cohorts";
import { prisma } from "@/lib/db";
import { examBootEnabled } from "@/lib/examboot/client";
import { formatUsdCents } from "@/lib/pricing";
import { PROGRAMS, type ProgramCode } from "@/lib/programs";
import { ACTIVITIES, HOURS, TASKS, TOOLS } from "@/lib/ia-diagnostic";
import { HOT_LEAD_THRESHOLD } from "@/lib/scoring";

import { type BalancePost, type MarketingKind, type Pace, type SegmentKey, type TestStats, anonymize, iaRecommendations, paceFor, pillarOf, publishableTestStats, recommendations, segmentOf } from "./plan";

/** Reads for the admin marketing page (Ben, 28/09). Never sends anything. */

import type { PostResult } from "./attribution";

const DAY = 86_400_000;

export type CohortFacts = {
  id: number;
  program: ProgramCode;
  name: string;
  startsAt: Date;
  endsAt: Date;
  capacity: number;
  paid: number;
  held: number;
  admissionClosesAt: Date;
  pace: Pace;
  prices: { africa: string | null; international: string | null };
};

/** Upcoming cohorts, soonest first, for the selector. */
export async function marketingCohorts() {
  return prisma.cohort.findMany({
    where: { status: { in: ["planned", "open", "full"] }, startsAt: { gte: new Date(Date.now() - 15 * DAY) } },
    orderBy: { startsAt: "asc" },
    select: { id: true, name: true, program: true, startsAt: true, status: true },
  });
}

export async function cohortFacts(cohortId: number, now = new Date()): Promise<CohortFacts | null> {
  const cohort = await prisma.cohort.findUnique({ where: { id: cohortId } });
  if (!cohort) return null;
  const [paid, held, tiers, programPrices] = await Promise.all([
    prisma.registration.count({ where: { cohortId, status: "paid" } }),
    prisma.seatHold.count({ where: { cohortId, releasedAt: null, expiresAt: { gt: now } } }),
    prisma.pricingTier.findMany({ select: { code: true, amountUsd: true } }),
    prisma.programPrice.findMany({ where: { program: cohort.program }, select: { tier: true, amountUsd: true } }),
  ]);
  const price = (tier: string) => {
    const amount = cohort.program === "cissp" ? tiers.find((t) => t.code === tier)?.amountUsd : programPrices.find((p) => p.tier === tier)?.amountUsd;
    return amount ? formatUsdCents(amount) : null;
  };
  const closes = admissionClosesAt(cohort.startsAt);
  return {
    id: cohort.id,
    program: cohort.program,
    name: cohort.name,
    startsAt: cohort.startsAt,
    endsAt: cohort.endsAt,
    capacity: cohort.capacity,
    paid,
    held,
    admissionClosesAt: closes,
    pace: paceFor(Math.max(0, cohort.capacity - paid - held), closes, now),
    prices: { africa: price("africa"), international: price("international") },
  };
}

/** Practice test scores of the last 30 days, publishable only above the minimum sample. */
export async function recentTestStats(threshold: number, now = new Date()): Promise<{ done: number; stats: TestStats | null }> {
  const rows = await prisma.practiceTest.findMany({
    where: { status: "completed", percent: { not: null }, finishedAt: { gte: new Date(now.getTime() - 30 * DAY) } },
    select: { percent: true },
    take: 5000,
  });
  const percents = rows.map((r) => r.percent as number);
  return { done: percents.length, stats: publishableTestStats(percents, threshold) };
}

/** The facts handed to the model, one per line. Nothing it may not say. */
export function factsForModel(f: CohortFacts, stats: TestStats | null = null): string {
  const program = PROGRAMS[f.program];
  const fmt = (d: Date) => d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  if (f.program === "ia") return iaFactsForModel(f, fmt);
  return [
    `Programme : ${program.productName} — ${program.productLine}`,
    `Cohorte : ${f.name}, du ${fmt(f.startsAt)} au ${fmt(f.endsAt)} (${formatCohortMonth(f.startsAt)}).`,
    f.program === "cissp" ? "Rythme : 2 h en soirée lundi, mardi, jeudi, vendredi ; mercredi sans session, pour lire ; 5 h 30 le samedi et le dimanche. 40 h en direct, en français." : `Rythme : ${program.hours} h en direct sur ${program.days} jours, en français.`,
    `Places : ${f.capacity} au total, ${f.pace.remaining} encore libres.`,
    `Clôture des admissions : ${fmt(f.admissionClosesAt)}.`,
    `Tarif : ${f.prices.africa ?? "?"} en Afrique francophone, ${f.prices.international ?? "?"} à l'international. Paiement par carte bancaire (Visa, Mastercard) ; avec Orange Money, via une carte Visa virtuelle de l’application Max it.`,
    f.program === "cissp" ? "Frais d'examen ISC² en plus (~750 USD). Sans les 5 ans d'expérience, l'examen réussi donne le titre Associate of ISC²." : "Aucun prérequis. Première marche vers le CISSP.",
    "Coach : Ben, coach CISSP certifié, auditeur ISO 27001, francophone. Plan de lecture interactif et documents de préparation fournis.",
    "Analyse de profil gratuite en 3 minutes : éligibilité, délai estimé, voie conseillée.",
    examBootEnabled() ? "Test gratuit : 5 questions d'entraînement originales, au niveau et dans l'esprit du CISSP (pas des questions officielles), corrigées, sans compte, en 10 minutes." : null,
    stats
      ? `Chiffres réels des 30 derniers jours, à citer exactement ou pas du tout : ${stats.count} tests d'entraînement faits sur le site, score moyen ${stats.averagePercent} %, ${stats.atOrAbove} % des candidats à ${stats.threshold} % ou plus.`
      : "Aucun chiffre de résultats n'est publiable : n'en cite aucun.",
  ].filter((l): l is string => l !== null).join("\n");
}

/** Bâtisseur IA facts (Ben, 04/11): business owners, not IT people; no exam, no test. */
function iaFactsForModel(f: CohortFacts, fmt: (d: Date) => string): string {
  const program = PROGRAMS.ia;
  return [
    `Programme : ${program.productName} — ${program.productLine}`,
    `Entrée : ${f.name}. La J1 a lieu le ${fmt(f.startsAt)} ; chaque participant choisit ensuite ses journées J2 à J6 parmi les week-ends proposés, à son rythme.`,
    "Public : chefs d'entreprise, indépendants, porteurs de projet, francophones, qui ont une activité ou la lancent, sans savoir coder. Pas d'informaticiens en particulier.",
    "Promesse : « Bâtissez votre entreprise autonome avec l'IA ». Programme : J1 les composantes d'une IA (modèle, prompt, contexte, RAG, skills, agents, outils, MCP), J2 les processus métiers et les fondations (Claude Code, GitHub, Vercel, mise en ligne), J3 l'activité et ses données (base, écrans, tableau de bord), J4 le système d'agents IA (devis, encaissement carte et mobile money, relances), J5 les agents spécialisés et leurs interfaces (communication, service client, veille du marché, et selon l'activité un agent opérations pour la production, le stock et les livraisons), J6 le pilotage autonome (objectifs, routines, rapport de la semaine, agent analyste en lecture seule, agent administratif pour les pièces comptables, les échéances et les données personnelles, garde-fous). À la fin, le système de son entreprise, à son nom. L'entrepreneur garde les décisions, les prix et tout ce qui est public. Pas de chiffre de gain ni de revenu promis.",
    "Définition citable, avec sa source : Gartner décrit l'entreprise autonome comme une entreprise qui s'appuie sur une technologie capable d'apprendre pour décider, agir et créer de la valeur, en donnant plus d'autonomie aux machines et aux personnes (Gartner, « Autonomous Business Is Coming, Powered by AI »). Aucune prévision chiffrée de Gartner n'est publiable.",
    "Preuve : le site d'ExamBoot pilote seul ses propres cohortes (objectifs, relances, alertes de retard, publications, rapport du lundi) ; les prix, les dates, les publications et les appels restent à l'équipe.",
    `Places : ${f.capacity} par entrée, ${f.pace.remaining} encore libres.`,
    `Clôture des inscriptions pour cette entrée : ${fmt(f.admissionClosesAt)}.`,
    `Tarif : ${f.prices.africa ?? "?"} en Afrique francophone, ${f.prices.international ?? "?"} à l'international. Paiement par carte bancaire (Visa, Mastercard) ; avec Orange Money, via une carte Visa virtuelle de l’application Max it.`,
    program.examNote,
    "Organisme : ExamBoot, entreprise qui a construit ce site et ses automatisations avec Claude Code. Formation en direct, en français, en petit groupe, suivie par l'équipe ExamBoot. Ne jamais nommer Ben ni aucun formateur.",
    "Diagnostic d'autonomie gratuit en 3 minutes (5 questions), pour une activité ou un projet : où en est l'entreprise (projet, manuel, assisté) et les trois tâches à mettre en pilote automatique d'abord.",
    "Aucun chiffre de participants, de résultats ni de témoignage n'est publiable : n'en cite aucun.",
  ].join("\n");
}

export type Cockpit = {
  scans30: number;
  scans7: number;
  calls30: number;
  paid30: number;
  tests30: number;
  testStats: TestStats | null;
  hotUnpaid: number;
  callsWithoutSeat: number;
  daysSinceLastPost: number | null;
  todo: string[];
};

export async function cockpit(f: CohortFacts, threshold: number, now = new Date()): Promise<Cockpit> {
  const since30 = new Date(now.getTime() - 30 * DAY);
  const since7 = new Date(now.getTime() - 7 * DAY);
  if (f.program === "ia") return iaCockpit(f, since30, since7, now);
  const [scans30, scans7, calls30, paid30, segments, lastPost, tests] = await Promise.all([
    prisma.scannerResponse.count({ where: { createdAt: { gte: since30 } } }),
    prisma.scannerResponse.count({ where: { createdAt: { gte: since7 } } }),
    prisma.booking.count({ where: { kind: "discovery", createdAt: { gte: since30 } } }),
    prisma.registration.count({ where: { status: "paid", paidAt: { gte: since30 }, cohort: { program: f.program } } }),
    followupSegments(f.program, threshold),
    prisma.marketingPost.findFirst({ where: { cohortId: f.id, publishedAt: { not: null } }, orderBy: { publishedAt: "desc" }, select: { publishedAt: true } }),
    recentTestStats(threshold, now),
  ]);
  const hotUnpaid = segments.find((s) => s.key === "hot")?.leads.length ?? 0;
  const callsWithoutSeat = segments.find((s) => s.key === "called")?.leads.length ?? 0;
  const daysSinceLastPost = lastPost?.publishedAt ? Math.floor((now.getTime() - lastPost.publishedAt.getTime()) / DAY) : null;
  return {
    scans30,
    scans7,
    calls30,
    paid30,
    tests30: tests.done,
    testStats: tests.stats,
    hotUnpaid,
    callsWithoutSeat,
    daysSinceLastPost,
    todo: recommendations({ pace: f.pace, hotUnpaid, callsWithoutSeat, daysSinceLastPost, scansLast7Days: scans7, tests30: examBootEnabled() ? tests.done : undefined }),
  };
}

/** For an IA entry, the funnel is the diagnostic, then the inscription; no call, no test. */
async function iaCockpit(f: CohortFacts, since30: Date, since7: Date, now: Date): Promise<Cockpit> {
  const [scans30, scans7, paid30, segments, lastPost] = await Promise.all([
    prisma.iaDiagnostic.count({ where: { createdAt: { gte: since30 } } }),
    prisma.iaDiagnostic.count({ where: { createdAt: { gte: since7 } } }),
    prisma.registration.count({ where: { status: "paid", paidAt: { gte: since30 }, cohort: { program: "ia" } } }),
    followupSegments("ia", 0, now),
    prisma.marketingPost.findFirst({ where: { cohortId: f.id, publishedAt: { not: null } }, orderBy: { publishedAt: "desc" }, select: { publishedAt: true } }),
  ]);
  const diagnosedUnpaid = segments.reduce((n, s) => n + s.leads.length, 0);
  const daysSinceLastPost = lastPost?.publishedAt ? Math.floor((now.getTime() - lastPost.publishedAt.getTime()) / DAY) : null;
  return {
    scans30,
    scans7,
    calls30: 0,
    paid30,
    tests30: 0,
    testStats: null,
    hotUnpaid: diagnosedUnpaid,
    callsWithoutSeat: 0,
    daysSinceLastPost,
    todo: iaRecommendations({ pace: f.pace, diagnosticsLast7Days: scans7, diagnosedUnpaid, daysSinceLastPost }),
  };
}

export type SegmentLead = { id: number; firstName: string; lastName: string; heatScore: number; readiness: string | null; whatsapp: string | null; email: string; lastContactAt: Date | null; testPercent: number | null };
export type Segment = { key: SegmentKey; label: string; hint: string; leads: SegmentLead[] };

const SEGMENT_TEXT: Record<SegmentKey, (threshold: number) => { label: string; hint: string }> = {
  called: () => ({ label: "Appel fait, pas encore inscrit", hint: "Les plus proches de l'inscription." }),
  test_high: (t) => ({ label: "Test réussi, sans place", hint: `Score de ${t} % ou plus : prêts à accélérer.` }),
  test_low: (t) => ({ label: "Test à consolider, sans place", hint: `Score sous ${t} % : le coaching comble les lacunes.` }),
  hot: () => ({ label: "Chauds, pas encore testés", hint: `Chaleur ${HOT_LEAD_THRESHOLD} et plus : proposez-leur le test.` }),
  associate: () => ({ label: "Profil Associate of ISC²", hint: "Éligibles via le titre Associate." }),
  conseil: () => ({ label: "Délai serré : le conseil d'abord", hint: "Leur échéance est plus courte que l'estimation." }),
  cc: () => ({ label: "Pas encore prêts : CC ou conseil", hint: "Première marche : la CC d'ISC², ou un bilan de carrière." }),
  ia_ready: () => ({ label: "Diagnostic IA fait, à l'aise", hint: "Peuvent démarrer directement à la J1." }),
  ia_prepare: () => ({ label: "Diagnostic IA fait, à accompagner", hint: "Une séance d'accueil d'une heure avant la J1." }),
};

/**
 * People who asked to hear from Ben and have no seat yet, sorted by what
 * they actually did (segmentOf). Consent given, never unsubscribed, not lost,
 * and not contacted from here in the last three days: follow-ups stay
 * personal and spaced (docs/CADRAGE.md §6).
 */
export async function followupSegments(program: ProgramCode, threshold: number, now = new Date()): Promise<Segment[]> {
  const recent = new Date(now.getTime() - 3 * DAY);
  if (program === "ia") return iaFollowupSegments(recent);
  const leads = await prisma.lead.findMany({
    where: {
      consentAt: { not: null },
      unsubscribedAt: null,
      status: { notIn: ["lost", "registered"] },
      registrations: { none: { status: "paid" } },
      actions: { none: { type: "marketing_followup_sent", createdAt: { gte: recent } } },
    },
    orderBy: { heatScore: "desc" },
    take: 200,
    select: {
      id: true, firstName: true, lastName: true, heatScore: true, readiness: true, whatsapp: true, email: true,
      bookings: { where: { kind: "discovery", status: "done" }, select: { id: true }, take: 1 },
      actions: { where: { type: "marketing_followup_sent" }, orderBy: { createdAt: "desc" }, take: 1, select: { createdAt: true } },
      practiceTests: { where: { status: "completed", percent: { not: null } }, orderBy: { finishedAt: "desc" }, take: 1, select: { percent: true } },
      scannerResponses: { orderBy: { createdAt: "desc" }, take: 1, select: { analysis: true } },
    },
  });
  const buckets = new Map<SegmentKey, SegmentLead[]>();
  for (const l of leads) {
    const testPercent = l.practiceTests[0]?.percent ?? null;
    const analysis = l.scannerResponses[0]?.analysis as { goalIsTight?: boolean } | null | undefined;
    const key = segmentOf({ hadCall: l.bookings.length > 0, testPercent, heatScore: l.heatScore, readiness: l.readiness, goalIsTight: analysis?.goalIsTight === true }, threshold, HOT_LEAD_THRESHOLD);
    if (!key) continue;
    const list = buckets.get(key) ?? [];
    list.push({ id: l.id, firstName: l.firstName, lastName: l.lastName, heatScore: l.heatScore, readiness: l.readiness, whatsapp: l.whatsapp, email: l.email, lastContactAt: l.actions[0]?.createdAt ?? null, testPercent });
    buckets.set(key, list);
  }
  // A CC cohort is sold to the CC segment first.
  const order: SegmentKey[] = program === "cc" ? ["cc", "called", "test_low", "hot"] : ["called", "test_high", "test_low", "hot", "associate", "conseil", "cc"];
  return order.map((key) => ({ key, ...SEGMENT_TEXT[key](threshold), leads: buckets.get(key) ?? [] }));
}

/**
 * Bâtisseur IA follow-ups (Ben, 04/11): people who did the diagnostic, gave
 * their consent, never unsubscribed, have no paid IA seat, and were not
 * contacted from here in the last three days. Split by the diagnostic's
 * verdict on computer ease.
 */
async function iaFollowupSegments(recent: Date): Promise<Segment[]> {
  const leads = await prisma.lead.findMany({
    where: {
      consentAt: { not: null },
      unsubscribedAt: null,
      status: { not: "lost" },
      iaDiagnostics: { some: {} },
      registrations: { none: { status: "paid", cohort: { program: "ia" } } },
      actions: { none: { type: "marketing_followup_sent", createdAt: { gte: recent } } },
    },
    orderBy: { updatedAt: "desc" },
    take: 200,
    select: {
      id: true, firstName: true, lastName: true, heatScore: true, readiness: true, whatsapp: true, email: true,
      actions: { where: { type: "marketing_followup_sent" }, orderBy: { createdAt: "desc" }, take: 1, select: { createdAt: true } },
      iaDiagnostics: { orderBy: { createdAt: "desc" }, take: 1, select: { result: true } },
    },
  });
  const buckets: Record<"ia_ready" | "ia_prepare", SegmentLead[]> = { ia_ready: [], ia_prepare: [] };
  for (const l of leads) {
    const ready = (l.iaDiagnostics[0]?.result as { ready?: boolean } | null | undefined)?.ready === true;
    buckets[ready ? "ia_ready" : "ia_prepare"].push({ id: l.id, firstName: l.firstName, lastName: l.lastName, heatScore: l.heatScore, readiness: null, whatsapp: l.whatsapp, email: l.email, lastContactAt: l.actions[0]?.createdAt ?? null, testPercent: null });
  }
  return (["ia_ready", "ia_prepare"] as const).map((key) => ({ key, ...SEGMENT_TEXT[key](0), leads: buckets[key] }));
}

/**
 * What prospects say and do, for topic ideas (Ben, 29/09): their own words
 * (the "objectifs" field, anonymized), the FAQ questions they open, the
 * verdicts and test scores, where they come from. Aggregates only.
 */
export async function audienceInsights(now = new Date(), kind: MarketingKind = "cert"): Promise<string> {
  const since = new Date(now.getTime() - 90 * DAY);
  if (kind === "ia") return iaAudienceInsights(since);
  const [goals, faq, verdicts, tests, countries] = await Promise.all([
    prisma.lead.findMany({ where: { goals: { not: null }, createdAt: { gte: since } }, orderBy: { createdAt: "desc" }, take: 60, select: { goals: true } }),
    prisma.funnelEvent.groupBy({ by: ["label"], where: { name: "faq_open", createdAt: { gte: since }, label: { not: null } }, _count: { _all: true }, orderBy: { _count: { label: "desc" } }, take: 8 }),
    prisma.lead.groupBy({ by: ["readiness"], where: { createdAt: { gte: since }, readiness: { not: null } }, _count: { _all: true } }),
    prisma.practiceTest.findMany({ where: { status: "completed", percent: { not: null }, finishedAt: { gte: since } }, select: { percent: true }, take: 2000 }),
    prisma.lead.groupBy({ by: ["country"], where: { createdAt: { gte: since } }, _count: { _all: true }, orderBy: { _count: { country: "desc" } }, take: 6 }),
  ]);
  const words = goals.map((g) => anonymize(g.goals ?? "")).filter((t) => t.length >= 12);
  const verdictLabel: Record<string, string> = { ready: "prêts", conditional: "éligibles via Associate ou sous condition", not_yet: "pas encore prêts" };
  const low = tests.filter((t) => (t.percent ?? 0) < 60).length;
  return [
    words.length ? `Ce que les prospects écrivent comme objectifs (90 jours, anonymisé, ne jamais citer) :\n${words.map((w) => `- ${w}`).join("\n")}` : "Aucun objectif écrit par des prospects pour l'instant.",
    faq.length ? `Questions de la FAQ les plus ouvertes : ${faq.map((f) => `« ${f.label} » (${f._count._all})`).join(" ; ")}.` : null,
    verdicts.length ? `Verdicts des analyses : ${verdicts.map((v) => `${v._count._all} ${verdictLabel[v.readiness ?? ""] ?? v.readiness}`).join(", ")}.` : null,
    tests.length ? `Tests d'entraînement faits : ${tests.length}, dont ${low} sous 60 %.` : null,
    countries.length ? `Pays des prospects : ${countries.map((c) => `${c.country} (${c._count._all})`).join(", ")}.` : null,
  ].filter((l): l is string => l !== null).join("\n");
}

/** What business owners answered in the diagnostic (90 days): aggregates only, never a person. */
async function iaAudienceInsights(since: Date): Promise<string> {
  const rows = await prisma.iaDiagnostic.findMany({ where: { createdAt: { gte: since } }, orderBy: { createdAt: "desc" }, take: 2000, select: { answers: true, lead: { select: { country: true } } } });
  if (rows.length === 0) return "Aucun diagnostic d'automatisation fait pour l'instant : pas de donnée sur l'audience.";
  const count = (values: string[], labels: Record<string, string>) => {
    const tally = new Map<string, number>();
    for (const v of values) if (v in labels) tally.set(v, (tally.get(v) ?? 0) + 1);
    return [...tally.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, n]) => `${labels[k]} (${n})`).join(" ; ");
  };
  const answers = rows.map((r) => (r.answers ?? {}) as { activity?: string; tasks?: string[]; hours?: string; tools?: string });
  const taskLabels = Object.fromEntries(Object.entries(TASKS).map(([k, t]) => [k, t.label]));
  return [
    `Diagnostics d'automatisation faits en 90 jours : ${rows.length}.`,
    `Activités : ${count(answers.map((a) => a.activity ?? ""), ACTIVITIES)}.`,
    `Tâches qui leur coûtent le plus de temps : ${count(answers.flatMap((a) => a.tasks ?? []), taskLabels)}.`,
    `Heures perdues par semaine : ${count(answers.map((a) => a.hours ?? ""), HOURS)}.`,
    `Outils actuels : ${count(answers.map((a) => a.tools ?? ""), TOOLS)}.`,
    `Pays : ${count(rows.map((r) => r.lead.country), Object.fromEntries(rows.map((r) => [r.lead.country, r.lead.country])))}.`,
  ].join("\n");
}

/** Posts of the last 30 days for one audience, for the editorial balance and to avoid repeating a subject. */
export async function recentPosts(now = new Date(), kind: MarketingKind = "cert"): Promise<Array<BalancePost & { topic: string | null; format: string | null; text: string }>> {
  const programs: ProgramCode[] = kind === "ia" ? ["ia"] : ["cissp", "cc"];
  return prisma.marketingPost.findMany({
    where: { createdAt: { gte: new Date(now.getTime() - 30 * DAY) }, ...(kind === "ia" ? { cohort: { program: "ia" } } : { OR: [{ cohortId: null }, { cohort: { program: { in: programs } } }] }) },
    orderBy: { createdAt: "desc" },
    take: 60,
    select: { pillar: true, angle: true, destination: true, topic: true, format: true, text: true },
  });
}

/** Saved posts with what their tracked link brought in. */
export async function libraryWithResults(cohortId: number) {
  const posts = await prisma.marketingPost.findMany({ where: { cohortId }, orderBy: { createdAt: "desc" }, take: 40, include: { videos: { orderBy: { createdAt: "desc" }, take: 12 }, images: { orderBy: { createdAt: "desc" }, take: 12 }, animations: { orderBy: { createdAt: "desc" }, take: 12, select: { id: true, title: true, status: true, blobPathname: true } } } });
  if (posts.length === 0) return [];
  const codes = posts.map((p) => p.code);
  const [leads, tests, visits] = await Promise.all([
    prisma.lead.findMany({
      where: { utmContent: { in: codes } },
      select: { utmContent: true, registrations: { where: { status: "paid" }, select: { id: true }, take: 1 } },
    }),
    prisma.practiceTest.findMany({ where: { campaignCode: { in: codes } }, select: { campaignCode: true, status: true } }),
    prisma.funnelEvent.groupBy({ by: ["utmContent", "visitorId"], where: { utmContent: { in: codes }, visitorId: { not: null } } }),
  ]);
  return posts.map((p) => {
    const mine = leads.filter((l) => l.utmContent === p.code);
    const myTests = tests.filter((t) => t.campaignCode === p.code);
    return { ...p, visitors: visits.filter((v) => v.utmContent === p.code).length, tests: myTests.length, testsDone: myTests.filter((t) => t.status === "completed").length, leads: mine.length, paid: mine.filter((l) => l.registrations.length > 0).length };
  });
}

/**
 * What brought prospects over the last 90 days, post by post, for one
 * audience (Ben, 07/12): each post's tracked link credits its visits, its
 * analyses or contacts, the calls those people booked and the seats they
 * paid. Grouped by support, format, channel and pillar in attribution.ts.
 */
export async function postResults(kind: MarketingKind, now = new Date()): Promise<PostResult[]> {
  const since = new Date(now.getTime() - 90 * DAY);
  const posts = await prisma.marketingPost.findMany({
    where: { createdAt: { gte: since }, ...(kind === "ia" ? { cohort: { program: "ia" } } : { OR: [{ cohortId: null }, { cohort: { program: { in: ["cissp", "cc"] } } }] }) },
    select: { id: true, code: true, channel: true, format: true, pillar: true, angle: true, destination: true, media: true, publishedAt: true, linkedinUrn: true },
    take: 500,
  });
  if (posts.length === 0) return [];
  const codes = posts.map((p) => p.code);
  const [leads, visits] = await Promise.all([
    prisma.lead.findMany({
      where: { utmContent: { in: codes } },
      select: { utmContent: true, bookings: { select: { id: true }, take: 1 }, registrations: { where: { status: "paid" }, select: { id: true }, take: 1 } },
    }),
    prisma.funnelEvent.groupBy({ by: ["utmContent", "visitorId"], where: { utmContent: { in: codes }, visitorId: { not: null } } }),
  ]);
  return posts.map((p) => {
    const mine = leads.filter((l) => l.utmContent === p.code);
    return {
      id: p.id,
      channel: p.channel,
      format: p.format,
      pillar: pillarOf(p, kind),
      media: p.media,
      published: Boolean(p.publishedAt || p.linkedinUrn),
      visitors: visits.filter((v) => v.utmContent === p.code).length,
      leads: mine.length,
      calls: mine.filter((l) => l.bookings.length > 0).length,
      paid: mine.filter((l) => l.registrations.length > 0).length,
    };
  });
}
