import { MessageCircleQuestion, ShieldCheck, BellRing, Lightbulb, Bot, Building2, Rocket, CalendarCheck, Clapperboard, CalendarPlus, Flame, GraduationCap, LayoutDashboard, type LucideIcon, Megaphone, MessageSquareText, PhoneCall, RefreshCw, Target, Timer, Users, Wallet } from "lucide-react";
import Link from "next/link";

import { SubmitButton } from "@/components/admin/SubmitButton";
import { ShortList } from "@/components/admin/ShortList";
import { heatColor } from "@/lib/scoring";

import { auth } from "@/auth";
import { AdminNav } from "@/components/admin/AdminNav";
import { IncidentsBanner } from "@/components/admin/health/IncidentsBanner";
import { loadQueue } from "@/lib/action-queue";
import { calendarHealth } from "@/lib/calendar/google";
import { prisma } from "@/lib/db";
import { MISSION_BRAND_LABEL } from "@/lib/ebos/missions";
import { loadGuardrails } from "@/lib/guardrails-server";
import { loadOpenIncidents } from "@/lib/integration-alerts-server";
import { waMeLink } from "@/lib/messaging/templates";
import { formatUsdCents } from "@/lib/pricing";
import { balanceUrl } from "@/lib/registration";

import { markQuestionAnswered, confirmBalancePayment, confirmManualPayment, unfinishedHandled, followupPostpone, followupSent, inviteToBook, markCallOutcome, releaseHoldAction } from "./actions";
import { markCampaignDone } from "./cohortes/actions";
import { markBetDone } from "./analyste/actions";
import { adjustmentAction, closePlanItemAction } from "./cycle/actions";
import { markSessionOutcome, remindSessionBooking } from "./conseil/actions";

export const dynamic = "force-dynamic";

const MISSION_REASON = { new: "nouvelle", due: "à finir bientôt", late: "en retard", rejected: "refusée par EBOS, à reprendre" } as const;
const READINESS: Record<string, string> = { ready: "Éligible", conditional: "Associate", not_yet: "Fondations (CC)" };

/**
 * Admin home = the day's queue (SPECS A6). Three numbers, then the actions in
 * priority order, each with its button. Nothing else to open to run the day.
 */
export default async function AdminHomePage() {
  const soon = new Date(Date.now() + 3 * 86_400_000);
  const [session, { items, kpis }, agenda, guardrails, adminDue, incidents] = await Promise.all([
    auth(),
    loadQueue(),
    calendarHealth(),
    loadGuardrails(),
    Promise.all([
      prisma.adminDeadline.count({ where: { doneAt: null, dueAt: { lte: soon } } }),
      prisma.privacyRequest.count({ where: { doneAt: null, dueAt: { lte: new Date(Date.now() + 7 * 86_400_000) } } }),
    ]).catch(() => [0, 0] as const),
    loadOpenIncidents(),
  ]);
  const questions = await prisma.siteQuestion.findMany({ where: { answeredAt: null }, orderBy: { createdAt: "asc" }, take: 20 }).catch(() => []);
  const groups = {
    review: items.filter((i) => i.kind === "review"),
    call: items.filter((i) => i.kind === "call"),
    followup: items.filter((i) => i.kind === "followup"),
    payment: items.filter((i) => i.kind === "payment"),
    balance: items.filter((i) => i.kind === "balance"),
    unfinished: items.filter((i) => i.kind === "unfinished"),
    campaign: items.filter((i) => i.kind === "campaign"),
    analyst: items.filter((i) => i.kind === "analyst"),
    cycle: items.filter((i) => i.kind === "cycle"),
    missions: items.filter((i) => i.kind === "ebos_mission"),
    adjust: items.filter((i) => i.kind === "cycle_adjust"),
    ready: items.filter((i) => i.kind === "ready_post"),
    mcp: items.filter((i) => i.kind === "mcp" || i.kind === "approval_locked"),
    drafts: items.filter((i) => i.kind === "drafts"),
    hot: items.filter((i) => i.kind === "hot"),
    hold: items.filter((i) => i.kind === "hold"),
    personal: items.filter((i) => i.kind === "personal"),
    replay: items.filter((i) => i.kind === "replay"),
    quote: items.filter((i) => i.kind === "quote"),
    enterprise: items.filter((i) => i.kind === "enterprise"),
    session: items.filter((i) => i.kind === "session"),
  };

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-8">
      <div className="flex items-baseline justify-between gap-3">
        <h1 className="flex items-center gap-2 text-2xl font-bold"><LayoutDashboard className="size-6 text-accent" aria-hidden />Aujourd&apos;hui</h1>
        <span className="text-xs text-muted">{session?.user?.email}</span>
      </div>

      <IncidentsBanner incidents={incidents} />

      {guardrails.stopped && (
        <p role="alert" className="mt-4 rounded-xl border border-red-300 bg-red-50 p-3.5 text-sm text-red-900">
          <b>Arrêt général en cours : aucun message automatique ne part.</b>{" "}
          <Link href="/admin/garde-fous" className="font-semibold underline">Relancer dans Garde-fous</Link>
        </p>
      )}

      {adminDue[0] + adminDue[1] > 0 && (
        <p role="alert" className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-sm text-amber-950">
          <b>{[adminDue[0] ? `${adminDue[0]} échéance${adminDue[0] > 1 ? "s" : ""} dans moins de 3 jours` : "", adminDue[1] ? `${adminDue[1]} demande${adminDue[1] > 1 ? "s" : ""} sur les données à traiter cette semaine` : ""].filter(Boolean).join(" · ")}.</b>{" "}
          <Link href="/admin/administratif" className="font-semibold underline">Ouvrir Administratif</Link>
        </p>
      )}

      {agenda !== "ok" && (
        <p role="alert" className="mt-4 rounded-xl border border-red-300 bg-red-50 p-3.5 text-sm text-red-900">
          <b>{agenda === "revoked" ? "Google a déconnecté votre agenda." : agenda === "not_connected" ? "L'agenda Google n'est pas connecté." : "L'agenda Google ne répond pas."}</b>{" "}
          La prise de rendez-vous est fermée sur le site tant que ce n&apos;est pas réglé.{" "}
          <Link href="/admin/parametres/google" className="font-semibold underline">{agenda === "unreachable" ? "Vérifier la connexion" : "Reconnecter l'agenda"}</Link>
        </p>
      )}

      <div className="mt-4 grid grid-cols-3 gap-2">
        <Kpi icon={Users} label="Leads cette semaine" value={String(kpis.leadsThisWeek)} />
        <Kpi icon={CalendarCheck} label="RDV cette semaine" value={String(kpis.callsThisWeek)} />
        <Kpi icon={GraduationCap} label={kpis.cohortName ?? "Cohorte"} value={`${kpis.confirmed} / ${kpis.capacity}`} />
      </div>

      {items.length === 0 && <p className="mt-8 rounded-xl border border-line bg-white p-4 text-muted">Rien à faire aujourd&apos;hui. La prospection continue : deux publications par semaine, les groupes, les anciens participants.</p>}

      <div id="questions" />
      <Group icon={MessageCircleQuestion} title="Questions des visiteurs" count={questions.length}>
        {questions.map((q) => (
          <li key={`q${q.id}`} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-white px-3.5 py-3">
            <span className="min-w-0 text-sm"><b>{q.email}</b><span className="block text-xs text-muted">{q.question.length > 160 ? `${q.question.slice(0, 160)}…` : q.question}</span></span>
            <span className="flex gap-1.5">
              <a href={`mailto:${q.email}?subject=${encodeURIComponent("Votre question")}&body=${encodeURIComponent(`Bonjour,\n\nVous nous avez demandé : « ${q.question.slice(0, 300)} »\n\n`)}`} className={primary}>Répondre</a>
              <form action={markQuestionAnswered}><input type="hidden" name="id" value={q.id} /><SubmitButton className="rounded-lg border border-line px-3 py-1.5 text-sm font-semibold">Répondu</SubmitButton></form>
            </span>
          </li>
        ))}
      </Group>

      <Group icon={ShieldCheck} title="Demandes de Claude à valider" count={groups.mcp.reduce((n, i) => n + (i.kind === "mcp" ? i.count : 1), 0)}>
        {groups.mcp.map((i) => i.kind === "approval_locked" && (
          <li key="approval_locked" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-300 bg-red-50 px-3.5 py-3">
            <span className="text-sm"><b>Validation par code verrouillée jusqu’à {new Date(i.until).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Abidjan" })} UTC</b><span className="block text-xs text-muted">5 codes faux en 15 minutes. Si ce n’était pas vous, réinitialisez votre code.</span></span>
            <Link href="/admin/mcp/delegation#code" className={primary}>Voir</Link>
          </li>
        ))}
        {groups.mcp.map((i) => i.kind === "mcp" && (
          <li key="mcp" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-white px-3.5 py-3">
            <span className="text-sm"><b>{i.count} demande{i.count > 1 ? "s" : ""} préparée{i.count > 1 ? "s" : ""} par Claude</b><span className="block text-xs text-muted">paiement, envoi, publication, prix ou suppression : rien ne se fait sans votre clic</span></span>
            <Link href="/admin/mcp/demandes" className={primary}>Relire</Link>
          </li>
        ))}
      </Group>

      <Group icon={MessageSquareText} title="Messages de relance à valider" count={groups.review.length}>
        {groups.review.map((i) => i.kind === "review" && (
          <Row key={`r${i.id}`} name={i.name} meta={`${i.country} · ${READINESS[i.readiness]} · ${i.late ? `en attente depuis ${i.hoursWaiting} h` : `il y a ${i.hoursWaiting} h`}`} heat={i.heat} late={i.late} leadId={i.leadId}>
            <Link href={`/admin/diagnostics/${i.id}`} className={primary}>Valider</Link>
          </Row>
        ))}
      </Group>

      <Group icon={PhoneCall} title="Appels et séances du jour" count={groups.call.length}>
        {groups.call.map((i) => i.kind === "call" && (
          <Row key={`c${i.bookingId}`} name={i.name} meta={i.consulting ? `${i.when} · Conseil : ${i.consulting.service}${i.consulting.total > 1 ? ` (séance ${i.consulting.number}/${i.consulting.total})` : ""}` : `${i.when} · ${i.readiness ? READINESS[i.readiness] : "sans scanner"}${i.timeline ? ` · ${i.timeline}` : ""}`} heat={i.heat} leadId={i.leadId} note={i.goals}>
            {i.meetUrl && <a href={i.meetUrl} target="_blank" rel="noopener" className={ghost}>Meet</a>}
            {i.consulting ? (
              <form action={markSessionOutcome} className="flex gap-1">
                <input type="hidden" name="bookingId" value={i.bookingId} />
                <select name="outcome" className="rounded-lg border border-line px-2 py-1.5 text-sm" defaultValue="done"><option value="done">Séance faite</option><option value="no_show">Absent</option></select>
                <SubmitButton className={primary}>Marquer</SubmitButton>
              </form>
            ) : (
            <form action={markCallOutcome} className="flex gap-1">
              <input type="hidden" name="bookingId" value={i.bookingId} />
              <select name="outcome" className="rounded-lg border border-line px-2 py-1.5 text-sm" defaultValue="registered">
                <option value="registered">Inscrit</option><option value="to_follow_up">À relancer</option><option value="not_now">Pas maintenant</option><option value="not_qualified">Non qualifié</option><option value="no_show">Absent</option>
              </select>
              <SubmitButton className={primary}>Marquer</SubmitButton>
            </form>
            )}
          </Row>
        ))}
      </Group>

      <Group icon={CalendarPlus} title="Séances payées à réserver" count={groups.session.length}>
        {groups.session.map((i) => i.kind === "session" && (
          <Row key={`s${i.orderId}`} name={i.name} meta={`${i.service} · séance ${i.number}/${i.total} · payée il y a ${i.daysSincePaid} j`} leadId={i.leadId}>
            <form action={remindSessionBooking}><input type="hidden" name="orderId" value={i.orderId} /><SubmitButton className={ghost}>Renvoyer le lien</SubmitButton></form>
          </Row>
        ))}
      </Group>

      <Group icon={BellRing} title="Relances dues" count={groups.followup.length}>
        {groups.followup.map((i) => i.kind === "followup" && (
          <Row key={`f${i.leadId}`} name={i.name} meta={`${i.stage}${i.overdueDays > 0 ? ` · en retard de ${i.overdueDays} j` : ""}`} heat={i.heat} leadId={i.leadId} note={i.emailBody}>
            {i.waLink && <a href={i.waLink} target="_blank" rel="noopener" className={primary}>WhatsApp</a>}
            <a href={`mailto:${i.email}?subject=${encodeURIComponent(i.emailSubject)}&body=${encodeURIComponent(i.emailBody)}`} className={ghost}>E-mail</a>
            <form action={followupSent}><input type="hidden" name="leadId" value={i.leadId} /><input type="hidden" name="channel" value={i.waLink ? "whatsapp" : "email"} /><SubmitButton className={ghost}>Envoyé</SubmitButton></form>
            <form action={followupPostpone}><input type="hidden" name="leadId" value={i.leadId} /><SubmitButton className="px-2 py-1.5 text-sm text-muted underline">Reporter</SubmitButton></form>
          </Row>
        ))}
      </Group>

      <Group icon={Wallet} title="Paiements à confirmer" count={groups.payment.length}>
        {groups.payment.map((i) => i.kind === "payment" && (
          <Row key={`p${i.registrationId}`} name={i.name} meta={`${i.reference} · ${formatUsdCents(i.amountUsd)} · ${i.cohortName} · il y a ${i.ageHours} h`} leadId={i.leadId}>
            <form action={confirmManualPayment} className="flex gap-1">
              <input type="hidden" name="registrationId" value={i.registrationId} />
              <input name="transactionId" placeholder="N° transaction" className="w-32 rounded-lg border border-line px-2 py-1.5 text-sm" />
              <SubmitButton className={primary}>Confirmer</SubmitButton>
            </form>
          </Row>
        ))}
      </Group>

      <Group icon={Megaphone} title="Publications proposées à relire" count={groups.drafts.length}>
        {groups.drafts.map((i) => i.kind === "drafts" && (
          <li key={`d${i.cohortId}`} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-white px-3.5 py-3">
            <span className="text-sm"><b>{i.count} publication{i.count > 1 ? "s" : ""} LinkedIn proposée{i.count > 1 ? "s" : ""}</b><span className="block text-xs text-muted">{i.cohortName} · gardez-en une, donnez-lui un jour, supprimez les autres</span></span>
            <Link href={`/admin/marketing?cohorte=${i.cohortId}&onglet=publications`} className={primary}>Relire</Link>
          </li>
        ))}
      </Group>

      <Group icon={RefreshCw} title="Plan de la semaine : à vous" count={groups.cycle.length}>
        {groups.cycle.map((i) => i.kind === "cycle" && (
          <li key={`c${i.itemId}`} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-white px-3.5 py-3">
            <span className="min-w-0 text-sm"><b>{i.title}</b><span className="block text-xs text-muted">Prévu {i.dayLabel} · {i.details}</span>{i.note && <span className="block text-xs text-amber-900">{i.note}</span>}</span>
            <span className="flex gap-1.5">
              <Link href="/admin/cycle" className={ghost}>Ouvrir</Link>
              <form action={closePlanItemAction}>
                <input type="hidden" name="itemId" value={i.itemId} />
                <input type="hidden" name="from" value="queue" />
                <SubmitButton className={primary}>Fait</SubmitButton>
              </form>
            </span>
          </li>
        ))}
      </Group>

      <Group icon={Target} title="Missions EBOS" count={groups.missions.length}>
        {groups.missions.map((i) => i.kind === "ebos_mission" && (
          <li key={`e${i.missionId}`} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-white px-3.5 py-3">
            <span className="min-w-0 text-sm"><b>{i.title}</b><span className="block text-xs text-muted">{MISSION_BRAND_LABEL[i.brandId]} · échéance le {i.dueOn.split("-").reverse().slice(0, 2).join("/")} · {MISSION_REASON[i.reason]}</span></span>
            <Link href={`/admin/missions#m${i.missionId}`} className={primary}>Ouvrir</Link>
          </li>
        ))}
      </Group>

      <Group icon={RefreshCw} title="Posts prêts à publier (WhatsApp)" count={groups.ready.length}>
        {groups.ready.map((i) => i.kind === "ready_post" && (
          <li key={`r${i.postId}`} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-white px-3.5 py-3">
            <span className="min-w-0 text-sm"><b>{i.firstLine}</b><span className="block text-xs text-muted">{i.channel === "whatsapp_status" ? "Statut WhatsApp" : "Groupe WhatsApp"} · prévu le {i.day.split("-").reverse().slice(0, 2).join("/")} · {i.media === "photo" ? "texte et photo prêts" : i.media === "carousel" ? "texte et carrousel prêts" : "texte et vidéo prêts"}</span></span>
            <Link href={`/admin/marketing?${i.cohortId ? `cohorte=${i.cohortId}&` : ""}onglet=publications`} className={primary}>Copier et publier</Link>
          </li>
        ))}
      </Group>

      <Group icon={RefreshCw} title="Ajustements du plan : à décider" count={groups.adjust.length}>
        {groups.adjust.map((i) => i.kind === "cycle_adjust" && (
          <li key={`ca${i.id}`} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-white px-3.5 py-3">
            <span className="min-w-0 text-sm"><b>{i.text}</b><span className="block text-xs text-muted">{i.why}</span><span className="block text-xs text-muted">{i.reason}</span></span>
            <span className="flex gap-1.5">
              <form action={adjustmentAction}>
                <input type="hidden" name="id" value={i.id} />
                <input type="hidden" name="what" value="refuse" />
                <input type="hidden" name="from" value="queue" />
                <SubmitButton className={ghost}>Refuser</SubmitButton>
              </form>
              <form action={adjustmentAction}>
                <input type="hidden" name="id" value={i.id} />
                <input type="hidden" name="what" value="apply" />
                <input type="hidden" name="from" value="queue" />
                <SubmitButton className={primary}>Appliquer</SubmitButton>
              </form>
            </span>
          </li>
        ))}
      </Group>

      <Group icon={Lightbulb} title="Orientations retenues de l’analyste" count={groups.analyst.length}>
        {groups.analyst.map((i) => i.kind === "analyst" && (
          <li key={`a${i.week}-${i.rank}`} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-white px-3.5 py-3">
            <span className="min-w-0 text-sm"><b>{i.title}</b><span className="block text-xs text-muted">{i.action}</span><span className="block text-xs text-muted">À suivre : {i.watch}</span></span>
            <span className="flex gap-1.5">
              <Link href={`/admin/analyste?s=${i.week}#o${i.rank}`} className={ghost}>Ouvrir</Link>
              <form action={markBetDone}>
                <input type="hidden" name="week" value={i.week} />
                <input type="hidden" name="rank" value={i.rank} />
                <SubmitButton className={primary}>Fait</SubmitButton>
              </form>
            </span>
          </li>
        ))}
      </Group>

      <Group icon={Rocket} title="Plan de campagne : à faire" count={groups.campaign.length}>
        {groups.campaign.map((i) => i.kind === "campaign" && (
          <li key={`k${i.cohortId}-${i.key}`} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-white px-3.5 py-3">
            <span className="min-w-0 text-sm"><b>{i.text}</b><span className="block text-xs text-muted">{i.cohortName} · {i.by} · depuis le {i.dueLabel}</span></span>
            <span className="flex gap-1.5">
              {i.href && <Link href={i.href} className={ghost}>Ouvrir</Link>}
              <form action={markCampaignDone}>
                <input type="hidden" name="cohortId" value={i.cohortId} />
                <input type="hidden" name="key" value={i.key} />
                <SubmitButton className={primary}>Fait</SubmitButton>
              </form>
            </span>
          </li>
        ))}
      </Group>

      <Group icon={PhoneCall} title="Inscriptions non finalisées : à appeler" count={groups.unfinished.length}>
        {groups.unfinished.map((i) => i.kind === "unfinished" && (
          <Row key={`u${i.registrationId}`} name={i.name} meta={`${i.cohortName} · e-mail de relance il y a ${i.days} jours, toujours rien · ${i.reference}`} leadId={i.leadId}>
            {i.waLink ? <a href={i.waLink} target="_blank" rel="noopener" className={ghost}>WhatsApp</a> : <a href={`mailto:${i.email}`} className={ghost}>E-mail</a>}
            <form action={unfinishedHandled}>
              <input type="hidden" name="registrationId" value={i.registrationId} />
              <input type="hidden" name="leadId" value={i.leadId} />
              <SubmitButton className={primary}>Fait</SubmitButton>
            </form>
          </Row>
        ))}
      </Group>

      <Group icon={Wallet} title="Soldes non payés (paiement en deux fois)" count={groups.balance.length}>
        {groups.balance.map((i) => i.kind === "balance" && (
          <Row key={`b${i.registrationId}`} name={i.name} meta={`${formatUsdCents(i.balanceUsd)} à régler · ${i.cohortName} · ${i.started ? "a commencé" : "commence demain"} · ${i.reference}`} late={i.started} leadId={i.leadId}>
            {i.whatsapp && <a href={waMeLink(i.whatsapp, `Bonjour ${i.name.split(" ")[0]}, votre second versement (${formatUsdCents(i.balanceUsd)}) n'est pas encore arrivé. Le lien pour le régler : ${balanceUrl(i.reference)}`)} target="_blank" rel="noopener" className={ghost}>WhatsApp</a>}
            <form action={confirmBalancePayment} className="flex gap-1">
              <input type="hidden" name="registrationId" value={i.registrationId} />
              <input name="note" placeholder="Reçu comment ?" className="w-32 rounded-lg border border-line px-2 py-1.5 text-sm" />
              <SubmitButton className={primary}>Solde reçu</SubmitButton>
            </form>
          </Row>
        ))}
      </Group>

      <Group icon={CalendarCheck} title="Calendriers personnels à confirmer" count={groups.personal.length}>
        {groups.personal.map((i) => i.kind === "personal" && (
          <Row key={`p${i.scheduleId}`} name={i.name} meta={`${i.cohortName} · proposé il y a ${i.hoursWaiting} h`} leadId={i.leadId}>
            <Link href={`/admin/cohortes/${i.cohortId}/calendriers/${i.scheduleId}`} className={primary}>Voir et confirmer</Link>
          </Row>
        ))}
      </Group>

      <Group icon={Clapperboard} title="Demandes d’accès aux replays" count={groups.replay.length}>
        {groups.replay.map((i) => i.kind === "replay" && (
          <Row key={`r${i.accessId}`} name={i.name} meta={i.cohortName} leadId={i.leadId} note={i.note}>
            <Link href={`/admin/replays?cohorte=${i.cohortId}`} className={primary}>Rouvrir ou refuser</Link>
          </Row>
        ))}
      </Group>

      <Group icon={Building2} title="Demandes de devis entreprises" count={groups.quote.length}>
        {groups.quote.map((i) => i.kind === "quote" && (
          <Row key={`q${i.quoteId}`} name={i.organization} meta={`${i.contact} · ${i.summary}`} href={`/admin/devis?id=${i.quoteId}`} note={i.note}>
            <Link href={`/admin/devis?id=${i.quoteId}`} className={primary}>Voir la demande</Link>
          </Row>
        ))}
      </Group>

      <Group icon={Bot} title="Bâtisseur IA Entreprises : nouvelles demandes" count={groups.enterprise.length}>
        {groups.enterprise.map((i) => i.kind === "enterprise" && (
          <Row key={`e${i.requestId}`} name={i.organization} meta={i.contact} href={`/admin/entreprises/${i.requestId}`} note={i.note}>
            <Link href={`/admin/entreprises/${i.requestId}`} className={primary}>Voir la demande</Link>
          </Row>
        ))}
      </Group>

      <Group icon={Timer} title="Places tenues" count={groups.hold.length}>
        {groups.hold.map((i) => i.kind === "hold" && (
          <Row key={`h${i.holdId}`} name={i.name} meta={`${i.cohortName} · libérée dans ${i.hoursLeft} h${i.reminded ? " · rappel envoyé" : ""}`} leadId={i.leadId}>
            <form action={releaseHoldAction}><input type="hidden" name="holdId" value={i.holdId} /><input type="hidden" name="leadId" value={i.leadId} /><SubmitButton className={ghost}>Libérer</SubmitButton></form>
          </Row>
        ))}
      </Group>

      <Group icon={Flame} title="Nouveaux leads chauds" count={groups.hot.length}>
        {groups.hot.map((i) => i.kind === "hot" && (
          <Row key={`h${i.leadId}`} name={i.name} meta={i.readiness ? READINESS[i.readiness] : ""} heat={i.heat} leadId={i.leadId} note={i.inviteBody}>
            {i.waLink && <a href={i.waLink} target="_blank" rel="noopener" className={primary}>Inviter (WhatsApp)</a>}
            <a href={`mailto:${i.email}?subject=${encodeURIComponent("10 minutes pour en parler ?")}&body=${encodeURIComponent(i.inviteBody)}`} className={ghost}>E-mail</a>
            <form action={inviteToBook}><input type="hidden" name="leadId" value={i.leadId} /><SubmitButton className={ghost}>Fait</SubmitButton></form>
          </Row>
        ))}
      </Group>

      <AdminNav />
    </main>
  );
}

function Kpi({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return <div className="rounded-xl border border-line bg-white px-3 py-2.5"><div className="flex items-center justify-between gap-2"><div className="display text-2xl font-black">{value}</div><Icon className="size-5 shrink-0 text-accent" aria-hidden /></div><div className="truncate text-xs text-muted">{label}</div></div>;
}

function Group({ icon: Icon, title, count, children }: { icon: LucideIcon; title: string; count: number; children: React.ReactNode }) {
  if (count === 0) return null;
  return <section className="mt-7"><h2 className="mb-2 flex items-center justify-between text-sm font-extrabold tracking-[.06em] text-muted uppercase"><span className="flex items-center gap-2"><Icon className="size-4 text-accent" aria-hidden />{title}</span><span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs">{count}</span></h2><ShortList>{children}</ShortList></section>;
}

function Row({ name, meta, heat, late, leadId, href, note, children }: { name: string; meta: string; heat?: number; late?: boolean; leadId?: number; href?: string; note?: string | null; children: React.ReactNode }) {
  return (
    <li className={`rounded-xl border bg-white p-3.5 ${late ? "border-red-300 bg-red-50" : "border-line"}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link href={href ?? `/admin/leads/${leadId}`} className="font-bold hover:underline">{name}</Link>
          <p className="text-sm text-muted">{meta}</p>
        </div>
        {heat !== undefined && <span className="shrink-0 rounded-full px-2.5 py-0.5 text-sm font-black text-white" style={{ background: heatColor(heat) }}>{heat}</span>}
      </div>
      {note && <details className="mt-2 text-sm text-ink-2"><summary className="cursor-pointer text-muted">Voir le message</summary><p className="mt-1 whitespace-pre-line rounded-lg bg-slate-50 p-2">{note}</p></details>}
      <div className="mt-3 flex flex-wrap items-center gap-2">{children}</div>
    </li>
  );
}

const primary = "rounded-lg bg-accent px-3 py-1.5 text-sm font-bold text-white";
const ghost = "rounded-lg border border-line bg-white px-3 py-1.5 text-sm font-semibold";
