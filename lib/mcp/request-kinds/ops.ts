import { z } from "zod";

import { BUSINESS_INPUT, PROGRAM_PRICE_INPUT, TIER_INPUT, deleteDeadlineCore, purgeRetentionCore, saveBusinessCore, setAutomationOn, setGuardrailLimits, setGuardrailsStopped, updateProgramPriceCore, updateTierCore } from "@/lib/admin-ops/ops";
import { AUTOMATION_KEYS, type AutomationKey } from "@/lib/guardrails";

import { defineKind, type RequestKindDef } from "../request-kind";

/**
 * Operations and settings (MCP parity, Ben 28/11): what an agent may only
 * prepare. Loosening a guardrail, deleting, purging, the identity printed
 * on receipts, and the definition of the price tiers.
 */

const id = z.number().int().positive();

export const OPS_GUARDRAILS_PAYLOAD = z.object({
  change: z.enum(["restart_all", "automation_on", "set_limits"]),
  key: z.enum(AUTOMATION_KEYS as [AutomationKey, ...AutomationKey[]]).optional(),
  aiBudgetUsd: z.number().min(0).max(10_000).optional(),
  pressurePerWeek: z.number().int().min(1).max(7).optional(),
});

export const OPS_KINDS: Record<string, RequestKindDef> = {
  ops_guardrails: defineKind({
    label: "Garde-fous à desserrer",
    payload: OPS_GUARDRAILS_PAYLOAD,
    execute: async (p, now) => {
      if (p.change === "restart_all") return setGuardrailsStopped(false, now);
      if (p.change === "automation_on") return p.key ? setAutomationOn(p.key, true) : { ok: false, error: "Automatisation manquante." };
      if (p.aiBudgetUsd === undefined || p.pressurePerWeek === undefined) return { ok: false, error: "Budget IA et messages par semaine requis." };
      return setGuardrailLimits({ aiBudgetUsd: p.aiBudgetUsd, pressurePerWeek: p.pressurePerWeek });
    },
  }),
  ops_business: defineKind({
    label: "Identité de l’entreprise (reçus)",
    payload: BUSINESS_INPUT,
    execute: async (p) => saveBusinessCore(p),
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
    payload: TIER_INPUT,
    execute: async (p) => updateTierCore(p),
  }),
  ops_program_price_update: defineKind({
    label: "Prix d’un programme (montant, Netticket, deux fois)",
    payload: PROGRAM_PRICE_INPUT,
    execute: async (p) => updateProgramPriceCore(p),
  }),
};
