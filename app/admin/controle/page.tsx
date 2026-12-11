import { AlertTriangle, Gauge } from "lucide-react";
import Link from "next/link";

import { SeeAlso } from "@/components/admin/SeeAlso";
import { DOMAINS, DOMAIN_KEYS, autonomyScore } from "@/lib/control";
import { loadControl } from "@/lib/control-server";
import { type LineState, bulletinWorst } from "@/lib/loop-health";
import { PROGRESS_LABEL } from "@/lib/cycle/rules";

import { setStopped } from "../garde-fous/actions";
import { setLevelAction } from "./actions";

export const dynamic = "force-dynamic";

const card = "rounded-xl border border-line bg-white p-4";
const h2 = "text-xs font-extrabold tracking-[.06em] text-muted uppercase";
const DOT: Record<LineState, string> = { ok: "bg-emerald-500", warn: "bg-amber-500", fail: "bg-red-600", idle: "bg-slate-300" };
const WORST: Record<LineState, string> = { ok: "Tout tourne", warn: "À surveiller", fail: "Maillon cassé", idle: "Boucle arrêtée" };
const dayFmt = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

/**
 * The control tower (Ben, 08/12, lot 5c): the autonomous loop on one
 * screen. Where it stands, what it did alone, what waits for Ben, what it
 * costs, what is broken, and each domain's autonomy in one click.
 */
export default async function ControlPage({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  const { ok, erreur } = await searchParams;
  const c = await loadControl();
  const behind = c.progress.filter((o) => o.state === "behind").length;
  const reached = c.progress.filter((o) => o.state === "reached").length;
  const a = c.activity;
  const score = autonomyScore(c.levels);

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-8">
      <h1 className="flex items-center gap-2 text-2xl font-bold"><Gauge className="size-6 shrink-0 text-accent" aria-hidden />Tour de contrôle</h1>
      <SeeAlso links={[{ href: "/admin/pilotage", label: "Pilotage des cohortes" }, { href: "/admin/playbooks", label: "Playbooks" }, { href: "/admin/pilote", label: "Pilote automatique" }, { href: "/admin/garde-fous", label: "Garde-fous" }]} className="mt-2" />
      <p className="mt-1 text-sm text-muted">La boucle autonome en un écran : où elle en est, ce qu’elle a fait seule, ce qui vous attend, ce qu’elle coûte, et son autonomie, réglable d’un clic.</p>
      {ok && <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">{ok}</p>}
      {erreur && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{erreur}</p>}

      {/* Bulletin of the loop (lot 7c): one line per link, before anything else */}
      {c.bulletin.length > 0 && (() => {
        const worst = bulletinWorst(c.bulletin);
        return (
          <section className={`mt-5 ${card} ${worst === "fail" ? "border-red-300" : worst === "warn" ? "border-amber-300" : ""}`} aria-label="Santé de la boucle">
            <h2 className={`${h2} flex items-center justify-between gap-2`}><span>Santé de la boucle</span><span className="normal-case tracking-normal">{WORST[worst]}</span></h2>
            <ul className="mt-2 grid gap-1.5">
              {c.bulletin.map((l) => (
                <li key={l.key} className="flex items-start gap-2 text-sm">
                  <span className={`mt-1.5 size-2.5 shrink-0 rounded-full ${DOT[l.state]}`} aria-hidden />
                  <span><b>{l.label}</b> <span className="text-muted">· {l.detail}</span></span>
                </li>
              ))}
            </ul>
            {(worst === "fail" || worst === "warn") && <Link href="/admin/sante" className="mt-2 inline-block text-sm font-semibold underline">Voir comment corriger</Link>}
          </section>
        );
      })()}

      {/* General stop: always visible */}
      <section className={`mt-3 flex flex-wrap items-center justify-between gap-3 ${card} ${c.guardrails.stopped ? "border-red-300 bg-red-50" : ""}`}>
        <span className="text-sm"><b>{c.guardrails.stopped ? "Arrêt général en place" : "Tout tourne"}</b><span className="block text-xs text-muted">{c.guardrails.stopped ? "Plus rien ne part seul vers personne." : "L’arrêt général coupe d’un coup tout ce qui écrit ou publie seul."}</span></span>
        <form action={setStopped}><input type="hidden" name="stopped" value={c.guardrails.stopped ? "0" : "1"} /><button className={`rounded-lg px-3 py-2 text-sm font-semibold ${c.guardrails.stopped ? "bg-ink text-white" : "border border-red-300 bg-white text-red-800"}`}>{c.guardrails.stopped ? "Reprendre" : "Tout arrêter"}</button></form>
      </section>

      {c.incidents.length > 0 && (
        <section className={`mt-3 ${card} border-amber-300 bg-amber-50`}>
          <p className="flex items-center gap-2 text-sm font-semibold text-amber-900"><AlertTriangle className="size-4" aria-hidden />{c.incidents.length} intégration{c.incidents.length > 1 ? "s" : ""} en erreur</p>
          <ul className="mt-1 text-sm text-amber-900">{c.incidents.map((i) => <li key={i.id}>{i.name} depuis le {i.firstSeenAt.toLocaleDateString("fr-FR", { timeZone: "UTC" })}</li>)}</ul>
          <Link href="/admin/sante" className="mt-1 inline-block text-sm font-semibold underline">Corriger dans Santé</Link>
        </section>
      )}

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <section className={card}>
          <h2 className={h2}>La boucle aujourd’hui</h2>
          {c.cycle ? (
            <>
              <p className="mt-2 text-sm"><b>{reached}</b> objectif(s) atteint(s), <b className={behind ? "text-amber-900" : ""}>{behind}</b> en retard sur {c.progress.length}.</p>
              <ul className="mt-1 text-xs text-muted">{c.progress.map((o) => <li key={o.key}>{o.title} : {o.actual}/{o.target} · {PROGRESS_LABEL[o.state]}</li>)}</ul>
              {c.lastReview && <p className="mt-2 text-xs"><b>Point du {dayFmt.format(new Date(`${c.lastReview.day}T12:00:00Z`))} :</b> {c.lastReview.diagnosis}</p>}
            </>
          ) : <p className="mt-2 text-sm text-muted">Pas encore de cycle cette semaine.</p>}
          <Link href="/admin/cycle" className="mt-2 inline-block text-sm font-semibold underline">Cycle de la semaine</Link>
        </section>

        <section className={card}>
          <h2 className={h2}>Ce qui vous attend</h2>
          <p className="mt-2 text-3xl font-bold">{c.waiting}</p>
          <p className="text-sm text-muted">action{c.waiting > 1 ? "s" : ""} dans votre file{c.waitingByKind.cycle_adjust ? ` · ${c.waitingByKind.cycle_adjust} ajustement(s) à décider` : ""}{c.waitingByKind.ready_post ? ` · ${c.waitingByKind.ready_post} post(s) WhatsApp prêts` : ""}{c.waitingByKind.cycle ? ` · ${c.waitingByKind.cycle} action(s) du plan` : ""}</p>
          <Link href="/admin" className="mt-2 inline-block text-sm font-semibold underline">Ouvrir la file</Link>
        </section>

        <section className={card}>
          <h2 className={h2}>Fait seul, 7 derniers jours</h2>
          <ul className="mt-2 grid gap-0.5 text-sm">
            <li>{a.written} cycle(s) écrit(s) · {a.reports} bilan(s)</li>
            <li>{a.drafted} post(s) écrit(s) par ChatGPT</li>
            <li>{a.scheduled} post(s) programmé(s) · {a.ready} prêt(s) pour WhatsApp · {a.escalated} laissé(s) à vous</li>
            <li>{a.adjusted} ajustement(s) appliqué(s) · {a.proposed} proposé(s)</li>
            <li>{a.pilotRuns} passage(s) du pilote{c.lastPilot ? ` · dernier : ${c.lastPilot.status === "done" ? "terminé" : c.lastPilot.status}` : ""}</li>
          </ul>
          <Link href="/admin/journal" className="mt-2 inline-block text-sm font-semibold underline">Journal</Link>
        </section>

        <section className={card}>
          <h2 className={h2}>Coût de l’IA ce mois</h2>
          {c.spend ? (
            <>
              <p className="mt-2 text-3xl font-bold">{c.spend.spentUsd.toFixed(2)} $</p>
              <p className="text-sm text-muted">sur {c.spend.budgetUsd} $ de budget · {c.spend.calls} appel(s)</p>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100" role="img" aria-label={`${Math.round((c.spend.spentUsd / Math.max(1, c.spend.budgetUsd)) * 100)} % du budget`}><div className={`h-full rounded-full ${c.spend.spentUsd >= c.spend.budgetUsd * 0.8 ? "bg-amber-500" : "bg-accent"}`} style={{ width: `${Math.min(100, Math.round((c.spend.spentUsd / Math.max(1, c.spend.budgetUsd)) * 100))}%` }} /></div>
            </>
          ) : <p className="mt-2 text-sm text-muted">Indisponible.</p>}
          <Link href="/admin/garde-fous" className="mt-2 inline-block text-sm font-semibold underline">Budget et garde-fous</Link>
        </section>
      </div>

      <section className={`mt-3 ${card}`}>
        <h2 className={h2}>Autonomie · {score} % au maximum</h2>
        <ul className="mt-2 grid gap-3">
          {DOMAIN_KEYS.map((d) => (
            <li key={d}>
              <p className="text-sm font-semibold">{DOMAINS[d].label}<span className="block text-xs font-normal text-muted">{DOMAINS[d].hint}</span></p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {Object.entries(DOMAINS[d].levels).map(([level, label]) => (
                  <form key={level} action={setLevelAction}>
                    <input type="hidden" name="domain" value={d} />
                    <input type="hidden" name="level" value={level} />
                    <button aria-pressed={c.levels[d] === level} className={`rounded-full border px-3 py-1 text-xs font-semibold ${c.levels[d] === level ? "border-ink bg-ink text-white" : "border-line bg-white"}`}>{label}</button>
                  </form>
                ))}
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-muted">Le seul endroit où régler l’autonomie : chaque niveau règle aussi l’interrupteur de l’automatisation, et « Arrêté » la coupe partout. Les limites fines (quotas, publics, budget) restent dans <Link href="/admin/cycle" className="underline">Cycle de la semaine</Link> et les <Link href="/admin/garde-fous" className="underline">garde-fous</Link>.</p>
      </section>
    </main>
  );
}
