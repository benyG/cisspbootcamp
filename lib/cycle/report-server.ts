import Anthropic from "@anthropic-ai/sdk";
import type { Prisma } from "@prisma/client";

import { aiBudgetGate, recordAiUsage } from "@/lib/ai-usage-server";
import { autoAttemptAllowed, clearAutoFailures, recordAutoFailure } from "@/lib/auto-attempts";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { reportIntegrationError } from "@/lib/integration-alerts-server";
import { MARKETING_MODEL } from "@/lib/marketing/ai";
import { sendEmail } from "@/lib/messaging/email";

import { postResults } from "@/lib/marketing/data";

import type { Adjustment } from "./adjust";
import { listAdjustments } from "./adjust-server";
import { type AutoMedia, gapChange, testArms } from "./media";
import type { AutoReview } from "./publish";
import { loadMemory, saveMemory } from "./memory-server";
import { type CycleReport, REPORT_JSON_SCHEMA, finalResults, memoryForPrompt, mergeMemory, planOutcome, fitReportOutput, reportEmail, reportOutputSchema } from "./report";
import { METRICS, PLAN_KINDS, PLAN_STATUS_LABEL, type PlanItem, countOf, cycleDay, cycleWeekKey, latest, schemaIssues } from "./rules";
import { getCycle, loadStrategy } from "./server";

/**
 * The end of the loop (Ben, 08/12, lot 4e), server side. When a week ends
 * (Sunday from REPORT_HOUR_UTC, or any later tick), Claude writes its
 * report from what the code measured, and rewrites the system's memory;
 * the cycle closes. Ben reads the report in Monday's report, with the new
 * cycle (audit, 10/12: one e-mail a week); the next cycle and the daily
 * reviews read that memory.
 */

/** On Sunday, the week's report is written from this hour (UTC). */
export const REPORT_HOUR_UTC = 18;

const SYSTEM = `Tu es le stratège d'une petite entreprise de formation francophone en ligne (bootcamps CISSP et CC de Ben, et le Bâtisseur IA d'ExamBoot). La semaine est finie : tu écris son bilan pour Ben et tu mets à jour la mémoire du système d'agents.

Le bilan :
- verdict : la semaine en une ou deux phrases, à partir des résultats mesurés.
- objectives : pour chaque objectif (sa clé), un commentaire d'une phrase : pourquoi atteint ou manqué, d'après les faits fournis.
- worked / didNot : ce qui a marché, ce qui n'a pas marché (actions, contenus, canaux, ajustements), chaque point appuyé sur un chiffre ou un fait fourni.
- next : au plus 5 recommandations pour la semaine prochaine, dans l'ordre.
- forBen : ce que seul Ben peut décider (prix, dépense, temps, arbitrage), s'il y a lieu.

La mémoire : une liste courte de leçons durables, utiles pour écrire les prochains cycles (ce qui ramène des prospects, ce qui convertit, ce qui ne marche pas, les contraintes découvertes).
- Pour chaque leçon existante : « keep » si elle tient, « update » si les faits de la semaine la précisent ou la nuancent (nouveau texte, preuve, confiance), « drop » si elle est contredite ou n'a plus d'objet. Une leçon épinglée par Ben reste : « keep ».
- « add » (id "") pour une leçon nouvelle, seulement si les faits la soutiennent ; une semaine seule donne au plus une confiance « low » ou « medium ».
- Une leçon tient en une phrase, avec sa preuve (les chiffres). Pas de généralité ni de conseil de marketing générique.

Règles : aucun chiffre inventé, tout vient des données fournies ; français clair, phrases courtes ; le Bâtisseur IA ne nomme jamais Ben.`;

export type CloseResult = { ok: true; weekKey: string; emailed: boolean } | { ok: false; error: string };

/** Writes the week's report and updates the memory; closes the cycle; e-mails Ben. Rewrites it if `force`. */
export async function closeCycle(weekKey: string, now = new Date(), opts: { force?: boolean; email?: boolean } = {}): Promise<CloseResult> {
  const cycle = await getCycle(weekKey);
  if (!cycle) return { ok: false, error: "Pas de cycle pour cette semaine." };
  if (cycle.status === "closed" && !opts.force) return { ok: false, error: "Le bilan de cette semaine est déjà écrit." };
  if (!process.env.ANTHROPIC_API_KEY) return { ok: false, error: "La clé ANTHROPIC_API_KEY n'est pas configurée : le bilan s'écrit avec Claude." };
  const gate = await aiBudgetGate("cycle", now);
  if (!gate.ok) return { ok: false, error: gate.error };

  const [frame, memory, adjustments, row] = await Promise.all([loadStrategy(), loadMemory(), listAdjustments(weekKey, cycle), prisma.weeklyCycle.findUnique({ where: { weekKey }, select: { reviews: true } })]);
  const results = finalResults(cycle.output.objectives, cycle.measurements);
  const outcome = planOutcome(cycle.plan);
  const reviews = (row?.reviews as Record<string, { diagnosis: string }> | null) ?? {};
  const days = Object.keys(cycle.measurements).sort();
  const [test, effects] = await Promise.all([weekTest(cycle.plan, now), adjustmentEffects(weekKey, cycle)]);
  const prompt = [
    `Bilan de la semaine du lundi ${weekKey}.`,
    "",
    `CADRE de Ben (JSON) :\n${JSON.stringify({ objectifs: frame.goals, contraintes: frame.constraints, priorites: frame.priorities }, null, 1)}`,
    "",
    `CE QUE LE CYCLE VISAIT : ${cycle.output.summary}\nStratégie : ${cycle.output.strategy.diagnosis}\nMessage clé : ${cycle.output.communication.keyMessage}`,
    "",
    `RÉSULTATS MESURÉS (JSON) :\n${JSON.stringify(results.map((r) => ({ cle: r.key, objectif: r.title, indicateur: METRICS[r.metric], cible: r.target, mesure: r.actual, atteint: r.reached })), null, 1)}`,
    `Évolution jour par jour (JSON) :\n${JSON.stringify(Object.fromEntries(days.map((d) => [d, cycle.measurements[d]])), null, 1)}`,
    "",
    `PLAN et état final (JSON) :\n${JSON.stringify(cycle.plan.map((p) => ({ id: p.id, jour: p.day, action: p.title, type: PLAN_KINDS[p.kind], canal: p.channel, public: p.audience, autonomie: p.autonomy, etat: PLAN_STATUS_LABEL[p.status], posts: p.postIds?.length ?? 0, note: p.note ?? null })), null, 1)}`,
    "",
    `POINTS DU JOUR : ${Object.keys(reviews).length ? Object.entries(reviews).sort().map(([d, r]) => `${d} : ${r.diagnosis}`).join(" | ") : "aucun"}`,
    `AJUSTEMENTS (JSON) :\n${JSON.stringify(adjustments.map((a) => ({ jour: a.day, ajustement: a.text, pourquoi: a.why, etat: a.status })), null, 1)}`,
    "",
    test.length ? `TEST DE LA SEMAINE entre visuels (photo, vidéo animée) sur les posts publiés par le système (JSON) :\n${JSON.stringify(test, null, 1)}\nDis ce qu'il montre, avec prudence si les nombres sont petits, et tiens-en compte dans la mémoire.` : "TEST DE LA SEMAINE : aucun.",
    effects.length ? `EFFET DES AJUSTEMENTS (écart à la courbe de l'objectif servi, entre le jour de l'ajustement et la fin ; positif = rattrapage) (JSON) :\n${JSON.stringify(effects, null, 1)}\nNe confonds pas coïncidence et cause : un ajustement suivi d'un rattrapage n'en est pas forcément la raison.` : "EFFET DES AJUSTEMENTS : aucun ajustement appliqué.",
    "",
    memoryForPrompt(memory),
    "",
    "Écris le bilan et la mémoire mise à jour.",
  ].join("\n");

  let parsed: ReturnType<typeof reportOutputSchema.parse>;
  try {
    const client = new Anthropic();
    const response = await client.beta.messages.create({
      model: MARKETING_MODEL,
      max_tokens: 12000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
      output_config: { effort: "high", format: { type: "json_schema", schema: REPORT_JSON_SCHEMA as unknown as Record<string, unknown> } },
      messages: [{ role: "user", content: prompt }],
    });
    await recordAiUsage("cycle", response, now);
    if (response.stop_reason === "refusal") return { ok: false, error: "Le modèle a refusé d'écrire le bilan." };
    if (response.stop_reason === "max_tokens") return { ok: false, error: "Réponse coupée. Relancez le bilan." };
    const text = response.content.filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text").map((b) => b.text).join("");
    const r = reportOutputSchema.safeParse(fitReportOutput(JSON.parse(text)));
    if (!r.success) {
      console.error("[cycle-report] schema", schemaIssues(r.error));
      return { ok: false, error: "Réponse illisible. Relancez le bilan." };
    }
    parsed = r.data;
  } catch (error) {
    await reportIntegrationError("anthropic", error);
    if (error instanceof Anthropic.APIError) {
      console.error(`[cycle-report] Claude API ${error.status}: ${error.message}`);
      return { ok: false, error: `Le service d'IA a répondu ${error.status}. Réessayez dans un instant.` };
    }
    console.error("[cycle-report]", error);
    return { ok: false, error: "Le bilan a échoué. Réessayez." };
  }

  const nextMemory = mergeMemory(memory, parsed.memory, weekKey);
  const before = new Map(memory.map((l) => [l.id, l]));
  const after = new Set(nextMemory.map((l) => l.id));
  const memoryChanges = {
    added: nextMemory.filter((l) => !before.has(l.id)).length,
    updated: nextMemory.filter((l) => before.has(l.id) && before.get(l.id)!.text !== l.text).length,
    dropped: memory.filter((l) => !after.has(l.id)).length,
  };
  const count = (s: string) => adjustments.filter((a) => a.status === s).length;
  const report: CycleReport = {
    verdict: parsed.verdict,
    objectives: parsed.objectives,
    worked: parsed.worked,
    didNot: parsed.didNot,
    next: parsed.next,
    forBen: parsed.forBen,
    results,
    plan: outcome,
    adjustments: { applied: count("applied"), proposed: count("proposed"), refused: count("refused"), reverted: count("reverted") },
    memoryChanges,
    ...(test.length ? { test } : {}),
    ...(effects.length ? { effects } : {}),
    writtenAt: now.toISOString(),
  };
  await prisma.weeklyCycle.update({ where: { weekKey }, data: { status: "closed", report: report as unknown as Prisma.InputJsonValue } });
  await saveMemory(nextMemory);
  await prisma.actionLog.create({ data: { type: "cycle_closed", payload: { weekKey, reached: results.filter((r) => r.reached).length, objectives: results.length, ...memoryChanges } } });

  let emailed = false;
  if (opts.email !== false) {
    const mail = reportEmail(weekKey, report, env.NEXT_PUBLIC_APP_URL);
    emailed = (await sendEmail({ to: env.ADMIN_EMAIL, ...mail })).sent;
  }
  await clearAutoFailures("cycle_report", cycleWeekKey(now));
  return { ok: true, weekKey, emailed };
}

/** The week's test between visuals (lot 5b): the plan's posts the system published as a test. */
async function weekTest(plan: readonly PlanItem[], now: Date) {
  const ids = new Set(plan.flatMap((p) => p.postIds ?? []));
  if (!ids.size) return [];
  const tested = await prisma.marketingPost.findMany({ where: { id: { in: [...ids] } }, select: { id: true, autoReview: true } });
  const arms = new Map(tested.flatMap((p) => { const r = p.autoReview as AutoReview | null; return r?.test && r.media ? [[p.id, r.media] as const] : []; }));
  if (!arms.size) return [];
  const audiences = [...new Set(plan.filter((p) => p.postIds?.some((id) => arms.has(id))).map((p) => p.audience))];
  const results = (await Promise.all(audiences.map((a) => postResults(a, now)))).flat().filter((r) => r.id !== undefined && arms.has(r.id));
  return testArms(results.map((r) => ({ media: arms.get(r.id!)! as AutoMedia, published: r.published, visitors: r.visitors, leads: r.leads })));
}

/** How the objectives moved after each applied adjustment (lot 5b), from the day-by-day counts. */
async function adjustmentEffects(weekKey: string, cycle: NonNullable<Awaited<ReturnType<typeof getCycle>>>) {
  const rows = await prisma.cycleAdjustment.findMany({ where: { weekKey, status: "applied" }, orderBy: { id: "asc" } });
  const days = Object.keys(cycle.measurements).sort();
  if (!rows.length || !days.length) return [];
  const end = latest(cycle.measurements);
  const endDay = Math.min(6, Math.round((new Date(`${days.at(-1)}T12:00:00Z`).getTime() - new Date(`${weekKey}T12:00:00Z`).getTime()) / 86_400_000));
  const out: Array<{ adjustment: string; objective: string; change: number }> = [];
  const listed = await listAdjustments(weekKey, cycle);
  for (const row of rows) {
    const a = row.change as unknown as Adjustment;
    const keys = a.type === "target" ? [a.objectiveKey] : a.type === "add" ? a.item.objectiveKeys : cycle.plan.find((p) => p.id === a.itemId)?.objectiveKeys ?? [];
    const thenDay = days.filter((d) => d <= row.day).at(-1);
    if (!thenDay) continue;
    const dayThen = Math.round((new Date(`${thenDay}T12:00:00Z`).getTime() - new Date(`${weekKey}T12:00:00Z`).getTime()) / 86_400_000);
    for (const key of keys) {
      const o = cycle.output.objectives.find((x) => x.key === key);
      if (!o) continue;
      out.push({ adjustment: listed.find((l) => l.id === row.id)?.text ?? a.type, objective: o.title, change: gapChange(o.target, countOf(cycle.measurements[thenDay] ?? {}, o), dayThen, countOf(end, o), endDay) });
    }
  }
  return out.slice(0, 20);
}

/**
 * From the cron: closes the oldest cycle whose week is over and still
 * open, or this week's on Sunday from REPORT_HOUR_UTC. One per tick: a
 * report is a long Claude call.
 */
export async function closeDueCycle(now = new Date()): Promise<string | null> {
  const thisWeek = cycleWeekKey(now);
  const sundayEvening = cycleDay(now) === 6 && now.getUTCHours() >= REPORT_HOUR_UTC;
  const due = await prisma.weeklyCycle.findFirst({
    where: { status: "active", weekKey: sundayEvening ? { lte: thisWeek } : { lt: thisWeek } },
    orderBy: { weekKey: "asc" },
    select: { weekKey: true },
  });
  if (!due) return null;
  // A ceiling on paid automatic retries (lib/auto-attempts.ts), counted per calendar week: Ben can still close it by hand.
  if (!(await autoAttemptAllowed("cycle_report", thisWeek))) return null;
  // The report goes out in Monday's report (audit, 10/12): one e-mail a week, not two.
  const r = await closeCycle(due.weekKey, now, { email: false });
  if (!r.ok) { console.error("[cycle-report]", r.error); await recordAutoFailure("cycle_report", thisWeek, now); return null; }
  return due.weekKey;
}
