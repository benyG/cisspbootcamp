import { RefreshCw } from "lucide-react";
import Link from "next/link";

import { automationState } from "@/lib/guardrails";
import { loadGuardrails } from "@/lib/guardrails-server";
import { CYCLE_MODES, CYCLE_MODE_LABEL, METRICS, PLAN_KINDS, PLAN_STATUS_LABEL, PROGRESS_LABEL, type PlanStatus, type ProgressState, cycleWeekKey, isOpen } from "@/lib/cycle/rules";
import { cycleProgress, getCycle, listCycles, loadCycleSettings, loadStrategy } from "@/lib/cycle/server";

import { closePlanItemAction, draftContentNowAction, saveFrameAction, writeCycleNowAction } from "./actions";

export const dynamic = "force-dynamic";
// Writing the cycle calls Claude, and drafting its posts calls ChatGPT.
export const maxDuration = 300;

const DAYS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];
const STATE_STYLE: Record<ProgressState, string> = { reached: "bg-accent-soft text-accent-ink", ahead: "bg-accent-soft text-accent-ink", on_track: "bg-sky-50 text-sky-800", behind: "bg-amber-50 text-amber-900" };
const STATUS_STYLE: Record<PlanStatus, string> = { planned: "bg-slate-100 text-slate-700", drafted: "bg-sky-50 text-sky-800", requested: "bg-violet-50 text-violet-800", done: "bg-accent-soft text-accent-ink", waiting_ben: "bg-amber-50 text-amber-900", skipped: "bg-slate-100 text-slate-500", failed: "bg-red-50 text-red-800" };
const h2 = "flex items-center gap-2 text-xs font-extrabold tracking-[.06em] text-muted uppercase";
const field = "w-full rounded-lg border border-line px-3 py-2 text-base";
const button = "inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-2 text-sm font-semibold";
const dayFmt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", timeZone: "UTC" });

/**
 * The week's cycle (Ben, 08/12, lot 4): Ben's frame on top, then what the
 * system set for the week (objectives and their progress, strategy,
 * communication, plan day by day). Claude writes it on Monday; the code
 * measures it every hour; ChatGPT drafts the plan's posts.
 */
export default async function CyclePage({ searchParams }: { searchParams: Promise<{ s?: string; ok?: string; erreur?: string }> }) {
  const { s, ok, erreur } = await searchParams;
  const [frame, settings, weeks, guardrails] = await Promise.all([loadStrategy(), loadCycleSettings(), listCycles(), loadGuardrails()]);
  const thisWeek = cycleWeekKey(new Date());
  const weekKey = s && weeks.some((w) => w.weekKey === s) ? s : weeks[0]?.weekKey ?? thisWeek;
  const cycle = await getCycle(weekKey);
  const progress = cycle ? cycleProgress(cycle) : [];
  const automation = automationState(guardrails, "cycle");
  const titles = new Map(cycle?.output.objectives.map((o) => [o.key, o.title]) ?? []);

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-8">
      <Link href="/admin/pilotage" className="text-sm text-muted">← Pilotage</Link>
      <h1 className="mt-3 flex items-center gap-2 text-2xl font-bold"><RefreshCw className="size-6 shrink-0 text-accent" aria-hidden />Cycle de la semaine</h1>
      <p className="mt-1 text-sm text-muted">Chaque lundi, Claude fixe les objectifs de la semaine à partir de votre cadre, choisit la stratégie et écrit le plan ; ChatGPT écrit les contenus du plan ; chaque matin, le pilote automatique exécute les actions du système et rend compte de chacune ; les indicateurs sont mesurés chaque heure. Vous gardez le cadre, les arbitrages et les décisions sensibles.</p>
      {ok && <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">{ok}</p>}
      {erreur && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{erreur}</p>}
      {automation !== "on" && <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">Garde-fous : {automation === "stopped" ? "l’arrêt général est en place" : "le cycle y est éteint"}. Rien ne tourne seul ; vous pouvez toujours écrire le cycle à la main. <Link href="/admin/garde-fous" className="underline">Garde-fous</Link></p>}

      {/* Ben's frame */}
      <details className="mt-5 rounded-xl border border-line bg-white p-4" open={!cycle}>
        <summary className="cursor-pointer font-semibold">Votre cadre stratégique · {CYCLE_MODE_LABEL[settings.mode].split(" :")[0]}</summary>
        <form action={saveFrameAction} className="mt-3 grid gap-3 text-sm">
          <label className="grid gap-1"><span className="font-medium">Objectifs stratégiques</span><textarea name="goals" rows={3} maxLength={2000} defaultValue={frame.goals} className={field} /></label>
          <label className="grid gap-1"><span className="font-medium">Contraintes (ce qui ne se fait jamais, ou toujours)</span><textarea name="constraints" rows={3} maxLength={2000} defaultValue={frame.constraints} className={field} /></label>
          <label className="grid gap-1"><span className="font-medium">Priorités du moment (facultatif)</span><textarea name="priorities" rows={2} maxLength={1000} defaultValue={frame.priorities} className={field} /></label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1"><span className="font-medium">Vos heures disponibles par semaine</span><input name="hoursPerWeek" type="number" min={0} max={80} defaultValue={frame.hoursPerWeek} className={field} /></label>
            <label className="grid gap-1"><span className="font-medium">Budget pub par semaine (USD, 0 = aucun)</span><input name="adsBudgetUsd" type="number" min={0} max={5000} defaultValue={frame.adsBudgetUsd} className={field} /></label>
          </div>
          <fieldset className="grid gap-1.5"><legend className="mb-1 font-medium">Mode</legend>
            {CYCLE_MODES.map((m) => <label key={m} className="flex items-start gap-2"><input type="radio" name="mode" value={m} defaultChecked={settings.mode === m} className="mt-1" /><span>{CYCLE_MODE_LABEL[m]}</span></label>)}
          </fieldset>
          <button className={`${button} justify-self-start`}>Enregistrer</button>
        </form>
      </details>

      <div className="mt-4 flex flex-wrap gap-2">
        <form action={writeCycleNowAction}><button className={button}>{cycle && weekKey === thisWeek ? "Réécrire le cycle de cette semaine" : "Écrire le cycle de cette semaine"}</button></form>
        {cycle && weekKey === thisWeek && <form action={draftContentNowAction}><button className={button}>Produire les posts du plan (ChatGPT)</button></form>}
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
                          {p.postIds?.length ? <p className="mt-1 text-xs"><Link href="/admin/marketing" className="font-semibold underline">Brouillon{p.postIds.length > 1 ? "s" : ""} dans Marketing (n° {p.postIds.join(", ")})</Link></p> : null}
                          {p.note && <p className="mt-1 text-xs text-amber-900">{p.note}</p>}
                          {weekKey === thisWeek && isOpen(p) && (
                            <div className="mt-2 flex gap-1.5">
                              <form action={closePlanItemAction}><input type="hidden" name="itemId" value={p.id} /><input type="hidden" name="status" value="done" /><button className="rounded-lg border border-line bg-white px-2.5 py-1 text-xs font-semibold">Fait</button></form>
                              <form action={closePlanItemAction}><input type="hidden" name="itemId" value={p.id} /><input type="hidden" name="status" value="skipped" /><button className="rounded-lg border border-line bg-white px-2.5 py-1 text-xs font-semibold text-muted">Abandonner</button></form>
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
          <p className="mt-3 text-xs text-muted">Écrit par {cycle.model} le {cycle.createdAt.toLocaleString("fr-FR", { timeZone: "UTC" })} UTC · mesuré pour la dernière fois le {Object.keys(cycle.measurements).sort().at(-1) ?? "—"}.</p>
        </>
      )}
    </main>
  );
}
