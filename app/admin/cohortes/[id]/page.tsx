import { BadgeDollarSign, CalendarDays, Clapperboard, ClipboardCheck, FileText, Gauge, GraduationCap, Megaphone, Send, TicketPercent, Trash2, Video } from "lucide-react";
import { SubmitButton } from "@/components/admin/SubmitButton";
import { PARTICIPANTS } from "@/lib/documents";
import Link from "next/link";
import { notFound } from "next/navigation";

import { CampaignPlan } from "@/components/admin/campaign/CampaignPlan";
import { CampaignWizard } from "@/components/admin/campaign/CampaignWizard";
import { SeeAlso } from "@/components/admin/SeeAlso";
import { CohortGauge } from "@/components/cohorts/CohortGauge";
import { DEFAULT_CAMPAIGN, buildCampaignPlan, readCampaign } from "@/lib/campaign";
import { COHORT_STATUS_LABEL as STATUS_LABEL, MANUAL_COHORT_STATUSES, buildGauge, cohortHasStarted } from "@/lib/cohorts";
import { syncCohortStatuses } from "@/lib/cohorts-admin";
import { prisma } from "@/lib/db";
import { clockLabel } from "@/lib/personal-schedule";
import { loadLimits, plannerUrl } from "@/lib/personal-schedule-send";
import { PROGRAMS } from "@/lib/programs";
import { formatUsdCents } from "@/lib/pricing";

import { deleteCohort, saveCampaign, sendCohortOnboarding, updateCohort } from "../actions";
import { invitePersonalAction, saveLimitsAction } from "./calendriers/actions";

export const dynamic = "force-dynamic";

const toInputDate = (date: Date) => date.toISOString().slice(0, 10);

export default async function CohortPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; erreur?: string; envoi?: string; arenvoyer?: string }>;
}) {
  const { id } = await params;
  const { ok, erreur, envoi, arenvoyer } = await searchParams;
  await syncCohortStatuses();
  const cohort = await prisma.cohort.findUnique({
    where: { id: Number(id) },
    include: {
      registrations: {
        orderBy: { createdAt: "desc" },
        include: { lead: { select: { id: true, firstName: true, lastName: true, email: true, country: true } } },
      },
    },
  });
  if (!cohort) notFound();

  const paid = cohort.registrations.filter((r) => r.status === "paid");
  const pending = cohort.registrations.filter((r) => r.status !== "paid" && r.status !== "refunded");
  const held = await prisma.seatHold.count({ where: { cohortId: cohort.id, releasedAt: null, expiresAt: { gt: new Date() } } });
  const gauge = buildGauge({ capacity: cohort.capacity, confirmed: paid.length, preEngaged: 0, held });
  const peopleInside = new Set([
    ...cohort.registrations.map((r) => r.lead.id),
    ...(await prisma.seatHold.findMany({ where: { cohortId: cohort.id, releasedAt: null, expiresAt: { gt: new Date() } }, select: { leadId: true } })).map((h) => h.leadId),
  ]).size;
  const documents = await prisma.document.findMany({ where: { program: cohort.program, active: true, audience: PARTICIPANTS }, orderBy: { createdAt: "asc" }, select: { id: true, name: true } });
  const onboardingLogs = paid.length
    ? await prisma.actionLog.findMany({ where: { leadId: { in: paid.map((r) => r.lead.id) }, type: "onboarding_sent" }, orderBy: { createdAt: "desc" }, select: { payload: true, createdAt: true } })
    : [];
  const onboardedAt = new Map<number, Date>();
  for (const log of onboardingLogs) {
    const registrationId = (log.payload as { registrationId?: number } | null)?.registrationId;
    if (typeof registrationId === "number" && !onboardedAt.has(registrationId)) onboardedAt.set(registrationId, log.createdAt);
  }
  const notOnboarded = paid.filter((r) => !onboardedAt.has(r.id)).length;
  const [personal, limits] = await Promise.all([
    prisma.personalSchedule.findMany({ where: { cohortId: cohort.id }, select: { id: true, leadId: true, status: true, token: true, sentAt: true } }),
    loadLimits(),
  ]);
  const personalOf = new Map(personal.map((p) => [p.leadId, p]));
  const destinations = await prisma.cohort.findMany({
    where: { program: cohort.program, status: { not: "done" }, id: { not: cohort.id } },
    orderBy: { startsAt: "asc" },
    select: { id: true, name: true, startsAt: true, capacity: true, _count: { select: { registrations: { where: { status: "paid" } } } } },
  });

  const locked = cohortHasStarted(cohort, new Date());
  const now = new Date();
  const campaign = readCampaign(cohort.campaign);
  const plan = campaign ? buildCampaignPlan({ program: cohort.program, startsAt: cohort.startsAt, endsAt: cohort.endsAt, goal: cohort.targetSeats ?? cohort.capacity }, campaign) : null;
  const campaignDone = new Set(
    (await prisma.actionLog.findMany({ where: { type: "campaign_done" }, select: { payload: true } }))
      .map((l) => l.payload as { cohortId?: number; key?: string } | null)
      .filter((p) => p?.cohortId === cohort.id)
      .map((p) => p!.key!),
  );
  const toDate = (d: Date) => d.toISOString().slice(0, 10);

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-8">
      <Link href="/admin/cohortes" className="text-sm text-[var(--color-muted)]">← Cohortes</Link>
      <h1 className="mt-3 flex items-center gap-2 text-2xl font-bold"><GraduationCap className="size-6 shrink-0 text-accent" aria-hidden />{cohort.name}</h1>
      {ok && <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">Enregistré.</p>}
      {arenvoyer && <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">Nouvelle date de début : {arenvoyer} invitation{Number(arenvoyer) > 1 ? "s" : ""} Meet déjà envoyée{Number(arenvoyer) > 1 ? "s sont" : " est"} encore à l&apos;ancienne date. Ouvrez <Link href={`/admin/cohortes/${id}/sessions`} className="underline">Sessions en ligne</Link> et envoyez une nouvelle invitation pour chaque jour marqué « À renvoyer » : l&apos;ancienne sera annulée.</p>}
      {erreur && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{erreur}</p>}
      {envoi && <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">{envoi}</p>}

      <div className="mt-4"><CohortGauge gauge={gauge} /></div>
      <SeeAlso
        title="Pour cette cohorte"
        links={[
          { href: `/admin/pilotage?c=${cohort.id}`, label: "Pilotage et courbe", icon: Gauge },
          { href: `/admin/marketing?cohorte=${cohort.id}`, label: "Marketing", icon: Megaphone },
          { href: `/admin/marketing/calendrier?cohorte=${cohort.id}`, label: "Calendrier", icon: CalendarDays },
          { href: `/admin/publicite?c=${cohort.id}`, label: "Pub payante", icon: BadgeDollarSign },
          { href: "/admin/promos", label: "Codes promo", icon: TicketPercent },
          { href: "/admin/evaluations", label: "Évaluations", icon: ClipboardCheck },
        ]}
      />

      <form action={updateCohort} className="mt-6 grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <input type="hidden" name="id" value={cohort.id} />
        {locked && (
          <p className="col-span-2 rounded-lg bg-slate-50 px-3 py-2 text-sm text-ink-2">
            Cohorte {cohort.status === "done" ? "terminée" : "commencée"} : dates, programme, capacité et statut sont verrouillés (le plan de lecture, les sessions Meet et les e-mails envoyés en dépendent). Seul le nom reste modifiable.
          </p>
        )}
        <label className="col-span-2 flex flex-col gap-1 text-sm">
          <span className="font-medium">Programme</span>
          <select key={String(cohort.program)} name="program" defaultValue={cohort.program} disabled={locked} className={input}>
            {Object.values(PROGRAMS).map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}
          </select>
        </label>
        <label className="col-span-2 flex flex-col gap-1 text-sm">
          <span className="font-medium">Nom</span>
          <input name="name" defaultValue={cohort.name} required className={input} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Début</span>
          <input name="startsAt" type="date" defaultValue={toInputDate(cohort.startsAt)} required disabled={locked} className={input} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Fin</span>
          <input name="endsAt" type="date" defaultValue={toInputDate(cohort.endsAt)} disabled={locked} className={input} />
            <span className="text-xs text-[var(--color-muted)]">CISSP : calculée automatiquement (soirs 2 h, mercredi repos, week-ends 5 h 30).</span>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Capacité</span>
          <input name="capacity" type="number" min={1} max={100} defaultValue={cohort.capacity} disabled={locked} className={input} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Objectif de places</span>
          <input name="targetSeats" type="number" min={1} max={100} defaultValue={cohort.targetSeats ?? ""} placeholder="= capacité" disabled={locked} className={input} />
          <span className="text-xs text-[var(--color-muted)]">Pour le pilotage : la courbe et la prévision visent ce nombre.</span>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Statut</span>
          {locked || cohort.status === "full" ? (
            <>
              <input type="hidden" name="status" value="open" />
              <span className={`${input} bg-slate-50 font-semibold`}>{STATUS_LABEL[cohort.status]}</span>
              <span className="text-xs text-[var(--color-muted)]">Automatique : {cohort.status === "full" ? "toutes les places sont payées ; repasse en « Inscriptions ouvertes » si une place se libère." : cohort.status === "done" ? "dernier jour passé." : "le premier jour est arrivé ; « Terminée » après le dernier jour."}</span>
            </>
          ) : (
            <>
              <select key={String(cohort.status)} name="status" defaultValue={cohort.status} className={input}>
                {MANUAL_COHORT_STATUSES.map((value) => <option key={value} value={value}>{STATUS_LABEL[value]}</option>)}
              </select>
              <span className="text-xs text-[var(--color-muted)]">Ensuite automatique : « Complète » quand la capacité est payée, « En cours » le premier jour, « Terminée » après le dernier.</span>
            </>
          )}
        </label>
        <div className="col-span-2 flex justify-end">
          <SubmitButton type="submit" className="rounded-lg bg-[var(--color-accent)] px-4 py-2.5 font-semibold text-white">Enregistrer</SubmitButton>
        </div>
      </form>

      <section id="campagne" className="mt-8 rounded-xl border border-line bg-white p-4">
        <h2 className="font-semibold">Plan de campagne</h2>
        {plan ? (
          <div className="mt-3"><CampaignPlan plan={plan} done={campaignDone} now={now} /></div>
        ) : (
          <p className="mt-1 text-sm text-muted">Pas encore de plan : choisissez la promo et les canaux ci-dessous, le plan daté de J-60 au premier jour se calcule.</p>
        )}
        {!locked && (
          <details className="mt-4" open={!plan}>
            <summary className="cursor-pointer text-sm font-semibold">{plan ? "Modifier la promo et les canaux" : "Régler la campagne"}</summary>
            <div className="mt-3">
              <CampaignWizard
                mode="edit"
                action={saveCampaign}
                cohortId={cohort.id}
                programs={[{ code: cohort.program, name: PROGRAMS[cohort.program].name, days: PROGRAMS[cohort.program].days }]}
                initial={{ program: cohort.program, name: cohort.name, startsAt: toDate(cohort.startsAt), endsAt: toDate(cohort.endsAt), capacity: cohort.capacity, targetSeats: cohort.targetSeats ? String(cohort.targetSeats) : "", status: cohort.status }}
                campaign={campaign ?? DEFAULT_CAMPAIGN}
              />
            </div>
          </details>
        )}
      </section>

      {cohort.program === "cissp" && (
        <Link href={`/admin/cohortes/${cohort.id}/sessions`} className="mt-8 flex items-center justify-between gap-3 rounded-xl border border-line bg-white p-4 text-sm hover:border-accent">
          <span><span className="flex items-center gap-2 font-semibold"><Video className="size-4 text-accent" aria-hidden />Sessions en ligne (Google Meet)</span><span className="mt-0.5 block text-muted">Envoyer l&apos;invitation de chaque jour aux participants, avec le contenu de la session.</span></span>
          <span className="font-semibold text-accent-ink">Ouvrir →</span>
        </Link>
      )}
      {cohort.program === "cissp" && (
        <Link href={`/admin/replays?cohorte=${cohort.id}`} className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-line bg-white p-4 text-sm hover:border-accent">
          <span><span className="flex items-center gap-2 font-semibold"><Clapperboard className="size-4 text-accent" aria-hidden />Vidéothèque</span><span className="mt-0.5 block text-muted">Publier aux inscrits de cette cohorte les enregistrements de la vidéothèque (rangés par module) et leurs labs ZIP, pour tous ou une sélection.</span></span>
          <span className="font-semibold text-accent-ink">Ouvrir →</span>
        </Link>
      )}

      <section className="mt-8 rounded-xl border border-line bg-white p-4 text-sm">
        <h2 className="flex items-center gap-2 font-semibold"><FileText className="size-4 text-accent" aria-hidden />Documents de préparation</h2>
        <p className="mt-1 text-muted">
          Un e-mail par inscrit, avec {cohort.program === "cissp" ? "le lien du plan de lecture daté pour cette cohorte" : "les documents"}{documents.length > 0 ? `${cohort.program === "cissp" ? " et " : " : "}${documents.map((d) => d.name).join(", ")}` : cohort.program === "cissp" ? " (aucun fichier actif pour l’instant)" : " : aucun document actif pour l’instant"}. <Link href="/admin/documents" className="underline">Gérer les documents</Link>.
        </p>
        {paid.length === 0 ? (
          <p className="mt-2 text-muted">Aucun inscrit payé pour l&apos;instant.</p>
        ) : cohort.program !== "cissp" && documents.length === 0 ? null : (
          <form action={sendCohortOnboarding} className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <input type="hidden" name="cohortId" value={cohort.id} />
            <span className="text-muted">{notOnboarded === 0 ? "Tous les inscrits les ont déjà reçus. Renvoi possible inscrit par inscrit ci-dessous." : `${notOnboarded} inscrit${notOnboarded > 1 ? "s" : ""} ne les ${notOnboarded > 1 ? "ont" : "a"} pas encore reçus.`}</span>
            {notOnboarded > 0 && <SubmitButton className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 font-semibold text-white"><Send className="size-4" aria-hidden />Envoyer à {notOnboarded > 1 ? `ces ${notOnboarded} inscrits` : "cet inscrit"}</SubmitButton>}
          </form>
        )}
      </section>

      <section className="mt-8">
        <h2 className="font-semibold">Inscrits ({paid.length})</h2>
        <ul className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
          {paid.map((r) => (
            <li key={r.id} className="flex items-center justify-between px-4 py-2.5 text-sm">
              <Link href={`/admin/leads/${r.lead.id}`} className="font-medium underline-offset-2 hover:underline">
                {r.lead.firstName} {r.lead.lastName} <span className="text-[var(--color-muted)]">· {r.lead.country}</span>
              </Link>
              <span className="flex items-center gap-2 text-[var(--color-muted)]">
                {formatUsdCents(r.amountUsd)} · {r.method} · {r.paidAt?.toLocaleDateString("fr-FR")}
                {r.balanceUsd > 0 && !r.balancePaidAt && <span className="font-semibold text-amber-800">· solde {formatUsdCents(r.balanceUsd)} dû</span>}
                <form action={sendCohortOnboarding}>
                  <input type="hidden" name="cohortId" value={cohort.id} />
                  <input type="hidden" name="leadId" value={r.lead.id} />
                  <SubmitButton title={onboardedAt.has(r.id) ? `Documents envoyés le ${onboardedAt.get(r.id)?.toLocaleDateString("fr-FR")} · renvoyer` : "Envoyer les documents de préparation"} className={"inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-semibold " + (onboardedAt.has(r.id) ? "border-line text-muted" : "border-accent text-accent")}>
                    <Send className="size-3" aria-hidden />{onboardedAt.has(r.id) ? `Envoyé le ${onboardedAt.get(r.id)?.toLocaleDateString("fr-FR")}` : "Envoyer les documents"}
                  </SubmitButton>
                </form>
                {cohort.program === "cissp" && <PersonalControl cohortId={cohort.id} leadId={r.lead.id} firstName={r.lead.firstName} schedule={personalOf.get(r.lead.id) ?? null} />}
              </span>
            </li>
          ))}
          {paid.length === 0 && <li className="px-4 py-3 text-sm text-[var(--color-muted)]">Aucune place payée pour l&apos;instant.</li>}
        </ul>
      </section>

      {cohort.program === "cissp" && (
        <section className="mt-6 rounded-xl border border-line bg-white p-4 text-sm">
          <h2 className="font-semibold">Calendriers personnels</h2>
          <p className="mt-1 text-muted">Pour un inscrit qui ne peut pas suivre le calendrier de la cohorte : « Calendrier perso » lui envoie un lien pour choisir ses jours sur un mois (semaine dès 16 h, week-end dès 10 h, heure de Montréal ; vos jours pris sont fermés). Vous confirmez ensuite sa proposition.</p>
          <form action={saveLimitsAction} className="mt-3 flex flex-wrap items-end gap-3">
            <input type="hidden" name="cohortId" value={cohort.id} />
            <label className="flex flex-col gap-1 font-medium">Fin au plus tard, en semaine
              <select key={String(limits.latestEndWeekday)} name="latestEndWeekday" defaultValue={limits.latestEndWeekday} className={input}>{range(18 * 60, 24 * 60).map((m) => <option key={m} value={m}>{clockLabel(m)}</option>)}</select></label>
            <label className="flex flex-col gap-1 font-medium">Fin au plus tard, le week-end
              <select key={String(limits.latestEndWeekend)} name="latestEndWeekend" defaultValue={limits.latestEndWeekend} className={input}>{range(16 * 60 + 30, 24 * 60).map((m) => <option key={m} value={m}>{clockLabel(m)}</option>)}</select></label>
            <span className="pb-2 text-xs text-muted">heure de Montréal</span>
            <SubmitButton className="rounded-lg border border-line bg-white px-3 py-2 font-semibold">Enregistrer</SubmitButton>
          </form>
        </section>
      )}

      {pending.length > 0 && (
        <section className="mt-6">
          <h2 className="font-semibold">En attente de paiement ({pending.length})</h2>
          <ul className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
            {pending.map((r) => (
              <li key={r.id} className="flex items-center justify-between px-4 py-2.5 text-sm">
                <span>{r.lead.firstName} {r.lead.lastName}</span>
                <span className="text-[var(--color-muted)]">{r.reference} · {r.status === "pending_manual" ? "à confirmer" : "en cours"}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <details className="mt-10 rounded-xl border border-red-200 bg-white p-4 text-sm">
        <summary className="flex cursor-pointer items-center gap-2 font-semibold text-red-800"><Trash2 className="size-4" aria-hidden />Supprimer cette cohorte</summary>
        <form action={deleteCohort} className="mt-3 grid gap-3">
          <input type="hidden" name="id" value={cohort.id} />
          {peopleInside === 0 ? (
            <p className="text-muted">Personne n&apos;est inscrit ni en attente dans cette cohorte : elle peut être supprimée directement.</p>
          ) : destinations.length === 0 ? (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-amber-900">{peopleInside} personne{peopleInside > 1 ? "s" : ""} dans cette cohorte (payées, en attente ou place tenue). Créez d&apos;abord la cohorte {PROGRAMS[cohort.program].name} qui les accueillera, puis revenez ici.</p>
          ) : (
            <>
              <p className="text-ink-2">{peopleInside} personne{peopleInside > 1 ? "s" : ""} dans cette cohorte ({paid.length} payée{paid.length > 1 ? "s" : ""}, les autres en attente ou avec une place tenue). Elles passent toutes dans la cohorte choisie, avec leur paiement et leur référence. Aucun e-mail ne part : prévenez-les vous-même avant.</p>
              <label className="flex flex-col gap-1"><span className="font-medium">Déplacer les personnes vers</span>
                <select name="targetId" required className={input}>
                  {destinations.map((d) => <option key={d.id} value={d.id}>{d.name} · {d.startsAt.toLocaleDateString("fr-FR", { timeZone: "UTC" })} · {d._count.registrations}/{d.capacity} payées</option>)}
                </select></label>
            </>
          )}
          {(peopleInside === 0 || destinations.length > 0) && (
            <>
              <label className="flex items-start gap-2"><input type="checkbox" name="confirm" required className="mt-1" /> {peopleInside === 0 ? "Je confirme la suppression de cette cohorte." : "J’ai prévenu les personnes concernées de leur changement de cohorte, et je confirme la suppression."}</label>
              <div className="flex justify-end"><SubmitButton className="rounded-lg bg-red-700 px-4 py-2 font-semibold text-white">{peopleInside === 0 ? "Supprimer la cohorte" : "Déplacer et supprimer"}</SubmitButton></div>
            </>
          )}
        </form>
      </details>
    </main>
  );
}

const input = "rounded-lg border border-slate-300 px-3 py-2 text-base";

const range = (from: number, to: number) => Array.from({ length: Math.floor((to - from) / 30) + 1 }, (_, i) => from + i * 30);

/** A paid participant's personal calendar: send the link, or open the proposal (Ben, 04/10). */
function PersonalControl({ cohortId, leadId, firstName, schedule }: { cohortId: number; leadId: number; firstName: string; schedule: { id: number; status: string; token: string; sentAt: Date } | null }) {
  const chip = "inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-semibold";
  if (schedule && (schedule.status === "proposed" || schedule.status === "confirmed")) {
    return <Link href={`/admin/cohortes/${cohortId}/calendriers/${schedule.id}`} className={`${chip} ${schedule.status === "proposed" ? "border-amber-500 bg-amber-50 text-amber-900" : "border-accent text-accent-ink"}`}>{schedule.status === "proposed" ? "Calendrier à confirmer →" : "Calendrier perso ✓"}</Link>;
  }
  return (
    <details className="relative">
      <summary className={`${chip} cursor-pointer list-none border-line text-muted`}>{schedule ? (schedule.status === "refused" ? "Calendrier refusé" : `Calendrier perso · lien du ${schedule.sentAt.toLocaleDateString("fr-FR")}`) : "Calendrier perso"}</summary>
      <form action={invitePersonalAction} className="absolute right-0 z-10 mt-1 grid w-72 gap-2 rounded-lg border border-line bg-white p-3 text-xs text-ink shadow-lg">
        <input type="hidden" name="cohortId" value={cohortId} />
        <input type="hidden" name="leadId" value={leadId} />
        <p>{schedule ? `Renvoyer le lien à ${firstName} ? Le mois repart d'aujourd'hui.` : `Envoyer à ${firstName} le lien pour choisir ses propres jours sur un mois ?`}</p>
        {schedule && <p className="break-all text-muted">{plannerUrl(schedule.token)}</p>}
        <SubmitButton className="rounded-md bg-accent px-3 py-1.5 font-semibold text-white">{schedule ? "Renvoyer le lien" : "Envoyer le lien"}</SubmitButton>
      </form>
    </details>
  );
}
