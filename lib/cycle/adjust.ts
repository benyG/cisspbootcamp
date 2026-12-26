import { type CycleOutput, type PlanItem, type PlanKind, isOpen } from "./rules";

/** What an adjustment is checked against. `day`: today, 0 = Monday. */
type PlanState = { plan: readonly PlanItem[]; objectives: CycleOutput["objectives"]; day: number };

/**
 * An adjustment of the week's plan (lot 4d): how it reads, applies and is
 * undone. None is written since 26/12/2026 (adjust-server.ts); Ben still
 * decides on, or undoes, those of before. Pure. Tested.
 */

/** The kinds of action the system may add to the plan on its own (it can write them; nothing is sent or spent). */
export const AGENT_ADD_KINDS: readonly PlanKind[] = ["post", "animation", "review"];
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
export type NewItem = Omit<PlanItem, "id" | "status" | "postIds" | "note">;
export type Adjustment =
  | { type: "add"; item: NewItem; why: string }
  | { type: "move"; itemId: string; day: number; why: string }
  | { type: "priority"; itemId: string; priority: number; why: string }
  | { type: "topic"; itemId: string; topic: string; why: string }
  | { type: "drop"; itemId: string; why: string }
  | { type: "target"; objectiveKey: string; target: number; why: string };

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

/** Why an adjustment cannot apply at all, or null. */
function validate(a: Adjustment, ctx: PlanState): string | null {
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
export function stillValid(a: Adjustment, ctx: PlanState): string | null {
  return validate(a, ctx);
}
