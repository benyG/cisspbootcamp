import { z } from "zod";

import { AUDIENCES, CHANNELS, type CycleOutput, PLAN_KINDS, type PlanItem, type PlanKind, type ProgressState, cut, fitTo, isOpen } from "./rules";

/**
 * The closed loop (Ben, 08/12, lot 4d): each morning of the week, when the
 * figures drift, Claude reviews the plan against the objectives and
 * proposes adjustments. Those inside the system's perimeter are applied at
 * once, logged and reversible; the others (objectives, Ben's items, money,
 * anything over the day's quota) wait for Ben. Pure: the perimeter, the
 * judgement of each adjustment, how it applies and how it is undone. Tested.
 */

// --- Ben's perimeter -----------------------------------------------------------------

export const ADJUST_KEY = "cycle_adjust";
/** off: no review; propose: every adjustment waits for Ben; auto: those inside the perimeter apply at once. */
export const ADJUST_MODES = ["off", "propose", "auto"] as const;
export type AdjustMode = (typeof ADJUST_MODES)[number];
export const ADJUST_MODE_LABEL: Record<AdjustMode, string> = {
  off: "Arrêté : le plan ne bouge pas seul",
  propose: "Propose : chaque ajustement attend votre accord",
  auto: "Autonome : il applique ce qui est dans son périmètre, vous propose le reste",
};

export const adjustSettingsSchema = z.object({
  mode: z.enum(ADJUST_MODES).default("propose"),
  /** Adjustments the system may apply on its own in one day. */
  maxPerDay: z.number().int().min(0).max(10).default(3),
  /** Actions the system may add on its own over the week. */
  maxAddedPerWeek: z.number().int().min(0).max(10).default(3),
});
export type AdjustSettings = z.infer<typeof adjustSettingsSchema>;
export function resolveAdjustSettings(raw: unknown): AdjustSettings {
  const parsed = adjustSettingsSchema.safeParse(raw ?? {});
  return parsed.success ? parsed.data : adjustSettingsSchema.parse({});
}

/** The kinds of action the system may add to the plan on its own (it can write them; nothing is sent or spent). */
export const AGENT_ADD_KINDS: readonly PlanKind[] = ["post", "animation", "review"];
const MONEY = /prix|tarif|promo|remise|réduction|paiement|rembours|budget|pub(licité)? payante/i;

// --- Adjustments -------------------------------------------------------------------

export const ADJUSTMENT_TYPES = {
  add: "Ajouter une action",
  move: "Déplacer une action",
  priority: "Changer la priorité",
  topic: "Changer le sujet d’un post",
  drop: "Abandonner une action",
  target: "Changer la cible d’un objectif",
} as const;
export type AdjustmentType = keyof typeof ADJUSTMENT_TYPES;
const TYPE_KEYS = Object.keys(ADJUSTMENT_TYPES) as [AdjustmentType, ...AdjustmentType[]];
const KIND_KEYS = Object.keys(PLAN_KINDS) as [PlanKind, ...PlanKind[]];

export type NewItem = Omit<PlanItem, "id" | "status" | "postIds" | "note">;
export type Adjustment =
  | { type: "add"; item: NewItem; why: string }
  | { type: "move"; itemId: string; day: number; why: string }
  | { type: "priority"; itemId: string; priority: number; why: string }
  | { type: "topic"; itemId: string; topic: string; why: string }
  | { type: "drop"; itemId: string; why: string }
  | { type: "target"; objectiveKey: string; target: number; why: string };

/** What Claude answers (strict schema: every field present, "" or -1 when it does not apply). */
export const reviewOutputSchema = z.object({
  diagnosis: z.string().max(1200),
  adjustments: z.array(z.object({
    type: z.enum(TYPE_KEYS),
    itemId: z.string().max(8),
    objectiveKey: z.string().max(24),
    day: z.number().int().min(-1).max(6),
    priority: z.number().int().min(-1).max(3),
    target: z.number().int().min(-1).max(10_000),
    title: z.string().max(200),
    kind: z.enum(KIND_KEYS),
    audience: z.enum(AUDIENCES),
    channel: z.enum(CHANNELS),
    objectiveKeys: z.array(z.string().max(24)).max(5),
    details: z.string().max(800),
    topic: z.string().max(240),
    why: z.string().max(400),
  })).max(8),
});

/**
 * Fits the morning review's answer to reviewOutputSchema's limits before it is
 * validated, as fitCycleOutput does for the cycle (#191): the JSON schema given
 * to Claude cannot carry lengths or counts. The approval boundary comes first:
 * judgeAdjustment sends anything about money to Ben by reading the title,
 * details and topic, so a money word that only sits in the part being cut is
 * kept, in brackets, at the end of the shortened text.
 */
export function fitReviewOutput(raw: unknown): unknown {
  const fields = reviewOutputSchema.shape.adjustments.element.shape;
  const keepMoney = (text: unknown, max: number | null): unknown => {
    if (typeof text !== "string" || max === null || text.length <= max) return text;
    const shortened = cut(text, max);
    const word = text.match(MONEY)?.[0];
    if (!word || MONEY.test(shortened)) return shortened;
    return `${cut(text, max - word.length - 3)} [${word}]`;
  };
  if (raw && typeof raw === "object" && Array.isArray((raw as { adjustments?: unknown }).adjustments)) {
    const adjustments = (raw as { adjustments: unknown[] }).adjustments.map((a) => {
      if (!a || typeof a !== "object" || Array.isArray(a)) return a;
      const x = a as Record<string, unknown>;
      return { ...x, title: keepMoney(x.title, fields.title.maxLength), details: keepMoney(x.details, fields.details.maxLength), topic: keepMoney(x.topic, fields.topic.maxLength) };
    });
    raw = { ...(raw as object), adjustments };
  }
  return fitTo(reviewOutputSchema, raw);
}
export type ReviewOutput = z.infer<typeof reviewOutputSchema>;

export const REVIEW_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["diagnosis", "adjustments"],
  properties: {
    diagnosis: { type: "string" },
    adjustments: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["type", "itemId", "objectiveKey", "day", "priority", "target", "title", "kind", "audience", "channel", "objectiveKeys", "details", "topic", "why"],
        properties: {
          type: { type: "string", enum: TYPE_KEYS },
          itemId: { type: "string" },
          objectiveKey: { type: "string" },
          day: { type: "integer" },
          priority: { type: "integer" },
          target: { type: "integer" },
          title: { type: "string" },
          kind: { type: "string", enum: KIND_KEYS },
          audience: { type: "string", enum: AUDIENCES },
          channel: { type: "string", enum: CHANNELS },
          objectiveKeys: { type: "array", items: { type: "string" } },
          details: { type: "string" },
          topic: { type: "string" },
          why: { type: "string" },
        },
      },
    },
  },
} as const;

/** The model's flat answer, as typed adjustments. Anything incomplete is dropped. */
export function toAdjustments(raw: ReviewOutput["adjustments"]): Adjustment[] {
  const out: Adjustment[] = [];
  for (const r of raw) {
    const why = r.why.trim();
    const itemId = r.itemId.trim();
    switch (r.type) {
      case "add":
        if (r.title.trim() && r.day >= 0) out.push({ type: "add", why, item: { day: r.day, title: r.title.trim(), kind: r.kind, audience: r.audience, channel: r.channel, objectiveKeys: r.objectiveKeys, autonomy: "agent", priority: r.priority >= 1 ? r.priority : 2, details: r.details, topic: r.topic } });
        break;
      case "move": if (itemId && r.day >= 0) out.push({ type: "move", itemId, day: r.day, why }); break;
      case "priority": if (itemId && r.priority >= 1) out.push({ type: "priority", itemId, priority: r.priority, why }); break;
      case "topic": if (itemId && r.topic.trim()) out.push({ type: "topic", itemId, topic: r.topic.trim(), why }); break;
      case "drop": if (itemId) out.push({ type: "drop", itemId, why }); break;
      case "target": if (r.objectiveKey.trim() && r.target >= 0) out.push({ type: "target", objectiveKey: r.objectiveKey.trim().toLowerCase(), target: r.target, why }); break;
    }
  }
  return out;
}

/** One line in Ben's words. */
export function describeAdjustment(a: Adjustment, plan: readonly PlanItem[], objectives: CycleOutput["objectives"]): string {
  const title = (id: string) => plan.find((p) => p.id === id)?.title ?? id;
  const days = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
  switch (a.type) {
    case "add": return `Ajouter « ${a.item.title} » (${days[a.item.day]})`;
    case "move": return `Déplacer « ${title(a.itemId)} » à ${days[a.day]}`;
    case "priority": return `Mettre « ${title(a.itemId)} » en priorité ${a.priority}`;
    case "topic": return `Changer le sujet de « ${title(a.itemId)} » : ${a.topic}`;
    case "drop": return `Abandonner « ${title(a.itemId)} »`;
    case "target": return `Cible de « ${objectives.find((o) => o.key === a.objectiveKey)?.title ?? a.objectiveKey} » : ${a.target}`;
  }
}

// --- When to review --------------------------------------------------------------------

/**
 * Whether the plan needs a review today, and why: from Tuesday to
 * Saturday, when an objective is behind, an action of the system failed,
 * or one is overdue. No reason, no call to Claude.
 */
export function reviewReasons(states: Array<{ title: string; state: ProgressState }>, plan: readonly PlanItem[], day: number): string[] {
  if (day < 1 || day > 5) return [];
  const reasons = states.filter((o) => o.state === "behind").map((o) => `Objectif en retard : ${o.title}`);
  for (const p of plan) {
    if (p.status === "failed") reasons.push(`Action en échec : ${p.title}`);
    else if (p.autonomy === "agent" && p.status === "planned" && p.day < day) reasons.push(`Action en retard : ${p.title}`);
  }
  return reasons;
}

// --- Judging one adjustment ----------------------------------------------------------------

export type Decision = "apply" | "propose" | "reject";
export type JudgeContext = {
  plan: readonly PlanItem[];
  objectives: CycleOutput["objectives"];
  /** Today, 0 = Monday. */
  day: number;
  settings: AdjustSettings;
  /** The cycle's mode: only « on » lets the system act. */
  cycleMode: "trial" | "on";
  /** Adjustments the system applied today, and actions it added this week. */
  appliedToday: number;
  addedThisWeek: number;
};

/**
 * Where an adjustment goes: applied by the system, proposed to Ben, or
 * rejected (it cannot apply). The system may only reshape its own open
 * actions, add the kinds it can write itself, within its quotas; the
 * objectives, Ben's actions and anything about money are Ben's.
 */
export function judgeAdjustment(a: Adjustment, ctx: JudgeContext): { decision: Decision; reason: string } {
  const valid = validate(a, ctx);
  if (valid) return { decision: "reject", reason: valid };
  const propose = (reason: string) => ({ decision: "propose" as const, reason });
  if (ctx.settings.mode !== "auto") return propose("Mode « propose » : vous décidez.");
  if (ctx.cycleMode !== "on") return propose("Cycle en essai : le système ne modifie rien seul.");
  if (a.type === "target") return propose("Les objectifs de la semaine sont à vous.");
  if (a.type === "add") {
    if (!AGENT_ADD_KINDS.includes(a.item.kind)) return propose(`« ${PLAN_KINDS[a.item.kind]} » : hors du périmètre du système.`);
    if (MONEY.test(`${a.item.title} ${a.item.details} ${a.item.topic}`)) return propose("Touche à l’argent ou aux prix : à vous.");
    if (ctx.addedThisWeek >= ctx.settings.maxAddedPerWeek) return propose(`Déjà ${ctx.addedThisWeek} action(s) ajoutée(s) cette semaine.`);
  } else {
    const item = ctx.plan.find((p) => p.id === a.itemId)!;
    if (item.autonomy === "ben") return propose("Cette action est à vous.");
    if (a.type === "topic" && MONEY.test(a.topic)) return propose("Touche à l’argent ou aux prix : à vous.");
  }
  if (ctx.appliedToday >= ctx.settings.maxPerDay) return propose(`Quota du jour atteint (${ctx.settings.maxPerDay}).`);
  return { decision: "apply", reason: "Dans le périmètre du système." };
}

/** Why an adjustment cannot apply at all, or null. */
function validate(a: Adjustment, ctx: Pick<JudgeContext, "plan" | "objectives" | "day">): string | null {
  if (!a.why) return "Sans raison donnée.";
  if (a.type === "target") {
    const o = ctx.objectives.find((x) => x.key === a.objectiveKey);
    if (!o) return `Objectif inconnu : ${a.objectiveKey}.`;
    if (o.metric === "cohort_paid") return "La cible d’une cohorte vient de sa courbe : elle ne s’ajuste pas.";
    return o.target === a.target ? "Cible inchangée." : null;
  }
  if (a.type === "add") {
    return a.item.day < ctx.day || a.item.day > 6 ? "Jour passé ou hors de la semaine." : null;
  }
  const item = ctx.plan.find((p) => p.id === a.itemId);
  if (!item) return `Action inconnue : ${a.itemId}.`;
  if (!isOpen(item)) return "Action déjà close.";
  if (a.type === "move") return a.day < ctx.day || a.day > 6 ? "Jour passé ou hors de la semaine." : a.day === item.day ? "Jour inchangé." : null;
  if (a.type === "priority") return a.priority === item.priority ? "Priorité inchangée." : null;
  if (a.type === "topic") {
    if (item.kind !== "post" && item.kind !== "animation") return "Seul un post ou une vidéo a un sujet.";
    return item.status !== "planned" ? "Le contenu est déjà écrit : abandonnez-le et ajoutez-en un autre." : null;
  }
  return null;
}

// --- Applying and undoing ------------------------------------------------------------------

/** What is kept to undo an adjustment: the item or the objective as it was. */
export type Before = { item?: PlanItem; target?: number };
type State = { plan: PlanItem[]; objectives: CycleOutput["objectives"] };

const nextId = (plan: readonly PlanItem[]) => `p${plan.reduce((m, p) => Math.max(m, Number.parseInt(p.id.slice(1), 10) || 0), 0) + 1}`;

/**
 * Applies an adjustment (already judged applicable). Returns the new plan
 * and objectives, what to keep to undo it and, for an added action, its id.
 * `by` is who applies it: Ben's approval may add his own kind of action.
 */
export function applyAdjustment(a: Adjustment, state: State, by: "agent" | "ben"): State & { before: Before; itemId?: string } {
  const plan = state.plan.slice();
  const objectives = state.objectives.slice();
  if (a.type === "target") {
    const i = objectives.findIndex((o) => o.key === a.objectiveKey);
    const before = { target: objectives[i]!.target };
    objectives[i] = { ...objectives[i]!, target: a.target };
    return { plan, objectives, before };
  }
  if (a.type === "add") {
    const keys = new Set(objectives.map((o) => o.key));
    const ben = by === "ben" && !AGENT_ADD_KINDS.includes(a.item.kind);
    const item: PlanItem = { ...a.item, objectiveKeys: a.item.objectiveKeys.map((k) => k.toLowerCase()).filter((k) => keys.has(k)), autonomy: ben ? "ben" : "agent", id: nextId(plan), status: ben ? "waiting_ben" : "planned", note: `Ajouté le ${by === "ben" ? "avec votre accord" : "par le système"} : ${a.why}`.slice(0, 300) };
    plan.push(item);
    plan.sort((x, y) => x.day - y.day || x.priority - y.priority);
    return { plan, objectives, before: {}, itemId: item.id };
  }
  const i = plan.findIndex((p) => p.id === a.itemId);
  const current = plan[i]!;
  const before = { item: current };
  const next: PlanItem =
    a.type === "move" ? { ...current, day: a.day }
    : a.type === "priority" ? { ...current, priority: a.priority }
    : a.type === "topic" ? { ...current, topic: a.topic }
    : { ...current, status: "skipped", note: `Abandonné : ${a.why}`.slice(0, 300) };
  plan[i] = next;
  if (a.type === "move" || a.type === "priority") plan.sort((x, y) => x.day - y.day || x.priority - y.priority);
  return { plan, objectives, before };
}

/**
 * Undoes an applied adjustment, if what it changed has not moved since:
 * an added action not yet started is removed; a moved, re-prioritised or
 * re-topiced action gets its value back; a dropped one reopens; a target
 * returns to what it was.
 */
export function revertAdjustment(a: Adjustment, before: Before, itemId: string | null, state: State): ({ ok: true } & State) | { ok: false; error: string } {
  const plan = state.plan.slice();
  const objectives = state.objectives.slice();
  if (a.type === "target") {
    const i = objectives.findIndex((o) => o.key === a.objectiveKey);
    if (i < 0 || before.target === undefined) return { ok: false, error: "Objectif introuvable." };
    objectives[i] = { ...objectives[i]!, target: before.target };
    return { ok: true, plan, objectives };
  }
  if (a.type === "add") {
    const i = plan.findIndex((p) => p.id === itemId);
    if (i < 0) return { ok: true, plan, objectives };
    const item = plan[i]!;
    if (!["planned", "waiting_ben"].includes(item.status) || item.postIds?.length) return { ok: false, error: "L’action ajoutée est déjà engagée : abandonnez-la plutôt." };
    plan.splice(i, 1);
    return { ok: true, plan, objectives };
  }
  const i = plan.findIndex((p) => p.id === a.itemId);
  if (i < 0 || !before.item) return { ok: false, error: "Action introuvable." };
  const current = plan[i]!;
  if (a.type === "drop") {
    if (current.status !== "skipped") return { ok: false, error: "L’action a changé depuis." };
    plan[i] = { ...current, status: before.item.status, note: before.item.note };
    return { ok: true, plan, objectives };
  }
  if (!isOpen(current)) return { ok: false, error: "L’action est déjà close." };
  if (a.type === "topic" && current.status !== "planned") return { ok: false, error: "Le contenu est déjà écrit sur le nouveau sujet." };
  plan[i] = a.type === "move" ? { ...current, day: before.item.day } : a.type === "priority" ? { ...current, priority: before.item.priority } : { ...current, topic: before.item.topic };
  plan.sort((x, y) => x.day - y.day || x.priority - y.priority);
  return { ok: true, plan, objectives };
}

/** Whether an adjustment still applies when Ben approves it later (the plan may have moved). */
export function stillValid(a: Adjustment, ctx: Pick<JudgeContext, "plan" | "objectives" | "day">): string | null {
  return validate(a, ctx);
}
