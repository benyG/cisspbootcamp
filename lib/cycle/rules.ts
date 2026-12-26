import { z } from "zod";

/**
 * The week's cycle (Ben, 08/12, lot 4; 26/12/2026: one strategy). EBOS sets
 * the objectives and gives the missions; the cycle is their distribution
 * over the days: each plan item is one part of a mission, given to an
 * agent, for a day and a channel. The code adds what it measures: the seats
 * each cohort must sell to stand on its curve. Nothing here invents an
 * objective or a strategy. Pure: the frame, the metrics, the plan and how
 * progress reads. Tested.
 */

// --- Ben's strategic frame -----------------------------------------------------

export const STRATEGY_KEY = "strategy";

export const strategySchema = z.object({
  /** What the business aims for, in Ben's words. */
  goals: z.string().trim().max(2000).default("Remplir chaque cohorte : 10 inscrits par cohorte, une cohorte par mois, à partir de janvier 2027. Faire connaître le Bâtisseur IA auprès des entrepreneurs francophones."),
  /** What the system must never do, or must respect. */
  constraints: z.string().trim().max(2000).default("Jamais de message non sollicité, d'import de contacts ni de fausse urgence. Aucun chiffre inventé. Le Bâtisseur IA ne nomme jamais Ben. Les prix et les paiements restent décidés par Ben."),
  /** Priorities for the coming weeks, optional. */
  priorities: z.string().trim().max(1000).default(""),
  /** Hours Ben can give each week (calls, recordings, reviews). */
  hoursPerWeek: z.number().int().min(0).max(80).default(5),
  /** Paid ads budget the system may plan for a week, in USD; 0 = no paid ads. */
  adsBudgetUsd: z.number().int().min(0).max(5000).default(0),
});
export type Strategy = z.infer<typeof strategySchema>;

export function resolveStrategy(raw: unknown): Strategy {
  const parsed = strategySchema.safeParse(raw ?? {});
  return parsed.success ? parsed.data : strategySchema.parse({});
}

// --- The cycle's mode ------------------------------------------------------------

export const CYCLE_KEY = "cycle";
/** off: nothing; trial: the plan is kept and measured, nothing is scheduled; on: its approved posts may be scheduled too. */
export const CYCLE_MODES = ["off", "trial", "on"] as const;
export type CycleMode = (typeof CYCLE_MODES)[number];
export const CYCLE_MODE_LABEL: Record<CycleMode, string> = { off: "Arrêté", trial: "Essai : il range les missions par jour et mesure, ne programme rien", on: "Actif : les posts validés du plan peuvent être programmés" };

export const cycleSettingsSchema = z.object({ mode: z.enum(CYCLE_MODES).default("trial") });
export type CycleSettings = z.infer<typeof cycleSettingsSchema>;
export function resolveCycleSettings(raw: unknown): CycleSettings {
  const parsed = cycleSettingsSchema.safeParse(raw ?? {});
  return parsed.success ? parsed.data : cycleSettingsSchema.parse({});
}

/** A cycle is opened on Monday from this hour (UTC), after the Sunday analyst. */
export const CYCLE_HOUR_UTC = 6;

/** The Monday (UTC) of the week `now` falls in, as YYYY-MM-DD. */
export function cycleWeekKey(now: Date): string {
  const back = (now.getUTCDay() + 6) % 7;
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - back)).toISOString().slice(0, 10);
}

/** Day of the cycle (0 = Monday … 6 = Sunday). */
export const cycleDay = (now: Date) => (now.getUTCDay() + 6) % 7;

// --- What can be measured ----------------------------------------------------------

/** The indicators an objective may target: each one is counted by code (lib/cycle/measure.ts), never estimated. */
export const METRICS = {
  analyses: "Analyses de profil CISSP et CC faites",
  diagnostics: "Diagnostics d’automatisation (Bâtisseur IA) faits",
  calls: "Appels réservés",
  paid: "Inscriptions payées",
  visitors: "Visiteurs venus d’un post suivi",
  posts: "Posts publiés",
  cohort_paid: "Places payées pour la cohorte",
} as const;
export type Metric = keyof typeof METRICS;
export const METRIC_KEYS = Object.keys(METRICS) as [Metric, ...Metric[]];

/**
 * Where an objective's count is stored in the measurements: the metric, or
 * for a cohort's seats (audit, 10/12) the metric and the cohort.
 */
export const measureKey = (o: { metric: Metric; cohortId?: number }): string => (o.metric === "cohort_paid" ? `cohort_paid:${o.cohortId ?? 0}` : o.metric);

/** An objective's count in one day's measurements. */
export const countOf = (counts: Readonly<Record<string, number>>, o: { metric: Metric; cohortId?: number }): number => counts[measureKey(o)] ?? 0;

/** The cohorts the week's objectives count seats for. */
export const cohortIdsOf = (objectives: ReadonlyArray<{ metric: Metric; cohortId?: number }>): number[] => [...new Set(objectives.flatMap((o) => (o.metric === "cohort_paid" && o.cohortId ? [o.cohortId] : [])))];

// --- The cohorts' curve (audit, 10/12) ----------------------------------------------

/** A cohort in campaign, as the curve sees it this week. */
export type CurveCohort = { id: number; title: string; goal: number; paid: number; expectedNow: number; expectedSunday: number; open: boolean };

/** Key of a cohort's curve objective. */
export const curveKey = (cohortId: number) => `curve${cohortId}`;

/**
 * The measures the code sets itself, beside EBOS's objectives: for each
 * cohort in campaign, the seats it must sell by Sunday to stand on its
 * curve. A global count of paid seats could call a week a success while
 * one cohort falls behind; this one cannot.
 */
export function curveObjectives(cohorts: readonly CurveCohort[]): CycleOutput["objectives"] {
  return cohorts.flatMap((c) => {
    const target = Math.min(c.goal - c.paid, Math.max(0, c.expectedSunday - c.paid));
    if (!c.open || target <= 0) return [];
    const late = c.expectedNow - c.paid;
    return [{
      key: curveKey(c.id),
      title: `Courbe : ${target} place${target > 1 ? "s" : ""} payée${target > 1 ? "s" : ""} pour ${c.title}`,
      metric: "cohort_paid" as const,
      cohortId: c.id,
      target,
      why: `${c.paid} payée${c.paid > 1 ? "s" : ""} sur ${c.goal}, ${c.expectedSunday} attendue${c.expectedSunday > 1 ? "s" : ""} dimanche sur la courbe${late > 0 ? ` (déjà ${late} de retard)` : ""}. Objectif fixé par le code, non négociable.`,
    }];
  });
}

// --- A cycle as stored ----------------------------------------------------------

export const PLAN_KINDS = {
  post: "Post (texte, visuel ou carrousel)",
  animation: "Vidéo animée",
  followups: "Relances ciblées",
  playbook: "Automatisme de cohorte",
  ads: "Publicité payante",
  catchup: "Rattrapage d’une cohorte en retard",
  call: "Appels et rendez-vous",
  site: "Page du site",
  review: "Point de mesure",
} as const;
export type PlanKind = keyof typeof PLAN_KINDS;
const PLAN_KIND_KEYS = Object.keys(PLAN_KINDS) as [PlanKind, ...PlanKind[]];

/** The visual a post goes out with, chosen in the plan (lot 6): every post is illustrated. */
export const PLAN_MEDIA = ["photo", "animation", "carousel", "none"] as const;
export const PLAN_MEDIA_LABEL = { photo: "Photo de marque", animation: "Vidéo animée (voix off, musique et bruitages)", carousel: "Carrousel (document LinkedIn, une page par idée)", none: "Sans objet" } as const;

export const CHANNELS = ["linkedin", "facebook", "instagram", "whatsapp_status", "whatsapp_group", "tiktok", "email", "site", "none"] as const;
export const AUDIENCES = ["cert", "ia"] as const;

export const MAX_OBJECTIVES = 5;
export const MAX_SOURCES = 8;
const brandStrategy = z.object({ goal: z.string().max(300), audience: z.string().max(200), message: z.string().max(300) });
export const MAX_PLAN_ITEMS = 20;

export const cycleOutputSchema = z.object({
  /** Two or three sentences: where things stand and what the week is about. */
  summary: z.string().max(1200),
  objectives: z.array(z.object({
    key: z.string().max(24),
    title: z.string().max(160),
    metric: z.enum(METRIC_KEYS),
    /** For « cohort_paid » only: the cohort counted. Set by the code (curveObjectives). */
    cohortId: z.number().int().min(0).optional(),
    target: z.number().int().min(0).max(10_000),
    why: z.string().max(400),
  })).max(MAX_OBJECTIVES),
  strategy: z.object({
    diagnosis: z.string().max(1500),
    priorities: z.array(z.string().max(240)).max(5),
    channels: z.array(z.string().max(160)).max(6),
    contentMix: z.string().max(600),
    budget: z.string().max(400),
    risks: z.array(z.string().max(240)).max(5),
  }),
  communication: z.object({
    keyMessage: z.string().max(400),
    themes: z.array(z.string().max(160)).max(6),
  }),
  /** MKT-R01 (19/12/2026): the independent sources the cycle actually used, by their names in SOURCES. */
  sources: z.array(z.string().max(40)).max(MAX_SOURCES).default([]),
  /** The starting point: a measured value per indicator, with the source it was read in. */
  baseline: z.array(z.object({ metric: z.string().max(80), value: z.number(), source: z.string().max(40) })).max(8).default([]),
  /** What the week tests, how, and the indicator that settles it. */
  hypotheses: z.array(z.object({ text: z.string().max(300), test: z.string().max(300), metric: z.string().max(80) })).max(4).default([]),
  /** One strategy per brand: never one message for both. */
  brands: z.object({ cert: brandStrategy, ia: brandStrategy }).optional(),
  plan: z.array(z.object({
    /** 0 = Monday … 6 = Sunday. */
    day: z.number().int().min(0).max(6),
    title: z.string().max(200),
    kind: z.enum(PLAN_KIND_KEYS),
    audience: z.enum(AUDIENCES),
    channel: z.enum(CHANNELS),
    objectiveKeys: z.array(z.string().max(24)).max(5),
    /** agent: the system may do it within its delegation; ben: Ben decides or does it. */
    autonomy: z.enum(["agent", "ben"]),
    priority: z.number().int().min(1).max(3),
    details: z.string().max(800),
    /** For a post or an animation: the subject to write on (ChatGPT writes it). */
    topic: z.string().max(240),
    /** For a post: the visual it goes out with (lot 6), the strategist's editorial choice; « none » for the other actions. */
    media: z.enum(PLAN_MEDIA).default("none"),
    /** MKT-R01: what the reader is asked to do, the indicator that measures it, the planned cost (USD, 0 = none), the EBOS mission served. */
    cta: z.string().max(200).default(""),
    kpi: z.string().max(120).default(""),
    costUsd: z.number().int().min(0).max(100_000).default(0),
    missionId: z.string().max(40).default(""),
  })).max(MAX_PLAN_ITEMS),
});
export type CycleOutput = z.infer<typeof cycleOutputSchema>;
/** A plan item as stored; `media` is absent on cycles written before lot 6. */
export type PlanItem = Omit<CycleOutput["plan"][number], "media" | "cta" | "kpi" | "costUsd" | "missionId"> & Partial<Pick<CycleOutput["plan"][number], "media" | "cta" | "kpi" | "costUsd" | "missionId">> & { id: string; status: PlanStatus; postIds?: number[]; note?: string };
export const PLAN_STATUSES = ["planned", "drafted", "requested", "done", "waiting_ben", "skipped", "failed"] as const;
export type PlanStatus = (typeof PLAN_STATUSES)[number];
export const PLAN_STATUS_LABEL: Record<PlanStatus, string> = { planned: "Prévu", drafted: "Contenu prêt (brouillon)", requested: "Demande faite (en validation)", done: "Fait", waiting_ben: "À vous", skipped: "Abandonné", failed: "Échec" };

export function cut(text: string, max: number): string {
  if (text.length <= max) return text;
  const head = text.slice(0, max - 1);
  const space = head.lastIndexOf(" ");
  return `${space > max - 40 ? head.slice(0, space) : head}…`;
}

/** Fits a value to a zod schema's lengths, counts and ranges: the JSON schema given to Claude cannot carry them (EBOS #188). Validation stays with the schema. */
export function fitTo(schema: z.ZodTypeAny, value: unknown): unknown {
  if (schema instanceof z.ZodOptional || schema instanceof z.ZodDefault) return value === undefined ? value : fitTo(schema._def.innerType, value);
  if (schema instanceof z.ZodObject && value && typeof value === "object" && !Array.isArray(value)) {
    const shape = schema.shape as Record<string, z.ZodTypeAny>;
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, shape[k] ? fitTo(shape[k], v) : v]));
  }
  if (schema instanceof z.ZodArray && Array.isArray(value)) {
    const max = schema._def.maxLength?.value;
    return (max === undefined ? value : value.slice(0, max)).map((v) => fitTo(schema.element, v));
  }
  if (schema instanceof z.ZodString && typeof value === "string") return schema.maxLength === null ? value : cut(value, schema.maxLength);
  if (schema instanceof z.ZodNumber && typeof value === "number" && Number.isFinite(value)) {
    const n = schema.isInt ? Math.round(value) : value;
    return Math.min(schema.maxValue ?? n, Math.max(schema.minValue ?? n, n));
  }
  return value;
}

/** Where a parsed answer still fails, without any of its text (for the logs). */
export function schemaIssues(error: z.ZodError): string {
  return error.issues.slice(0, 8).map((i) => `${i.path.join(".") || "(racine)"} ${i.code}`).join(" ; ");
}

// --- Progress --------------------------------------------------------------------

/** Day → counts, keyed by measureKey (a metric, or « cohort_paid:<id> »). */
export type Measurements = Record<string, Record<string, number>>;
export type ProgressState = "ahead" | "on_track" | "behind" | "reached";
export const PROGRESS_LABEL: Record<ProgressState, string> = { reached: "Atteint", ahead: "En avance", on_track: "Dans les temps", behind: "En retard" };

/**
 * Where an objective stands on a day of the week: the count so far against
 * the share of the target expected by then (a straight line over 7 days).
 * Behind means under 80 % of what was expected.
 */
export function progressOf(target: number, actual: number, day: number): { expected: number; state: ProgressState; share: number } {
  const expected = Math.round(((Math.min(6, Math.max(0, day)) + 1) / 7) * target * 10) / 10;
  const share = target > 0 ? Math.min(1, actual / target) : 1;
  if (actual >= target) return { expected, state: "reached", share };
  if (actual >= expected * 1.2 && actual > 0) return { expected, state: "ahead", share };
  if (actual >= expected * 0.8) return { expected, state: "on_track", share };
  return { expected, state: "behind", share };
}

/** The latest measurement of each metric in a cycle. */
export function latest(measurements: Measurements): Record<string, number> {
  const days = Object.keys(measurements).sort();
  return days.length ? measurements[days[days.length - 1]!]! : {};
}

// --- Executing the plan (lot 4c) --------------------------------------------------------

/** Statuses an item is still open in: the pilot works on these. */
const OPEN: readonly PlanStatus[] = ["planned", "drafted", "requested", "waiting_ben"];
export const isOpen = (p: PlanItem) => OPEN.includes(p.status);

/** What the pilot should work on today: the system's open items due today or before, most urgent first. */
export function dueForAgent(plan: readonly PlanItem[], day: number): PlanItem[] {
  return plan.filter((p) => p.autonomy === "agent" && p.day <= day && ["planned", "drafted", "requested"].includes(p.status)).sort((a, b) => a.day - b.day || a.priority - b.priority);
}

/** What waits for Ben: his open items due today or before. */
export function dueForBen(plan: readonly PlanItem[], day: number): PlanItem[] {
  return plan.filter((p) => p.day <= day && p.status === "waiting_ben").sort((a, b) => a.day - b.day || a.priority - b.priority);
}

export type PlanPatch = { status?: PlanStatus; note?: string; postIds?: number[] };

/**
 * One change to the plan, by the system (the pilot, an agent) or by Ben.
 * The system cannot close or reopen an item that is Ben's, nor move an
 * item back to « planned »: it reports, Ben decides. Returns the new plan.
 */
export function applyPlanPatch(plan: readonly PlanItem[], itemId: string, patch: PlanPatch, by: "agent" | "ben"): { ok: true; plan: PlanItem[]; item: PlanItem } | { ok: false; error: string } {
  const index = plan.findIndex((p) => p.id === itemId);
  if (index < 0) return { ok: false, error: `Pas d'action ${itemId} dans le plan.` };
  const current = plan[index]!;
  if (by === "agent" && patch.status) {
    if (current.autonomy === "ben") return { ok: false, error: "Cette action est à Ben : le système peut seulement y ajouter une note." };
    if (patch.status === "planned") return { ok: false, error: "Le système ne remet pas une action à « Prévu »." };
    if (!isOpen(current)) return { ok: false, error: `Action déjà ${PLAN_STATUS_LABEL[current.status].toLowerCase()}.` };
  }
  const item: PlanItem = {
    ...current,
    ...(patch.status ? { status: patch.status } : {}),
    ...(patch.note !== undefined ? { note: patch.note.trim().slice(0, 300) || undefined } : {}),
    ...(patch.postIds?.length ? { postIds: [...new Set([...(current.postIds ?? []), ...patch.postIds])] } : {}),
  };
  const next = plan.slice();
  next[index] = item;
  return { ok: true, plan: next, item };
}

/** What the code can see for itself: an item whose post went out is done. */
export function syncWithPosts(plan: readonly PlanItem[], published: ReadonlySet<number>): { plan: PlanItem[]; changed: number } {
  let changed = 0;
  const next = plan.map((p) => {
    if (!isOpen(p) || !p.postIds?.some((id) => published.has(id))) return p;
    changed++;
    return { ...p, status: "done" as const, note: p.note ?? "Publié." };
  });
  return { plan: next, changed };
}

// --- The plan, from the missions' parts (26/12/2026) ------------------------------------

/** A part of a mission (lib/agents/submissions.ts), as the plan reads it. */
export type PlanPart = {
  id: number;
  brandId: string;
  assignee: string;
  title: string;
  brief: string;
  status: string;
  /** YYYY-MM-DD. */
  day: string;
  channel: string | null;
  /** The EBOS mission's own id; null for the daily service. */
  missionId: string | null;
  reason: string | null;
  post: { id: number; topic: string; /** free: nobody dealt with it yet; held: scheduled, or waiting for Ben; out: published. */ state: "free" | "held" | "out" } | null;
};

const DAY_MS = 86_400_000;
export const REPLACED_NOTE = "Remplacée par les missions d’EBOS de la semaine.";
const isPart = (p: PlanItem) => /^t\d+$/.test(p.id);
const PART_OPEN = ["assigned", "running", "submitted", "returned"];

const statusOfPart = (part: PlanPart): PlanStatus =>
  part.status === "done" ? (part.post && part.post.state !== "out" ? "drafted" : "done")
  : part.status === "blocked" ? "failed"
  : part.status === "cancelled" ? "skipped"
  : "planned";

/**
 * The week's plan: one item per part, on its day, tied to its mission. A
 * part late, or approved after its day, moves to tomorrow: it is never
 * lost, nor sent on a day already gone. What Ben closed stays closed, and
 * his own items stay his. The items an earlier version of the cycle wrote
 * alone give way as soon as the week has parts.
 */
export function planFromParts(plan: readonly PlanItem[], parts: readonly PlanPart[], weekKey: string, now: Date): PlanItem[] {
  const monday = new Date(`${weekKey}T00:00:00Z`).getTime();
  const today = Math.floor((now.getTime() - monday) / DAY_MS);
  const before = new Map(plan.map((p) => [p.id, p]));
  const items = parts.flatMap((part): PlanItem[] => {
    const id = `t${part.id}`;
    const known = before.get(id);
    const day = Math.floor((new Date(`${part.day}T00:00:00Z`).getTime() - monday) / DAY_MS);
    const waits = PART_OPEN.includes(part.status) || (part.status === "done" && part.post?.state === "free");
    if (!known && (day > 6 || (day < 0 && !waits))) return [];
    if (known?.status === "skipped") return [known];
    const first = part.status === "done" && part.post?.state === "free" ? today + 1 : today;
    const placed = Math.min(6, Math.max(0, waits ? Math.max(day, first) : (known?.day ?? day)));
    const kind: PlanKind = part.assignee === "videographer" ? "animation" : part.assignee === "seo-blogger" ? "site" : part.post || (part.channel && part.channel !== "email") ? "post" : "followups";
    const status = statusOfPart(part);
    return [{
      id,
      day: placed,
      title: cut(part.title, 200),
      kind,
      audience: part.brandId === "ia" ? "ia" : "cert",
      channel: (CHANNELS as readonly string[]).includes(part.channel ?? "") ? (part.channel as (typeof CHANNELS)[number]) : kind === "site" ? "site" : "none",
      objectiveKeys: [],
      autonomy: "agent",
      priority: known?.priority ?? 2,
      details: cut(part.brief, 800),
      topic: cut(part.post?.topic || part.title, 240),
      media: kind === "animation" ? "animation" : "none",
      ...(part.missionId ? { missionId: part.missionId } : {}),
      status: known?.status === "done" && status === "drafted" ? "done" : status,
      ...(part.post ? { postIds: [part.post.id] } : {}),
      ...(status === "failed" ? { note: part.reason?.slice(0, 300) || undefined } : known?.note && known.status === status ? { note: known.note } : {}),
    }];
  });
  const ids = new Set(items.map((i) => i.id));
  const others = plan
    .filter((p) => !ids.has(p.id))
    .map((p) => (parts.length && !isPart(p) && p.autonomy === "agent" && p.status === "planned" ? { ...p, status: "skipped" as const, note: REPLACED_NOTE } : p));
  return [...others, ...items].sort((a, b) => a.day - b.day || a.priority - b.priority || a.id.localeCompare(b.id, "fr", { numeric: true }));
}
