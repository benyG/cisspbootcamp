import Anthropic from "@anthropic-ai/sdk";
import type { Prisma } from "@prisma/client";

import { aiBudgetGate, recordAiUsage } from "@/lib/ai-usage-server";
import { autoAttemptAllowed, clearAutoFailures, pausedMessage, recordAutoFailure } from "@/lib/auto-attempts";
import { prisma } from "@/lib/db";
import { reportIntegrationError } from "@/lib/integration-alerts-server";
import { MARKETING_MODEL } from "@/lib/marketing/ai";

import {
  ADJUSTMENT_TYPES,
  ADJUST_KEY,
  type AdjustSettings,
  type Adjustment,
  type Before,
  REVIEW_JSON_SCHEMA,
  adjustSettingsSchema,
  applyAdjustment,
  describeAdjustment,
  judgeAdjustment,
  resolveAdjustSettings,
  revertAdjustment,
  fitReviewOutput,
  reviewOutputSchema,
  reviewReasons,
  stillValid,
  toAdjustments,
} from "./adjust";
import { loadMemory } from "./memory-server";
import { memoryForPrompt } from "./report";
import { METRICS, PLAN_KINDS, PLAN_STATUS_LABEL, type PlanItem, cycleDay, cycleWeekKey, schemaIssues } from "./rules";
import { type CycleView, cycleProgress, draftCycleContent, getCycle, loadStrategy } from "./server";

/**
 * The closed loop (Ben, 08/12, lot 4d), server side. Each morning from
 * Tuesday, when the figures drift, Claude (strategic analysis) reviews the
 * plan and proposes adjustments; the perimeter (lib/cycle/adjust.ts)
 * sends each one to « applied », « proposed » (Ben decides) or
 * « rejected ». Every applied adjustment is stored with what it changed,
 * so Ben can undo it in one click. New posts are written by ChatGPT
 * (draftCycleContent), never by Claude.
 */

export async function loadAdjustSettings(): Promise<AdjustSettings> {
  const row = await prisma.siteSetting.findUnique({ where: { key: ADJUST_KEY } }).catch(() => null);
  return resolveAdjustSettings(row?.value);
}

export async function saveAdjustSettings(value: unknown): Promise<AdjustSettings> {
  const parsed = adjustSettingsSchema.parse(value);
  await prisma.siteSetting.upsert({ where: { key: ADJUST_KEY }, create: { key: ADJUST_KEY, value: parsed }, update: { value: parsed } });
  return parsed;
}

export type Review = { diagnosis: string; reasons: string[]; applied: number; proposed: number; rejected: number; at: string };
export type Reviews = Record<string, Review>;

export type AdjustmentView = { id: number; day: string; type: keyof typeof ADJUSTMENT_TYPES; text: string; why: string; status: string; reason: string; decidedBy: string | null; createdAt: Date };

/** The week's adjustments, newest first, in Ben's words. */
export async function listAdjustments(weekKey: string, cycle?: CycleView | null): Promise<AdjustmentView[]> {
  const c = cycle ?? (await getCycle(weekKey));
  const rows = await prisma.cycleAdjustment.findMany({ where: { weekKey }, orderBy: { id: "desc" }, take: 60 });
  return rows.map((r) => {
    const a = r.change as unknown as Adjustment;
    return { id: r.id, day: r.day, type: a.type, text: describeAdjustment(a, c?.plan ?? [], c?.output.objectives ?? []), why: a.why, status: r.status, reason: r.reason, decidedBy: r.decidedBy, createdAt: r.createdAt };
  });
}

/** Adjustments waiting for Ben this week, for his action queue. */
export async function adjustmentsWaiting(now = new Date()): Promise<AdjustmentView[]> {
  const weekKey = cycleWeekKey(now);
  return (await listAdjustments(weekKey)).filter((a) => a.status === "proposed");
}

const SYSTEM = `Tu es le stratège d'une petite entreprise de formation francophone en ligne (bootcamps CISSP et CC de Ben, et le Bâtisseur IA d'ExamBoot). Ce matin, tu fais le point sur le cycle de la semaine, que tu as écrit lundi : objectifs mesurés, plan d'action et état de chaque action. Ton rôle : corriger la trajectoire, pas réécrire la semaine.

Ajustements possibles (8 au plus, souvent 0 à 3 suffisent) :
- add : ajouter une action (title, day, kind, audience, channel, objectiveKeys, details, topic pour un post ou une vidéo). Le système peut ajouter seul un post, une vidéo animée ou un point de mesure ; toute autre action ira à Ben.
- move : déplacer une action ouverte (itemId, day ≥ aujourd'hui).
- priority : changer la priorité d'une action ouverte (itemId, priority 1 à 3).
- topic : changer le sujet d'un post ou d'une vidéo pas encore écrit (itemId, topic).
- drop : abandonner une action ouverte qui ne sert plus (itemId).
- target : changer la cible d'un objectif (objectiveKey, target) ; c'est toujours Ben qui décide.
Pour chaque ajustement, « why » donne la raison en une phrase, tirée des chiffres. Les champs sans objet : "" pour un texte, -1 pour un nombre, [] pour une liste ; kind, audience et channel reprennent alors ceux de l'action visée ou "review", "cert", "none".

Règles :
- Pars des écarts mesurés : un objectif en retard, une action en échec ou en retard. Si tout va bien, ne propose rien.
- Ne refais pas un ajustement déjà fait ou refusé cette semaine (liste fournie), et ne défais pas une décision de Ben.
- Tiens compte du temps de Ben et de son cadre ; rien qui touche aux prix, aux promotions ou à la dépense, sauf à le proposer à Ben.
- Aucun chiffre inventé ; jamais de message non sollicité ni de fausse urgence. Le Bâtisseur IA ne nomme jamais Ben.
- Le diagnostic : 2 ou 3 phrases, en français clair.`;

export type ReviewResult = { ok: true; skipped?: string; applied: number; proposed: number; rejected: number; drafted: number } | { ok: false; error: string };

/**
 * The morning review of this week's plan. Without a reason (nothing
 * behind, failed or late), it records so and does not call Claude, unless
 * Ben asked for it (`force`). Applies what the perimeter allows, stores
 * every adjustment, then has ChatGPT write the posts it added.
 */
export async function reviewCycle(now = new Date(), opts: { force?: boolean } = {}): Promise<ReviewResult> {
  const weekKey = cycleWeekKey(now);
  const today = now.toISOString().slice(0, 10);
  const [cycle, settings] = await Promise.all([getCycle(weekKey), loadAdjustSettings()]);
  if (!cycle) return { ok: false, error: "Pas de cycle cette semaine." };
  if (settings.mode === "off" && !opts.force) return { ok: true, skipped: "Ajustements arrêtés.", applied: 0, proposed: 0, rejected: 0, drafted: 0 };
  const row = await prisma.weeklyCycle.findUnique({ where: { weekKey }, select: { reviews: true } });
  const reviews = ((row?.reviews as unknown as Reviews) ?? {}) as Reviews;
  if (reviews[today] && !opts.force) return { ok: true, skipped: "Déjà fait aujourd’hui.", applied: 0, proposed: 0, rejected: 0, drafted: 0 };

  const day = cycleDay(now);
  const progress = cycleProgress(cycle, now);
  const reasons = reviewReasons(progress, cycle.plan, day);
  const save = async (review: Review) => {
    await prisma.weeklyCycle.update({ where: { weekKey }, data: { reviews: { ...reviews, [today]: review } as unknown as Prisma.InputJsonValue } });
  };
  if (!reasons.length && !opts.force) {
    await save({ diagnosis: "Rien à ajuster : les objectifs suivent leur courbe et le plan avance.", reasons: [], applied: 0, proposed: 0, rejected: 0, at: now.toISOString() });
    return { ok: true, skipped: "Rien à ajuster.", applied: 0, proposed: 0, rejected: 0, drafted: 0 };
  }
  if (!process.env.ANTHROPIC_API_KEY) return { ok: false, error: "La clé ANTHROPIC_API_KEY n'est pas configurée : l'analyse se fait avec Claude." };
  const gate = await aiBudgetGate("cycle", now);
  if (!gate.ok) return { ok: false, error: gate.error };

  const [frame, past, memory] = await Promise.all([loadStrategy(), listAdjustments(weekKey, cycle), loadMemory()]);
  const prompt = [
    `Semaine du lundi ${weekKey}. Aujourd'hui : ${today} (jour ${day} ; 0 = lundi).`,
    `Ce qui déclenche ce point : ${reasons.length ? reasons.join(" ; ") : "Ben a demandé un point."}`,
    `Types d'action (kind) : ${Object.entries(PLAN_KINDS).map(([k, v]) => `${k} = ${v}`).join(" ; ")}.`,
    "",
    `CADRE de Ben (JSON) :\n${JSON.stringify({ objectifs: frame.goals, contraintes: frame.constraints, priorites: frame.priorities, heuresParSemaine: frame.hoursPerWeek }, null, 1)}`,
    "",
    `OBJECTIFS de la semaine, mesurés (JSON) :\n${JSON.stringify(progress.map((o) => ({ cle: o.key, objectif: o.title, indicateur: METRICS[o.metric], cible: o.target, mesure: o.actual, attenduACeJour: o.expected, etat: o.state })), null, 1)}`,
    "",
    `STRATÉGIE : ${cycle.output.strategy.diagnosis}\nMessage clé : ${cycle.output.communication.keyMessage}`,
    "",
    `PLAN (JSON) :\n${JSON.stringify(cycle.plan.map((p) => ({ id: p.id, jour: p.day, action: p.title, kind: p.kind, public: p.audience, canal: p.channel, objectifs: p.objectiveKeys, autonomie: p.autonomy, priorite: p.priority, sujet: p.topic, etat: PLAN_STATUS_LABEL[p.status], note: p.note ?? null })), null, 1)}`,
    "",
    memoryForPrompt(memory),
    "",
    past.length ? `AJUSTEMENTS DÉJÀ FAITS cette semaine (JSON) :\n${JSON.stringify(past.map((a) => ({ jour: a.day, ajustement: a.text, etat: a.status })), null, 1)}` : "AJUSTEMENTS DÉJÀ FAITS cette semaine : aucun.",
    "",
    "Fais le point et propose les ajustements utiles.",
  ].join("\n");

  // A ceiling on paid automatic retries (lib/auto-attempts.ts): Ben's « Faire le point » is never capped.
  if (!opts.force && !(await autoAttemptAllowed("cycle_review", weekKey))) return { ok: false, error: pausedMessage("cycle_review") };
  const failed = async (error: string): Promise<ReviewResult> => {
    if (!opts.force) await recordAutoFailure("cycle_review", weekKey, now);
    return { ok: false, error };
  };
  let diagnosis: string;
  let adjustments: Adjustment[];
  try {
    const client = new Anthropic();
    const response = await client.beta.messages.create({
      model: MARKETING_MODEL,
      max_tokens: 8000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
      output_config: { effort: "medium", format: { type: "json_schema", schema: REVIEW_JSON_SCHEMA as unknown as Record<string, unknown> } },
      messages: [{ role: "user", content: prompt }],
    });
    await recordAiUsage("cycle", response, now);
    if (response.stop_reason === "refusal") return failed("Le modèle a refusé de faire le point.");
    if (response.stop_reason === "max_tokens") return failed("Réponse coupée. Relancez le point.");
    const text = response.content.filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text").map((b) => b.text).join("");
    const parsed = reviewOutputSchema.safeParse(fitReviewOutput(JSON.parse(text)));
    if (!parsed.success) {
      console.error("[cycle-adjust] schema", schemaIssues(parsed.error));
      return failed("Réponse illisible. Relancez le point.");
    }
    diagnosis = parsed.data.diagnosis;
    adjustments = toAdjustments(parsed.data.adjustments);
  } catch (error) {
    await reportIntegrationError("anthropic", error);
    if (error instanceof Anthropic.APIError) {
      console.error(`[cycle-adjust] Claude API ${error.status}: ${error.message}`);
      return failed(`Le service d'IA a répondu ${error.status}. Réessayez dans un instant.`);
    }
    console.error("[cycle-adjust]", error);
    return failed("Le point du jour a échoué. Réessayez.");
  }
  await clearAutoFailures("cycle_review", weekKey);

  // Judge and apply one by one: each applied adjustment changes the plan the next is judged on.
  let plan: PlanItem[] = cycle.plan;
  let objectives = cycle.output.objectives;
  const start = new Date(`${today}T00:00:00Z`);
  let appliedToday = await prisma.cycleAdjustment.count({ where: { weekKey, status: "applied", decidedBy: "agent", createdAt: { gte: start } } });
  let addedThisWeek = await prisma.cycleAdjustment.count({ where: { weekKey, type: "add", status: { in: ["applied"] }, decidedBy: "agent" } });
  const counts = { applied: 0, proposed: 0, rejected: 0 };
  const added: string[] = [];
  for (const a of adjustments) {
    const { decision, reason } = judgeAdjustment(a, { plan, objectives, day, settings, cycleMode: cycle.mode === "on" ? "on" : "trial", appliedToday, addedThisWeek });
    let before: Before | null = null;
    let itemId: string | null = null;
    if (decision === "apply") {
      const r = applyAdjustment(a, { plan, objectives }, "agent");
      plan = r.plan;
      objectives = r.objectives;
      before = r.before;
      itemId = r.itemId ?? null;
      appliedToday++;
      if (a.type === "add") { addedThisWeek++; if (itemId && (a.item.kind === "post")) added.push(itemId); }
    }
    const status = decision === "apply" ? "applied" : decision === "propose" ? "proposed" : "rejected";
    counts[status]++;
    await prisma.cycleAdjustment.create({
      data: { weekKey, day: today, type: a.type, change: a as unknown as Prisma.InputJsonValue, ...(before ? { before: before as unknown as Prisma.InputJsonValue } : {}), itemId, status, reason: reason.slice(0, 300), ...(decision === "apply" ? { decidedBy: "agent", decidedAt: now } : {}) },
    });
  }
  await prisma.weeklyCycle.update({
    where: { weekKey },
    data: {
      plan: plan as unknown as Prisma.InputJsonValue,
      output: { ...cycle.output, objectives } as unknown as Prisma.InputJsonValue,
      reviews: { ...reviews, [today]: { diagnosis, reasons, ...counts, at: now.toISOString() } } as unknown as Prisma.InputJsonValue,
    },
  });
  await prisma.actionLog.create({ data: { type: "cycle_adjusted", payload: { weekKey, day: today, reasons: reasons.length, ...counts } } });

  // The posts the system just added are written now, by ChatGPT (only in « on » mode: that is where they could be applied).
  const drafted = added.length ? (await draftCycleContent(weekKey, now, added)).drafted : 0;
  return { ok: true, ...counts, drafted };
}

/** Ben's answer to a proposed adjustment: apply it (if it still applies) or refuse it. */
export async function decideAdjustment(id: number, approve: boolean, now = new Date()): Promise<{ ok: true } | { ok: false; error: string }> {
  const row = await prisma.cycleAdjustment.findUnique({ where: { id } });
  if (!row || row.status !== "proposed") return { ok: false, error: "Cet ajustement n’attend plus de décision." };
  if (!approve) {
    await prisma.cycleAdjustment.update({ where: { id }, data: { status: "refused", decidedBy: "ben", decidedAt: now } });
    await prisma.actionLog.create({ data: { type: "cycle_adjustment_decided", payload: { id, weekKey: row.weekKey, approved: false } } });
    return { ok: true };
  }
  const cycle = await getCycle(row.weekKey);
  if (!cycle) return { ok: false, error: "Le cycle de cette semaine n’existe plus." };
  const a = row.change as unknown as Adjustment;
  const day = row.weekKey === cycleWeekKey(now) ? cycleDay(now) : 7;
  const invalid = stillValid(a, { plan: cycle.plan, objectives: cycle.output.objectives, day });
  if (invalid) return { ok: false, error: `Ne s’applique plus : ${invalid}` };
  const r = applyAdjustment(a, { plan: cycle.plan, objectives: cycle.output.objectives }, "ben");
  await prisma.weeklyCycle.update({ where: { weekKey: row.weekKey }, data: { plan: r.plan as unknown as Prisma.InputJsonValue, output: { ...cycle.output, objectives: r.objectives } as unknown as Prisma.InputJsonValue } });
  await prisma.cycleAdjustment.update({ where: { id }, data: { status: "applied", before: r.before as unknown as Prisma.InputJsonValue, itemId: r.itemId ?? null, decidedBy: "ben", decidedAt: now } });
  await prisma.actionLog.create({ data: { type: "cycle_adjustment_decided", payload: { id, weekKey: row.weekKey, approved: true } } });
  return { ok: true };
}

/** Undoes an applied adjustment (Ben), if what it changed has not moved since. */
export async function undoAdjustment(id: number, now = new Date()): Promise<{ ok: true } | { ok: false; error: string }> {
  const row = await prisma.cycleAdjustment.findUnique({ where: { id } });
  if (!row || row.status !== "applied") return { ok: false, error: "Cet ajustement n’est pas appliqué." };
  const cycle = await getCycle(row.weekKey);
  if (!cycle) return { ok: false, error: "Le cycle de cette semaine n’existe plus." };
  const r = revertAdjustment(row.change as unknown as Adjustment, (row.before as unknown as Before) ?? {}, row.itemId, { plan: cycle.plan, objectives: cycle.output.objectives });
  if (!r.ok) return r;
  await prisma.weeklyCycle.update({ where: { weekKey: row.weekKey }, data: { plan: r.plan as unknown as Prisma.InputJsonValue, output: { ...cycle.output, objectives: r.objectives } as unknown as Prisma.InputJsonValue } });
  await prisma.cycleAdjustment.update({ where: { id }, data: { status: "reverted", decidedBy: "ben", decidedAt: now } });
  await prisma.actionLog.create({ data: { type: "cycle_adjustment_reverted", payload: { id, weekKey: row.weekKey } } });
  return { ok: true };
}

/** The daily reviews of a cycle, newest first. */
export async function cycleReviews(weekKey: string): Promise<Array<Review & { day: string }>> {
  const row = await prisma.weeklyCycle.findUnique({ where: { weekKey }, select: { reviews: true } });
  const reviews = (row?.reviews as unknown as Reviews) ?? {};
  return Object.entries(reviews).sort(([a], [b]) => b.localeCompare(a)).map(([day, r]) => ({ day, ...r }));
}
