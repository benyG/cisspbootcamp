import { Target } from "lucide-react";
import Link from "next/link";

import { SubmitButton } from "@/components/admin/SubmitButton";
import { MISSION_BRANDS, MISSION_BRAND_LABEL, MISSION_STATUS_LABEL, type MissionStatus, NOTE_MAX, VERDICT_LABEL, type Verdict, blockedReasonOf, deliverablesOf, nextStatuses, queueReason } from "@/lib/ebos/missions";
import { type Mission, listMissions } from "@/lib/ebos/missions-server";

import { moveMissionAction } from "./actions";

export const dynamic = "force-dynamic";

const primary = "rounded-lg bg-accent px-3 py-1.5 text-sm font-bold text-white";
const ghost = "rounded-lg border border-line bg-white px-3 py-1.5 text-sm font-semibold";
const field = "w-full rounded-lg border border-line px-3 py-2 text-sm";
const dayFmt = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const COLOR: Record<MissionStatus, string> = {
  received: "bg-slate-100 text-ink-2",
  started: "bg-accent-soft text-accent-ink",
  delivered: "bg-emerald-50 text-emerald-900",
  blocked: "bg-amber-50 text-amber-900",
  closed: "bg-slate-100 text-muted",
  cancelled: "bg-slate-100 text-muted",
};

function MissionCard({ m, now }: { m: Mission; now: Date }) {
  const next = nextStatuses(m.status, m.verdict);
  const reason = blockedReasonOf(m);
  const files = deliverablesOf(m.events);
  const button = (to: MissionStatus, label: string, cls: string) =>
    next.includes(to) && (
      <form action={moveMissionAction}>
        <input type="hidden" name="id" value={m.id} />
        <input type="hidden" name="to" value={to} />
        <SubmitButton className={cls}>{label}</SubmitButton>
      </form>
    );
  return (
    <li id={`m${m.id}`} className="rounded-xl border border-line bg-white p-4 text-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <b className="min-w-0 flex-1 break-words">{m.title}</b>
        <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${COLOR[m.status]}`}>{MISSION_STATUS_LABEL[m.status]}</span>
      </div>
      <p className={"mt-1 text-xs " + (queueReason(m, now) === "late" ? "font-semibold text-red-700" : "text-muted")}>Échéance : {dayFmt.format(new Date(`${m.dueOn}T00:00:00Z`))}{queueReason(m, now) === "late" ? " (en retard)" : ""}</p>
      <p className="mt-2 break-words text-ink-2">{m.content.brief}</p>
      <p className="mt-1 break-words text-ink-2"><b>Livrable attendu :</b> {m.content.deliverable}</p>
      {reason && <p className="mt-2 break-words rounded-lg bg-amber-50 px-3 py-2 text-amber-900">Bloquée : {reason}</p>}
      {files.length > 0 && (
        <ul className="mt-2 grid gap-1 rounded-lg bg-slate-50 px-3 py-2 text-ink-2">
          {files.map((d, i) => <li key={i} className="break-words">{[d.ref, d.note].filter(Boolean).join(" · ")}</li>)}
        </ul>
      )}
      {(m.status === "delivered" || m.verdict !== "pending") && <p className="mt-2 text-xs text-muted">Verdict d’EBOS : <b>{VERDICT_LABEL[m.verdict as Verdict] ?? VERDICT_LABEL.pending}</b></p>}

      {next.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {button("started", m.status === "received" ? "Commencer" : "Reprendre", m.status === "delivered" ? ghost : primary)}
          {button("closed", "Clore", primary)}
          {next.includes("delivered") && (
            <details className="w-full">
              <summary className={`${ghost} w-fit cursor-pointer list-none`}>Livrer</summary>
              <form action={moveMissionAction} className="mt-2 grid gap-2">
                <input type="hidden" name="id" value={m.id} />
                <input type="hidden" name="to" value="delivered" />
                <label className="grid gap-1 text-xs text-muted">Référence (numéro, adresse publique)<input name="ref" maxLength={NOTE_MAX} className={field} /></label>
                <label className="grid gap-1 text-xs text-muted">Note<textarea name="note" rows={2} maxLength={NOTE_MAX} className={field} /></label>
                <p className="text-xs text-muted">{files.length ? "Les livrables déjà joints suffisent ; ajoutez une note si besoin." : "Une note ou une référence est nécessaire."} Jamais de nom ni de coordonnées : EBOS lit ce texte.</p>
                <SubmitButton className={`${primary} w-fit`}>Marquer livrée</SubmitButton>
              </form>
            </details>
          )}
          {next.includes("blocked") && (
            <details className="w-full">
              <summary className={`${ghost} w-fit cursor-pointer list-none`}>Bloquer</summary>
              <form action={moveMissionAction} className="mt-2 grid gap-2">
                <input type="hidden" name="id" value={m.id} />
                <input type="hidden" name="to" value="blocked" />
                <label className="grid gap-1 text-xs text-muted">Pourquoi ? EBOS lit ce texte : jamais de nom ni de coordonnées.<textarea name="note" rows={2} required maxLength={NOTE_MAX} className={field} /></label>
                <SubmitButton className={`${primary} w-fit`}>Marquer bloquée</SubmitButton>
              </form>
            </details>
          )}
          {next.includes("cancelled") && (
            <details className="w-full">
              <summary className="w-fit cursor-pointer list-none text-xs text-muted underline">Annuler cette mission</summary>
              <div className="mt-2 flex flex-wrap items-center gap-2"><span className="text-xs text-muted">C’est définitif.</span>{button("cancelled", "Oui, annuler", ghost)}</div>
            </details>
          )}
        </div>
      )}
    </li>
  );
}

/** EBOS's weekly missions: what the approved plan asks of each brand, and where Ben is with it. */
export default async function MissionsPage({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  const { ok, erreur } = await searchParams;
  const now = new Date();
  const brands = await Promise.all(MISSION_BRANDS.map(async (brand) => ({ brand, missions: await listMissions(brand, { take: 30 }) })));

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-8">
      <Link href="/admin" className="text-sm text-muted">← Administration</Link>
      <h1 className="mt-3 flex items-center gap-2 text-2xl font-bold"><Target className="size-6 shrink-0 text-accent" aria-hidden />Missions EBOS</h1>
      <p className="mt-1 text-sm text-muted">Ce que le plan de la semaine que vous avez approuvé demande à chaque marque. Une mission n’autorise ni dépense, ni publication, ni message : tout suit vos règles habituelles.</p>
      {ok && <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">{ok}</p>}
      {erreur && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{erreur}</p>}

      {brands.map(({ brand, missions }) => {
        const done = (m: Mission) => m.status === "closed" || m.status === "cancelled";
        const open = missions.filter((m) => !done(m));
        const past = missions.filter(done);
        return (
          <section key={brand} className="mt-6">
            <h2 className="text-lg font-bold">{MISSION_BRAND_LABEL[brand]}</h2>
            {open.length ? <ul className="mt-2 grid gap-2">{open.map((m) => <MissionCard key={m.id} m={m} now={now} />)}</ul> : <p className="mt-2 text-sm text-muted">Aucune mission en cours.</p>}
            {past.length > 0 && (
              <details className="mt-2">
                <summary className="cursor-pointer text-sm text-muted">Terminées ({past.length})</summary>
                <ul className="mt-2 grid gap-2">{past.map((m) => <MissionCard key={m.id} m={m} now={now} />)}</ul>
              </details>
            )}
          </section>
        );
      })}
    </main>
  );
}
