import { Workflow } from "lucide-react";
import Link from "next/link";

import { SeeAlso } from "@/components/admin/SeeAlso";
import { cycleProducesContent } from "@/lib/cycle/producing";
import { prisma } from "@/lib/db";
import { loadGuardrails } from "@/lib/guardrails-server";
import { MODE_LABEL, MODES, PLAYBOOK_IDS, PLAYBOOKS, type PlaybookId } from "@/lib/playbooks/rules";
import { loadModes, planAll } from "@/lib/playbooks/server";

import { setPlaybookMode } from "./actions";

export const dynamic = "force-dynamic";

const DAY_MS = 86_400_000;
const when = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" });

/** What each journal type means, in Ben's words. */
const JOURNAL: Record<string, string> = {
  playbook_health: "Alerte technique envoyée",
  playbook_unfinished: "E-mail « finalisez votre place » envoyé",
  playbook_unfinished_done: "Inscription non finalisée traitée par vous",
  playbook_late: "Alerte de retard envoyée, avec pack de rattrapage",
  playbook_opening: "E-mail « les inscriptions sont ouvertes » envoyé",
  playbook_opening_admin: "Rappel : ouvrir les inscriptions",
  playbook_hot: "E-mail de suite du diagnostic envoyé",
  playbook_last_call: "E-mail de dernier appel envoyé",
  playbook_full: "Cohorte pleine : vous avez été prévenu",
  playbook_wrapup: "Fin de cohorte : messages de témoignage préparés",
  playbook_content: "Publications LinkedIn proposées dans Marketing",
};

/**
 * Playbooks (lot 3): each one with its mode, what it would do now (a dry
 * run, nothing is sent from this page), what it did over seven days, and
 * the journal. Read in ten seconds.
 */
export default async function PlaybooksPage() {
  const now = new Date();
  const since = new Date(now.getTime() - 7 * DAY_MS);
  const [modes, plans, logs, converted, guardrails, cycleWrites] = await Promise.all([
    loadModes(),
    planAll(now),
    prisma.actionLog.findMany({ where: { type: { startsWith: "playbook_" }, createdAt: { gte: since } }, orderBy: { createdAt: "desc" }, take: 40, include: { lead: { select: { id: true, firstName: true, lastName: true } } } }),
    unfinishedConverted(since),
    loadGuardrails(),
    cycleProducesContent(),
  ]);
  const count = (type: string) => logs.filter((l) => l.type === type).length;
  const week: Record<PlaybookId, string> = {
    unfinished: count("playbook_unfinished") ? `${count("playbook_unfinished")} e-mail(s) · ${converted} inscription(s) finalisée(s) ensuite` : "Aucun e-mail",
    late: count("playbook_late") ? `${count("playbook_late")} alerte(s)` : "Aucune alerte",
    opening: count("playbook_opening") ? `${count("playbook_opening")} e-mail(s)` : count("playbook_opening_admin") ? "Rappel d’ouverture envoyé" : "Rien",
    hot: count("playbook_hot") ? `${count("playbook_hot")} e-mail(s)` : "Aucun e-mail",
    last_call: count("playbook_last_call") ? `${count("playbook_last_call")} e-mail(s)` : "Aucun e-mail",
    full: count("playbook_full") ? `${count("playbook_full")} cohorte(s) pleine(s)` : "Rien",
    wrapup: count("playbook_wrapup") ? `${count("playbook_wrapup")} fin(s) de cohorte` : "Rien",
    content: count("playbook_content") ? `${count("playbook_content")} série(s) de propositions` : "Rien",
  };

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-8">
      <Link href="/admin" className="text-sm text-muted">← Administration</Link>
      <h1 className="mt-3 flex items-center gap-2 text-2xl font-bold"><Workflow className="size-6 shrink-0 text-accent" aria-hidden />Playbooks</h1>
      <SeeAlso links={[{ href: "/admin/controle", label: "Tour de contrôle" }, { href: "/admin/garde-fous", label: "Garde-fous" }, { href: "/admin/journal", label: "Journal" }]} className="mt-2" />
      <p className="mt-1 text-sm text-muted">Ils tournent chaque jour. <b>Actif</b> : il agit. <b>Essai</b> : il montre ce qu’il ferait, sans rien envoyer. <b>Arrêté</b> : rien.</p>

      <ul className="mt-6 grid gap-3">
        {PLAYBOOK_IDS.map((id) => {
          const p = PLAYBOOKS[id];
          const steps = plans[id];
          return (
            <li key={id} className="rounded-xl border border-line bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="font-bold">{p.title}</h2>
                  <p className="text-sm text-muted">{p.trigger}</p>
                  <p className="mt-0.5 text-sm text-ink-2">{p.action}</p>
                </div>
                {id === "content" ? (
                  // The content rhythm is a domain of the control tower (audit, 10/12): set there only.
                  <Link href="/admin/controle" className="shrink-0 text-right text-sm"><b>{MODE_LABEL[modes[id]]}</b><span className="block text-xs text-muted underline">Tour de contrôle</span></Link>
                ) : (
                <form action={setPlaybookMode} className="flex overflow-hidden rounded-lg border border-line text-sm">
                  <input type="hidden" name="id" value={id} />
                  {MODES.map((m) => (
                    <button key={m} name="mode" value={m} aria-pressed={modes[id] === m} className={"px-3 py-1.5 font-semibold " + (modes[id] === m ? (m === "trial" ? "bg-[#2f6fb5] text-white" : m === "off" ? "bg-slate-500 text-white" : "bg-ink text-white") : "bg-white text-muted hover:text-ink") + (m !== "on" ? " border-l border-line" : "")}>{MODE_LABEL[m]}</button>
                  ))}
                </form>
                )}
              </div>
              {id === "content" && cycleWrites && <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-sm text-ink-2">En pause : le <Link href="/admin/cycle" className="underline">cycle de la semaine</Link> est en Actif et écrit lui-même les posts de son plan. Un seul générateur de contenu à la fois.</p>}
              <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <h3 className="text-xs font-extrabold tracking-[.06em] text-muted uppercase">{modes[id] === "on" ? "Au prochain passage" : modes[id] === "trial" ? "Ce qu’il ferait maintenant" : "S’il était actif"}</h3>
                  {steps.length ? (
                    <ul className="mt-1 grid gap-1">{steps.slice(0, 6).map((s, i) => <li key={i}>{s.summary}</li>)}{steps.length > 6 && <li className="text-muted">et {steps.length - 6} de plus</li>}</ul>
                  ) : <p className="mt-1 text-muted">Rien à faire.</p>}
                  {["unfinished", "opening", "hot", "last_call"].includes(id) && steps.find((s) => s.log.leadId) && (
                    <details className="mt-2"><summary className="cursor-pointer text-xs font-semibold text-ink-2">Voir l’e-mail</summary><pre className="mt-1 whitespace-pre-wrap rounded-lg bg-slate-50 p-2.5 font-sans text-xs text-ink-2">{steps.find((s) => s.log.leadId)!.email.subject}{"\n\n"}{steps.find((s) => s.log.leadId)!.email.text}</pre></details>
                  )}
                </div>
                <div>
                  <h3 className="text-xs font-extrabold tracking-[.06em] text-muted uppercase">7 derniers jours</h3>
                  <p className="mt-1">{week[id]}</p>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <p className="mt-4 flex flex-wrap gap-2 text-xs">
        <Link href="/admin/garde-fous" className="rounded-full bg-slate-100 px-2.5 py-1 text-muted underline-offset-2 hover:underline">Au plus {guardrails.pressurePerWeek} message{guardrails.pressurePerWeek > 1 ? "s" : ""} automatique{guardrails.pressurePerWeek > 1 ? "s" : ""} par personne et par semaine</Link>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-muted">Consentement vérifié, désinscription respectée</span>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-muted">Rien de public ni de prix sans vous</span>
      </p>

      <section className="mt-6 rounded-xl border border-line bg-white p-4">
        <h2 className="font-bold">Journal</h2>
        {logs.length ? (
          <ul className="mt-2 divide-y divide-line text-sm">
            {logs.map((l) => (
              <li key={l.id} className="grid grid-cols-[4.5rem_1fr] gap-3 py-2">
                <span className="text-xs text-muted tabular-nums">{when.format(l.createdAt)}</span>
                <span>{JOURNAL[l.type] ?? l.type}{l.lead && <> · <Link href={`/admin/leads/${l.lead.id}`} className="underline">{l.lead.firstName} {l.lead.lastName}</Link></>}</span>
              </li>
            ))}
          </ul>
        ) : <p className="mt-2 text-sm text-muted">Rien cette semaine.</p>}
      </section>
    </main>
  );
}

/** Registrations paid after the playbook's e-mail, among those e-mailed since `since`. */
async function unfinishedConverted(since: Date): Promise<number> {
  const sent = await prisma.actionLog.findMany({ where: { type: "playbook_unfinished", createdAt: { gte: since } }, select: { leadId: true, createdAt: true, payload: true } });
  if (!sent.length) return 0;
  const paid = await prisma.registration.findMany({ where: { status: "paid", leadId: { in: sent.map((s) => s.leadId!).filter(Boolean) } }, select: { leadId: true, cohortId: true, paidAt: true } });
  return sent.filter((s) => paid.some((p) => p.leadId === s.leadId && p.cohortId === (s.payload as { cohortId?: number }).cohortId && p.paidAt && p.paidAt > s.createdAt)).length;
}
