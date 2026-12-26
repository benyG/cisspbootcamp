import Link from "next/link";

import { SubmitButton } from "@/components/admin/SubmitButton";
import { AGENTS, AGENT_IDS, type AgentId } from "@/lib/agents/registry";
import { BRAND_LABEL, REVIEW_POINTS, SUB_BRANDS, SUB_STATUS_LABEL, isOpenSub } from "@/lib/agents/submissions";
import { type BoardPart, loadBoardSettings, teamBoard, teamSpentToday } from "@/lib/agents/submissions-server";
import { dueAgents } from "@/lib/agents/wake-server";
import { prisma } from "@/lib/db";
import { automationRuns, automationState } from "@/lib/guardrails";
import { loadGuardrails } from "@/lib/guardrails-server";

import { decidePartAction, saveBoardSettingsAction } from "./actions";

const when = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
const agentName = (id: string): string => AGENTS[id as AgentId]?.system ?? (id === "ben" ? "Vous" : id === "circuit" || id === "reviewer" ? "Relecture" : id);
const field = "rounded-lg border border-line px-2 py-1.5";
const button = "rounded-lg border border-line bg-white px-2.5 py-1 font-semibold";

/** « depuis 3 h »: how long a part has been where it is. */
function since(at: Date, now: Date): string {
  const minutes = Math.max(0, Math.round((now.getTime() - at.getTime()) / 60_000));
  if (minutes < 60) return `depuis ${minutes} min`;
  return minutes < 48 * 60 ? `depuis ${Math.round(minutes / 60)} h` : `depuis ${Math.round(minutes / 1440)} jours`;
}

function Part({ p, now }: { p: BoardPart; now: Date }) {
  const open = isOpenSub(p.status);
  const failed = p.review?.points.filter((x) => !x.ok) ?? [];
  const toDecide = p.escalated || p.status === "blocked";
  return (
    <li className={"rounded-lg border p-3 " + (toDecide ? "border-amber-300 bg-amber-50" : "border-line")}>
      <p><b>{agentName(p.assignee)}</b> · {p.title}</p>
      <p className="text-xs text-muted">
        N°{p.id} · {p.escalated ? "À trancher par le Dispatcher" : SUB_STATUS_LABEL[p.status]} {since(p.since, now)}
        {p.day ? ` · pour le ${p.day}` : ""}{p.channel ? ` · ${p.channel}` : ""}{p.returns ? ` · ${p.returns} reprise${p.returns > 1 ? "s" : ""}` : ""}{p.parentId ? ` · vidéo de la partie n°${p.parentId}` : ""}
      </p>
      {p.deliverable && <p className="mt-1 text-xs">Livrable : {p.deliverable.href ? <Link href={p.deliverable.href} className="font-semibold text-accent underline">{p.deliverable.label}</Link> : p.deliverable.label}</p>}
      {p.review && <p className="mt-1 text-xs"><b>Relecture :</b> {p.review.reason}{failed.length > 0 && <> ({failed.map((x) => REVIEW_POINTS[x.key]).join(" ; ")})</>}</p>}
      {p.reason && <p className="mt-1 text-xs"><b>Bloquée :</b> {p.reason}</p>}
      <details className="mt-1 text-xs">
        <summary className="cursor-pointer font-semibold">{open ? "Historique et décision" : "Historique"}</summary>
        <ul className="mt-1 grid gap-0.5 text-muted">{p.history.map((h, i) => <li key={i}>{when.format(new Date(h.at))} · {agentName(h.by)} · {h.event}{h.note ? ` : ${h.note}` : ""}</li>)}</ul>
        {open && (
          <form action={decidePartAction} className="mt-2 flex flex-wrap items-end gap-2">
            <input type="hidden" name="part" value={p.id} />
            <label className="grid grow gap-1">Votre raison<input name="reason" maxLength={1000} className={field} /></label>
            <label className="grid gap-1">Jour<input type="date" name="day" defaultValue={p.day ?? ""} className={field} /></label>
            {toDecide && <button name="action" value="accept" className={button}>Accepter</button>}
            {(toDecide || p.status === "submitted") && <button name="action" value="return" className={button}>À reprendre</button>}
            <button name="action" value="move" className={button}>Changer le jour</button>
            <button name="action" value="cancel" className={button}>Abandonner</button>
          </form>
        )}
      </details>
    </li>
  );
}

/**
 * The team's board (26/12/2026): who works on what and since when, what the
 * review said, why someone waits. Nothing to click for the chain to move:
 * Ben decides only when he wants to.
 */
export async function BoardSection() {
  const now = new Date();
  const guardrails = await loadGuardrails();
  const [parts, settings, spent, state, missions] = await Promise.all([
    teamBoard(now), loadBoardSettings(), teamSpentToday(now),
    dueAgents(now, { pilot: automationRuns(guardrails, "pilot"), team: automationRuns(guardrails, "team") }),
    prisma.ebosAction.findMany({ where: { brandId: { in: [...SUB_BRANDS] }, status: { in: ["received", "started", "blocked"] } }, orderBy: { dueOn: "asc" }, take: 40, select: { id: true, brandId: true, title: true, status: true, dueOn: true } }),
  ]);
  const stopped = automationState(guardrails, "team") === "stopped";
  const open = parts.filter((p) => isOpenSub(p.status));
  const closed = parts.filter((p) => !isOpenSub(p.status));
  const waiting = AGENT_IDS.flatMap((id) => (state.held[id] ? [{ id, why: state.held[id]! }] : []));

  return (
    <section id="travail" className="mt-5 scroll-mt-6 rounded-xl border border-line bg-white p-4 text-sm">
      <h2 className="text-lg font-bold">Qui travaille sur quoi</h2>
      <p className="mt-1 text-muted">EBOS donne les missions. Le Dispatcher les découpe, les rédacteurs livrent, un relecteur vérifie, puis la mission est rendue à EBOS. Tout s’enchaîne seul.</p>
      {stopped && <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-amber-900">Arrêt général en place : personne n’est réveillé. Le travail attend ici.</p>}
      <p className="mt-3 text-xs"><b>Budget du jour :</b> {spent.toFixed(2)} sur {settings.dailyBudgetUsd.toFixed(2)} USD{spent >= settings.dailyBudgetUsd ? " · atteint, la suite reprend demain" : ""}</p>
      {!stopped && waiting.length > 0 && <ul className="mt-1 text-xs">{waiting.map((w) => <li key={w.id}><b>{agentName(w.id)} attend :</b> {w.why}</li>)}</ul>}

      {SUB_BRANDS.map((brand) => {
        const mine = missions.filter((m) => m.brandId === brand);
        const service = open.filter((p) => p.brand === brand && !mine.some((m) => m.id === p.mission?.id));
        return (
          <div key={brand} className="mt-4">
            <h3 className="font-bold">{BRAND_LABEL[brand]}</h3>
            {!mine.length && !service.length && <p className="text-xs text-muted">Aucune mission en cours. Seul le service du jour continue (prospects, inscriptions en attente).</p>}
            {mine.map((m) => {
              const own = open.filter((p) => p.mission?.id === m.id);
              const done = closed.filter((p) => p.mission?.id === m.id && p.status === "done").length;
              return (
                <div key={m.id} className="mt-2">
                  <p className="font-semibold">{m.title} <span className="text-xs font-normal text-muted">· avant le {m.dueOn}{done ? ` · ${done} partie${done > 1 ? "s" : ""} finie${done > 1 ? "s" : ""}` : ""}</span></p>
                  {own.length ? <ul className="mt-1 grid gap-2">{own.map((p) => <Part key={p.id} p={p} now={now} />)}</ul> : <p className="text-xs text-muted">{m.status === "blocked" ? "Bloquée : EBOS a la raison." : done ? "Parties finies : le Dispatcher va la rendre." : "Reçue : le Dispatcher va la découper."}</p>}
                </div>
              );
            })}
            {service.length > 0 && <><p className="mt-2 font-semibold">Service du jour</p><ul className="mt-1 grid gap-2">{service.map((p) => <Part key={p.id} p={p} now={now} />)}</ul></>}
          </div>
        );
      })}

      {closed.length > 0 && (
        <details className="mt-4">
          <summary className="cursor-pointer font-semibold">Fini ces deux dernières semaines ({closed.length})</summary>
          <ul className="mt-2 grid gap-2">{closed.slice(0, 40).map((p) => <Part key={p.id} p={p} now={now} />)}</ul>
        </details>
      )}

      <details className="mt-4">
        <summary className="cursor-pointer font-semibold">Réglages de l’équipe</summary>
        <form action={saveBoardSettingsAction} className="mt-2 grid gap-3 text-xs sm:grid-cols-2">
          <label className="grid gap-1">Budget IA par jour (USD)<input type="number" name="dailyBudgetUsd" min={0} max={100} step="0.05" defaultValue={settings.dailyBudgetUsd} className={field} /></label>
          <label className="grid gap-1">Réveils par agent et par jour<input type="number" name="maxRunsPerDay" min={1} max={12} defaultValue={settings.maxRunsPerDay} className={field} /></label>
          <label className="grid gap-1">Début de journée (heure UTC)<input type="number" name="fromHourUtc" min={0} max={23} defaultValue={settings.fromHourUtc} className={field} /></label>
          <label className="grid gap-1">Fin de journée (heure UTC)<input type="number" name="toHourUtc" min={1} max={24} defaultValue={settings.toHourUtc} className={field} /></label>
          <label className="grid gap-1">Minutes entre deux réveils d’un agent<input type="number" name="minGapMinutes" min={0} max={720} defaultValue={settings.minGapMinutes} className={field} /></label>
          <label className="grid gap-1">Reprises avant décision du Dispatcher<input type="number" name="maxReturns" min={0} max={2} defaultValue={settings.maxReturns} className={field} /></label>
          <SubmitButton className="justify-self-start rounded-lg bg-accent px-3 py-1.5 font-semibold text-white">Enregistrer</SubmitButton>
        </form>
        <p className="mt-2 text-xs text-muted">Le budget du mois, tous usages compris, se règle dans <Link href="/admin/garde-fous" className="underline">Garde-fous</Link>. La note du Strategist est hors budget du jour.</p>
      </details>
    </section>
  );
}
