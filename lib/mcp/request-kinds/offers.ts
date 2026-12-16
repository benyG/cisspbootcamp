import { z } from "zod";

import { createPartnerCode, createReferralCodes, setPromoActive } from "@/lib/admin-ops/promos";
import { confirmEnterpriseDeposit, deleteEnterpriseRequest, deleteQuoteRequest, deleteTestimonialRecord, saveEnterpriseCatalog, saveService, saveTestimonial, testimonialSchema } from "@/lib/admin-ops/offers";
import { prisma } from "@/lib/db";
import { offerSchema as catalogSchema } from "@/lib/enterprise";
import { loadOffer } from "@/lib/enterprise-server";
import { sha256 } from "@/lib/mcp/oauth";
import { sendOnboardingDocuments } from "@/lib/onboarding";
import { PROGRAM_CODES } from "@/lib/programs";
import { MAX_PERCENT } from "@/lib/promo";
import { SERVICE_CODES } from "@/lib/services";

import { type RequestKindDef, defineKind } from "../request-kind";

/**
 * Offers, quotes and leads (MCP parity, Ben 28/11): the actions that change
 * a public price or page, confirm money, e-mail someone or delete data.
 * Claude prepares them; they run when Ben clicks « Valider », through the
 * same code as the admin button, after re-checking what Ben read.
 */

const id = z.number().int().positive();

/** The catalogue as Ben read it: a catalogue edited since is not overwritten. */
export const catalogSha = (offer: unknown) => sha256(JSON.stringify(offer));

export const OFFERS_KINDS: Record<string, RequestKindDef> = {
  offers_service_update: defineKind({
    label: "Service de conseil : activation ou prix",
    payload: z.object({
      code: z.enum(SERVICE_CODES),
      active: z.boolean().optional(),
      prices: z.array(z.object({ tier: z.string().min(1).max(32), amountUsd: z.number().int().min(0).max(1_000_000), netticketTicketCode: z.string().trim().max(64).nullable() })).max(20),
    }),
    execute: (p) => saveService(p.code, { active: p.active, prices: p.prices.map((x) => ({ tier: x.tier, amountUsdCents: x.amountUsd * 100, netticketTicketCode: x.netticketTicketCode || null })) }),
  }),

  // A discount on the price paid (Ben, 16/12, réponse 7): created or switched on with his yes; switching off stays immediate.
  offers_promo_code: defineKind({
    label: "Code promo : création ou activation",
    payload: z.discriminatedUnion("action", [
      z.object({ action: z.literal("create_partner"), code: z.string().min(3).max(24), label: z.string().min(1).max(120), percent: z.number().int().min(1).max(MAX_PERCENT), program: z.enum(PROGRAM_CODES).nullable(), validUntil: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(), maxUses: z.number().int().min(1).max(10_000).nullable() }),
      z.object({ action: z.literal("create_referrals"), program: z.enum(PROGRAM_CODES), percent: z.number().int().min(1).max(MAX_PERCENT) }),
      z.object({ action: z.literal("activate"), code: z.string().min(3).max(24) }),
    ]),
    execute: (p, now) =>
      p.action === "create_partner"
        ? createPartnerCode({ code: p.code, label: p.label, percent: p.percent, program: p.program, validUntil: p.validUntil ? new Date(`${p.validUntil}T00:00:00Z`) : null, maxUses: p.maxUses })
        : p.action === "create_referrals"
          ? createReferralCodes(p.program, p.percent, now)
          : setPromoActive({ code: p.code }, true),
  }),

  offers_deletion: defineKind({
    label: "Suppression (devis, demande entreprise, témoignage)",
    payload: z.object({ target: z.enum(["quote", "enterprise_request", "testimonial"]), id }),
    execute: (p) => (p.target === "quote" ? deleteQuoteRequest(p.id) : p.target === "enterprise_request" ? deleteEnterpriseRequest(p.id) : deleteTestimonialRecord(p.id)),
  }),

  offers_deposit_confirm: defineKind({
    label: "Confirmer un acompte entreprise",
    // The amount Ben read: a deposit changed since is not confirmed.
    payload: z.object({ requestId: id, note: z.string().trim().min(3).max(200), depositUsdCents: z.number().int().positive() }),
    execute: async (p, now) => {
      const r = await prisma.enterpriseRequest.findUnique({ where: { id: p.requestId }, select: { depositUsd: true } });
      if (r && r.depositUsd !== p.depositUsdCents) return { ok: false, error: "Le montant de l’acompte a changé depuis la demande : rien n’a été confirmé. Demandez à Claude de la refaire." };
      return confirmEnterpriseDeposit(p.requestId, p.note, now);
    },
  }),

  offers_catalog_update: defineKind({
    label: "Catalogue Bâtisseur IA Entreprises (page publique)",
    payload: z.object({ offer: catalogSchema, baseSha: z.string().length(64) }),
    execute: async (p) => {
      if (catalogSha(await loadOffer()) !== p.baseSha) return { ok: false, error: "Le catalogue a changé depuis la demande : rien n’a été enregistré. Demandez à Claude de la refaire." };
      return saveEnterpriseCatalog(p.offer);
    },
  }),

  offers_onboarding_send: defineKind({
    label: "Documents de préparation à un inscrit",
    payload: z.object({ leadId: id, documentIds: z.array(id).max(50) }),
    execute: async (p) => {
      const out = await sendOnboardingDocuments({ leadId: p.leadId, documentIds: p.documentIds });
      return out.ok ? { ok: true, message: `E-mail de préparation envoyé (${out.documents} document${out.documents > 1 ? "s" : ""}).` } : out;
    },
  }),

  offers_testimonial_save: defineKind({
    label: "Témoignage publié sur le site",
    // updatedAt as Ben read it: a testimonial edited since is not overwritten.
    payload: testimonialSchema.extend({ baseUpdatedAt: z.string().datetime().optional() }),
    execute: async ({ baseUpdatedAt, ...t }) => {
      if (t.id) {
        const row = await prisma.testimonial.findUnique({ where: { id: t.id }, select: { updatedAt: true } });
        if (row && baseUpdatedAt && row.updatedAt.toISOString() !== baseUpdatedAt) return { ok: false, error: "Le témoignage a changé depuis la demande : rien n’a été enregistré. Demandez à Claude de la refaire." };
      }
      return saveTestimonial(t);
    },
  }),
};
