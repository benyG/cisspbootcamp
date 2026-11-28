import { z } from "zod/v4";

import type { OpResult } from "@/lib/admin-ops/leads";
import { checkReplayVideo, createReplayItem, saveCohortCampaign, savePersonalLimits, updateReplayItem } from "@/lib/admin-ops/training";
import { DEFAULT_CAMPAIGN, campaignSchema, readCampaign } from "@/lib/campaign";
import { SESSION_TIMEZONE, SESSION_ZONES, isSessionOutdated, sessionDefaults, sessionSlot, slotLabel } from "@/lib/cohort-sessions";
import { cohortPlan, sessionParticipants } from "@/lib/cohort-sessions-send";
import { prisma } from "@/lib/db";
import { listDriveVideos } from "@/lib/drive";
import { KINDS, MAX_QUESTIONS, MAX_TIMER_MINUTES } from "@/lib/evaluations";
import { loadDomains, questionPlan } from "@/lib/evaluations-server";
import { IA_JOURNEES, JOURNEES, longDate } from "@/lib/ia-days";
import { loadIaDays, updateIaDay } from "@/lib/ia-days-server";
import { clockLabel, personalSessions } from "@/lib/personal-schedule";
import { loadLimits, storedDays } from "@/lib/personal-schedule-send";
import { REOPEN_MONTHS, formatBytes } from "@/lib/replays";
import { cohortParticipants, driveCopyStep, startDriveCopy } from "@/lib/replays-server";

import { cohortName, fullName, prepare } from "./prepare";
import { replayItemSha } from "./request-kinds/cohorts";
import { type ToolDef, ToolError, defineTool } from "./protocol";

/**
 * Cohorts and training delivery over the MCP plug (MCP parity, Ben 28/11):
 * live sessions, personal calendars, ExamBoot evaluations, Bâtisseur IA
 * dates, the replay library and a cohort's campaign. Same code as the
 * admin buttons (lib/admin-ops/training.ts and the libs they call).
 * Anything that writes to participants, deletes, or changes a launch price
 * is only prepared (request tools, kinds in request-kinds/cohorts.ts).
 */

const id = z.number().int().positive();
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date au format AAAA-MM-JJ");
const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Heure au format HH:MM");
const ZONES = Object.keys(SESSION_ZONES) as [keyof typeof SESSION_ZONES, ...Array<keyof typeof SESSION_ZONES>];
const done = <T extends OpResult>(r: T) => {
  if (!r.ok) throw new ToolError(r.error);
  return r;
};
const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;
const fromClock = (c: string) => Number(c.slice(0, 2)) * 60 + Number(c.slice(3, 5));

// ---------------------------------------------------------------- read

async function cohortOrThrow(cohortId: number | undefined) {
  if (!cohortId) throw new ToolError("cohortId requis pour cette vue.");
  const cohort = await prisma.cohort.findUnique({ where: { id: cohortId }, select: { id: true, name: true, program: true, startsAt: true, endsAt: true } });
  if (!cohort) throw new ToolError(`Aucune cohorte n°${cohortId}.`);
  return cohort;
}

async function sessionsView(cohortId: number | undefined, now: Date) {
  const cohort = await cohortOrThrow(cohortId);
  if (cohort.program !== "cissp") throw new ToolError("Les séances en ligne viennent du plan de lecture CISSP : elles n'existent pas pour ce programme.");
  const plan = (await cohortPlan(cohort.id))!;
  const participants = await sessionParticipants(cohort.id);
  const sent = new Map(plan.cohort.sessions.filter((s) => s.sentAt).map((s) => [s.day, s]));
  return {
    cohorte: cohortName(cohort),
    planDeLecture: plan.planUrl,
    participants: participants.map((p) => ({ leadId: p.id, nom: fullName(p) })),
    note: "Participants payés qui suivent les séances de groupe (ceux qui ont un calendrier personnel confirmé n'y sont pas).",
    jours: plan.days.map((d) => {
      if (d.rest) return { jour: d.n, date: d.date, repos: true };
      const s = sent.get(d.n);
      const defaults = sessionDefaults(d.date);
      return {
        jour: d.n, date: d.date, titre: d.title, heures: d.hours,
        parDefaut: { debut: defaults.start, pause: defaults.pause, fuseau: SESSION_TIMEZONE },
        envoyee: s ? { creneau: slotLabel(s.startsAt, s.endsAt, s.timezone), debut: s.startsAt, fin: s.endsAt, fuseau: s.timezone, pause: s.pauseMinutes, meet: s.meetUrl, invites: s.invitedCount, invite: s.guestEmail, rappel: s.reminder, aRenvoyer: isSessionOutdated(s, d.date) } : null,
      };
    }),
    restantesAEnvoyer: plan.days.filter((d) => !d.rest && !sent.has(d.n) && sessionSlot(d, sessionDefaults(d.date).start, 0).startsAt > now).length,
  };
}

async function personalView(cohortId: number | undefined) {
  const cohort = await cohortOrThrow(cohortId);
  const [rows, limits, participants] = await Promise.all([
    prisma.personalSchedule.findMany({ where: { cohortId: cohort.id }, orderBy: { createdAt: "asc" }, include: { lead: { select: { id: true, firstName: true, lastName: true } } } }),
    loadLimits(),
    cohortParticipants(cohort.id),
  ]);
  return {
    cohorte: cohortName(cohort),
    finAuPlusTard: { semaine: clockLabel(limits.latestEndWeekday), weekend: clockLabel(limits.latestEndWeekend), fuseau: "heure de Montréal" },
    calendriers: rows.map((r) => {
      const sessions = personalSessions(storedDays(r.days));
      return {
        scheduleId: r.id, leadId: r.lead.id, nom: fullName(r.lead), statut: r.status, lienEnvoyeLe: r.sentAt, proposeLe: r.proposedAt, confirmeLe: r.confirmedAt, refuseLe: r.refusedAt, messageDeRefus: r.refusalNote,
        proposition: sessions.length ? { seances: sessions.length, du: sessions[0]!.date, au: sessions.at(-1)!.date, jours: sessions.map((s) => ({ jour: s.n, date: s.date, titre: s.title })) } : null,
      };
    }),
    sansCalendrier: participants.filter((p) => !rows.some((r) => r.leadId === p.id)).map((p) => ({ leadId: p.id, nom: fullName(p) })),
  };
}

async function evaluationsView(cohortId: number | undefined) {
  const rows = await prisma.evaluation.findMany({
    where: cohortId ? { cohortId } : {},
    orderBy: { createdAt: "desc" },
    take: 20,
    include: { cohort: { select: { name: true, program: true } }, recipients: { include: { lead: { select: { id: true, firstName: true, lastName: true } } } } },
  });
  return rows.map((e) => ({
    evaluationId: e.id, cohorte: cohortName(e.cohort), cohortId: e.cohortId, titre: e.title, type: KINDS[e.kind as keyof typeof KINDS] ?? e.kind, questions: e.questions, minuteur: e.timer || null, dateLimite: e.dueAt, rappel: e.remind, domaines: e.domains,
    participants: e.recipients.map((r) => ({ recipientId: r.id, leadId: r.lead.id, nom: fullName(r.lead), statut: r.status, envoyeLe: r.emailedAt, termineLe: r.completedAt, score: r.percent })),
  }));
}

async function iaDaysView(includePast: boolean, now: Date) {
  const today = now.toISOString().slice(0, 10);
  return (await loadIaDays())
    .filter((d) => includePast || d.date >= today)
    .map((d) => ({
      dayId: d.id, date: d.date, jour: longDate(d.date), journee: d.journee, titre: JOURNEES[d.journee - 1]?.title ?? null, debut: d.start, fuseau: "heure de Montréal", places: d.capacity, prises: d.seats, fermee: d.closed, meet: d.meetUrl,
      entree: d.cohortId ? { cohortId: d.cohortId, cohorte: d.cohortName, payes: d.paid } : null,
      personnes: d.people.map((p) => ({ leadId: p.leadId, nom: p.name, invitee: p.invited })),
    }));
}

async function replaysView(program: "cissp" | "cc" | undefined) {
  const items = await prisma.replayItem.findMany({ where: program ? { program } : {}, orderBy: { createdAt: "desc" }, take: 100, include: { grants: { select: { cohortId: true } } } });
  return items.map((i) => {
    const byCohort = new Map<number, number>();
    for (const g of i.grants) byCohort.set(g.cohortId, (byCohort.get(g.cohortId) ?? 0) + 1);
    return {
      itemId: i.id, programme: i.program, titre: i.title, modules: i.modules,
      video: { statut: i.videoStatus, fichier: i.videoName, dureeSec: i.durationSec, erreur: i.videoError, source: i.source, copie: i.videoStatus === "uploading" && i.sourceSize ? `${formatBytes(Number(i.transferOffset ?? 0))} sur ${formatBytes(Number(i.sourceSize))}` : null },
      lab: i.labName ? { nom: i.labName, taille: i.labSize ? formatBytes(i.labSize) : null } : null,
      publications: [...byCohort].map(([cohortId, personnes]) => ({ cohortId, personnes })),
    };
  });
}

async function reopenRequestsView() {
  const rows = await prisma.replayAccess.findMany({ where: { requestedAt: { not: null } }, orderBy: { requestedAt: "asc" }, include: { lead: { select: { id: true, firstName: true, lastName: true } }, cohort: { select: { name: true, program: true } } } });
  return rows.map((a) => ({ accessId: a.id, leadId: a.lead.id, nom: fullName(a.lead), cohorte: cohortName(a.cohort), accesFermeLe: a.expiresAt, demandeLe: a.requestedAt, message: a.requestNote, rouvrirPour: REOPEN_MONTHS.map((m) => `${m} mois`) }));
}

export const trainingDelivery = defineTool({
  name: "training_delivery",
  title: "Formation : séances, calendriers, évaluations, IA, replays",
  description: [
    "Lecture seule. Ce qu'il faut pour piloter la formation d'une cohorte, selon view :",
    "sessions (cohortId, CISSP) : jours du plan, séances déjà envoyées (créneau, Meet, à renvoyer si la date a bougé), participants des séances de groupe ;",
    "personal_calendars (cohortId) : calendriers personnels (statut, proposition, scheduleId), payés sans calendrier, heures de fin de Ben ;",
    "evaluations (cohortId facultatif) : évaluations ExamBoot et résultats par personne (recipientId) ;",
    "exam_domains : domaines ExamBoot à choisir pour une évaluation (id, questions disponibles) ;",
    "ia_days : dates Bâtisseur IA à venir (includePast pour le passé), journée, places, personnes ;",
    "replays (program facultatif) : vidéothèque (itemId, état de la vidéo et du lab, publications) ;",
    "replay_requests : demandes de réouverture d'accès aux replays (accessId) ;",
    "drive_videos (search facultatif) : vidéos du Google Drive de Ben à importer (fileId).",
  ].join(" "),
  level: "read",
  input: z.object({
    view: z.enum(["sessions", "personal_calendars", "evaluations", "exam_domains", "ia_days", "replays", "replay_requests", "drive_videos"]),
    cohortId: id.optional(),
    program: z.enum(["cissp", "cc"]).optional(),
    search: z.string().max(100).optional(),
    includePast: z.boolean().optional(),
  }),
  run: async ({ view, cohortId, program, search, includePast }, { now }) => {
    switch (view) {
      case "sessions":
        return sessionsView(cohortId, now);
      case "personal_calendars":
        return personalView(cohortId);
      case "evaluations":
        return evaluationsView(cohortId);
      case "exam_domains": {
        const r = await loadDomains();
        if (!r.ok) throw new ToolError(r.error);
        return r.domains.map((d) => ({ domainId: d.id, domaine: d.label, numero: d.n, poids: d.weight, questionsDisponibles: d.cap }));
      }
      case "ia_days":
        return iaDaysView(!!includePast, now);
      case "replays":
        return replaysView(program);
      case "replay_requests":
        return reopenRequestsView();
      case "drive_videos":
        try {
          return (await listDriveVideos(search ?? "")).map((v) => ({ fileId: v.id, nom: v.name, taille: formatBytes(v.size), modifieLe: v.modifiedTime, dureeSec: v.durationSec }));
        } catch (error) {
          throw new ToolError(error instanceof Error ? error.message : "Google Drive ne répond pas.");
        }
    }
  },
});

// ---------------------------------------------------------------- write

export const iaDates = defineTool({
  name: "ia_dates",
  title: "Dates Bâtisseur IA (resserrer)",
  description:
    "Rend une date Bâtisseur IA plus restreinte, tout de suite (comme Admin › Bâtisseur IA) : update (dayId) avec closed: true pour la fermer à la vente, et/ou capacity plus basse (jamais sous les places prises). N'envoie rien. Tout ce qui ouvre ou déplace une date est public ou touche des inscrits : ouvrir des dates, rouvrir, changer l'heure ou la journée, augmenter les places, supprimer, inviter → request_ia_day.",
  level: "write",
  input: z.object({
    action: z.enum(["update"]),
    dayId: id,
    capacity: z.number().int().min(1).max(50).optional(),
    closed: z.literal(true).optional(),
  }),
  run: async (a, { now }) => {
    const current = await prisma.iaDay.findUnique({ where: { id: a.dayId }, include: { _count: { select: { seats: true } } } });
    if (!current) throw new ToolError("Date introuvable.");
    if (a.capacity === undefined && !a.closed) throw new ToolError("Donnez closed: true et/ou une capacity plus basse.");
    if (a.capacity !== undefined && a.capacity > current.capacity) throw new ToolError("Plus de places : préparez-le avec request_ia_day (action update).");
    if (a.capacity !== undefined && a.capacity < current._count.seats) throw new ToolError(`${current._count.seats} place(s) déjà prise(s) : la capacité ne descend pas en dessous.`);
    return done(await updateIaDay({ id: current.id, journee: current.journee, start: current.start, capacity: a.capacity ?? current.capacity, closed: a.closed ?? current.closed }, now));
  },
});

export const replayLibrary = defineTool({
  name: "replay_library",
  title: "Vidéothèque des replays",
  description: [
    "Vidéothèque (Admin › Replays), sans rien envoyer à personne :",
    "create (program cissp ou cc, title, modules 1-19 couverts, au moins un en CISSP) ; update (itemId, title et/ou modules) ;",
    "drive_import (itemId, fileId vu dans training_delivery view drive_videos) : le serveur copie la vidéo du Drive de Ben vers Cloudflare, environ 40 s par appel, puis la tâche planifiée continue seule ; refusé si l'enregistrement a déjà une vidéo ;",
    "drive_step (itemId) : avance la copie de 40 s ; check_video (itemId) : demande à Cloudflare si la vidéo est prête.",
    "L'envoi depuis l'ordinateur de Ben et l'ajout d'un lab se font dans l'admin. Publier, supprimer, retirer une vidéo ou un lab : request_replay.",
  ].join(" "),
  level: "write",
  input: z.object({
    action: z.enum(["create", "update", "drive_import", "drive_step", "check_video"]),
    itemId: id.optional(),
    program: z.enum(["cissp", "cc"]).optional(),
    title: z.string().trim().max(200).optional(),
    modules: z.array(z.number().int().min(1).max(40)).max(40).optional(),
    fileId: z.string().regex(/^[A-Za-z0-9_-]{10,120}$/, "Identifiant Drive invalide").optional(),
  }),
  run: async (a) => {
    if (a.action === "create") {
      if (!a.program || !a.title) throw new ToolError("program et title requis.");
      return done(await createReplayItem({ program: a.program, title: a.title, modules: a.modules ?? [] }));
    }
    if (!a.itemId) throw new ToolError("itemId requis.");
    const item = await prisma.replayItem.findUnique({ where: { id: a.itemId } });
    if (!item) throw new ToolError("Enregistrement introuvable.");
    const progress = async (budgetMs: number) => {
      const step = await driveCopyStep(item.id, budgetMs);
      if (step.status === "error") throw new ToolError(step.error ?? "La copie depuis Google Drive a échoué.");
      return { statut: step.status, copie: `${formatBytes(step.offset)} sur ${formatBytes(step.size)}`, erreur: step.error, suite: step.status === "uploading" ? "Rappelez drive_step, ou laissez la tâche planifiée finir (toutes les 15 min)." : step.status === "processing" ? "Cloudflare prépare la vidéo : check_video dans quelques minutes." : null };
    };
    switch (a.action) {
      case "update":
        return done(await updateReplayItem(item.id, { title: a.title ?? item.title, modules: a.modules ?? (Array.isArray(item.modules) ? item.modules : []) }));
      case "drive_import": {
        if (!a.fileId) throw new ToolError("fileId requis (training_delivery, view drive_videos).");
        if (item.streamUid) throw new ToolError("Cet enregistrement a déjà une vidéo : la remplacer la supprime. Retirez-la d'abord avec request_replay (remove_video).");
        done(await startDriveCopy(item.id, a.fileId));
        return { ok: true, message: "Copie depuis Google Drive commencée.", ...(await progress(40_000)) };
      }
      case "drive_step":
        if (item.videoStatus !== "uploading" || item.source !== "drive") return { ok: true, statut: item.videoStatus, message: "Aucune copie Drive en cours pour cet enregistrement." };
        return { ok: true, ...(await progress(40_000)) };
      case "check_video": {
        const changed = await checkReplayVideo(item.id);
        const after = changed ? await prisma.replayItem.findUnique({ where: { id: item.id }, select: { videoStatus: true, videoError: true } }) : item;
        return { ok: true, statut: after?.videoStatus ?? item.videoStatus, erreur: after?.videoError ?? null, change: changed };
      }
    }
    throw new ToolError("Action inconnue.");
  },
});

export const personalCalendarLimits = defineTool({
  name: "personal_calendar_limits",
  title: "Heures de fin des calendriers personnels",
  description: "Règle l'heure de fin au plus tard des séances que les participants choisissent sur leur calendrier personnel (heure de Montréal) : latestEndWeekday (18:00 à 24:00) et latestEndWeekend (16:30 à 24:00). Vaut pour les prochaines propositions ; rien n'est envoyé.",
  level: "write",
  input: z.object({
    latestEndWeekday: z.string().regex(/^(([01]\d|2[0-3]):[0-5]\d|24:00)$/, "HH:MM").optional(),
    latestEndWeekend: z.string().regex(/^(([01]\d|2[0-3]):[0-5]\d|24:00)$/, "HH:MM").optional(),
  }),
  run: async ({ latestEndWeekday, latestEndWeekend }) => {
    if (!latestEndWeekday && !latestEndWeekend) throw new ToolError("Donnez latestEndWeekday et/ou latestEndWeekend.");
    const current = await loadLimits();
    return done(await savePersonalLimits({ latestEndWeekday: latestEndWeekday ? fromClock(latestEndWeekday) : current.latestEndWeekday, latestEndWeekend: latestEndWeekend ? fromClock(latestEndWeekend) : current.latestEndWeekend }));
  },
});

export const cohortCampaign = defineTool({
  name: "cohort_campaign",
  title: "Campagne d'une cohorte",
  description:
    "Lit (get) ou règle (save) la campagne d'une cohorte (« Lancer une cohorte ») : canaux (email, linkedin, facebook, whatsapp, ads), budget pub en USD, codes partenaires, parrainage. Le plan de campagne et la file d'actions suivent. N'envoie rien et ne change aucun prix : le tarif de lancement (remise par carte) se prépare avec request_cohort_launch_price.",
  level: "write",
  input: z.object({
    action: z.enum(["get", "save"]),
    cohortId: id,
    channels: z.object({ email: z.boolean(), linkedin: z.boolean(), facebook: z.boolean(), whatsapp: z.boolean(), ads: z.boolean() }).partial().optional(),
    adsBudgetUsd: z.number().int().min(0).max(100_000).nullable().optional(),
    partners: z.boolean().optional(),
    referral: z.boolean().optional(),
  }),
  run: async (a) => {
    const cohort = await prisma.cohort.findUnique({ where: { id: a.cohortId }, select: { id: true, name: true, program: true, campaign: true } });
    if (!cohort) throw new ToolError(`Aucune cohorte n°${a.cohortId}.`);
    const stored = readCampaign(cohort.campaign);
    if (a.action === "get") return { cohorte: cohortName(cohort), campagne: stored, note: stored ? null : "Pas encore de campagne : save en crée une (canaux par défaut : e-mail, LinkedIn, WhatsApp)." };
    const current = stored ?? DEFAULT_CAMPAIGN;
    const channels = { ...current.channels, ...a.channels };
    const campaign = campaignSchema.parse({
      channels,
      adsBudgetUsd: channels.ads ? (a.adsBudgetUsd !== undefined ? a.adsBudgetUsd : current.adsBudgetUsd) : null,
      promo: { early: current.promo.early, partners: a.partners ?? current.promo.partners, referral: a.referral ?? current.promo.referral },
    });
    return { ...done(await saveCohortCampaign(cohort.id, campaign)), campagne: campaign };
  },
});

// ---------------------------------------------------------------- request

async function sessionContext(cohortId: number, dayN: number) {
  const plan = await cohortPlan(cohortId);
  if (!plan) throw new ToolError(`Aucune cohorte n°${cohortId}.`);
  if (plan.cohort.program !== "cissp") throw new ToolError("Les séances en ligne viennent du plan de lecture CISSP.");
  const session = plan.days.find((d) => d.n === dayN);
  if (!session || session.rest) throw new ToolError(`J${dayN} n'a pas de séance (voir training_delivery, view sessions).`);
  const record = plan.cohort.sessions.find((s) => s.day === dayN && s.sentAt) ?? null;
  return { plan, session, record };
}

export const requestSessionInvitation = defineTool({
  name: "request_session_invitation",
  title: "Préparer une invitation de séance",
  description: [
    "Prépare, pour une séance en ligne d'une cohorte CISSP (cohortId, day = Jn du plan) :",
    "send : l'invitation Google Agenda avec lien Meet et l'e-mail du contenu à chaque participant payé (sauf excludeLeadIds), plus guestEmail facultatif, rappel une heure avant (reminder) ;",
    "move : de nouvelles heures pour une séance envoyée, Google prévient chaque invité, même lien Meet ;",
    "resend : renvoie l'e-mail du lien et invite ceux qui ont payé depuis ;",
    "reissue : nouvelle invitation et nouveau lien Meet (après un changement de date de la cohorte), l'ancienne est annulée.",
    "start HH:MM et pause (minutes) dans timezone (Dakar par défaut) ; sans start, les heures par défaut du jour (Dakar). Toutes les séances restantes d'un coup : request_cohort_send (sessions).",
  ].join(" "),
  level: "request",
  input: z.object({
    action: z.enum(["send", "move", "resend", "reissue"]),
    cohortId: id,
    day: id.describe("Jn du plan de lecture"),
    start: clock.optional(),
    pause: z.number().int().min(0).max(120).optional(),
    timezone: z.enum(ZONES).optional(),
    guestEmail: z.email().max(200).optional(),
    reminder: z.boolean().optional(),
    excludeLeadIds: z.array(id).max(200).optional(),
  }),
  run: async (a, ctx) => {
    const { plan, session, record } = await sessionContext(a.cohortId, a.day);
    const name = cohortName(plan.cohort);
    const participants = await sessionParticipants(a.cohortId);
    if (a.action === "resend") {
      if (!record?.googleEventId) throw new ToolError(`L'invitation J${a.day} n'est pas encore partie : utilisez send.`);
      return prepare("cohorts_session_resend", { cohortId: a.cohortId, day: a.day }, [
        `${name} — J${a.day}, ${slotLabel(record.startsAt, record.endsAt, record.timezone)} (${SESSION_ZONES[record.timezone as keyof typeof SESSION_ZONES]?.label ?? record.timezone})`,
        `L'invitation Google est mise à jour et l'e-mail du lien Meet repart à ${plural(participants.length, "participant")} : ${participants.map(fullName).join(", ") || "personne"}.`,
      ], ctx);
    }
    if (a.action === "move" && !a.start) throw new ToolError("start requis pour déplacer une séance.");
    const timezone = a.timezone ?? (a.action === "send" ? SESSION_TIMEZONE : ((record?.timezone as keyof typeof SESSION_ZONES | undefined) ?? SESSION_TIMEZONE));
    if (!a.start && timezone !== SESSION_TIMEZONE) throw new ToolError("start requis quand le fuseau n'est pas Dakar.");
    const defaults = sessionDefaults(session.date);
    const start = a.start ?? defaults.start;
    const pause = a.pause ?? (a.action === "send" || !record ? defaults.pause : record.pauseMinutes);
    const { startsAt, endsAt } = sessionSlot(session, start, pause, timezone);
    const when = `${slotLabel(startsAt, endsAt, timezone)} (${SESSION_ZONES[timezone].label}${pause ? `, pause ${pause} min` : ""})`;
    const slot = { cohortId: a.cohortId, day: a.day, start, pause, timezone };

    if (a.action === "send") {
      if (record) throw new ToolError(`L'invitation J${a.day} est déjà partie : utilisez move, resend ou reissue.`);
      const invited = participants.filter((p) => !(a.excludeLeadIds ?? []).includes(p.id));
      if (invited.length === 0 && !a.guestEmail) throw new ToolError("Personne à inviter : aucun participant payé retenu.");
      return prepare("cohorts_session_send", { ...slot, guestEmail: a.guestEmail ?? null, reminder: a.reminder ?? true, excludeLeadIds: a.excludeLeadIds ?? [] }, [
        `${name} — J${a.day} « ${session.title} », ${when}`,
        `Invitation Google Agenda avec lien Meet et e-mail du contenu de la séance à ${plural(invited.length, "participant")} : ${invited.map(fullName).join(", ") || "personne"}${a.guestEmail ? ` ; invité : ${a.guestEmail}` : ""}.`,
        a.reminder === false ? "Pas d'e-mail de rappel." : "E-mail de rappel une heure avant.",
      ], ctx);
    }
    if (!record) throw new ToolError(`L'invitation J${a.day} n'est pas encore partie : utilisez send.`);
    if (a.action === "move") {
      return prepare("cohorts_session_move", slot, [
        `${name} — J${a.day} : ${slotLabel(record.startsAt, record.endsAt, record.timezone)} → ${when}`,
        `Google Agenda prévient chacun des ${record.invitedCount} invité(s) ; le lien Meet reste le même ; le rappel est réarmé.`,
      ], ctx);
    }
    return prepare("cohorts_session_reissue", slot, [
      `${name} — J${a.day} « ${session.title} » : nouvelle invitation, ${when}`,
      `Nouvel événement et nouveau lien Meet, e-mail « nouvelle invitation » à ${plural(participants.length, "participant")}${record.guestEmail ? ` et à ${record.guestEmail}` : ""} ; puis l'ancienne invitation est annulée (retirée de leur agenda).`,
    ], ctx);
  },
});

export const requestPersonalCalendar = defineTool({
  name: "request_personal_calendar",
  title: "Préparer une action de calendrier personnel",
  description:
    "Prépare, pour un participant payé qui choisit ses propres jours : invite (cohortId, leadId) — l'e-mail avec le lien pour choisir ses jours sur le mois qui vient ; confirm (scheduleId) — une invitation Google Agenda avec Meet par séance proposée, le récapitulatif par e-mail, et son retrait des séances de groupe à venir ; refuse (scheduleId, note de 5 caractères au moins) — l'e-mail avec votre message et le lien pour refaire une proposition. Voir training_delivery, view personal_calendars.",
  level: "request",
  input: z.object({ action: z.enum(["invite", "confirm", "refuse"]), cohortId: id.optional(), leadId: id.optional(), scheduleId: id.optional(), note: z.string().trim().min(5).max(1000).optional() }),
  run: async (a, ctx) => {
    if (a.action === "invite") {
      if (!a.cohortId || !a.leadId) throw new ToolError("cohortId et leadId requis.");
      const reg = await prisma.registration.findFirst({ where: { cohortId: a.cohortId, leadId: a.leadId, status: "paid" }, include: { lead: true, cohort: true } });
      if (!reg) throw new ToolError("Seule une personne inscrite et payée dans cette cohorte peut recevoir un calendrier personnel.");
      const existing = await prisma.personalSchedule.findUnique({ where: { cohortId_leadId: { cohortId: a.cohortId, leadId: a.leadId } } });
      if (existing?.status === "confirmed") throw new ToolError("Son calendrier personnel est déjà confirmé.");
      return prepare("cohorts_personal_invite", { cohortId: a.cohortId, leadId: a.leadId }, [
        `${cohortName(reg.cohort)} : e-mail à ${fullName(reg.lead)} <${reg.lead.email}> avec le lien pour choisir ses jours de séance sur le mois qui vient${existing ? " (nouveau lien : sa proposition en cours est effacée)" : ""}.`,
      ], ctx);
    }
    if (!a.scheduleId) throw new ToolError("scheduleId requis.");
    const s = await prisma.personalSchedule.findUnique({ where: { id: a.scheduleId }, include: { lead: true, cohort: true } });
    if (!s) throw new ToolError("Calendrier introuvable.");
    if (s.status !== "proposed") throw new ToolError(`Rien à ${a.action === "confirm" ? "confirmer" : "refuser"} : la proposition n'est pas en attente (statut ${s.status}).`);
    const sessions = personalSessions(storedDays(s.days));
    if (a.action === "confirm") {
      return prepare("cohorts_personal_confirm", { scheduleId: s.id, proposedAt: s.proposedAt?.toISOString() ?? null }, [
        `${cohortName(s.cohort)} : calendrier de ${fullName(s.lead)} <${s.lead.email}>, ${plural(sessions.length, "séance")} du ${sessions[0]?.date ?? "?"} au ${sessions.at(-1)?.date ?? "?"}.`,
        `${plural(sessions.length, "invitation")} Google Agenda avec Meet, l'e-mail récapitulatif et son plan de lecture ; retiré(e) des séances de groupe à venir (sa place payée reste).`,
      ], ctx);
    }
    if (!a.note) throw new ToolError("note requise : le message qui explique ce qui ne va pas.");
    return prepare("cohorts_personal_refuse", { scheduleId: s.id, note: a.note, proposedAt: s.proposedAt?.toISOString() ?? null }, [
      `${cohortName(s.cohort)} : refuser la proposition de ${fullName(s.lead)} <${s.lead.email}> (${plural(sessions.length, "séance")}).`,
      `E-mail avec ce message et le lien pour refaire une proposition : « ${a.note} »`,
    ], ctx);
  },
});

export const requestEvaluation = defineTool({
  name: "request_evaluation",
  title: "Préparer une évaluation ExamBoot",
  description: [
    "Prépare une évaluation ExamBoot pour une cohorte CISSP (create) : le test est créé sur ExamBoot à la validation et chaque personne reçoit son lien personnel par e-mail.",
    "Champs : cohortId, title, kind test (corrigé question par question) ou exam (examen blanc, timer en minutes), domainIds (training_delivery view exam_domains), split weight (poids officiels) / equal / hand (perDomain : questions par domainId), total, dueDay (AAAA-MM-JJ), remind (rappel 2 jours avant), message facultatif, leadIds (vide = tous les payés).",
    "resend (recipientId, training_delivery view evaluations) : renvoie le lien à une personne.",
  ].join(" "),
  level: "request",
  input: z.object({
    action: z.enum(["create", "resend"]),
    cohortId: id.optional(),
    title: z.string().trim().min(3).max(120).optional(),
    kind: z.enum(["test", "exam"]).optional(),
    split: z.enum(["weight", "equal", "hand"]).optional(),
    total: z.number().int().min(0).max(MAX_QUESTIONS).optional(),
    domainIds: z.array(id).min(1).max(50).optional(),
    perDomain: z.record(z.string(), z.number().int().min(0).max(MAX_QUESTIONS)).optional(),
    timer: z.number().int().min(0).max(MAX_TIMER_MINUTES).optional(),
    dueDay: day.optional(),
    remind: z.boolean().optional(),
    message: z.string().trim().max(1000).optional(),
    leadIds: z.array(id).max(500).optional(),
    recipientId: id.optional(),
  }),
  run: async (a, ctx) => {
    if (a.action === "resend") {
      if (!a.recipientId) throw new ToolError("recipientId requis.");
      const r = await prisma.evaluationRecipient.findUnique({ where: { id: a.recipientId }, include: { lead: true, evaluation: true } });
      if (!r) throw new ToolError("Destinataire introuvable.");
      if (r.status === "completed") throw new ToolError("Cette personne a déjà terminé.");
      if (r.lead.unsubscribedAt) throw new ToolError(`${r.lead.firstName} ne reçoit plus nos e-mails (désinscription).`);
      return prepare("cohorts_evaluation_resend", { recipientId: r.id }, [`Renvoyer à ${fullName(r.lead)} <${r.lead.email}> son lien personnel pour « ${r.evaluation.title} » (à faire avant le ${r.evaluation.dueAt.toISOString().slice(0, 10)}).`], ctx);
    }
    if (!a.cohortId || !a.title || !a.kind || !a.domainIds || !a.dueDay) throw new ToolError("cohortId, title, kind, domainIds et dueDay requis.");
    if (new Date(`${a.dueDay}T23:59:00Z`) <= ctx.now) throw new ToolError("La date limite doit être dans le futur.");
    const cohort = await prisma.cohort.findUnique({ where: { id: a.cohortId }, select: { id: true, name: true, program: true } });
    if (!cohort) throw new ToolError(`Aucune cohorte n°${a.cohortId}.`);
    if (cohort.program !== "cissp") throw new ToolError("Les évaluations ExamBoot portent sur le CISSP : choisissez une cohorte CISSP.");
    const people = await cohortParticipants(cohort.id);
    const chosen = a.leadIds?.length ? people.filter((p) => a.leadIds!.includes(p.id)) : people;
    if (chosen.length === 0) throw new ToolError("Personne d'inscrit et payé à évaluer parmi ces leadIds.");
    const split = a.split ?? "weight";
    const payload = { cohortId: cohort.id, title: a.title, kind: a.kind, split, total: a.total ?? 0, domainIds: a.domainIds, perDomain: a.perDomain ?? {}, timer: a.timer ?? 0, dueDay: a.dueDay, remind: a.remind ?? true, message: a.message ?? "", leadIds: chosen.map((p) => p.id) };
    const catalog = await loadDomains();
    let questions = `${split === "hand" ? "réparties à la main" : `${payload.total} questions`}`;
    if (catalog.ok) {
      const plan = questionPlan(catalog.domains, { split, total: payload.total, domainIds: payload.domainIds, perDomain: Object.fromEntries(Object.entries(payload.perDomain).map(([k, v]) => [Number(k), v])) });
      const total = plan.reduce((s, d) => s + d.questions, 0);
      if (total === 0) throw new ToolError("Choisissez au moins un domaine et un nombre de questions.");
      if (total > MAX_QUESTIONS) throw new ToolError(`${MAX_QUESTIONS} questions au maximum.`);
      questions = `${total} questions : ${plan.map((d) => `${d.label} ${d.questions}`).join(", ")}`;
    }
    return prepare("cohorts_evaluation_create", payload, [
      `${cohortName(cohort)} : ${KINDS[a.kind]} « ${a.title} », ${questions}${a.kind === "exam" && payload.timer ? `, ${payload.timer} min` : ""}, à faire avant le ${a.dueDay}${payload.remind ? " (rappel 2 jours avant)" : ""}.`,
      `Créé sur ExamBoot, puis lien personnel par e-mail à ${plural(chosen.length, "personne")} : ${chosen.map(fullName).join(", ")}.`,
      ...(payload.message ? [`Message : « ${payload.message} »`] : []),
    ], ctx);
  },
});

export const requestIaDay = defineTool({
  name: "request_ia_day",
  title: "Préparer une action sur une date Bâtisseur IA",
  description:
    "Prépare, pour validation par Ben : open — ouvrir des dates de week-end (from, to, which both/saturday/sunday, start HH:MM heure de Montréal, capacity ; les journées J1 à J6 tournent, chaque J1 ouvre une cohorte d'entrée mise en vente aussitôt sur la page publique) ; et pour une date (dayId, training_delivery view ia_days) : invite — l'invitation Google Agenda avec Meet à chaque personne qui a une place (seulement celles pas encore invitées) ; delete — supprimer la date (et sa cohorte d'entrée si c'est une J1 vide), refusé si une place est prise ; update — journee, start, capacity, closed (rouvrir, déplacer l'heure, plus de places ; une entrée J1 vide changée en autre journée perd sa cohorte). Fermer ou réduire les places : ia_dates, tout de suite.",
  level: "request",
  input: z.object({
    action: z.enum(["open", "invite", "delete", "update"]),
    dayId: id.optional(),
    from: day.optional(),
    to: day.optional(),
    which: z.enum(["both", "saturday", "sunday"]).optional(),
    journee: z.number().int().min(1).max(IA_JOURNEES).optional(),
    start: clock.optional(),
    capacity: z.number().int().min(1).max(50).optional(),
    closed: z.boolean().optional(),
  }),
  run: async (a, ctx) => {
    if (a.action === "open") {
      if (!a.from || !a.to || !a.start || !a.capacity) throw new ToolError("from, to, start et capacity requis.");
      const which = a.which ?? "both";
      const days = { both: "samedis et dimanches", saturday: "samedis", sunday: "dimanches" }[which];
      return prepare("cohorts_ia_dates_open", { from: a.from, to: a.to, which, start: a.start, capacity: a.capacity }, [`Ouvrir les ${days} du ${a.from} au ${a.to}, à ${a.start} heure de Montréal, ${a.capacity} places par date.`, "Chaque J1 crée une cohorte d'entrée mise en vente aussitôt sur la page publique du Bâtisseur IA."], ctx);
    }
    if (!a.dayId) throw new ToolError("dayId requis.");
    const d = await prisma.iaDay.findUnique({ where: { id: a.dayId }, include: { seats: { include: { lead: { select: { firstName: true, lastName: true } } } }, cohort: { select: { name: true, _count: { select: { registrations: true, seatHolds: true } } } } } });
    if (!d) throw new ToolError("Date introuvable.");
    const label = `${longDate(d.date)} (J${d.journee}, ${d.start} heure de Montréal)`;
    if (a.action === "invite") {
      const pending = d.seats.filter((s) => !s.invitedAt);
      if (!pending.length) throw new ToolError("Invitations à jour : personne à inviter sur cette date.");
      return prepare("cohorts_ia_day_invite", { dayId: d.id }, [`${label} : invitation Google Agenda avec lien Meet à ${plural(pending.length, "personne")} : ${pending.map((s) => fullName(s.lead)).join(", ")}.`], ctx);
    }
    const emptyCohort = !d.cohort || (d.cohort._count.registrations === 0 && d.cohort._count.seatHolds === 0);
    if (a.action === "delete") {
      if (d.seats.length > 0 || !emptyCohort) throw new ToolError("Des places sont prises ou des personnes inscrites sur cette date : fermez-la plutôt (ia_dates, closed).");
      return prepare("cohorts_ia_day_delete", { dayId: d.id }, [`Supprimer la date ${label}${d.cohort ? ` et sa cohorte d'entrée vide « ${d.cohort.name} »` : ""}. Personne n'a de place dessus.`], ctx);
    }
    const next = { journee: a.journee ?? d.journee, start: a.start ?? d.start, capacity: a.capacity ?? d.capacity, closed: a.closed ?? d.closed };
    const before = { journee: d.journee, start: d.start, capacity: d.capacity, closed: d.closed };
    if (JSON.stringify(next) === JSON.stringify(before)) throw new ToolError("Rien ne change pour cette date.");
    if (next.journee !== d.journee && (d.seats.length > 0 || !emptyCohort)) throw new ToolError("Des personnes sont inscrites sur cette date : la journée ne change plus.");
    if (next.capacity < d.seats.length) throw new ToolError(`${d.seats.length} place(s) déjà prise(s) : la capacité ne descend pas en dessous.`);
    const lines = [
      next.journee !== d.journee ? `Journée : J${d.journee} → J${next.journee}${d.journee === 1 && d.cohort ? ` (sa cohorte d'entrée vide « ${d.cohort.name} » est supprimée)` : ""}` : null,
      next.start !== d.start ? `Heure : ${d.start} → ${next.start} heure de Montréal${d.seats.length ? ` (${d.seats.length} personne(s) ont une place : les invitations Google déjà envoyées ne bougent pas, prévenez-les)` : ""}` : null,
      next.capacity !== d.capacity ? `Places : ${d.capacity} → ${next.capacity}` : null,
      next.closed !== d.closed ? (next.closed ? "Fermée à la vente" : "Rouverte à la vente sur la page publique") : null,
    ].filter((l): l is string => l !== null);
    return prepare("cohorts_ia_day_update", { id: d.id, ...next, before }, [`${label} :`, ...lines], ctx);
  },
});

export const requestReplay = defineTool({
  name: "request_replay",
  title: "Préparer une action sur les replays",
  description: [
    "Prépare (training_delivery views replays et replay_requests) :",
    "publish (itemId, cohortId, leadIds vide = tous les payés) — ouvre l'enregistrement aux personnes et leur envoie un e-mail avec le lien de leur espace ;",
    "delete_item (itemId) — supprime l'enregistrement, sa vidéo, son lab et les accès ; remove_video / remove_lab (itemId) — les supprime de l'enregistrement ;",
    "reopen (accessId, months 1, 2 ou 3) — rouvre un accès expiré et prévient la personne par e-mail ; refuse_reopen (accessId) — refuse et prévient la personne.",
  ].join(" "),
  level: "request",
  input: z.object({
    action: z.enum(["publish", "delete_item", "remove_video", "remove_lab", "reopen", "refuse_reopen"]),
    itemId: id.optional(),
    cohortId: id.optional(),
    leadIds: z.array(id).max(200).optional(),
    accessId: id.optional(),
    months: z.number().int().min(1).max(3).optional(),
  }),
  run: async (a, ctx) => {
    if (a.action === "reopen" || a.action === "refuse_reopen") {
      if (!a.accessId) throw new ToolError("accessId requis.");
      const access = await prisma.replayAccess.findUnique({ where: { id: a.accessId }, include: { lead: true, cohort: true } });
      if (!access) throw new ToolError("Accès introuvable.");
      if (a.action === "refuse_reopen") return prepare("cohorts_replay_refuse_reopen", { accessId: access.id }, [`${cohortName(access.cohort)} : refuser à ${fullName(access.lead)} <${access.lead.email}> la réouverture des replays ; elle/il reçoit un e-mail de refus.`], ctx);
      if (!a.months) throw new ToolError("months requis (1, 2 ou 3).");
      return prepare("cohorts_replay_reopen", { accessId: access.id, months: a.months }, [`${cohortName(access.cohort)} : rouvrir pour ${a.months} mois l'accès aux replays de ${fullName(access.lead)} <${access.lead.email}> (fermé le ${access.expiresAt.toISOString().slice(0, 10)}) ; e-mail avec le même lien.`], ctx);
    }
    if (!a.itemId) throw new ToolError("itemId requis.");
    const item = await prisma.replayItem.findUnique({ where: { id: a.itemId }, include: { grants: { select: { cohortId: true, leadId: true } } } });
    if (!item) throw new ToolError("Enregistrement introuvable.");
    if (a.action === "delete_item") return prepare("cohorts_replay_delete", { itemId: item.id }, [`Supprimer « ${item.title} » de la vidéothèque, avec sa vidéo${item.labName ? ` et son lab ${item.labName}` : ""} ; ${plural(item.grants.length, "accès")} retiré(s). Irréversible.`], ctx);
    if (a.action === "remove_video") {
      if (!item.streamUid) throw new ToolError("Cet enregistrement n'a pas de vidéo.");
      return prepare("cohorts_replay_remove_video", { itemId: item.id, streamUid: item.streamUid }, [`Supprimer la vidéo${item.videoName ? ` ${item.videoName}` : ""} de « ${item.title} » (chez Cloudflare). Irréversible ; ${item.grants.length ? `${plural(item.grants.length, "personne")} ne la verra plus.` : "pas encore publiée."}`], ctx);
    }
    if (a.action === "remove_lab") {
      if (!item.labPathname) throw new ToolError("Cet enregistrement n'a pas de lab.");
      return prepare("cohorts_replay_remove_lab", { itemId: item.id }, [`Supprimer le lab ${item.labName ?? ""} de « ${item.title} ». Irréversible.`], ctx);
    }
    if (!a.cohortId) throw new ToolError("cohortId requis.");
    const cohort = await prisma.cohort.findUnique({ where: { id: a.cohortId }, select: { id: true, name: true, program: true } });
    if (!cohort) throw new ToolError(`Aucune cohorte n°${a.cohortId}.`);
    if (cohort.program !== item.program) throw new ToolError("Cet enregistrement n'est pas du programme de cette cohorte.");
    if (item.videoStatus !== "ready" && !item.labPathname) throw new ToolError("Ajoutez d'abord la vidéo (prête) ou le lab.");
    if (item.videoStatus !== "ready" && item.videoStatus !== "none") throw new ToolError("La vidéo n'est pas encore prête : attendez la fin du traitement (replay_library check_video).");
    const people = await cohortParticipants(cohort.id);
    const chosen = a.leadIds?.length ? people.filter((p) => a.leadIds!.includes(p.id)) : people;
    const already = new Set(item.grants.filter((g) => g.cohortId === cohort.id).map((g) => g.leadId));
    const fresh = chosen.filter((p) => !already.has(p.id));
    if (fresh.length === 0) throw new ToolError(chosen.length ? "Ces personnes y ont déjà accès." : "Choisissez au moins une personne inscrite et payée.");
    return prepare("cohorts_replay_publish", { itemId: item.id, cohortId: cohort.id, leadIds: a.leadIds?.length ? fresh.map((p) => p.id) : "all", itemSha: replayItemSha(item) }, [
      `${cohortName(cohort)} : publier « ${item.title} » (${[item.videoStatus === "ready" ? "vidéo" : null, item.labPathname ? "lab" : null].filter(Boolean).join(" et ")}).`,
      `Accès et e-mail avec le lien de leur espace à ${plural(fresh.length, "personne")} : ${fresh.map(fullName).join(", ")}${a.leadIds?.length ? "" : " (et aux payés arrivés d'ici la validation)"}.`,
    ], ctx);
  },
});

export const requestCohortLaunchPrice = defineTool({
  name: "request_cohort_launch_price",
  title: "Préparer un tarif de lancement",
  description: "Prépare le tarif de lancement de la campagne d'une cohorte : percent (1 à 50) de remise sur le paiement par carte en une fois, jusqu'au jour until (AAAA-MM-JJ) ; ou remove: true pour revenir au prix normal. Le mobile money reste au prix plein. Le reste de la campagne ne change pas (cohort_campaign).",
  level: "request",
  input: z.object({ cohortId: id, percent: z.number().int().min(1).max(50).optional(), until: day.optional(), remove: z.boolean().optional() }),
  run: async (a, ctx) => {
    const cohort = await prisma.cohort.findUnique({ where: { id: a.cohortId }, select: { id: true, name: true, program: true, campaign: true } });
    if (!cohort) throw new ToolError(`Aucune cohorte n°${a.cohortId}.`);
    const current = readCampaign(cohort.campaign)?.promo.early ?? null;
    const was = current ? `-${current.percent} % jusqu'au ${current.until}` : "aucun";
    if (a.remove) {
      if (!current) throw new ToolError("Cette cohorte n'a pas de tarif de lancement.");
      return prepare("cohorts_campaign_launch_price", { cohortId: cohort.id, early: null }, [`${cohortName(cohort)} : retirer le tarif de lancement (${was}) ; le paiement par carte revient au prix normal.`], ctx);
    }
    if (!a.percent || !a.until) throw new ToolError("percent et until requis (ou remove: true).");
    if (a.until < ctx.now.toISOString().slice(0, 10)) throw new ToolError("until doit être aujourd'hui ou plus tard.");
    return prepare("cohorts_campaign_launch_price", { cohortId: cohort.id, early: { percent: a.percent, until: a.until } }, [
      `${cohortName(cohort)} : tarif de lancement ${was} → -${a.percent} % jusqu'au ${a.until} inclus.`,
      "S'applique au paiement par carte en une fois ; le mobile money reste au prix plein.",
    ], ctx);
  },
});

export const COHORTS_TOOLS: readonly ToolDef[] = [
  trainingDelivery,
  iaDates,
  replayLibrary,
  personalCalendarLimits,
  cohortCampaign,
  requestSessionInvitation,
  requestPersonalCalendar,
  requestEvaluation,
  requestIaDay,
  requestReplay,
  requestCohortLaunchPrice,
];
