import { GraduationCap, Rocket } from "lucide-react";
import Link from "next/link";

import { SubmitButton } from "@/components/admin/SubmitButton";
import { CohortGauge } from "@/components/cohorts/CohortGauge";
import { MANUAL_COHORT_STATUSES, COHORT_STATUS_LABEL as STATUS_LABEL, formatAdmissionDeadline, formatCohortMonth } from "@/lib/cohorts";
import { listCohortsWithGauge, syncCohortStatuses } from "@/lib/cohorts-admin";
import { PROGRAMS, isProgramCode } from "@/lib/programs";

import { createCohort } from "./actions";

export const dynamic = "force-dynamic";

export default async function CohortsPage({ searchParams }: { searchParams: Promise<{ erreur?: string; supprime?: string; vers?: string; n?: string }> }) {
  const { erreur, supprime, vers, n } = await searchParams;
  await syncCohortStatuses();
  const cohorts = await listCohortsWithGauge();

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-8">
      <Link href="/admin" className="text-sm text-[var(--color-muted)]">← Administration</Link>
      <h1 className="mt-3 flex items-center gap-2 text-2xl font-bold"><GraduationCap className="size-6 shrink-0 text-accent" aria-hidden />Cohortes</h1>
      {erreur && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{erreur}</p>}
      {supprime && <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">{supprime} supprimée.{vers ? ` ${n} personne${Number(n) > 1 ? "s" : ""} déplacée${Number(n) > 1 ? "s" : ""} vers ${vers}.` : ""}</p>}

      <Link href="/admin/cohortes/nouvelle" className="mt-5 flex items-center justify-between gap-3 rounded-xl border border-ink bg-white p-4 hover:shadow-[var(--shadow-card)]">
        <span><span className="flex items-center gap-2 font-bold"><Rocket className="size-5 text-accent" aria-hidden />Lancer une cohorte</span><span className="block text-sm text-muted">Objectif, promo, canaux, et le plan de campagne daté de J-60 au premier jour.</span></span>
        <span aria-hidden>→</span>
      </Link>

      <ul className="mt-6 flex flex-col gap-3">
        {cohorts.map((cohort) => (
          <li key={cohort.id}>
            <Link href={`/admin/cohortes/${cohort.id}`} className="block rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-baseline justify-between gap-3">
                <p className="font-semibold">{cohort.program !== "cissp" && <span className="mr-2 rounded bg-accent-soft px-1.5 py-0.5 text-xs font-bold text-accent-ink">{isProgramCode(cohort.program) ? PROGRAMS[cohort.program].shortName : cohort.program}</span>}{cohort.name}</p>
                <span className="text-xs text-[var(--color-muted)]">{STATUS_LABEL[cohort.status]}</span>
              </div>
              <p className="text-sm text-[var(--color-muted)]">
                {formatCohortMonth(cohort.startsAt)} · admissions jusqu’au {formatAdmissionDeadline(cohort.startsAt)} · {cohort.gauge.confirmed} payée{cohort.gauge.confirmed > 1 ? "s" : ""}
                {cohort.gauge.held > 0 && ` · ${cohort.gauge.held} tenue${cohort.gauge.held > 1 ? "s" : ""}`}
                {cohort.gauge.preEngaged > 0 && ` · ${cohort.gauge.preEngaged} pré-engagé${cohort.gauge.preEngaged > 1 ? "s" : ""}`}
              </p>
              <div className="mt-3"><CohortGauge gauge={cohort.gauge} /></div>
            </Link>
          </li>
        ))}
        {cohorts.length === 0 && <li className="text-[var(--color-muted)]">Aucune cohorte. Créez la première ci-dessous.</li>}
      </ul>

      <section className="mt-8 rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="font-semibold">Nouvelle cohorte, sans plan de campagne</h2>
        <form action={createCohort} className="mt-3 grid grid-cols-2 gap-3">
          <label className="col-span-2 flex flex-col gap-1 text-sm">
            <span className="font-medium">Programme</span>
            <select name="program" defaultValue="cissp" className={input}>
              {Object.values(PROGRAMS).map((p) => <option key={p.code} value={p.code}>{p.name} · {p.hours} h sur {p.days} jours</option>)}
            </select>
          </label>
          <label className="col-span-2 flex flex-col gap-1 text-sm">
            <span className="font-medium">Nom</span>
            <input name="name" required placeholder="Cohorte février 2027" className={input} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Début</span>
            <input name="startsAt" type="date" required className={input} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Fin</span>
            <input name="endsAt" type="date" className={input} />
            <span className="text-xs text-[var(--color-muted)]">CISSP : calculée automatiquement (soirs 2 h, mercredi repos, week-ends 5 h 30).</span>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Capacité</span>
            <input name="capacity" type="number" min={1} max={100} defaultValue={10} className={input} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Objectif de places</span>
            <input name="targetSeats" type="number" min={1} max={100} placeholder="= capacité" className={input} />
            <span className="text-xs text-[var(--color-muted)]">Pour le pilotage : la courbe et la prévision visent ce nombre.</span>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Statut</span>
            <select name="status" defaultValue="planned" className={input}>
              {MANUAL_COHORT_STATUSES.map((value) => <option key={value} value={value}>{STATUS_LABEL[value]}</option>)}
            </select>
          </label>
          <div className="col-span-2 flex justify-end">
            <SubmitButton type="submit" className="rounded-lg bg-[var(--color-accent)] px-4 py-2.5 font-semibold text-white">Créer</SubmitButton>
          </div>
        </form>
      </section>
    </main>
  );
}

const input = "rounded-lg border border-slate-300 px-3 py-2 text-base";
