import Anthropic from "@anthropic-ai/sdk";
import type { Prisma } from "@prisma/client";

import { loadAdBudget } from "@/lib/ads-server";
import { aiBudgetGate, recordAiUsage } from "@/lib/ai-usage-server";
import { buildSnapshot } from "@/lib/analyst/snapshot";
import { prisma } from "@/lib/db";
import { reportIntegrationError } from "@/lib/integration-alerts-server";
import { MARKETING_MODEL } from "@/lib/marketing/ai";
import { type Dimension, counted, resultsBy } from "@/lib/marketing/attribution";
import { postResults } from "@/lib/marketing/data";
import { pilot } from "@/lib/pilotage";
import { cohortTitle, loadPilotCohorts } from "@/lib/pilotage-server";
import { CHANNELS as POST_CHANNELS, type Channel } from "@/lib/marketing/plan";
import { draftPlannedPost } from "@/lib/marketing/rhythm";

import { autoAttemptAllowed, clearAutoFailures, pausedMessage, recordAutoFailure } from "@/lib/auto-attempts";
import { acquireLease, releaseLease } from "@/lib/leases";

import { measureWeek } from "./measure";
import { BASE_SOURCES, cycleSources, sourcesForPrompt } from "./sources-server";
import { loadMemory } from "./memory-server";
import { type CycleReport, memoryForPrompt } from "./report";
import {
  CYCLE_HOUR_UTC,
  CYCLE_JSON_SCHEMA,
  CYCLE_KEY,
  type CycleMode,
  type CycleOutput,
  type CycleSettings,
  type CurveCohort,
  MAX_OBJECTIVES,
  MAX_PLAN_ITEMS,
  METRICS,
  type Measurements,
  PLAN_KINDS,
  type PlanItem,
  type PlanPatch,
  STRATEGY_KEY,
  type Strategy,
  applyPlanPatch,
  cohortIdsOf,
  countOf,
  curveObjectives,
  cycleDay,
  cycleOutputSchema,
  fitCycleOutput,
  schemaIssues,
  dueForBen,
  cycleSettingsSchema,
  cycleWeekKey,
  latest,
  normalizeCycle,
  progressOf,
  resolveCycleSettings,
  resolveStrategy,
  strategySchema,
  syncWithPosts,
} from "./rules";

/**
 * The week's cycle (Ben, 08/12, lot 4), server side. Claude writes the
 * objectives, the strategy, the plan and the communication from Ben's
 * frame, the week's figures and last week's results; ChatGPT writes the
 * plan's posts (as drafts, in « on » mode); the code measures every day.
 * Nothing here publishes, sends or spends: the drafts wait for Ben, and
 * execution comes with the pilot (lot 4c).
 */

/** At most this many posts are drafted per cycle (ChatGPT calls, and Ben's reading time). */
export const MAX_DRAFTS_PER_CYCLE = 6;

const SYSTEM = `Tu es le stratège d'une petite entreprise de formation francophone en ligne : les bootcamps CISSP et CC de Ben (coach CISSP certifié) et le Bâtisseur IA d'ExamBoot. Chaque lundi, tu conduis le cycle de la semaine d'un système d'agents autonomes : tu fixes les objectifs opérationnels de la semaine, la stratégie pour les atteindre, le plan d'action daté et la communication. D'autres agents exécutent le plan, mesurent et ajustent ; Ben garde le pilotage stratégique et les décisions sensibles.

Ce que tu reçois : le CADRE de Ben (ses objectifs stratégiques, ses contraintes, ses priorités, son temps et son budget pub), la PHOTO de la semaine (cohortes, tunnel, posts, pubs : des comptes, jamais une personne), CE QUI RAMÈNE DES PROSPECTS (par support, format, canal, pilier, sur 90 jours), le CYCLE PRÉCÉDENT (objectifs, résultats mesurés, plan et son état, son bilan) et la MÉMOIRE du système (les leçons des semaines passées : appuie-toi dessus, surtout celles que Ben a épinglées).

Objectifs :
- Les OBJECTIFS DE COURBE fournis sont fixés par le code (les places payées qu'il faut à chaque cohorte d'ici dimanche pour tenir sa courbe) : ils passent avant les tiens, ne les réécris pas, et relie-leur les actions de rattrapage (objectiveKeys = leur clé).
- Les tiens (${MAX_OBJECTIVES} au plus) portent chacun sur un indicateur mesurable de la liste fournie, avec une cible entière pour la semaine.
- Les cibles partent des chiffres réels de la PHOTO et du cycle précédent : ambitieuses mais atteignables. Pas de cible tirée d'une moyenne de marché.
- Relie chaque objectif à l'objectif stratégique qu'il sert (dans « why »), en une phrase.

Stratégie :
- Un diagnostic court, lu dans les chiffres (ce qui marche, ce qui bloque, l'écart à la courbe de chaque cohorte). C'est l'analyse de la semaine que Ben lit dans son rapport du lundi : chaque constat appuyé sur un chiffre fourni.
- Au plus 5 priorités, classées par effet attendu sur les places payées.
- Les canaux, le mélange de contenus (formats et supports, d'après ce qui ramène des prospects), le budget (0 si le budget pub est 0), les risques.

Plan (${MAX_PLAN_ITEMS} actions au plus, du lundi = 0 au dimanche = 6) :
- Des actions concrètes, réalisables avec l'application : posts (le sujet dans « topic »), vidéos animées, relances ciblées des personnes qui ont donné leur accord, automatismes de cohorte, rattrapage d'une cohorte en retard, appels, page du site, point de mesure.
- autonomy « agent » quand le système peut le faire dans sa délégation (écrire un brouillon, préparer une relance, mesurer) ; « ben » quand Ben doit décider ou agir (appels, prix, codes promo, dépense, publication d'un contenu sensible, tout ce qui engage de l'argent).
- Tiens compte du temps de Ben : ses actions ne dépassent pas ses heures de la semaine.
- Chaque action sert au moins un objectif (objectiveKeys).

Communication : le message clé de la semaine et 3 à 6 thèmes ; les posts du plan les déclinent.

Visuel de chaque post (media) : aucun post ne part sans visuel. C'est un choix éditorial : « photo » (photo de marque avec un titre, pour une idée forte en une image) « animation » (vidéo animée de 15 à 30 secondes avec voix off, musique et bruitages, pour un raisonnement en étapes, une comparaison, un avant/après, une matrice) ou « carousel » (sur LinkedIn seulement : un document de 4 à 8 pages qu'on fait défiler, pour une méthode ou une liste à garder). Appuie-toi sur CE QUI RAMÈNE DES PROSPECTS par support et sur la MÉMOIRE ; varie les supports sur la semaine. « none » pour les actions qui ne sont pas des posts.

Analyse (MKT-R01) :
- « sources » : les noms des sources réellement utilisées, pris dans la liste fournie (photo_semaine, resultats_posts_90j, cycle_precedent, cadre_ben et les SOURCES INDÉPENDANTES qui ont des données). Au moins deux sources indépendantes quand elles existent ; jamais une source sans données.
- « baseline » : le point de départ, un chiffre réel par indicateur suivi, avec la source où il est lu. Aucun chiffre sans source ; si un indicateur n'est pas mesuré, ne l'invente pas (ni zéro).
- « hypotheses » : au plus 4 hypothèses que la semaine teste, comment, et l'indicateur qui tranche.
- « brands » : une stratégie par marque, jamais un message commun. cert = CISSP et CC (Ben, cohortes de certification) ; ia = Bâtisseur IA (dirigeants et équipes, entreprises ; ne nomme pas Ben).
- Plan : pour chaque action, « cta » (ce qu'on demande au lecteur, avec le lien de la marque), « kpi » (l'indicateur qui la mesure), « costUsd » (0 sans dépense ; toute dépense est à Ben) et « missionId » (l'identifiant d'une mission EBOS ouverte de la même marque qu'elle sert, sinon vide). Les missions et la Veille orientent, sans obliger à produire tous les formats : choisis ceux que les chiffres justifient.

Règles non négociables :
- Aucun chiffre inventé : tout chiffre que tu écris vient des données fournies.
- Jamais de message non sollicité, d'import de contacts, de fausse urgence ou de promesse de réussite. Le Bâtisseur IA ne nomme jamais Ben et n'évoque jamais de partenariat avec Anthropic.
- Les contraintes du CADRE passent avant tout le reste.
- Français clair, phrases courtes.`;

// --- Settings -----------------------------------------------------------------------

export async function loadStrategy(): Promise<Strategy> {
  const row = await prisma.siteSetting.findUnique({ where: { key: STRATEGY_KEY } }).catch(() => null);
  return resolveStrategy(row?.value);
}

export async function saveStrategy(value: unknown): Promise<{ ok: true; strategy: Strategy } | { ok: false; error: string }> {
  const parsed = strategySchema.safeParse(value);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Cadre invalide." };
  await prisma.siteSetting.upsert({ where: { key: STRATEGY_KEY }, create: { key: STRATEGY_KEY, value: parsed.data }, update: { value: parsed.data } });
  return { ok: true, strategy: parsed.data };
}

export async function loadCycleSettings(): Promise<CycleSettings> {
  const row = await prisma.siteSetting.findUnique({ where: { key: CYCLE_KEY } }).catch(() => null);
  return resolveCycleSettings(row?.value);
}

export async function saveCycleSettings(value: unknown): Promise<CycleSettings> {
  const parsed = cycleSettingsSchema.parse(value);
  await prisma.siteSetting.upsert({ where: { key: CYCLE_KEY }, create: { key: CYCLE_KEY, value: parsed }, update: { value: parsed } });
  return parsed;
}

// --- Reading a cycle ------------------------------------------------------------------

export type CycleView = {
  id: number;
  weekKey: string;
  mode: CycleMode;
  status: string;
  frame: Strategy;
  output: CycleOutput;
  plan: PlanItem[];
  measurements: Measurements;
  /** The end-of-week report, once the cycle is closed (lot 4e). */
  report: CycleReport | null;
  model: string;
  createdAt: Date;
  updatedAt: Date;
};

type Row = NonNullable<Awaited<ReturnType<typeof prisma.weeklyCycle.findUnique>>>;
const toView = (row: Row): CycleView => ({
  id: row.id,
  weekKey: row.weekKey,
  mode: (row.mode === "on" ? "on" : "trial") as CycleMode,
  status: row.status,
  frame: resolveStrategy(row.frame),
  output: row.output as unknown as CycleOutput,
  plan: (row.plan as unknown as PlanItem[]) ?? [],
  measurements: (row.measurements as unknown as Measurements) ?? {},
  report: (row.report as unknown as CycleReport | null) ?? null,
  model: row.model,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});

export async function getCycle(weekKey: string): Promise<CycleView | null> {
  const row = await prisma.weeklyCycle.findUnique({ where: { weekKey } });
  return row ? toView(row) : null;
}

export async function listCycles(take = 8): Promise<Array<{ weekKey: string; mode: string }>> {
  return prisma.weeklyCycle.findMany({ orderBy: { weekKey: "desc" }, take, select: { weekKey: true, mode: true } });
}

/** The cycle's objectives with their latest count and where they stand today. */
export function cycleProgress(cycle: CycleView, now = new Date()) {
  const counts = latest(cycle.measurements);
  const day = cycleWeekKey(now) === cycle.weekKey ? cycleDay(now) : 6;
  return cycle.output.objectives.map((o) => {
    const actual = countOf(counts, o);
    return { ...o, actual, ...progressOf(o.target, actual, day) };
  });
}

// --- Writing a cycle (Claude) -------------------------------------------------------------

const DIMENSIONS: Dimension[] = ["media", "format", "channel", "pillar"];

/** What brought prospects over 90 days, for both audiences, grouped (counts only). */
async function whatWorks(now: Date) {
  const [cert, ia] = await Promise.all([postResults("cert", now), postResults("ia", now)]);
  const group = (rows: typeof cert) => Object.fromEntries(DIMENSIONS.map((d) => [d, resultsBy(rows.filter(counted), d).map((r) => ({ groupe: r.key, posts: r.posts, prospectsParPost: r.perPost, prospects: r.leads, rdv: r.calls, inscrits: r.paid, assezDePosts: r.solid }))]));
  return { certifications: group(cert), batisseurIa: group(ia) };
}

/** Last week's cycle, as the model reads it: objectives against what was measured, the plan's state. */
async function previousCycle(weekKey: string) {
  const row = await prisma.weeklyCycle.findFirst({ where: { weekKey: { lt: weekKey } }, orderBy: { weekKey: "desc" } });
  if (!row) return null;
  const cycle = toView(row);
  const counts = latest(cycle.measurements);
  const report = row.report as unknown as CycleReport | null;
  return {
    semaine: cycle.weekKey,
    resume: cycle.output.summary,
    objectifs: cycle.output.objectives.map((o) => ({ objectif: o.title, indicateur: o.metric, cible: o.target, mesure: countOf(counts, o) })),
    plan: cycle.plan.map((p) => ({ action: p.title, type: p.kind, etat: p.status })),
    ...(report ? { bilan: { verdict: report.verdict, ceQuiAMarche: report.worked, ceQuiNaPasMarche: report.didNot, recommandations: report.next } } : {}),
  };
}

/** Each cohort in campaign, today and on Sunday, as its curve expects (audit, 10/12). */
export async function curveCohorts(now: Date): Promise<CurveCohort[]> {
  const sunday = new Date(`${cycleWeekKey(now)}T23:59:59Z`);
  sunday.setUTCDate(sunday.getUTCDate() + 6);
  const cohorts = await loadPilotCohorts(now);
  return cohorts.map((c) => ({
    id: c.id,
    title: cohortTitle(c),
    goal: c.pilot.goal,
    paid: c.pilot.paid,
    expectedNow: c.pilot.expected,
    expectedSunday: pilot(c.input, sunday).expected,
    open: c.pilot.state !== "not_open",
  }));
}

export type CycleResult = { ok: true; weekKey: string; objectives: number; actions: number; drafts: number; warning?: string } | { ok: false; error: string };

/**
 * Writes (or rewrites) the week's cycle: Claude reads the frame and the
 * figures, the answer is cleaned (lib/cycle/rules.ts), stored, measured at
 * once; in « on » mode the plan's posts are drafted with ChatGPT.
 */
/** How long one writing of the cycle may hold the week (Claude, then ChatGPT for the drafts, within the function's 300 s). */
export const CYCLE_WRITE_LEASE_MS = 10 * 60_000;
/** After a failed writing, the cron waits this long before trying again (each try is a paid Claude call). */
export const CYCLE_RETRY_MS = 60 * 60_000;
export const cycleWriteLease = (weekKey: string) => `cycle:write:${weekKey}`;

/**
 * Writes (or rewrites) the week's cycle, one writer at a time (EBOS P0-1):
 * two ticks, or a tick and Ben's « Réécrire », never write the same week
 * together, which would draft its posts twice. A failure keeps the week's
 * lease for CYCLE_RETRY_MS with its reason (the cron backs off; Ben's
 * click does not wait) and is logged, so a missing cycle has a visible cause.
 */
export async function generateCycle(now = new Date(), mode?: CycleMode, opts: { byBen?: boolean } = {}): Promise<CycleResult> {
  const weekKey = cycleWeekKey(now);
  const current = mode ?? (await loadCycleSettings()).mode;
  if (current === "off") return { ok: false, error: "Le cycle est arrêté : choisissez Essai ou Actif." };
  // A ceiling on paid automatic retries (lib/auto-attempts.ts): Ben's click is never capped.
  if (!opts.byBen && !(await autoAttemptAllowed("cycle", weekKey))) return { ok: false, error: pausedMessage("cycle") };
  const holder = `${opts.byBen ? "ben" : "cron"}:${now.getTime()}:${Math.random().toString(36).slice(2, 8)}`;
  let lease = await acquireLease(cycleWriteLease(weekKey), holder, CYCLE_WRITE_LEASE_MS, now);
  // Ben does not wait for the cron's back-off; he still never writes beside a running writer.
  if (!lease.ok && opts.byBen && lease.heldBy.state === "backoff") {
    await releaseLease(cycleWriteLease(weekKey), lease.heldBy.holder);
    lease = await acquireLease(cycleWriteLease(weekKey), holder, CYCLE_WRITE_LEASE_MS, now);
  }
  if (!lease.ok) {
    return { ok: false, error: lease.heldBy.state === "backoff" ? `Dernier essai en échec (${lease.heldBy.note ?? "raison inconnue"}) : nouvel essai automatique après ${lease.heldBy.expiresAt.slice(11, 16)} UTC.` : "Le cycle de la semaine est déjà en cours d'écriture." };
  }
  const r = await writeCycle(weekKey, now, current).catch((error: unknown) => {
    console.error("[cycle]", error);
    return { ok: false as const, error: "L'écriture du cycle a échoué côté serveur." };
  });
  if (r.ok) {
    await releaseLease(cycleWriteLease(weekKey), holder);
    await clearAutoFailures("cycle", weekKey);
  } else {
    await releaseLease(cycleWriteLease(weekKey), holder, { keepMs: CYCLE_RETRY_MS, now, note: r.error, state: "backoff" });
    await prisma.actionLog.create({ data: { type: "cycle_failed", payload: { weekKey, error: r.error.slice(0, 300), by: opts.byBen ? "ben" : "cron" } } }).catch(() => undefined);
    if (!opts.byBen) await recordAutoFailure("cycle", weekKey, now);
  }
  return r;
}

async function writeCycle(weekKey: string, now: Date, current: Exclude<CycleMode, "off">): Promise<CycleResult> {
  if (!process.env.ANTHROPIC_API_KEY) return { ok: false, error: "La clé ANTHROPIC_API_KEY n'est pas configurée : la stratégie s'écrit avec Claude." };
  const gate = await aiBudgetGate("cycle", now);
  if (!gate.ok) return { ok: false, error: gate.error };

  const [stored, snapshot, works, previous, memory, curve, ads] = await Promise.all([loadStrategy(), buildSnapshot(now), whatWorks(now), previousCycle(weekKey), loadMemory(), curveCohorts(now).then(curveObjectives), loadAdBudget(now).catch(() => null)]);
  // Independent sources (MKT-R01): EBOS missions, Veille and shared SEO, per brand. Free reads; each says when it is empty.
  const sources = await cycleSources().catch(() => ({ list: [], missions: { cert: [], ia: [] } }));
  // One ad budget (audit, 10/12): the week's comes from the cohorts' campaign budgets, not from a figure typed apart.
  const frame = { ...stored, adsBudgetUsd: ads?.weeklyUsd ?? 0 };
  const prompt = [
    `Semaine du lundi ${weekKey}. Nous sommes le ${now.toISOString().slice(0, 10)} (jour ${cycleDay(now)} du cycle : s'il est déjà avancé, planifie à partir d'aujourd'hui).`,
    `Indicateurs mesurables (metric) : ${Object.entries(METRICS).filter(([k]) => k !== "cohort_paid").map(([k, v]) => `${k} = ${v}`).join(" ; ")}.`,
    "",
    curve.length ? `OBJECTIFS DE COURBE, fixés par le code (JSON) :\n${JSON.stringify(curve.map((o) => ({ cle: o.key, objectif: o.title, cible: o.target, pourquoi: o.why })), null, 1)}` : "OBJECTIFS DE COURBE : aucun, aucune cohorte n'a de place à rattraper cette semaine.",
    `Types d'action (kind) : ${Object.entries(PLAN_KINDS).map(([k, v]) => `${k} = ${v}`).join(" ; ")}.`,
    "",
    `CADRE de Ben (JSON) :\n${JSON.stringify(frame, null, 1)}`,
    "",
    `PHOTO de la semaine (JSON) :\n${JSON.stringify(snapshot, null, 1)}`,
    "",
    `CE QUI RAMÈNE DES PROSPECTS, 90 jours (JSON) :\n${JSON.stringify(works, null, 1)}`,
    "",
    previous ? `CYCLE PRÉCÉDENT (JSON) :\n${JSON.stringify(previous, null, 1)}` : "CYCLE PRÉCÉDENT : aucun, c'est le premier cycle.",
    "",
    memoryForPrompt(memory),
    "",
    sourcesForPrompt(sources),
    "",
    "Écris le cycle de la semaine.",
  ].join("\n");

  let output: CycleOutput;
  try {
    const client = new Anthropic();
    const response = await client.beta.messages.create({
      model: MARKETING_MODEL,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
      output_config: { effort: "high", format: { type: "json_schema", schema: CYCLE_JSON_SCHEMA as unknown as Record<string, unknown> } },
      messages: [{ role: "user", content: prompt }],
    });
    await recordAiUsage("cycle", response, now);
    if (response.stop_reason === "refusal") return { ok: false, error: "Le modèle a refusé d'écrire le cycle." };
    if (response.stop_reason === "max_tokens") return { ok: false, error: "Réponse coupée. Relancez le cycle." };
    const text = response.content.filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text").map((b) => b.text).join("");
    const parsed = cycleOutputSchema.safeParse(fitCycleOutput(JSON.parse(text)));
    if (!parsed.success) {
      console.error("[cycle] schema", schemaIssues(parsed.error));
      return { ok: false, error: "Réponse illisible. Relancez le cycle." };
    }
    output = parsed.data;
  } catch (error) {
    await reportIntegrationError("anthropic", error);
    if (error instanceof Anthropic.APIError) {
      console.error(`[cycle] Claude API ${error.status}: ${error.message}`);
      return { ok: false, error: `Le service d'IA a répondu ${error.status}. Réessayez dans un instant.` };
    }
    console.error("[cycle]", error);
    return { ok: false, error: "L'écriture du cycle a échoué. Réessayez." };
  }

  const clean = normalizeCycle(output, curve, { sources: [...BASE_SOURCES, ...sources.list.filter((s) => s.available).map((s) => s.name)], missions: sources.missions });
  const measurements: Measurements = { [now.toISOString().slice(0, 10)]: await measureWeek(weekKey, now, cohortIdsOf(clean.output.objectives)) };
  const data = {
    mode: current,
    status: "active",
    frame: frame as unknown as Prisma.InputJsonValue,
    output: clean.output as unknown as Prisma.InputJsonValue,
    plan: clean.plan as unknown as Prisma.InputJsonValue,
    measurements: measurements as unknown as Prisma.InputJsonValue,
    model: MARKETING_MODEL,
  };
  await prisma.weeklyCycle.upsert({ where: { weekKey }, create: { weekKey, ...data }, update: data });
  await prisma.actionLog.create({ data: { type: "cycle_written", payload: { weekKey, mode: current, objectives: clean.output.objectives.length, actions: clean.plan.length } } });

  let drafts = 0;
  let warning: string | undefined;
  if (current === "on") {
    const r = await draftCycleContent(weekKey, now);
    drafts = r.drafted;
    warning = r.errors.length ? r.errors.join(" · ") : undefined;
  }
  return { ok: true, weekKey, objectives: clean.output.objectives.length, actions: clean.plan.length, drafts, ...(warning ? { warning } : {}) };
}

// --- The plan's content (ChatGPT) ---------------------------------------------------------

const isPostChannel = (c: string): c is Channel => c in POST_CHANNELS;

/** The cohort a plan item writes for: the next one in campaign for its audience. */
async function cohortFor(audience: "cert" | "ia", now: Date): Promise<number | null> {
  const row = await prisma.cohort.findFirst({
    where: { startsAt: { gt: now }, status: { in: ["open", "planned"] }, program: audience === "ia" ? "ia" : { in: ["cissp", "cc"] } },
    orderBy: { startsAt: "asc" },
    select: { id: true },
  });
  return row?.id ?? null;
}

/**
 * Drafts the plan's posts with ChatGPT (the writer), on the plan's subject,
 * with the week's key message as Ben's brief: up to MAX_DRAFTS_PER_CYCLE,
 * the agent's items not yet drafted. They wait in the library for Ben.
 */
export async function draftCycleContent(weekKey: string, now = new Date(), only?: string[]): Promise<{ drafted: number; errors: string[] }> {
  const cycle = await getCycle(weekKey);
  if (!cycle) return { drafted: 0, errors: ["Pas de cycle cette semaine."] };
  const plan = cycle.plan.map((p) => ({ ...p }));
  const already = plan.filter((p) => p.postIds?.length).length;
  let drafted = 0;
  const errors: string[] = [];
  for (const item of plan) {
    if (already + drafted >= MAX_DRAFTS_PER_CYCLE) break;
    if (only && !only.includes(item.id)) continue;
    if (item.kind !== "post" || item.autonomy !== "agent" || item.status !== "planned" || !item.topic.trim()) continue;
    const cohortId = await cohortFor(item.audience, now);
    if (!cohortId) { item.note = "Aucune cohorte en campagne pour ce public."; continue; }
    const channel: Channel = isPostChannel(item.channel) ? item.channel : "linkedin";
    const brief = [`Message clé de la semaine : ${cycle.output.communication.keyMessage}`, item.details].filter(Boolean).join("\n");
    const r = await draftPlannedPost({ cohortId, channel, topic: item.topic, brief, now });
    if (r.ok) {
      item.status = "drafted";
      item.postIds = [...(item.postIds ?? []), r.postId];
      drafted++;
    } else {
      item.note = r.error.slice(0, 200);
      errors.push(`${item.title} : ${r.error}`);
      // A missing key or an empty budget will not fix itself on the next item.
      if (/OPENAI_API_KEY|budget/i.test(r.error)) break;
    }
  }
  await prisma.weeklyCycle.update({ where: { weekKey }, data: { plan: plan as unknown as Prisma.InputJsonValue } });
  if (drafted) await prisma.actionLog.create({ data: { type: "cycle_content", payload: { weekKey, drafted } } });
  return { drafted, errors };
}

// --- Measuring ------------------------------------------------------------------------

/**
 * Today's counts for the week's cycle, stored under today's date; and what
 * the code can see for itself in the plan: an item whose post went out is
 * done (lot 4c).
 */
export async function measureCycle(now = new Date()): Promise<boolean> {
  const weekKey = cycleWeekKey(now);
  const row = await prisma.weeklyCycle.findUnique({ where: { weekKey }, select: { measurements: true, plan: true, output: true } });
  if (!row) return false;
  const objectives = (row.output as unknown as CycleOutput | null)?.objectives ?? [];
  const measurements = { ...((row.measurements as unknown as Measurements) ?? {}), [now.toISOString().slice(0, 10)]: await measureWeek(weekKey, now, cohortIdsOf(objectives)) };
  const plan = (row.plan as unknown as PlanItem[]) ?? [];
  const postIds = plan.flatMap((p) => p.postIds ?? []);
  const published = postIds.length ? new Set((await prisma.marketingPost.findMany({ where: { id: { in: postIds }, OR: [{ publishedAt: { not: null } }, { linkedinUrn: { not: null } }] }, select: { id: true } })).map((p) => p.id)) : new Set<number>();
  const synced = syncWithPosts(plan, published);
  await prisma.weeklyCycle.update({ where: { weekKey }, data: { measurements: measurements as unknown as Prisma.InputJsonValue, ...(synced.changed ? { plan: synced.plan as unknown as Prisma.InputJsonValue } : {}) } });
  return true;
}

/**
 * One change to this week's plan (lot 4c): the pilot reports what it did
 * (done, requested, failed, a note, the posts it wrote), Ben closes his own
 * items. The rules (applyPlanPatch) keep Ben's items his.
 */
export async function updatePlanItem(itemId: string, patch: PlanPatch, by: "agent" | "ben", now = new Date()): Promise<{ ok: true; item: PlanItem } | { ok: false; error: string }> {
  const weekKey = cycleWeekKey(now);
  const row = await prisma.weeklyCycle.findUnique({ where: { weekKey }, select: { plan: true } });
  if (!row) return { ok: false, error: "Pas de cycle cette semaine." };
  const r = applyPlanPatch((row.plan as unknown as PlanItem[]) ?? [], itemId, patch, by);
  if (!r.ok) return r;
  await prisma.weeklyCycle.update({ where: { weekKey }, data: { plan: r.plan as unknown as Prisma.InputJsonValue } });
  await prisma.actionLog.create({ data: { type: "cycle_plan_update", payload: { weekKey, itemId, by, ...patch } } });
  return { ok: true, item: r.item };
}

/** Ben's items due today or before in this week's plan, for his action queue. */
export async function benItemsDue(now = new Date()): Promise<PlanItem[]> {
  const row = await prisma.weeklyCycle.findUnique({ where: { weekKey: cycleWeekKey(now) }, select: { plan: true } });
  return row ? dueForBen((row.plan as unknown as PlanItem[]) ?? [], cycleDay(now)) : [];
}

/**
 * From the cron: writes the week's cycle when it is missing (Monday from
 * CYCLE_HOUR_UTC, or later in the week if it was off), then measures.
 * The guardrails' general stop and the « cycle » switch are checked by
 * the caller.
 */
export async function runCycle(now = new Date()): Promise<"off" | "written" | "measured" | "failed" | "waiting" | "busy" | "paused"> {
  const { mode } = await loadCycleSettings();
  if (mode === "off") return "off";
  const weekKey = cycleWeekKey(now);
  const exists = await prisma.weeklyCycle.findUnique({ where: { weekKey }, select: { id: true } });
  if (!exists) {
    if (cycleDay(now) === 0 && now.getUTCHours() < CYCLE_HOUR_UTC) return "waiting";
    const r = await generateCycle(now, mode);
    if (!r.ok) {
      // Paused after too many automatic failures this week (lib/auto-attempts.ts): no call was made.
      if (r.error === pausedMessage("cycle")) return "paused";
      console.error("[cycle]", r.error);
      // Another writer, or the back-off after a failure: not a new failure.
      return /déjà en cours|nouvel essai automatique/.test(r.error) ? "busy" : "failed";
    }
    return "written";
  }
  return (await measureCycle(now)) ? "measured" : "failed";
}
