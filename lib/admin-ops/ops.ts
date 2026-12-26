import { revalidateTag } from "next/cache";
import { z } from "zod";

import { PRIVACY_KINDS, type PrivacyKind, RECURRENCES, type Recurrence, privacyDueAt } from "@/lib/admin-records";
import { completeDeadline, eraseLead, retentionCandidates, saveBusiness } from "@/lib/admin-records-server";
import { COHORTS_CACHE_TAG } from "@/lib/cohorts-admin";
import { prisma } from "@/lib/db";
import { type HeldItem } from "@/lib/restart";
import { saveRestart, setAsideOverdue } from "@/lib/restart-server";
import { AUTOMATIONS, type AutomationKey } from "@/lib/guardrails";
import { loadGuardrails, saveGuardrails } from "@/lib/guardrails-server";
import { PRICED_PROGRAMS, type PricedProgram } from "@/lib/programs";

import type { OpResult } from "./leads";

/**
 * Operations and settings (garde-fous, agenda, administratif, prix), once,
 * for both the admin forms and the MCP plug (docs/MCP.md). No session check
 * here: the callers own that, and their revalidatePath and redirects.
 */

// ── Guardrails ──────────────────────────────────────────────────────────────

/**
 * The general stop: everything that writes to people pauses at once. Lifting
 * it never sends what is late: it is set aside and listed in Garde-fous.
 */
export async function setGuardrailsStopped(stopped: boolean, now = new Date()): Promise<OpResult> {
  const g = await loadGuardrails();
  // Lifted: what fell due meanwhile is set aside first (lib/restart-server.ts), while nothing can leave yet.
  let held: HeldItem[] = [];
  if (g.stopped && !stopped) {
    try {
      held = await setAsideOverdue(g.stoppedAt ? new Date(g.stoppedAt) : null, now);
      if (held.length) await saveRestart({ stoppedAt: g.stoppedAt, liftedAt: now.toISOString(), items: held });
    } catch (error) {
      console.error("[garde-fous] reprise", error);
      return { ok: false, error: "L’arrêt général reste en place : les envois en retard n’ont pas pu être mis de côté. Réessayez dans un instant." };
    }
  }
  await saveGuardrails({ ...g, stopped, stoppedAt: stopped ? (g.stopped && g.stoppedAt ? g.stoppedAt : now.toISOString()) : null });
  if (stopped) return { ok: true, message: "Arrêt général : plus aucun envoi automatique (le rapport du lundi continue)." };
  return { ok: true, message: `Arrêt général levé : les automatisations allumées reprennent.${held.length ? ` ${held.length} envoi(s) en retard mis de côté, à revoir dans Garde-fous.` : ""}` };
}

/** One automation on or off. */
export async function setAutomationOn(key: AutomationKey, on: boolean): Promise<OpResult> {
  if (!(key in AUTOMATIONS)) return { ok: false, error: `Automatisation inconnue : ${key}.` };
  const g = await loadGuardrails();
  const off = g.off.filter((k) => k !== key);
  await saveGuardrails({ ...g, off: on ? off : [...off, key] });
  return { ok: true, message: `${AUTOMATIONS[key].label} : ${on ? "allumée" : "éteinte"}.` };
}

export const LIMITS_INPUT = z.object({ aiBudgetUsd: z.coerce.number().min(0).max(10_000), pressurePerWeek: z.coerce.number().int().min(1).max(7) });

/** The two numbers: AI budget in USD per month and automatic messages per person per week. */
export async function setGuardrailLimits(limits: z.output<typeof LIMITS_INPUT>): Promise<OpResult> {
  const parsed = LIMITS_INPUT.safeParse(limits);
  if (!parsed.success) return { ok: false, error: "Budget IA entre 0 et 10 000 USD, messages par semaine entre 1 et 7." };
  const g = await loadGuardrails();
  await saveGuardrails({ ...g, ...parsed.data });
  return { ok: true, message: `Budget IA : ${parsed.data.aiBudgetUsd} USD par mois ; ${parsed.data.pressurePerWeek} message(s) automatique(s) par personne et par semaine.` };
}

// ── Google Calendar settings and availability ──────────────────────────────

export const timeZoneSchema = z.string().refine((zone) => {
  try {
    new Intl.DateTimeFormat("fr-FR", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}, "Fuseau horaire inconnu");

export const CALENDAR_INPUT = z.object({ timeZone: timeZoneSchema, calendarId: z.string().trim().min(1).max(255) });

export async function updateCalendarSettingsCore(input: z.output<typeof CALENDAR_INPUT>): Promise<OpResult> {
  const parsed = CALENDAR_INPUT.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Réglages invalides." };
  const credential = await prisma.googleCredential.findUnique({ where: { id: 1 }, select: { id: true } });
  if (!credential) return { ok: false, error: "Agenda Google non connecté (Admin › Paramètres › Google)." };
  await prisma.googleCredential.update({ where: { id: 1 }, data: parsed.data });
  return { ok: true, message: `Agenda « ${parsed.data.calendarId} », plages écrites en heure de ${parsed.data.timeZone}.` };
}

export const RULE_INPUT = z
  .object({
    kind: z.enum(["discovery", "consulting"]).default("discovery"),
    weekday: z.coerce.number().int().min(0).max(6),
    start: z.string().regex(/^\d{2}:\d{2}$/),
    end: z.string().regex(/^\d{2}:\d{2}$/),
  })
  .refine((rule) => rule.start < rule.end, "L'heure de fin doit suivre l'heure de début");

export const WEEKDAY_NAMES = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"] as const;
const KIND_NAME = { discovery: "appels découverte", consulting: "séances de conseil" } as const;

export async function addAvailabilityRuleCore(input: z.input<typeof RULE_INPUT>): Promise<OpResult> {
  const parsed = RULE_INPUT.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Plage invalide." };
  const rule = await prisma.availabilityRule.create({ data: parsed.data });
  return { ok: true, message: `Plage n°${rule.id} ajoutée : ${KIND_NAME[parsed.data.kind]}, le ${WEEKDAY_NAMES[parsed.data.weekday]} de ${parsed.data.start} à ${parsed.data.end}.` };
}

export async function removeAvailabilityRuleCore(id: number): Promise<OpResult> {
  const rule = await prisma.availabilityRule.findUnique({ where: { id } });
  if (!rule) return { ok: false, error: `Aucune plage n°${id}.` };
  await prisma.availabilityRule.delete({ where: { id } });
  return { ok: true, message: `Plage retirée : ${KIND_NAME[rule.kind as keyof typeof KIND_NAME] ?? rule.kind}, le ${WEEKDAY_NAMES[rule.weekday]} de ${rule.start} à ${rule.end}. Les rendez-vous déjà pris restent.` };
}

// ── Administratif: identity, deadlines, data requests, retention ────────────

const field = (max: number) => z.string().trim().max(max).default("");

export const BUSINESS_INPUT = z.object({ legalName: field(160), address: field(300), country: field(60), registration: field(120), taxId: field(80), email: z.union([z.literal(""), z.string().trim().email().max(180)]), mentions: field(600) });
export const BUSINESS_FIELDS = ["legalName", "address", "country", "registration", "taxId", "email", "mentions"] as const;

export async function saveBusinessCore(input: z.input<typeof BUSINESS_INPUT>): Promise<OpResult> {
  const parsed = BUSINESS_INPUT.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Identité invalide (e-mail ou longueur)." };
  await saveBusiness(parsed.data);
  return { ok: true, message: "Identité de l’entreprise enregistrée : elle figure sur les prochains reçus." };
}

export const DEADLINE_INPUT = z.object({ title: z.string().trim().min(2).max(160), dueAt: z.date(), recurrence: z.enum(RECURRENCES), note: field(2000) });

export async function addDeadlineCore(input: { title: string; dueAt: Date; recurrence: Recurrence; note?: string }): Promise<OpResult> {
  const parsed = DEADLINE_INPUT.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Échéance invalide." };
  const row = await prisma.adminDeadline.create({ data: { ...parsed.data, note: parsed.data.note || null } });
  return { ok: true, message: `Échéance n°${row.id} ajoutée : ${parsed.data.title}, le ${parsed.data.dueAt.toISOString().slice(0, 10)}.` };
}

export async function completeDeadlineCore(id: number, now = new Date()): Promise<OpResult> {
  const d = await prisma.adminDeadline.findUnique({ where: { id }, select: { title: true, doneAt: true, recurrence: true } });
  if (!d) return { ok: false, error: `Aucune échéance n°${id}.` };
  if (d.doneAt) return { ok: false, error: `L’échéance « ${d.title} » est déjà faite.` };
  await completeDeadline(id, now);
  return { ok: true, message: `« ${d.title} » faite${d.recurrence !== "none" ? " ; elle revient à sa prochaine date" : ""}.` };
}

export async function deleteDeadlineCore(id: number): Promise<OpResult> {
  const d = await prisma.adminDeadline.findUnique({ where: { id }, select: { title: true } });
  if (!d) return { ok: false, error: `Aucune échéance n°${id}.` };
  await prisma.adminDeadline.delete({ where: { id } });
  return { ok: true, message: `Échéance « ${d.title} » supprimée.` };
}

export const PRIVACY_INPUT = z.object({ email: z.string().trim().toLowerCase().email().max(180), kind: z.enum(PRIVACY_KINDS), receivedAt: z.date(), note: field(2000) });

export async function addPrivacyRequestCore(input: { email: string; kind: PrivacyKind; receivedAt: Date; note?: string }): Promise<OpResult> {
  const parsed = PRIVACY_INPUT.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Demande invalide (e-mail, type ou date)." };
  const lead = await prisma.lead.findUnique({ where: { email: parsed.data.email }, select: { id: true } });
  const dueAt = privacyDueAt(parsed.data.receivedAt);
  const row = await prisma.privacyRequest.create({ data: { ...parsed.data, note: parsed.data.note || null, leadId: lead?.id ?? null, dueAt } });
  return { ok: true, message: `Demande n°${row.id} notée${lead ? ` (prospect n°${lead.id})` : " (aucun prospect avec cet e-mail)"} : réponse avant le ${dueAt.toISOString().slice(0, 10)}.` };
}

/** Marks a data request answered. It deletes or changes nothing by itself. */
export async function completePrivacyRequestCore(id: number, now = new Date()): Promise<OpResult> {
  const r = await prisma.privacyRequest.findUnique({ where: { id }, select: { email: true, doneAt: true } });
  if (!r) return { ok: false, error: `Aucune demande n°${id}.` };
  if (r.doneAt) return { ok: false, error: `La demande de ${r.email} est déjà traitée.` };
  await prisma.privacyRequest.update({ where: { id }, data: { doneAt: now } });
  return { ok: true, message: `Demande de ${r.email} marquée traitée.` };
}

/**
 * Deletes the prospects past the retention period. `onlyIds` limits it to
 * the people Ben saw listed: anyone active again since is no longer a
 * candidate and is kept.
 */
export async function purgeRetentionCore(now = new Date(), onlyIds?: readonly number[]): Promise<OpResult> {
  const candidates = await retentionCandidates(now);
  const chosen = onlyIds ? candidates.filter((c) => onlyIds.includes(c.id)) : candidates;
  let done = 0;
  for (const c of chosen) if ((await eraseLead(c.id, now)) !== "not_found") done++;
  const kept = onlyIds ? onlyIds.length - chosen.length : 0;
  return { ok: true, message: `${done} prospect(s) supprimé(s) au titre de la conservation${kept ? ` ; ${kept} gardé(s), redevenu(s) actif(s) ou déjà supprimé(s)` : ""}.` };
}

// ── Prices: tiers and programme prices ─────────────────────────────────────

const installmentFields = {
  installmentUsd: z.union([z.literal(""), z.coerce.number().min(0).max(100_000)]),
  netticketInstallmentCode: z.string().trim().max(64).optional().or(z.literal("")),
};

function installmentData(d: { installmentUsd: number | ""; netticketInstallmentCode?: string }) {
  const cents = d.installmentUsd === "" ? 0 : Math.round(d.installmentUsd * 100);
  return { installmentUsd: cents > 0 ? cents : null, netticketInstallmentCode: d.netticketInstallmentCode || null };
}

/** Amounts in whole USD, stored in cents (CLAUDE.md). Countries as a list of ISO codes, separated by spaces or commas. */
export const TIER_INPUT = z.object({
  code: z.string().min(1).max(32),
  label: z.string().trim().min(1).max(120),
  amountUsd: z.coerce.number().min(0).max(100_000),
  countries: z.string().max(2000),
  netticketTicketCode: z.string().trim().max(64).optional().or(z.literal("")),
  ...installmentFields,
});

export const parseCountries = (countries: string) => countries.split(/[\s,]+/).map((c) => c.trim().toUpperCase()).filter((c) => /^[A-Z]{2}$/.test(c));

export async function updateTierCore(input: z.input<typeof TIER_INPUT>): Promise<OpResult> {
  const parsed = TIER_INPUT.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Palier invalide." };
  const { code, label, amountUsd, countries, netticketTicketCode } = parsed.data;
  const tier = await prisma.pricingTier.findUnique({ where: { code }, select: { code: true } });
  if (!tier) return { ok: false, error: `Palier inconnu : ${code}.` };
  await prisma.pricingTier.update({
    where: { code },
    data: { label, netticketTicketCode: netticketTicketCode || null, ...installmentData(parsed.data), amountUsd: Math.round(amountUsd * 100), countries: parseCountries(countries) },
  });
  revalidateTag(COHORTS_CACHE_TAG);
  return { ok: true, message: `Palier ${code} mis à jour.` };
}

export const PROGRAM_PRICE_INPUT = z.object({
  program: z.enum(PRICED_PROGRAMS as [PricedProgram, ...PricedProgram[]]),
  tier: z.string().min(1).max(32),
  amountUsd: z.coerce.number().min(0).max(100_000),
  netticketTicketCode: z.string().trim().max(64).optional().or(z.literal("")),
  ...installmentFields,
});

export async function updateProgramPriceCore(input: z.input<typeof PROGRAM_PRICE_INPUT>): Promise<OpResult> {
  const parsed = PROGRAM_PRICE_INPUT.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Prix invalide." };
  const { program, tier, amountUsd, netticketTicketCode } = parsed.data;
  if (!(await prisma.pricingTier.findUnique({ where: { code: tier }, select: { code: true } }))) return { ok: false, error: `Palier inconnu : ${tier}.` };
  const data = { amountUsd: Math.round(amountUsd * 100), netticketTicketCode: netticketTicketCode || null, ...installmentData(parsed.data) };
  await prisma.programPrice.upsert({ where: { program_tier: { program, tier } }, create: { program, tier, ...data }, update: data });
  revalidateTag(COHORTS_CACHE_TAG);
  return { ok: true, message: `Prix ${program.toUpperCase()}, palier ${tier} mis à jour.` };
}
