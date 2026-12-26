import type { Program } from "@prisma/client";
import { z } from "zod";

import { BUSINESS_INPUT, PROGRAM_PRICE_INPUT, TIER_INPUT, addAvailabilityRuleCore, updateCalendarSettingsCore, deleteDeadlineCore, purgeRetentionCore, saveBusinessCore, setAutomationOn, setGuardrailLimits, setGuardrailsStopped, updateProgramPriceCore, updateTierCore } from "@/lib/admin-ops/ops";
import { loadBusiness } from "@/lib/admin-records-server";
import { prisma } from "@/lib/db";
import { AUTOMATION_KEYS, type AutomationKey } from "@/lib/guardrails";
import { loadGuardrails } from "@/lib/guardrails-server";
import { sha256 } from "@/lib/mcp/oauth";
import { PUBLISHERS, loadPublisher, savePublisher } from "@/lib/publishing/publisher";
import { PUBLISHING_MODES, modeOf } from "@/lib/publishing/registry";

import { defineKind, type RequestKindDef } from "../request-kind";

/**
 * Operations and settings (MCP parity, Ben 28/11): what an agent may only
 * prepare. Loosening a guardrail, deleting, purging, the identity printed
 * on receipts, and the definition of the price tiers.
 */

const id = z.number().int().positive();
const baseSha = z.string().length(64);

/**
 * What Ben read when the request was prepared. A request stores whole
 * records (a tier, a price, the identity, both limits); if they changed
 * since, running it would silently undo the change, so it is refused.
 */
export async function tierSha(code: string): Promise<string> {
  const t = await prisma.pricingTier.findUnique({ where: { code } });
  return sha256(JSON.stringify(t ? [t.label, t.countries, t.amountUsd, t.netticketTicketCode, t.installmentUsd, t.netticketInstallmentCode] : null));
}
export async function programPriceSha(program: Program, tier: string): Promise<string> {
  const p = await prisma.programPrice.findUnique({ where: { program_tier: { program, tier } } });
  return sha256(JSON.stringify(p ? [p.amountUsd, p.netticketTicketCode, p.installmentUsd, p.netticketInstallmentCode] : null));
}
export async function businessSha(): Promise<string> {
  return sha256(JSON.stringify(await loadBusiness()));
}
const STALE = { ok: false as const, error: "Ces réglages ont changé depuis la demande : rien n’a été fait. Demandez à l’agent de la refaire." };

export const OPS_GUARDRAILS_PAYLOAD = z.object({
  change: z.enum(["restart_all", "automation_on", "set_limits"]),
  key: z.enum(AUTOMATION_KEYS as [AutomationKey, ...AutomationKey[]]).optional(),
  aiBudgetUsd: z.number().min(0).max(10_000).optional(),
  pressurePerWeek: z.number().int().min(1).max(7).optional(),
  /** set_limits: both limits as Ben read them. */
  before: z.object({ aiBudgetUsd: z.number(), pressurePerWeek: z.number() }).optional(),
});

export const OPS_KINDS: Record<string, RequestKindDef> = {
  ops_guardrails: defineKind({
    label: "Garde-fous à desserrer",
    payload: OPS_GUARDRAILS_PAYLOAD,
    execute: async (p, now) => {
      if (p.change === "restart_all") return setGuardrailsStopped(false, now);
      if (p.change === "automation_on") return p.key ? setAutomationOn(p.key, true) : { ok: false, error: "Automatisation manquante." };
      if (p.aiBudgetUsd === undefined || p.pressurePerWeek === undefined || !p.before) return { ok: false, error: "Budget IA et messages par semaine requis." };
      const g = await loadGuardrails();
      if (g.aiBudgetUsd !== p.before.aiBudgetUsd || g.pressurePerWeek !== p.before.pressurePerWeek) return STALE;
      return setGuardrailLimits({ aiBudgetUsd: p.aiBudgetUsd, pressurePerWeek: p.pressurePerWeek });
    },
  }),
  ops_business: defineKind({
    label: "Identité de l’entreprise (reçus)",
    payload: BUSINESS_INPUT.extend({ baseSha }),
    execute: async ({ baseSha: base, ...p }) => ((await businessSha()) === base ? saveBusinessCore(p) : STALE),
  }),
  ops_deadline_delete: defineKind({
    label: "Suppression d’une échéance",
    payload: z.object({ id }),
    execute: async (p) => deleteDeadlineCore(p.id),
  }),
  ops_retention_purge: defineKind({
    label: "Purge de conservation",
    // The people Ben read in the request: anyone active again since is kept.
    payload: z.object({ leadIds: z.array(id).min(1).max(200) }),
    execute: async (p, now) => purgeRetentionCore(now, p.leadIds),
  }),
  ops_tier_update: defineKind({
    label: "Palier de prix (pays, montant, Netticket)",
    payload: TIER_INPUT.extend({ baseSha }),
    execute: async ({ baseSha: base, ...p }) => ((await tierSha(p.code)) === base ? updateTierCore(p) : STALE),
  }),
  ops_program_price_update: defineKind({
    label: "Prix d’un programme (montant, Netticket, deux fois)",
    payload: PROGRAM_PRICE_INPUT.extend({ baseSha }),
    execute: async ({ baseSha: base, ...p }) => ((await programPriceSha(p.program, p.tier)) === base ? updateProgramPriceCore(p) : STALE),
  }),
  ops_availability_add: defineKind({
    label: "Ouvrir une plage de rendez-vous",
    payload: z.object({ kind: z.enum(["discovery", "consulting"]), weekday: z.number().int().min(0).max(6), start: z.string().regex(/^\d{2}:\d{2}$/), end: z.string().regex(/^\d{2}:\d{2}$/) }),
    execute: async (p) => addAvailabilityRuleCore(p),
  }),
  ops_publishing_mode: defineKind({
    label: "Qui publie : EBOS ou ce site, ou un compte coupé",
    // The value Ben read in the request: changed since, nothing is done. A request made before the single switch no longer reads: it is prepared again.
    payload: z.union([z.object({ publisher: z.enum(PUBLISHERS), before: z.enum(PUBLISHERS) }), z.object({ ref: z.string().min(3).max(80), mode: z.enum(PUBLISHING_MODES), before: z.enum(PUBLISHING_MODES) })]),
    execute: async (p, now) => {
      if ("publisher" in p) return (await loadPublisher()).publisher === p.before ? savePublisher({ publisher: p.publisher }, "mcp:demande validée", now) : STALE;
      const current = await prisma.publishingAccount.findUnique({ where: { ref: p.ref }, select: { mode: true } });
      if (modeOf(current?.mode) !== p.before) return STALE;
      const { setPublishingMode } = await import("@/lib/publishing/server");
      return setPublishingMode(p.ref, p.mode, "mcp:demande validée", now);
    },
  }),
  ops_calendar_update: defineKind({
    label: "Agenda Google et fuseau des plages",
    payload: z.object({ calendarId: z.string().min(1).max(255), timeZone: z.string().min(1).max(64), before: z.object({ calendarId: z.string(), timeZone: z.string() }) }),
    execute: async ({ before, ...p }) => {
      const current = await prisma.googleCredential.findUnique({ where: { id: 1 }, select: { calendarId: true, timeZone: true } });
      if (!current) return { ok: false, error: "Agenda Google non connecté." };
      if (current.calendarId !== before.calendarId || current.timeZone !== before.timeZone) return STALE;
      return updateCalendarSettingsCore(p);
    },
  }),
};
