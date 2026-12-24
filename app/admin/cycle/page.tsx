import Link from "next/link";

import { SubmitButton } from "@/components/admin/SubmitButton";
import { PilotageHeader } from "@/components/admin/PilotageHeader";
import { SeeAlso } from "@/components/admin/SeeAlso";
import { loadAdBudget } from "@/lib/ads-server";
import { automationState } from "@/lib/guardrails";
import { loadGuardrails } from "@/lib/guardrails-server";
import { ADJUSTMENT_TYPES, ADJUST_MODE_LABEL } from "@/lib/cycle/adjust";
import { cycleReviews, listAdjustments, loadAdjustSettings } from "@/lib/cycle/adjust-server";
import { loadMemory } from "@/lib/cycle/memory-server";
import { PUBLISH_MODE_LABEL } from "@/lib/cycle/publish";
import { autoPublished, loadPublishSettings } from "@/lib/cycle/publish-server";
import { linkedinStatus } from "@/lib/linkedin";
import { CONFIDENCE_LABEL } from "@/lib/cycle/report";
import { CYCLE_MODE_LABEL, METRICS, PLAN_KINDS, PLAN_STATUS_LABEL, PROGRESS_LABEL, type PlanStatus, type ProgressState, cycleWeekKey, isOpen } from "@/lib/cycle/rules";
import { cycleProgress, getCycle, listCycles, loadCycleSettings, loadStrategy } from "@/lib/cycle/server";

import { adjustmentAction, closePlanItemAction, lessonAction, publishNowAction, savePublishSettingsAction, writeReportAction, draftContentNowAction, reviewNowAction, saveAdjustSettingsAction, saveFrameAction, writeCycleNowAction } from "./actions";

export const dynamic = "force-dynamic";
// Writing the cycle calls Claude, and drafting its posts calls ChatGPT.
export const maxDuration = 300;

const DAYS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];
const STATE_STYLE: Record<ProgressState, string> = { reached: "bg-accent-soft text-accent-ink", ahead: "bg-accent-soft text-accent-ink", on_track: "bg-sky-50 text-sky-800", behind: "bg-amber-50 text-amber-900" };
const STATUS_STYLE: Record<PlanStatus, string> = { planned: "bg-slate-100 text-slate-700", drafted: "bg-sky-50 text-sky-800", requested: "bg-violet-50 text-violet-800", done: "bg-accent-soft text-accent-ink", waiting_ben: "bg-amber-50 text-amber-900", skipped: "bg-slate-100 text-slate-500", failed: "bg-red-50 text-red-800" };
const h2 = "flex items-center gap-2 text-xs font-extrabold tracking-[.06em] text-muted uppercase";
const field = "w-full rounded-lg border border-line px-3 py-2 text-base";
const button = "inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-2 text-sm font-semibold";
const ADJ_STATUS: Record<string, { label: string; style: string }> = {
  applied: { label: "Appliqué", style: "bg-accent-soft text-accent-ink" },
  proposed: { label: "À vous de décider", style: "bg-amber-50 text-amber-900" },
  rejected: { label: "Écarté", style: "bg-slate-100 text-slate-500" },
  refused: { label: "Refusé par vous", style: "bg-slate-100 text-slate-500" },
  reverted: { label: "Annulé", style: "bg-slate-100 text-slate-500" },
};
const small = "rounded-lg border border-line bg-white px-2.5 py-1 text-xs font-semibold";
const dayFmt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", timeZone: "UTC" });

/**
 * The week's cycle (Ben, 08/12, lot 4): Ben's frame on top, then what the
 * system set for the week (objectives and their progress, strategy,
 * communication, plan day by day). Claude writes it on Monday; the code
 * measures it every hour; ChatGPT drafts the plan's posts.
 */
export default async function CyclePage({ searchParams }: { searchParams: Promise<{ s?: string; ok?: string; erreur?: string }> }) {
  const { s, ok, erreur } = await searchParams;
  const [frame, settings, weeks, guardrails, adjust] = await Promise.all([loadStrategy(), loadCycleSettings(), listCycles(), loadGuardrails(), loadAdjustSettings()]);
  const [memory, publish, linkedin, ads] = await Promise.all([loadMemory(), loadPublishSettings(), linkedinStatus(), loadAdBudget()]);
  const publishing = automationState(guardrails, "autoPublish");
  const thisWeek = cycleWeekKey(new Date());
  const weekKey = s && weeks.some((w) => w.weekKey === s) ? s : weeks[0]?.weekKey ?? thisWeek;
  const cycle = await getCycle(weekKey);
  const progress = cycle ? cycleProgress(cycle) : [];
  const [adjustments, reviews, published] = cycle ? await Promise.all([listAdjustments(weekKey, cycle), cycleReviews(weekKey), autoPublished(weekKey, cycle)]) : [[], [], []];
  const automation = automationState(guardrails, "cycle");
  const titles = new Map(cycle?.output.objectives.map((o) => [o.key, o.title]) ?? []);

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-8">
      <PilotageHeader current="week" />
      <SeeAlso links={[{ href: "/admin/marketing/calendrier", label: "Calendrier de communication" }]} className="mt-3" />
      <p className="mt-1 text-sm text-muted">Chaque lundi, Claude fixe les objectifs de la semaine à partir de votre cadre, choisit la stratégie et écrit le plan ; ChatGPT écrit les contenus du plan ; chaque matin, le pilote automatique exécute les actions du système et rend compte de chacune ; les indicateurs sont mesurés chaque heure. Vous gardez le cadre, les arbitrages et les décisions sensibles.</p>
      {ok && <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">{ok}</p>}
      {erreur && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{erreur}</p>}
      {automation !== "on" && <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">Garde-fous : {automation === "stopped" ? "l’arrêt général est en place" : "le cycle y est éteint"}. Rien ne tourne seul ; vous pouvez toujours écrire le cycle à la main. <Link href="/admin/controle" className="underline">Onglet Aujourd’hui</Link></p>}

      {/* Ben's frame */}
      <details className="mt-5 rounded-xl border border-line bg-white p-4" open={!cycle}>
        <summary className="cursor-pointer font-semibold">Votre cadre stratégique · {CYCLE_MODE_LABEL[settings.mode].split(" :")[0]}</summary>
        <form action={saveFrameAction} className="mt-3 grid gap-3 text-sm">
          <label className="grid gap-1"><span className="font-medium">Objectifs stratégiques</span><textarea name="goals" rows={3} maxLength={2000} defaultValue={frame.goals} className={field} /></label>
          <label className="grid gap-1"><span className="font-medium">Contraintes (ce qui ne se fait jamais, ou toujours)</span><textarea name="constraints" rows={3} maxLength={2000} defaultValue={frame.constraints} className={field} /></label>
          <label className="grid gap-1"><span className="font-medium">Priorités du moment (facultatif)</span><textarea name="priorities" rows={2} maxLength={1000} defaultValue={frame.priorities} className={field} /></label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1"><span className="font-medium">Vos heures disponibles par semaine</span><input name="hoursPerWeek" type="number" min={0} max={80} defaultValue={frame.hoursPerWeek} className={field} /></label>
            <div className="grid gap-1"><span className="font-medium">Budget pub de la semaine</span><p><b>{ads.weeklyUsd} USD</b> <span className="text-xs text-muted">déduit des budgets de campagne de vos cohortes (reste à dépenser ÷ semaines restantes). <Link href="/admin/publicite" className="underline">Pub payante</Link></span></p></div>
          </div>
          {/* The mode is set in the control tower only (audit, 10/12): kept as it is when the frame is saved. */}
          <input type="hidden" name="mode" value={settings.mode} />
          <p className="text-sm">Mode : <b>{CYCLE_MODE_LABEL[settings.mode]}</b>. Il se règle dans l’onglet <Link href="/admin/controle" className="font-semibold underline">Aujourd’hui</Link>.</p>
          <SubmitButton className={`${button} justify-self-start`}>Enregistrer</SubmitButton>
        </form>
      </details>

      <div className="mt-4 flex flex-wrap gap-2">
        <form action={writeCycleNowAction}><SubmitButton className={button}>{cycle && weekKey === thisWeek ? "Réécrire le cycle de cette semaine" : "Écrire le cycle de cette semaine"}</SubmitButton></form>
        {cycle && weekKey === thisWeek && <form action={draftContentNowAction}><SubmitButton className={button}>Produire les posts du plan (ChatGPT)</SubmitButton></form>}
      </div>

      {weeks.length > 1 && (
        <nav className="mt-4 flex flex-wrap gap-1.5 text-sm" aria-label="Semaines">
          {weeks.map((w) => <Link key={w.weekKey} href={`/admin/cycle?s=${w.weekKey}`} aria-current={w.weekKey === weekKey ? "page" : undefined} className={"rounded-full border px-3 py-1 " + (w.weekKey === weekKey ? "border-ink bg-ink text-white" : "border-line bg-white")}>{w.weekKey.split("-").reverse().slice(0, 2).join("/")}</Link>)}
        </nav>
      )}

      {!cycle ? (
        <p className="mt-5 rounded-xl border border-line bg-white p-4 text-sm">Pas encore de cycle cette semaine. {settings.mode === "off" ? "Le cycle est arrêté : choisissez Essai ou Actif dans votre cadre." : "Il s’écrit lundi matin ; vous pouvez aussi l’écrire maintenant."}</p>
      ) : (
        <>
          <section className="mt-5 rounded-xl border border-line bg-white p-4">
            <h2 className={h2}>Semaine du {dayFmt.format(new Date(`${cycle.weekKey}T12:00:00Z`))} · {cycle.mode === "on" ? "Actif" : "Essai"}</h2>
            <p className="mt-2 text-sm">{cycle.output.summary}</p>
          </section>

          <section className="mt-4 rounded-xl border border-line bg-white p-4">
            <h2 className={h2}>Objectifs de la semaine</h2>
            <ul className="mt-2 grid gap-2">
              {progress.map((o) => (
                <li key={o.key} className="rounded-lg border border-line p-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold">{o.title}</span>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATE_STYLE[o.state]}`}>{PROGRESS_LABEL[o.state]}</span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100" role="img" aria-label={`${o.actual} sur ${o.target}`}><div className="h-full rounded-full bg-accent" style={{ width: `${Math.round(o.share * 100)}%` }} /></div>
                  <p className="mt-1.5 text-muted"><b className="text-ink">{o.actual}</b> / {o.target} · {METRICS[o.metric]} · attendu à ce jour : {o.expected.toLocaleString("fr-FR")}</p>
                  <p className="mt-1 text-xs text-muted">{o.why}</p>
                </li>
              ))}
            </ul>
          </section>

          <section className="mt-4 rounded-xl border border-line bg-white p-4 text-sm">
            <h2 className={h2}>Stratégie</h2>
            <p className="mt-2">{cycle.output.strategy.diagnosis}</p>
            <p className="mt-3 font-semibold">Priorités</p>
            <ol className="mt-1 list-decimal pl-5">{cycle.output.strategy.priorities.map((p) => <li key={p}>{p}</li>)}</ol>
            <p className="mt-3"><b>Canaux :</b> {cycle.output.strategy.channels.join(" · ")}</p>
            <p className="mt-1"><b>Contenus :</b> {cycle.output.strategy.contentMix}</p>
            <p className="mt-1"><b>Budget :</b> {cycle.output.strategy.budget}</p>
            {cycle.output.strategy.risks.length > 0 && <p className="mt-1"><b>Risques :</b> {cycle.output.strategy.risks.join(" · ")}</p>}
          </section>

          {(cycle.output.sources?.length || cycle.output.baseline?.length || cycle.output.hypotheses?.length || cycle.output.brands) ? (
            <section className="mt-4 rounded-xl border border-line bg-white p-4 text-sm">
              <h2 className={h2}>Analyse</h2>
              {cycle.output.sources?.length ? <p className="mt-2"><b>Sources :</b> {cycle.output.sources.join(" · ")}</p> : null}
              {cycle.output.baseline?.length ? (
                <>
                  <p className="mt-3 font-semibold">Point de départ</p>
                  <ul className="mt-1 list-disc pl-5">{cycle.output.baseline.map((b) => <li key={`${b.metric}${b.source}`}>{b.metric} : <b>{b.value.toLocaleString("fr-FR")}</b> <span className="text-muted">({b.source})</span></li>)}</ul>
                </>
              ) : null}
              {cycle.output.hypotheses?.length ? (
                <>
                  <p className="mt-3 font-semibold">Hypothèses testées</p>
                  <ul className="mt-1 list-disc pl-5">{cycle.output.hypotheses.map((h) => <li key={h.text}>{h.text} <span className="text-muted">— test : {h.test} · indicateur : {h.metric}</span></li>)}</ul>
                </>
              ) : null}
              {cycle.output.brands ? (
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {(["cert", "ia"] as const).map((b) => (
                    <div key={b} className="rounded-lg border border-line p-2">
                      <p className="font-semibold">{b === "ia" ? "Bâtisseur IA" : "CISSP / CC"}</p>
                      <p className="mt-1">{cycle.output.brands![b].goal}</p>
                      <p className="mt-1 text-muted">{cycle.output.brands![b].audience}</p>
                      <p className="mt-1 italic">{cycle.output.brands![b].message}</p>
                    </div>
                  ))}
                </div>
              ) : null}
            </section>
          ) : null}

          <section className="mt-4 rounded-xl border border-line bg-white p-4 text-sm">
            <h2 className={h2}>Communication</h2>
            <p className="mt-2 font-semibold">{cycle.output.communication.keyMessage}</p>
            <p className="mt-1 text-muted">{cycle.output.communication.themes.join(" · ")}</p>
          </section>

          <section className="mt-4 rounded-xl border border-line bg-white p-4">
            <h2 className={h2}>Plan d’action</h2>
            <div className="mt-2 grid gap-3">
              {DAYS.map((label, day) => {
                const items = cycle.plan.filter((p) => p.day === day);
                if (!items.length) return null;
                return (
                  <div key={label}>
                    <p className="text-sm font-semibold">{label}</p>
                    <ul className="mt-1 grid gap-1.5">
                      {items.map((p) => (
                        <li key={p.id} className="rounded-lg border border-line px-3 py-2 text-sm">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold">{p.title}</span>
                            <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_STYLE[p.status]}`}>{PLAN_STATUS_LABEL[p.status]}</span>
                          </div>
                          <p className="mt-0.5 text-xs text-muted">{PLAN_KINDS[p.kind]} · {p.audience === "ia" ? "Bâtisseur IA" : "CISSP / CC"}{p.channel !== "none" ? ` · ${p.channel}` : ""} · {p.autonomy === "ben" ? "à vous" : "système"}{p.objectiveKeys.length ? ` · sert : ${p.objectiveKeys.map((k) => titles.get(k) ?? k).join(", ")}` : ""}</p>
                          <p className="mt-1">{p.details}</p>
                          {p.topic && <p className="mt-1 text-xs text-muted">Sujet : {p.topic}</p>}
                          {(p.cta || p.kpi || p.costUsd || p.missionId) ? <p className="mt-1 text-xs text-muted">{[p.cta && `Appel à l’action : ${p.cta}`, p.kpi && `Indicateur : ${p.kpi}`, p.costUsd ? `Coût prévu : ${p.costUsd} USD` : "", p.missionId && `Mission EBOS : ${p.missionId}`].filter(Boolean).join(" · ")}</p> : null}
                          {p.postIds?.length ? <p className="mt-1 text-xs"><Link href="/admin/marketing?onglet=publications" className="font-semibold underline">Brouillon{p.postIds.length > 1 ? "s" : ""} dans Marketing (n° {p.postIds.join(", ")})</Link></p> : null}
                          {p.note && <p className="mt-1 text-xs text-amber-900">{p.note}</p>}
                          {weekKey === thisWeek && isOpen(p) && (
                            <div className="mt-2 flex gap-1.5">
                              <form action={closePlanItemAction}><input type="hidden" name="itemId" value={p.id} /><input type="hidden" name="status" value="done" /><SubmitButton className="rounded-lg border border-line bg-white px-2.5 py-1 text-xs font-semibold">Fait</SubmitButton></form>
                              <form action={closePlanItemAction}><input type="hidden" name="itemId" value={p.id} /><input type="hidden" name="status" value="skipped" /><SubmitButton className="rounded-lg border border-line bg-white px-2.5 py-1 text-xs font-semibold text-muted">Abandonner</SubmitButton></form>
                            </div>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </section>
          <section className="mt-4 rounded-xl border border-line bg-white p-4 text-sm" id="bilan">
            <h2 className={h2}>Bilan de la semaine</h2>
            {cycle.report ? (
              <>
                <p className="mt-2 font-semibold">{cycle.report.verdict}</p>
                <ul className="mt-2 grid gap-1">
                  {cycle.report.results.map((r) => <li key={r.key}><span className={r.reached ? "text-accent-ink" : "text-amber-900"}>{r.reached ? "✓" : "✗"}</span> {r.title} : <b>{r.actual}</b> / {r.target}{cycle.report?.objectives.find((o) => o.key === r.key)?.comment ? <span className="block text-xs text-muted">{cycle.report.objectives.find((o) => o.key === r.key)!.comment}</span> : null}</li>)}
                </ul>
                <p className="mt-2 text-muted">Plan : {cycle.report.plan.counts.done ?? 0} faite(s) sur {cycle.report.plan.total} · ajustements : {cycle.report.adjustments.applied} appliqué(s), {cycle.report.adjustments.refused} refusé(s), {cycle.report.adjustments.reverted} annulé(s)</p>
                {([["Ce qui a marché", cycle.report.worked], ["Ce qui n’a pas marché", cycle.report.didNot], ["Pour la semaine prochaine", cycle.report.next], ["À vous de décider", cycle.report.forBen]] as const).map(([title, items]) => items.length > 0 && (
                  <div key={title} className="mt-3"><p className="font-semibold">{title}</p><ul className="mt-1 list-disc pl-5">{items.map((i) => <li key={i}>{i}</li>)}</ul></div>
                ))}
                <p className="mt-2 text-xs text-muted">Écrit le {new Date(cycle.report.writtenAt).toLocaleString("fr-FR", { timeZone: "UTC" })} UTC.</p>
              </>
            ) : <p className="mt-2 text-muted">Le bilan s’écrit dimanche à partir de 18 h UTC : Claude compare les résultats aux objectifs, en tire des leçons pour la mémoire du système ; vous le recevez lundi matin dans le rapport du lundi, avec le nouveau cycle.</p>}
            <form action={writeReportAction} className="mt-3"><input type="hidden" name="weekKey" value={cycle.weekKey} /><SubmitButton className={button}>{cycle.report ? "Réécrire le bilan" : "Écrire le bilan maintenant"}</SubmitButton></form>
          </section>

          <section className="mt-4 rounded-xl border border-line bg-white p-4" id="ajustements">
            <h2 className={h2}>Ajustements · {ADJUST_MODE_LABEL[adjust.mode].split(" :")[0]}</h2>
            <p className="mt-1 text-sm text-muted">Chaque matin du mardi au samedi, si un objectif est en retard ou une action en échec, Claude fait le point et ajuste le plan. Le système applique seul ce qui est dans son périmètre (ses propres actions, ajouter un post, une vidéo ou un point de mesure) ; les objectifs, vos actions et tout ce qui touche à l’argent vous sont proposés. Tout ajustement appliqué s’annule en un clic.</p>
            {weekKey === thisWeek && <form action={reviewNowAction} className="mt-3"><SubmitButton className={button}>Faire le point maintenant (Claude)</SubmitButton></form>}
            {reviews.length > 0 && (
              <ul className="mt-3 grid gap-1.5 text-sm">
                {reviews.map((r) => <li key={r.day} className="rounded-lg bg-slate-50 px-3 py-2"><b>{dayFmt.format(new Date(`${r.day}T12:00:00Z`))}</b> · {r.diagnosis}{r.reasons.length > 0 && <span className="block text-xs text-muted">{r.reasons.join(" · ")}</span>}</li>)}
              </ul>
            )}
            {adjustments.length > 0 ? (
              <ul className="mt-3 grid gap-1.5">
                {adjustments.map((a) => (
                  <li key={a.id} className="rounded-lg border border-line px-3 py-2 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold">{a.text}</span>
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${ADJ_STATUS[a.status]?.style ?? ""}`}>{ADJ_STATUS[a.status]?.label ?? a.status}{a.status === "applied" ? (a.decidedBy === "ben" ? " (par vous)" : " (système)") : ""}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-muted">{ADJUSTMENT_TYPES[a.type]} · {a.why}</p>
                    {a.status !== "applied" && <p className="mt-0.5 text-xs text-muted">{a.reason}</p>}
                    {weekKey === thisWeek && (a.status === "proposed" || a.status === "applied") && (
                      <div className="mt-2 flex gap-1.5">
                        {a.status === "proposed" ? (
                          <>
                            <form action={adjustmentAction}><input type="hidden" name="id" value={a.id} /><input type="hidden" name="what" value="apply" /><SubmitButton className={small}>Appliquer</SubmitButton></form>
                            <form action={adjustmentAction}><input type="hidden" name="id" value={a.id} /><input type="hidden" name="what" value="refuse" /><SubmitButton className={`${small} text-muted`}>Refuser</SubmitButton></form>
                          </>
                        ) : (
                          <form action={adjustmentAction}><input type="hidden" name="id" value={a.id} /><input type="hidden" name="what" value="undo" /><SubmitButton className={small}>Annuler</SubmitButton></form>
                        )}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            ) : <p className="mt-3 text-sm text-muted">Aucun ajustement cette semaine.</p>}
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer font-semibold">Périmètre du système</summary>
              <form action={saveAdjustSettingsAction} className="mt-2 grid gap-3">
                <input type="hidden" name="mode" value={adjust.mode} />
                <p>Mode : <b>{ADJUST_MODE_LABEL[adjust.mode]}</b>. Il se règle dans l’onglet <Link href="/admin/controle" className="font-semibold underline">Aujourd’hui</Link> ; ici, les limites.</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="grid gap-1"><span className="font-medium">Ajustements appliqués seuls, par jour</span><input name="maxPerDay" type="number" min={0} max={10} defaultValue={adjust.maxPerDay} className={field} /></label>
                  <label className="grid gap-1"><span className="font-medium">Actions ajoutées seules, par semaine</span><input name="maxAddedPerWeek" type="number" min={0} max={10} defaultValue={adjust.maxAddedPerWeek} className={field} /></label>
                </div>
                <p className="text-xs text-muted">En mode Autonome, le cycle doit aussi être « Actif » : en Essai, tout vous est proposé.</p>
                <SubmitButton className={`${button} justify-self-start`}>Enregistrer</SubmitButton>
              </form>
            </details>
          </section>
          <section className="mt-4 rounded-xl border border-line bg-white p-4" id="publication">
            <h2 className={h2}>Publication autonome · {PUBLISH_MODE_LABEL[publish.mode].split(" :")[0]}</h2>
            <p className="mt-1 text-sm text-muted">Les posts du plan écrits par ChatGPT passent des contrôles fixes (jamais de prix, d’urgence, de promesse de réussite, ni de nom de Ben côté Bâtisseur IA), puis la relecture de Claude. S’ils passent, le système produit leur visuel (jamais de post sans visuel) : sur LinkedIn, ils sont programmés pour leur jour, au moins la veille, et vous pouvez les déprogrammer ; sur WhatsApp, qui n’a pas de publication automatique, le post complet arrive dans votre file, prêt à publier. Vous recevez un e-mail à chaque fois. Sinon, ils attendent votre relecture.</p>
            {publish.mode === "on" && (publishing !== "on" || cycle.mode !== "on") && (
              <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">En pause : {publishing !== "on" ? <>coupée dans l’onglet <Link href="/admin/controle" className="underline">Aujourd’hui</Link>.</> : "le cycle est en Essai : passez-le en Actif."}</p>
            )}
            {publish.mode === "on" && linkedin.state !== "connected" && <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">LinkedIn n’est pas connecté : ses posts attendent (<Link href="/admin/parametres/linkedin" className="underline">connecter LinkedIn</Link>). Les posts WhatsApp sont toujours préparés.</p>}
            {published.length > 0 && (
              <ul className="mt-3 grid gap-1.5 text-sm">
                {published.map((p) => (
                  <li key={p.postId} className="rounded-lg border border-line px-3 py-2">
                    <span className="font-semibold">Post n° {p.postId} · {p.publishedAt ? "publié" : p.review.decision === "scheduled" ? (p.scheduledFor ? `programmé le ${dayFmt.format(p.scheduledFor)}` : "déprogrammé par vous") : p.review.decision === "ready" ? "prêt, à publier par vous" : p.review.decision === "producing" ? (p.review.media === "carousel" ? "carrousel en production" : "vidéo en production") : "laissé à votre relecture"}{p.review.media ? ` · ${p.review.media === "photo" ? "photo" : p.review.media === "carousel" ? "carrousel" : "vidéo"}` : ""}</span>
                    <span className="block text-xs text-muted">{p.review.reason}</span>
                    {p.review.mediaWhy && <span className="block text-xs text-muted">Visuel : {p.review.mediaWhy}</span>}
                  </li>
                ))}
              </ul>
            )}
            {weekKey === thisWeek && publish.mode === "on" && <form action={publishNowAction} className="mt-3"><SubmitButton className={button}>Programmer maintenant</SubmitButton></form>}
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer font-semibold">Périmètre de publication</summary>
              <form action={savePublishSettingsAction} className="mt-2 grid gap-3">
                <input type="hidden" name="mode" value={publish.mode} />
                <p>Mode : <b>{PUBLISH_MODE_LABEL[publish.mode]}</b>. Il se règle dans l’onglet <Link href="/admin/controle" className="font-semibold underline">Aujourd’hui</Link> ; ici, les limites.</p>
                <label className="grid gap-1"><span className="font-medium">Posts programmés seuls, par semaine</span><input name="maxPerWeek" type="number" min={0} max={14} defaultValue={publish.maxPerWeek} className={field} /></label>
                <fieldset className="grid gap-1.5"><legend className="mb-1 font-medium">Pour</legend>
                  <label className="flex items-center gap-2"><input type="checkbox" name="cert" defaultChecked={publish.cert} />CISSP / CC</label>
                  <label className="flex items-center gap-2"><input type="checkbox" name="ia" defaultChecked={publish.ia} />Bâtisseur IA</label>
                </fieldset>
                <label className="flex items-center gap-2"><input type="checkbox" name="voice" defaultChecked={publish.voice} />Voix off sur les vidéos (MiniMax lit le texte des scènes)</label>
                <SubmitButton className={`${button} justify-self-start`}>Enregistrer</SubmitButton>
              </form>
            </details>
          </section>

          <section className="mt-4 rounded-xl border border-line bg-white p-4" id="memoire">
            <h2 className={h2}>Mémoire du système</h2>
            <p className="mt-1 text-sm text-muted">Les leçons tirées des semaines passées. Claude s’en sert pour écrire chaque cycle et faire le point du jour ; chaque bilan les confirme, les précise ou les oublie. Épinglez celles qui doivent rester telles quelles.</p>
            {memory.length ? (
              <ul className="mt-3 grid gap-1.5">
                {memory.map((l) => (
                  <li key={l.id} className="rounded-lg border border-line px-3 py-2 text-sm">
                    <p className="font-semibold">{l.pinned ? "📌 " : ""}{l.text}</p>
                    <p className="mt-0.5 text-xs text-muted">{l.evidence} · {CONFIDENCE_LABEL[l.confidence]} · semaine du {l.weekKey.split("-").reverse().slice(0, 2).join("/")}</p>
                    <div className="mt-2 flex gap-1.5">
                      <form action={lessonAction}><input type="hidden" name="id" value={l.id} /><input type="hidden" name="what" value={l.pinned ? "unpin" : "pin"} /><SubmitButton className={small}>{l.pinned ? "Désépingler" : "Épingler"}</SubmitButton></form>
                      <form action={lessonAction}><input type="hidden" name="id" value={l.id} /><input type="hidden" name="what" value="forget" /><SubmitButton className={`${small} text-muted`}>Oublier</SubmitButton></form>
                    </div>
                  </li>
                ))}
              </ul>
            ) : <p className="mt-3 text-sm text-muted">Vide pour l’instant : elle se remplit au premier bilan.</p>}
          </section>
          <p className="mt-3 text-xs text-muted">Écrit par {cycle.model} le {cycle.createdAt.toLocaleString("fr-FR", { timeZone: "UTC" })} UTC · mesuré pour la dernière fois le {Object.keys(cycle.measurements).sort().at(-1) ?? "—"}.</p>
        </>
      )}
    </main>
  );
}
