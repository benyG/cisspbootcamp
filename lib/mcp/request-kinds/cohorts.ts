import { z } from "zod";

import { createEvaluationFromInput, deleteReplayItem, inviteIaDay, removeReplayLab, removeReplayVideo, saveCohortCampaign } from "@/lib/admin-ops/training";
import { DEFAULT_CAMPAIGN, readCampaign } from "@/lib/campaign";
import { SESSION_TIMEZONE, isClock, isSessionZone } from "@/lib/cohort-sessions";
import { moveCohortSession, reissueCohortSession, resendCohortSession, sendCohortSession } from "@/lib/cohort-sessions-send";
import { prisma } from "@/lib/db";
import { MAX_QUESTIONS, MAX_TIMER_MINUTES } from "@/lib/evaluations";
import { sendInvite } from "@/lib/evaluations-server";
import { deleteIaDay, updateIaDay } from "@/lib/ia-days-server";
import { IA_JOURNEES } from "@/lib/ia-days";
import { confirmPersonalSchedule, invitePersonalSchedule, refusePersonalSchedule } from "@/lib/personal-schedule-send";
import { REOPEN_MONTHS } from "@/lib/replays";
import { publishItem, refuseReopen, reopenAccess } from "@/lib/replays-server";

import { type RequestKindDef, defineKind } from "../request-kind";

/**
 * Cohorts and training delivery (MCP parity, Ben 28/11): everything that
 * writes to participants, deletes, or changes a launch price waits for
 * Ben's « Valider ». Each kind runs the same function as the admin button,
 * which re-checks the state when it runs.
 */

const id = z.number().int().positive();
const clock = z.string().refine(isClock, "Heure invalide (HH:MM)");
const pause = z.number().int().min(0).max(120);
const timezone = z.string().refine(isSessionZone, "Fuseau invalide").default(SESSION_TIMEZONE);
/** The campaign's launch price (lib/campaign.ts): a discount on the one-off card payment. */
export const launchPrice = z.object({ percent: z.number().int().min(1).max(50), until: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) });
const slot = z.object({ cohortId: id, day: id, start: clock, pause, timezone });

export const COHORTS_KINDS: Record<string, RequestKindDef> = {
  cohorts_session_send: defineKind({
    label: "Invitation à une séance de cohorte",
    payload: slot.extend({ guestEmail: z.string().trim().email().max(200).nullable(), reminder: z.boolean(), excludeLeadIds: z.array(id).max(200) }),
    execute: async (p) => sendCohortSession(p),
  }),
  cohorts_session_move: defineKind({
    label: "Déplacer une séance de cohorte",
    payload: slot,
    execute: async (p) => moveCohortSession(p),
  }),
  cohorts_session_resend: defineKind({
    label: "Renvoyer le lien d’une séance",
    payload: z.object({ cohortId: id, day: id }),
    execute: async (p) => resendCohortSession(p),
  }),
  cohorts_session_reissue: defineKind({
    label: "Nouvelle invitation pour une séance",
    payload: slot,
    execute: async (p) => reissueCohortSession(p),
  }),

  cohorts_personal_invite: defineKind({
    label: "Lien de calendrier personnel",
    payload: z.object({ cohortId: id, leadId: id }),
    execute: async (p, now) => invitePersonalSchedule(p.cohortId, p.leadId, now),
  }),
  cohorts_personal_confirm: defineKind({
    label: "Confirmer un calendrier personnel",
    payload: z.object({ scheduleId: id }),
    execute: async (p, now) => confirmPersonalSchedule(p.scheduleId, now),
  }),
  cohorts_personal_refuse: defineKind({
    label: "Refuser un calendrier personnel",
    payload: z.object({ scheduleId: id, note: z.string().trim().min(5).max(1000) }),
    execute: async (p, now) => refusePersonalSchedule(p.scheduleId, p.note, now),
  }),

  cohorts_evaluation_create: defineKind({
    label: "Évaluation ExamBoot à envoyer",
    payload: z.object({
      cohortId: id,
      title: z.string().trim().min(3).max(120),
      kind: z.enum(["test", "exam"]),
      split: z.enum(["weight", "equal", "hand"]),
      total: z.number().int().min(0).max(MAX_QUESTIONS),
      domainIds: z.array(id).min(1).max(50),
      perDomain: z.record(z.string(), z.number().int().min(0).max(MAX_QUESTIONS)),
      timer: z.number().int().min(0).max(MAX_TIMER_MINUTES),
      dueDay: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      remind: z.boolean(),
      message: z.string().trim().max(1000),
      leadIds: z.array(id).min(1).max(500),
    }),
    execute: async (p, now) => createEvaluationFromInput(p, now),
  }),
  cohorts_evaluation_resend: defineKind({
    label: "Renvoyer le lien d’une évaluation",
    payload: z.object({ recipientId: id }),
    execute: async (p) => sendInvite(p.recipientId, "invite"),
  }),

  cohorts_ia_day_invite: defineKind({
    label: "Invitation Google d’une date Bâtisseur IA",
    payload: z.object({ dayId: id }),
    execute: async (p, now) => inviteIaDay(p.dayId, now),
  }),
  cohorts_ia_day_delete: defineKind({
    label: "Supprimer une date Bâtisseur IA",
    payload: z.object({ dayId: id }),
    execute: async (p) => deleteIaDay(p.dayId),
  }),
  cohorts_ia_day_update: defineKind({
    label: "Changer une entrée Bâtisseur IA (J1) en autre journée",
    payload: z.object({ id, journee: z.number().int().min(1).max(IA_JOURNEES), start: clock, capacity: z.number().int().min(1).max(50), closed: z.boolean() }),
    execute: async (p, now) => updateIaDay(p, now),
  }),

  cohorts_replay_publish: defineKind({
    label: "Publier un replay aux participants",
    payload: z.object({ itemId: id, cohortId: id, leadIds: z.union([z.literal("all"), z.array(id).min(1).max(200)]) }),
    execute: async (p) => publishItem(p.itemId, p.cohortId, p.leadIds),
  }),
  cohorts_replay_delete: defineKind({
    label: "Supprimer un enregistrement de la vidéothèque",
    payload: z.object({ itemId: id }),
    execute: async (p) => deleteReplayItem(p.itemId),
  }),
  cohorts_replay_remove_video: defineKind({
    label: "Retirer la vidéo d’un enregistrement",
    payload: z.object({ itemId: id }),
    execute: async (p) => removeReplayVideo(p.itemId),
  }),
  cohorts_replay_remove_lab: defineKind({
    label: "Retirer le lab d’un enregistrement",
    payload: z.object({ itemId: id }),
    execute: async (p) => removeReplayLab(p.itemId),
  }),
  cohorts_replay_reopen: defineKind({
    label: "Rouvrir l’accès aux replays",
    payload: z.object({ accessId: id, months: z.number().int().refine((m) => (REOPEN_MONTHS as readonly number[]).includes(m)) }),
    execute: async (p, now) => reopenAccess(p.accessId, p.months, now),
  }),
  cohorts_replay_refuse_reopen: defineKind({
    label: "Refuser la réouverture des replays",
    payload: z.object({ accessId: id }),
    execute: async (p) => refuseReopen(p.accessId),
  }),

  cohorts_campaign_launch_price: defineKind({
    label: "Tarif de lancement d’une cohorte",
    payload: z.object({ cohortId: id, early: launchPrice.nullable() }),
    // Only the launch price changes: the rest of the campaign is read when it runs.
    execute: async (p) => {
      const cohort = await prisma.cohort.findUnique({ where: { id: p.cohortId }, select: { campaign: true } });
      if (!cohort) return { ok: false, error: `Aucune cohorte n°${p.cohortId}.` };
      const current = readCampaign(cohort.campaign) ?? DEFAULT_CAMPAIGN;
      const result = await saveCohortCampaign(p.cohortId, { ...current, promo: { ...current.promo, early: p.early } });
      return result.ok ? { ok: true, message: p.early ? `Tarif de lancement : -${p.early.percent} % jusqu’au ${p.early.until}.` : "Tarif de lancement retiré : prix normal." } : result;
    },
  }),
};
