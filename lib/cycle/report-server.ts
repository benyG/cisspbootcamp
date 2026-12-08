import Anthropic from "@anthropic-ai/sdk";
import type { Prisma } from "@prisma/client";

import { aiBudgetGate, recordAiUsage } from "@/lib/ai-usage-server";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { reportIntegrationError } from "@/lib/integration-alerts-server";
import { MARKETING_MODEL } from "@/lib/marketing/ai";
import { sendEmail } from "@/lib/messaging/email";

import { listAdjustments } from "./adjust-server";
import { loadMemory, saveMemory } from "./memory-server";
import { type CycleReport, REPORT_JSON_SCHEMA, finalResults, memoryForPrompt, mergeMemory, planOutcome, reportEmail, reportOutputSchema } from "./report";
import { METRICS, PLAN_KINDS, PLAN_STATUS_LABEL, cycleDay, cycleWeekKey } from "./rules";
import { getCycle, loadStrategy } from "./server";

/**
 * The end of the loop (Ben, 08/12, lot 4e), server side. When a week ends
 * (Sunday from REPORT_HOUR_UTC, or any later tick), Claude writes its
 * report from what the code measured, and rewrites the system's memory;
 * the cycle closes and Ben gets the report by e-mail. The next cycle and
 * the daily reviews read that memory.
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
    const r = reportOutputSchema.safeParse(JSON.parse(text));
    if (!r.success) return { ok: false, error: "Réponse illisible. Relancez le bilan." };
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
  return { ok: true, weekKey, emailed };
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
  const r = await closeCycle(due.weekKey, now);
  if (!r.ok) { console.error("[cycle-report]", r.error); return null; }
  return due.weekKey;
}
