import { z } from "zod";

/**
 * The week's cycle (Ben, 08/12, lot 4): a closed loop that sets the week's
 * objectives from Ben's strategic goals, the context and last week's
 * results, chooses a strategy, writes a dated plan with its communication,
 * then (later lots) executes, measures, adjusts and reports. Strategy is
 * Claude's (lib/cycle/server.ts); the plan's content is ChatGPT's (the
 * writer). Pure: the frame, the metrics, the model's answer and how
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
/** off: nothing; trial: the cycle is written and measured, nothing is produced or done; on: its content is drafted too. */
export const CYCLE_MODES = ["off", "trial", "on"] as const;
export type CycleMode = (typeof CYCLE_MODES)[number];
export const CYCLE_MODE_LABEL: Record<CycleMode, string> = { off: "Arrêté", trial: "Essai : il réfléchit et mesure, ne produit rien", on: "Actif : il produit les contenus du plan (brouillons)" };

export const cycleSettingsSchema = z.object({ mode: z.enum(CYCLE_MODES).default("trial") });
export type CycleSettings = z.infer<typeof cycleSettingsSchema>;
export function resolveCycleSettings(raw: unknown): CycleSettings {
  const parsed = cycleSettingsSchema.safeParse(raw ?? {});
  return parsed.success ? parsed.data : cycleSettingsSchema.parse({});
}

/** A cycle is written on Monday from this hour (UTC), after the Sunday analyst. */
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

/** The metrics the model may target: a cohort's seats are set by the code (curveObjectives). */
export const MODEL_METRIC_KEYS = METRIC_KEYS.filter((k) => k !== "cohort_paid");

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
 * The objectives the code sets itself, whatever the model writes: for each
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

// --- What Claude answers --------------------------------------------------------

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

/**
 * Fits the model's answer to the limits of cycleOutputSchema before it is
 * validated (EBOS #188, 14/12). The JSON schema given to Claude cannot carry
 * lengths or counts, so a long answer (a 21st plan item, a « details » over
 * 800 characters) failed the whole cycle, paid, every hour. Strings are cut
 * at their limit, lists keep their first items (the plan keeps its most
 * urgent ones), integers are rounded into their range. Unknown shapes are
 * left as they are: cycleOutputSchema still decides.
 */
export function fitCycleOutput(raw: unknown): unknown {
  if (raw && typeof raw === "object" && Array.isArray((raw as { plan?: unknown }).plan)) {
    const plan = (raw as { plan: unknown[] }).plan;
    if (plan.length > MAX_PLAN_ITEMS) {
      const rank = (i: unknown) => (typeof (i as { priority?: unknown })?.priority === "number" ? (i as { priority: number }).priority : 3);
      const kept = new Set(plan.map((item, index) => ({ item, index })).sort((a, b) => rank(a.item) - rank(b.item) || a.index - b.index).slice(0, MAX_PLAN_ITEMS).map((e) => e.index));
      raw = { ...(raw as object), plan: plan.filter((_, index) => kept.has(index)) };
    }
  }
  // Preserve the human approval boundary before cutting any model text.
  // normalizeCycle also checks the shortened text, but a financial instruction
  // may be present only in the discarded tail of a title or details.
  if (raw && typeof raw === "object" && Array.isArray((raw as { plan?: unknown }).plan)) {
    const plan = (raw as { plan: unknown[] }).plan.map((item) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) return item;
      const p = item as Record<string, unknown>;
      const text = [p.title, p.details].filter((v): v is string => typeof v === "string").join(" ");
      return p.kind === "ads" || /prix|tarif|promo|remise|réduction|paiement|rembours/i.test(text)
        ? { ...p, autonomy: "ben" }
        : item;
    });
    raw = { ...(raw as object), plan };
  }
  return fitTo(cycleOutputSchema, raw);
}

export function cut(text: string, max: number): string {
  if (text.length <= max) return text;
  const head = text.slice(0, max - 1);
  const space = head.lastIndexOf(" ");
  return `${space > max - 40 ? head.slice(0, space) : head}…`;
}

/** Fits a value to a zod schema's lengths, counts and ranges (see fitCycleOutput). Validation stays with the schema. */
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

/** The JSON schema given to Claude (strict: every property required). */
export const CYCLE_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["summary", "objectives", "strategy", "communication", "sources", "baseline", "hypotheses", "brands", "plan"],
  properties: {
    summary: { type: "string" },
    objectives: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["key", "title", "metric", "target", "why"],
        properties: { key: { type: "string" }, title: { type: "string" }, metric: { type: "string", enum: MODEL_METRIC_KEYS }, target: { type: "integer" }, why: { type: "string" } },
      },
    },
    strategy: {
      type: "object",
      additionalProperties: false,
      required: ["diagnosis", "priorities", "channels", "contentMix", "budget", "risks"],
      properties: { diagnosis: { type: "string" }, priorities: { type: "array", items: { type: "string" } }, channels: { type: "array", items: { type: "string" } }, contentMix: { type: "string" }, budget: { type: "string" }, risks: { type: "array", items: { type: "string" } } },
    },
    communication: {
      type: "object",
      additionalProperties: false,
      required: ["keyMessage", "themes"],
      properties: { keyMessage: { type: "string" }, themes: { type: "array", items: { type: "string" } } },
    },
    sources: { type: "array", items: { type: "string" } },
    baseline: {
      type: "array",
      items: { type: "object", additionalProperties: false, required: ["metric", "value", "source"], properties: { metric: { type: "string" }, value: { type: "number" }, source: { type: "string" } } },
    },
    hypotheses: {
      type: "array",
      items: { type: "object", additionalProperties: false, required: ["text", "test", "metric"], properties: { text: { type: "string" }, test: { type: "string" }, metric: { type: "string" } } },
    },
    brands: {
      type: "object",
      additionalProperties: false,
      required: ["cert", "ia"],
      properties: Object.fromEntries((["cert", "ia"] as const).map((b) => [b, { type: "object", additionalProperties: false, required: ["goal", "audience", "message"], properties: { goal: { type: "string" }, audience: { type: "string" }, message: { type: "string" } } }])),
    },
    plan: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["day", "title", "kind", "audience", "channel", "objectiveKeys", "autonomy", "priority", "details", "topic", "media", "cta", "kpi", "costUsd", "missionId"],
        properties: {
          day: { type: "integer" },
          title: { type: "string" },
          kind: { type: "string", enum: PLAN_KIND_KEYS },
          audience: { type: "string", enum: AUDIENCES },
          channel: { type: "string", enum: CHANNELS },
          objectiveKeys: { type: "array", items: { type: "string" } },
          autonomy: { type: "string", enum: ["agent", "ben"] },
          priority: { type: "integer" },
          details: { type: "string" },
          topic: { type: "string" },
          media: { type: "string", enum: PLAN_MEDIA },
          cta: { type: "string" },
          kpi: { type: "string" },
          costUsd: { type: "integer" },
          missionId: { type: "string" },
        },
      },
    },
  },
} as const;

/**
 * Cleans the model's answer: unique objective keys, plan items tied to
 * known objectives only, sorted by day then priority, each with an id and
 * a starting status. Anything that touches money or a price is Ben's,
 * whatever the model said.
 */
export type CycleContext = {
  /** The names of the SOURCES given to the model that held data: anything else is dropped. */
  sources?: readonly string[];
  /** The open EBOS missions per audience: a plan item may only serve one of its own brand. */
  missions?: Partial<Record<(typeof AUDIENCES)[number], readonly string[]>>;
};

export function normalizeCycle(output: CycleOutput, curve: CycleOutput["objectives"] = [], ctx: CycleContext = {}): { output: CycleOutput; plan: PlanItem[] } {
  const seen = new Set<string>(curve.map((o) => o.key));
  // The cohorts' seats are the code's objectives (curveObjectives): the model's own are dropped, the code's come first.
  const objectives = [
    ...curve,
    ...output.objectives
      .filter((o) => o.metric !== "cohort_paid")
      .map((o, i) => ({ ...o, key: (o.key.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "") || `o${i + 1}`).slice(0, 24) }))
      .filter((o) => (seen.has(o.key) ? false : (seen.add(o.key), true)))
      .slice(0, MAX_OBJECTIVES),
  ];
  const keys = new Set(objectives.map((o) => o.key));
  const money = /prix|tarif|promo|remise|réduction|paiement|rembours/i;
  const items: CycleOutput["plan"] = output.plan
    .slice(0, MAX_PLAN_ITEMS)
    .map((p) => ({
      ...p,
      objectiveKeys: p.objectiveKeys.map((k) => k.trim().toLowerCase()).filter((k) => keys.has(k)),
      autonomy: p.kind === "ads" || (p.costUsd ?? 0) > 0 || money.test(`${p.title} ${p.details}`) ? ("ben" as const) : p.autonomy,
      // A mission of the other brand, or one EBOS never sent, is not claimed.
      missionId: p.missionId && ctx.missions?.[p.audience]?.includes(p.missionId) ? p.missionId : "",
      // Every post is illustrated (Ben, 08/12): a post without a chosen visual gets a photo; an animation item is a video.
      media: p.kind === "animation" ? ("animation" as const) : p.kind === "post" ? (p.media === "none" ? ("photo" as const) : p.media) : ("none" as const),
    }))
    .sort((a, b) => a.day - b.day || a.priority - b.priority);
  const plan: PlanItem[] = items.map((p, i) => ({ ...p, id: `p${i + 1}`, status: p.autonomy === "ben" ? "waiting_ben" : "planned" }));
  // Only the sources that were really given, with data, are cited; a baseline value without one is dropped.
  const known = ctx.sources ? new Set(ctx.sources) : null;
  const sources = [...new Set(output.sources ?? [])].filter((s) => !known || known.has(s));
  const baseline = (output.baseline ?? []).filter((b) => Number.isFinite(b.value) && (!known || known.has(b.source)));
  return { output: { ...output, objectives, plan: items, sources, baseline, hypotheses: output.hypotheses ?? [] }, plan };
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
