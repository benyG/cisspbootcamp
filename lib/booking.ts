import { IA_SIGNATURE, IA_TEAM } from "@/lib/ia-brand";
import { iaUrl } from "@/lib/ia-domain";
import { randomUUID } from "node:crypto";

import { CalendarNotConnectedError, cancelCallEvent, createCallEvent, fetchBusy, getCredential, moveCallEvent } from "@/lib/calendar/google";
import {
  type AvailabilityRule,
  DISCOVERY_CALL_MINUTES,
  DISCOVERY_SHAPE,
  MIN_NOTICE_HOURS,
  SLOT_MINUTES,
  type SlotShape,
  addMinutes,
  computeSlots,
  consultingShape,
  dropWeeksAtCap,
  formatSlotTime,
} from "@/lib/calendar/slots";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { examBootEnabled } from "@/lib/examboot/client";
import { sendEmail } from "@/lib/messaging/email";
import { ALL_QUESTIONS } from "@/lib/scanner/questions";
import type { ScannerAnswers } from "@/lib/scoring";
import { createToken } from "@/lib/tokens";
import { recordServerEvent } from "@/lib/tracking/server";

/**
 * Discovery-call booking — SPECS A3. Ties the pure slot maths to Google
 * Calendar and the database, and sends the confirmations.
 */

export type SlotListing =
  | { available: true; slots: Date[]; coachTimeZone: string }
  | { available: false; reason: "not_connected" | "no_rules" | "calendar_error" };

export type BookingKind = "discovery" | "consulting" | "enterprise" | "ia_call";

/** The Bâtisseur IA call (Ben, 13/12/2026): 10 minutes, on the discovery windows and their 15-minute grid. */
export const IA_CALL_MINUTES = 10;
export { DISCOVERY_CALL_MINUTES };
export const IA_MOTIVES = { entreprise: "Mon entreprise", formation: "La formation" } as const;
export type IaMotive = keyof typeof IA_MOTIVES;

/** Kinds that belong to Bâtisseur IA: signed by the team, sent under its name, never Ben's. */
export const isIaKind = (kind: BookingKind) => kind === "enterprise" || kind === "ia_call";
const ia = (kind: BookingKind) => (isIaKind(kind) ? { fromName: IA_TEAM } : {});
const signatureOf = (kind: BookingKind) => (isIaKind(kind) ? IA_SIGNATURE : "Ben\nCoach CISSP");
const lengthOf = (kind: BookingKind) => (kind === "ia_call" ? IA_CALL_MINUTES : kind === "discovery" ? DISCOVERY_CALL_MINUTES : SLOT_MINUTES);

/** The two questions asked when the free call is booked without the analysis (Ben, 16/12/2026). */
export type BookingIntake = Pick<Required<ScannerAnswers>, "experience" | "examGoal">;

/** "Expérience : 3 à 4 ans · Examen visé : dans 3 à 6 mois", in the words of the questionnaire. */
export function describeIntake(intake: BookingIntake): string {
  const optionLabel = (id: string, value: string) => {
    const question = ALL_QUESTIONS.find((q) => q.id === id);
    return (question && "options" in question ? question.options.find((o) => o.value === value)?.label : null) ?? value;
  };
  return `Expérience en sécurité : ${optionLabel("experience", intake.experience).toLowerCase()} · Examen visé : ${optionLabel("examGoal", intake.examGoal).toLowerCase()}`;
}

/** Which windows and which slot length: the free call, or a paid session of N minutes. */
export type SlotFamily = { kind: "discovery" } | { kind: "consulting"; sessionMinutes: number };

const DISCOVERY: SlotFamily = { kind: "discovery" };

/** Free contacts per week, at most (Ben, 24/09/2026). */
export const FREE_CONTACT_WEEKLY_CAP = 5;
/** A consulting slot chosen before paying is kept out of the picker this long. */
export const CONSULTING_SOFT_HOLD_MINUTES = 30;

/** "RDV-0042": the code the prospect and Ben both see for one booking. */
export function bookingCode(bookingId: number): string {
  return `RDV-${String(bookingId).padStart(4, "0")}`;
}

function shapeFor(family: SlotFamily): SlotShape {
  return family.kind === "consulting" ? consultingShape(family.sessionMinutes) : DISCOVERY_SHAPE;
}

/**
 * Live slots: rules of that family from the DB, busy intervals from Google
 * (which include every booking of the other family), right now.
 */
export async function listSlots(now = new Date(), family: SlotFamily = DISCOVERY): Promise<SlotListing> {
  const credential = await getCredential();
  if (!credential) return { available: false, reason: "not_connected" };

  const rules: AvailabilityRule[] = await prisma.availabilityRule.findMany({ where: { kind: family.kind } });
  if (rules.length === 0) return { available: false, reason: "no_rules" };

  const shape = shapeFor(family);
  // A disconnected or unreachable agenda closes booking; it never breaks the page (Ben, 27/10).
  let busy: Awaited<ReturnType<typeof fetchBusy>>;
  try {
    busy = await fetchBusy({ start: now, end: addMinutes(now, (shape.maxDaysAhead + 1) * 24 * 60) });
  } catch (error) {
    console.error("[booking] agenda indisponible", error instanceof Error ? error.message : error);
    return { available: false, reason: "calendar_error" };
  }

  let slots = computeSlots({ rules, coachTimeZone: credential.timeZone, busy, now, shape });

  if (family.kind === "discovery") {
    // Weeks that already hold the cap of free contacts offer nothing more.
    const booked = await prisma.booking.findMany({
      where: { kind: { in: ["discovery", "ia_call"] }, status: "scheduled", startsAt: { gte: now } },
      select: { startsAt: true },
    });
    slots = dropWeeksAtCap(slots, booked.map((b) => b.startsAt), FREE_CONTACT_WEEKLY_CAP, credential.timeZone);
  } else {
    // Slots chosen by someone who is paying right now stay out of the picker for a while.
    const held = await prisma.serviceOrder.findMany({
      where: { status: { in: ["pending", "pending_manual"] }, requestedStart: { not: null, gte: now }, createdAt: { gte: addMinutes(now, -CONSULTING_SOFT_HOLD_MINUTES) } },
      select: { requestedStart: true },
    });
    const heldStarts = new Set(held.map((h) => h.requestedStart?.getTime()));
    slots = slots.filter((slot) => !heldStarts.has(slot.getTime()));
  }

  return { available: true, slots, coachTimeZone: credential.timeZone };
}

/** True when `start` is one of the slots computed right now — never trust the client. */
export async function isSlotBookable(start: Date, now = new Date(), family: SlotFamily = DISCOVERY): Promise<boolean> {
  const listing = await listSlots(now, family);
  if (!listing.available) return false;
  return listing.slots.some((slot) => slot.getTime() === start.getTime());
}

/** The family a stored booking belongs to, from its kind and its length. */
export function familyOf(booking: { kind: BookingKind; startsAt: Date; endsAt: Date }): SlotFamily {
  // A company's scoping call takes the consulting windows (Bâtisseur IA Entreprises).
  if (booking.kind === "discovery" || booking.kind === "ia_call") return DISCOVERY;
  return { kind: "consulting", sessionMinutes: Math.round((booking.endsAt.getTime() - booking.startsAt.getTime()) / 60_000) };
}

/** "notre appel de 10 minutes" or "notre séance de conseil de 60 minutes". */
export function describeBooking(booking: { kind: BookingKind; startsAt: Date; endsAt: Date }): string {
  const minutes = Math.round((booking.endsAt.getTime() - booking.startsAt.getTime()) / 60_000);
  if (booking.kind === "enterprise") return `notre appel de cadrage de ${minutes} minutes`;
  if (booking.kind === "ia_call") return `notre échange de ${minutes} minutes`;
  // Its real length: a call booked before 16/12/2026 still lasts 15 minutes.
  return booking.kind === "consulting" ? `notre séance de conseil de ${minutes} minutes` : `notre appel de ${minutes} minutes`;
}

export function formatWhen(date: Date, timeZone: string): string {
  const day = new Intl.DateTimeFormat("fr-FR", {
    timeZone,
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(date);
  return `${day} à ${formatSlotTime(date, timeZone)}`;
}

export type BookResult =
  | { ok: true; bookingId: number; rescheduleToken: string }
  | { ok: false; error: string };

export async function bookCall(input: {
  leadId: number;
  start: Date;
  timezone: string;
  /** The Bâtisseur IA 10-minute call: why the person comes, and their question. */
  ia?: { motive: IaMotive; note?: string | null };
  /** The free call booked without the analysis: the two answers given on /rdv. */
  intake?: BookingIntake;
}): Promise<BookResult> {
  const kind: BookingKind = input.ia ? "ia_call" : "discovery";
  const lead = await prisma.lead.findUnique({ where: { id: input.leadId } });
  if (!lead) return { ok: false, error: "Profil introuvable." };
  if (lead.unsubscribedAt) return { ok: false, error: "Ce profil s'est désinscrit." };

  const existing = await prisma.booking.findFirst({
    where: { leadId: lead.id, status: "scheduled", startsAt: { gt: new Date() } },
  });
  if (existing) {
    return { ok: false, error: "Vous avez déjà un appel prévu. Utilisez le lien reçu par e-mail pour le modifier." };
  }

  if (!(await isSlotBookable(input.start))) {
    return { ok: false, error: "Ce créneau vient d'être pris ou n'est plus disponible. Choisissez-en un autre." };
  }

  const end = addMinutes(input.start, lengthOf(kind));
  const rescheduleToken = createToken();
  const motive = input.ia ? (input.ia.motive === "entreprise" ? "entreprise" : "formation") : null;

  let event;
  try {
    event = await createCallEvent({
      summary: input.ia ? `Échange Bâtisseur IA, ${motive} — ${lead.firstName} ${lead.lastName}` : `Appel découverte CISSP — ${lead.firstName} ${lead.lastName}`,
      description:
        (input.ia
          ? `Échange de ${IA_CALL_MINUTES} min (${motive}) avec ${lead.firstName} ${lead.lastName} (${lead.country}).${input.ia.note ? `\nSa question : « ${input.ia.note} »` : ""}\n`
          : `Appel de ${DISCOVERY_CALL_MINUTES} min avec ${lead.firstName} ${lead.lastName} (${lead.country}).\n${input.intake ? `${describeIntake(input.intake)}\n` : ""}`) +
        `Fiche : ${env.NEXT_PUBLIC_APP_URL}/admin/leads/${lead.id}`,
      start: input.start,
      end,
      attendeeEmail: lead.email,
      attendeeName: `${lead.firstName} ${lead.lastName}`,
      requestId: randomUUID(),
    });
  } catch (error) {
    if (error instanceof CalendarNotConnectedError) {
      return { ok: false, error: "La réservation est momentanément fermée." };
    }
    console.error("[booking] création d'événement échouée", error);
    return { ok: false, error: "Impossible de créer le rendez-vous. Réessayez dans un instant." };
  }

  const booking = await prisma.$transaction(async (tx) => {
    const created = await tx.booking.create({
      data: {
        leadId: lead.id,
        kind,
        googleEventId: event.eventId,
        meetUrl: event.meetUrl,
        startsAt: input.start,
        endsAt: end,
        timezone: input.timezone,
        rescheduleToken,
      },
    });
    await tx.lead.update({
      where: { id: lead.id },
      data: { status: "booked", nextFollowupAt: null },
    });
    await tx.actionLog.create({
      data: { leadId: lead.id, type: "call_booked", payload: { bookingId: created.id, startsAt: input.start, ...(input.ia ? { kind, motive: input.ia.motive, note: input.ia.note ?? null } : {}), ...(input.intake ? { intake: input.intake } : {}) } },
    });
    return created;
  });

  await recordServerEvent({ name: "booking_done", leadId: lead.id, label: lead.source, ga: { brand: input.ia ? "ia" : "cissp" } });

  await Promise.allSettled([
    sendEmail({
      to: lead.email,
      subject: `C'est confirmé : ${formatWhen(input.start, input.timezone)} · ${bookingCode(booking.id)}`,
      text: confirmationText({ firstName: lead.firstName, start: input.start, timezone: input.timezone, meetUrl: event.meetUrl, rescheduleToken, unsubscribeToken: lead.unsubscribeToken, code: bookingCode(booking.id), ...(input.ia ? { what: `notre échange de ${IA_CALL_MINUTES} minutes`, signature: IA_SIGNATURE, ia: true } : {}) }),
      ...ia(kind),
    }),
    notifyCoachOfBooking({ bookingId: booking.id, leadId: lead.id, start: input.start, what: input.ia ? `Échange Bâtisseur IA (${IA_CALL_MINUTES} min, ${motive})` : `Premier contact (${DISCOVERY_CALL_MINUTES} min, gratuit)`, meetUrl: event.meetUrl, note: input.ia?.note ?? null, intake: input.intake ?? null }),
  ]);

  return { ok: true, bookingId: booking.id, rescheduleToken };
}

/**
 * Ben knows who he will be talking to (Ben, 24/09/2026): the booking code,
 * the profile's verdict, timeline and axes, and the lead sheet, in his inbox
 * the moment a call or a session is booked.
 */
export async function notifyCoachOfBooking(input: { bookingId: number; leadId: number; start: Date; what: string; meetUrl: string | null; note?: string | null; intake?: BookingIntake | null }): Promise<void> {
  const lead = await prisma.lead.findUnique({
    where: { id: input.leadId },
    include: { scannerResponses: { orderBy: { createdAt: "desc" }, take: 1 } },
  });
  if (!lead) return;
  const response = lead.scannerResponses[0];
  const analysis = response?.analysis as { headline?: string; readiness?: string; timeline?: { label?: string; soloLabel?: string }; axes?: Array<{ label: string; detail: string; audience?: string }> } | undefined;
  const readiness: Record<string, string> = { ready: "Éligible au titre", conditional: "Éligible via Associate", not_yet: "Fondations (CC d'abord)" };
  const base = env.NEXT_PUBLIC_APP_URL;
  const code = bookingCode(input.bookingId);

  await sendEmail({
    to: env.ADMIN_EMAIL,
    subject: `${code} · ${input.what} · ${lead.firstName} ${lead.lastName} — ${analysis?.readiness ? readiness[analysis.readiness] : "sans analyse"}`,
    text:
      `${input.what} avec ${lead.firstName} ${lead.lastName} (${lead.country}${lead.jobTitle ? `, ${lead.jobTitle}` : ""}), le ${formatWhen(input.start, "Africa/Douala")} (heure de Douala).\n` +
      `Code : ${code}${input.meetUrl ? `\nVisio : ${input.meetUrl}` : ""}\n\n` +
      (analysis
        ? `Profil : ${analysis.readiness ? readiness[analysis.readiness] : "?"} — ${analysis.headline ?? ""}\n` +
          `Délai : ${analysis.timeline?.label ?? "?"} accompagné, ${analysis.timeline?.soloLabel ?? "?"} seul\n` +
          (analysis.axes ?? []).map((a) => `• ${a.label} : ${a.detail}`).join("\n") +
          "\n"
        : "Pas encore d'analyse de profil.\n") +
      (input.intake ? `Ses réponses : ${describeIntake(input.intake)}\n` : "") +
      (input.note ? `\nSa question : « ${input.note} »\n` : "") +
      (lead.goals ? `\nSes objectifs : « ${lead.goals} »\n` : "") +
      (response ? `\nAnalyse complète : ${base}/scanner/resultat/${response.resultToken}` : "") +
      `\nFiche : ${base}/admin/leads/${lead.id}`,
  });
}

export async function rescheduleCall(input: { rescheduleToken: string; start: Date; timezone: string }): Promise<BookResult> {
  const booking = await prisma.booking.findUnique({
    where: { rescheduleToken: input.rescheduleToken },
    include: { lead: true },
  });
  if (!booking || booking.status !== "scheduled") return { ok: false, error: "Ce rendez-vous ne peut plus être modifié." };
  const family = familyOf(booking);
  if (!(await isSlotBookable(input.start, new Date(), family))) {
    return { ok: false, error: "Ce créneau n'est plus disponible. Choisissez-en un autre." };
  }

  const end = addMinutes(input.start, family.kind === "consulting" ? family.sessionMinutes : lengthOf(booking.kind));
  if (booking.googleEventId) {
    try {
      await moveCallEvent(booking.googleEventId, input.start, end);
    } catch (error) {
      console.error("[booking] déplacement échoué", error);
      return { ok: false, error: "Impossible de déplacer le rendez-vous. Réessayez dans un instant." };
    }
  }

  await prisma.$transaction([
    prisma.booking.update({
      where: { id: booking.id },
      data: { startsAt: input.start, endsAt: end, timezone: input.timezone, remindedAt24h: null, remindedAt1h: null },
    }),
    prisma.actionLog.create({
      data: { leadId: booking.leadId, type: "call_rescheduled", payload: { bookingId: booking.id, startsAt: input.start } },
    }),
  ]);

  await sendEmail({
    to: booking.lead.email,
    subject: `Nouveau créneau : ${formatWhen(input.start, input.timezone)}`,
    text: confirmationText({ firstName: booking.lead.firstName, start: input.start, timezone: input.timezone, meetUrl: booking.meetUrl, rescheduleToken: booking.rescheduleToken, unsubscribeToken: booking.lead.unsubscribeToken, what: describeBooking({ ...booking, startsAt: input.start, endsAt: end }), ...(isIaKind(booking.kind) ? { signature: IA_SIGNATURE, ia: true } : {}) }),
    ...ia(booking.kind),
  });

  return { ok: true, bookingId: booking.id, rescheduleToken: booking.rescheduleToken };
}

export async function cancelCall(rescheduleToken: string): Promise<{ ok: boolean; error?: string }> {
  const booking = await prisma.booking.findUnique({ where: { rescheduleToken }, include: { lead: true } });
  if (!booking || booking.status !== "scheduled") return { ok: false, error: "Ce rendez-vous ne peut plus être annulé." };

  if (booking.googleEventId) {
    try {
      await cancelCallEvent(booking.googleEventId);
    } catch (error) {
      console.error("[booking] annulation Google échouée", error);
    }
  }

  await prisma.$transaction([
    prisma.booking.update({ where: { id: booking.id }, data: { status: "cancelled" } }),
    // Back to the follow-up loop: a cancelled call is a lead to re-engage in
    // 2 days. A cancelled consulting session keeps its paid order: the
    // session is simply booked again from the same link.
    ...(booking.kind === "discovery" || booking.kind === "ia_call"
      ? [prisma.lead.update({ where: { id: booking.leadId }, data: { status: "contacted", nextFollowupAt: addMinutes(new Date(), 2 * 24 * 60) } })]
      : []),
    prisma.actionLog.create({ data: { leadId: booking.leadId, type: booking.kind === "consulting" ? "session_cancelled" : booking.kind === "enterprise" ? "enterprise_call_cancelled" : "call_cancelled", payload: { bookingId: booking.id } } }),
  ]);

  return { ok: true };
}

export function confirmationText(input: {
  firstName: string;
  start: Date;
  timezone: string;
  meetUrl: string | null;
  rescheduleToken: string;
  unsubscribeToken: string;
  /** "notre appel de 10 minutes" by default. */
  what?: string;
  /** "RDV-0042", shown so the prospect can name the booking. */
  code?: string;
  /** Who signs: Ben by default; the Bâtisseur IA team for a company's call. */
  signature?: string;
  /** A Bâtisseur IA booking: its links go to the IA domain. */
  ia?: boolean;
}): string {
  const base = env.NEXT_PUBLIC_APP_URL;
  const change = input.ia ? iaUrl(`/ia/rdv/${input.rescheduleToken}`, base) : `${base}/rdv/${input.rescheduleToken}`;
  const what = input.what ?? `notre appel de ${DISCOVERY_CALL_MINUTES} minutes`;
  return (
    `Bonjour ${input.firstName},\n\n` +
    `${what.charAt(0).toUpperCase()}${what.slice(1)} est fixé${what.includes("séance") ? "e" : ""} au ${formatWhen(input.start, input.timezone)} (heure de ${input.timezone}).${input.code ? ` Code : ${input.code}.` : ""}\n\n` +
    (input.meetUrl ? `Rejoindre la visio : ${input.meetUrl}\n\n` : "Le lien de visio est dans l'invitation d'agenda.\n\n") +
    `Déplacer ou annuler : ${change}\n\n` +
    `À très vite,\n${input.signature ?? "Ben\nCoach CISSP"}\n\n—\nPour ne plus recevoir de messages : ${base}/desinscription/${input.unsubscribeToken}`
  );
}

export const REMINDER_24H_MINUTES = 24 * 60;
export const REMINDER_1H_MINUTES = 60;

/**
 * Called by the cron every 15 minutes. Sends the 24 h and 1 h reminders due
 * since the last run, once each, and only for calls still scheduled.
 */
export async function sendDueReminders(now = new Date()): Promise<{ sent24h: number; sent1h: number }> {
  const inRange = (minutes: number) => ({
    gte: now,
    lte: addMinutes(now, minutes),
  });

  const [due24h, due1h] = await Promise.all([
    prisma.booking.findMany({
      where: { status: "scheduled", remindedAt24h: null, startsAt: inRange(REMINDER_24H_MINUTES) },
      include: { lead: true },
    }),
    prisma.booking.findMany({
      where: { status: "scheduled", remindedAt1h: null, startsAt: inRange(REMINDER_1H_MINUTES) },
      include: { lead: true },
    }),
  ]);

  let sent24h = 0;
  for (const booking of due24h) {
    if (booking.lead.unsubscribedAt) continue;
    const result = await sendEmail({
      to: booking.lead.email,
      subject: booking.kind === "enterprise" ? "Demain : notre appel de cadrage" : booking.kind === "consulting" ? "Demain : notre séance de conseil" : booking.kind === "ia_call" ? `Demain : notre échange de ${IA_CALL_MINUTES} minutes` : `Demain : ${describeBooking(booking)}`,
      text: reminderText(booking, "demain"),
      ...ia(booking.kind),
    });
    if (result.sent) {
      await prisma.booking.update({ where: { id: booking.id }, data: { remindedAt24h: now } });
      sent24h++;
    }
  }

  let sent1h = 0;
  for (const booking of due1h) {
    if (booking.lead.unsubscribedAt) continue;
    const result = await sendEmail({
      to: booking.lead.email,
      subject: booking.kind === "enterprise" ? "Dans une heure : notre appel de cadrage" : booking.kind === "consulting" ? "Dans une heure : notre séance" : booking.kind === "ia_call" ? "Dans une heure : notre échange" : "Dans une heure : notre appel",
      text: reminderText(booking, "dans une heure"),
      ...ia(booking.kind),
    });
    if (result.sent) {
      await prisma.booking.update({ where: { id: booking.id }, data: { remindedAt1h: now } });
      sent1h++;
    }
  }

  return { sent24h, sent1h };
}

function reminderText(
  booking: { kind: BookingKind; startsAt: Date; endsAt: Date; timezone: string; meetUrl: string | null; rescheduleToken: string; lead: { firstName: string; unsubscribeToken: string } },
  when: string,
): string {
  const base = env.NEXT_PUBLIC_APP_URL;
  return (
    `Bonjour ${booking.lead.firstName},\n\n` +
    `Petit rappel : ${describeBooking(booking)} a lieu ${when}, ${formatWhen(booking.startsAt, booking.timezone)} (heure de ${booking.timezone}).\n\n` +
    (booking.meetUrl ? `Rejoindre la visio : ${booking.meetUrl}\n\n` : "") +
    (when === "demain" && booking.kind === "discovery" && examBootEnabled()
      ? `Avant l'appel, si vous avez dix minutes : cinq questions d'entraînement CISSP, pour que je cale mes conseils sur votre niveau. ${base}/test-cissp?b=${booking.rescheduleToken}&from=rappel-24h\n\n`
      : "") +
    `Déplacer ou annuler : ${isIaKind(booking.kind) ? iaUrl(`/ia/rdv/${booking.rescheduleToken}`, base) : `${base}/rdv/${booking.rescheduleToken}`}\n\n` +
    `${signatureOf(booking.kind)}\n\n—\nPour ne plus recevoir de messages : ${base}/desinscription/${booking.lead.unsubscribeToken}`
  );
}

export { MIN_NOTICE_HOURS };
