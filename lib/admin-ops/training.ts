import { z } from "zod";

import type { Campaign } from "@/lib/campaign";
import { prisma } from "@/lib/db";
import { MAX_QUESTIONS, MAX_TIMER_MINUTES, dueAtFromDay } from "@/lib/evaluations";
import { type Result, createEvaluation } from "@/lib/evaluations-server";
import { syncDayInvites } from "@/lib/ia-plan-server";
import { saveLimits } from "@/lib/personal-schedule-send";
import { createItem, deleteItem, refreshVideo, removeLab, removeVideo, updateItem } from "@/lib/replays-server";

import type { OpResult } from "./leads";

/**
 * Training delivery (cohort campaign, personal calendars, evaluations,
 * Bâtisseur IA dates, replay library): the logic behind the admin buttons
 * that used to live in the server actions, shared with the MCP plug.
 */

// ---- cohort campaign (« Lancer une cohorte » on an existing cohort)

export async function saveCohortCampaign(cohortId: number, campaign: Campaign | null): Promise<OpResult> {
  const cohort = await prisma.cohort.findUnique({ where: { id: cohortId }, select: { id: true } });
  if (!cohort) return { ok: false, error: `Aucune cohorte n°${cohortId}.` };
  await prisma.cohort.update({ where: { id: cohortId }, data: { campaign: campaign as never } });
  return { ok: true, message: "Campagne enregistrée." };
}

// ---- personal calendars: Ben's latest end hours

export async function savePersonalLimits(value: { latestEndWeekday: unknown; latestEndWeekend: unknown }): Promise<OpResult> {
  try {
    await saveLimits(value);
  } catch {
    return { ok: false, error: "Heures de fin invalides." };
  }
  return { ok: true, message: "Heures de fin enregistrées pour les calendriers personnels." };
}

// ---- evaluations (ExamBoot)

const id = z.coerce.number().int().positive();
export const evaluationSchema = z.object({
  cohortId: id,
  title: z.string().trim().min(3, "Donnez un titre (3 caractères au moins).").max(120, "Titre trop long (120 caractères au plus)."),
  kind: z.enum(["test", "exam"]),
  split: z.enum(["weight", "equal", "hand"]),
  total: z.coerce.number().int().min(0).max(MAX_QUESTIONS),
  domainIds: z.array(id).min(1, "Choisissez au moins un domaine.").max(50),
  perDomain: z.record(z.string(), z.coerce.number().int().min(0).max(MAX_QUESTIONS)),
  timer: z.coerce.number().int().min(0).max(MAX_TIMER_MINUTES),
  dueDay: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choisissez une date limite."),
  remind: z.boolean(),
  message: z.string().trim().max(1000),
  leadIds: z.array(id).min(1, "Choisissez au moins une personne inscrite.").max(500),
});
export type EvaluationInput = z.input<typeof evaluationSchema>;

/** Builds the evaluation on ExamBoot and e-mails each person their link (Ben, 14/10). */
export async function createEvaluationFromInput(input: EvaluationInput, now = new Date()): Promise<Result> {
  const parsed = evaluationSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Données invalides." };
  const d = parsed.data;
  const dueAt = dueAtFromDay(d.dueDay);
  if (!dueAt) return { ok: false, error: "Date limite invalide." };
  const perDomain = Object.fromEntries(Object.entries(d.perDomain).map(([k, v]) => [Number(k), v]));
  return createEvaluation({ ...d, perDomain, dueAt }, now);
}

// ---- Bâtisseur IA dates

/** Sends (again) the Google invitation of a date to everyone holding a seat on it. */
export async function inviteIaDay(dayId: number, now = new Date()): Promise<OpResult> {
  try {
    const invited = await syncDayInvites(dayId, now);
    return { ok: true, message: invited ? `Invitation envoyée à ${invited} personne${invited > 1 ? "s" : ""}.` : "Invitations à jour." };
  } catch (error) {
    return { ok: false, error: `Google Agenda a refusé l’invitation : ${error instanceof Error ? error.message : "erreur inconnue"}. Vérifiez la connexion dans Paramètres › Agenda.` };
  }
}

// ---- replay library

export const replayItemSchema = z.object({ title: z.string().trim().min(3, "Donnez un titre (3 caractères au moins).").max(200), modules: z.array(z.coerce.number().int().min(1).max(40)).max(40) });

export async function createReplayItem(input: { program: "cissp" | "cc"; title: unknown; modules: unknown }): Promise<OpResult & { id?: number }> {
  const parsed = replayItemSchema.safeParse({ title: input.title, modules: input.modules });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Données invalides." };
  if (input.program === "cissp" && parsed.data.modules.length === 0) return { ok: false, error: "Cochez au moins un module couvert par l'enregistrement." };
  const created = await createItem({ program: input.program, ...parsed.data });
  if (!created.ok) return created;
  return { ok: true, id: created.id, message: `« ${parsed.data.title} » ajouté : envoyez maintenant la vidéo ou le lab.` };
}

const itemExists = (itemId: number) => prisma.replayItem.findUnique({ where: { id: itemId }, select: { id: true, title: true, streamUid: true, labPathname: true } });

export async function updateReplayItem(itemId: number, input: { title: unknown; modules: unknown }): Promise<OpResult> {
  const parsed = replayItemSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Données invalides." };
  if (!(await itemExists(itemId))) return { ok: false, error: "Enregistrement introuvable." };
  await updateItem(itemId, parsed.data);
  return { ok: true, message: "Enregistrement mis à jour." };
}

export async function deleteReplayItem(itemId: number): Promise<OpResult> {
  if (!(await itemExists(itemId))) return { ok: false, error: "Enregistrement introuvable." };
  await deleteItem(itemId);
  return { ok: true, message: "Enregistrement supprimé de la vidéothèque, avec sa vidéo et son lab." };
}

export async function removeReplayVideo(itemId: number): Promise<OpResult> {
  const item = await itemExists(itemId);
  if (!item) return { ok: false, error: "Enregistrement introuvable." };
  await removeVideo(itemId);
  return { ok: true, message: `Vidéo retirée de « ${item.title} ».` };
}

export async function removeReplayLab(itemId: number): Promise<OpResult> {
  const item = await itemExists(itemId);
  if (!item) return { ok: false, error: "Enregistrement introuvable." };
  if (!item.labPathname) return { ok: false, error: "Cet enregistrement n'a pas de lab." };
  await removeLab(itemId);
  return { ok: true, message: `Lab retiré de « ${item.title} ».` };
}

/** Asks Cloudflare whether the video is ready; true when the row changed. */
export async function checkReplayVideo(itemId: number): Promise<boolean> {
  const item = await prisma.replayItem.findUnique({ where: { id: itemId }, select: { streamUid: true, videoStatus: true } });
  if (!item?.streamUid || item.videoStatus !== "processing") return false;
  return refreshVideo(itemId, item.streamUid);
}
