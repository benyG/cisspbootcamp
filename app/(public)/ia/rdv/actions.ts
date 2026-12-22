"use server";

import { z } from "zod";

import { type BookResult, IA_MOTIVES, type IaMotive, bookCall, cancelCall, rescheduleCall } from "@/lib/booking";
import { prisma } from "@/lib/db";
import { resolveTierCode } from "@/lib/pricing";
import { createToken } from "@/lib/tokens";
import { firstTouch } from "@/lib/tracking/first-touch";

/**
 * The Bâtisseur IA 10-minute call (Ben, 13/12/2026). From the diagnostic
 * (its token: nothing to type again) or directly (a minimal lead, with
 * consent). The slot is re-checked on the server by bookCall.
 */

const motive = z.enum(Object.keys(IA_MOTIVES) as [IaMotive, ...IaMotive[]]);
const note = z.string().trim().max(500).optional().transform((v) => v || null);
const slot = { start: z.string().datetime(), timezone: z.string().min(1).max(64) };

export async function bookIaWithDiagnostic(input: { token: string; motive: string; note?: string; start: string; timezone: string }): Promise<BookResult> {
  const parsed = z.object({ token: z.string().min(10).max(64), motive, note, ...slot }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "Demande invalide." };
  const diag = await prisma.iaDiagnostic.findUnique({ where: { token: parsed.data.token }, select: { leadId: true } });
  if (!diag) return { ok: false, error: "Lien inconnu. Repassez par votre diagnostic." };
  return bookCall({ leadId: diag.leadId, start: new Date(parsed.data.start), timezone: parsed.data.timezone, ia: { motive: parsed.data.motive, note: parsed.data.note } });
}

const directSchema = z.object({
  motive,
  note,
  firstName: z.string().trim().min(1, "Prénom requis").max(80),
  lastName: z.string().trim().min(1, "Nom requis").max(80),
  email: z.string().trim().toLowerCase().email("E-mail invalide").max(180),
  consent: z.literal(true, { errorMap: () => ({ message: "Votre accord est nécessaire." }) }),
  ...slot,
});

export async function bookIaDirect(input: z.input<typeof directSchema>): Promise<BookResult> {
  const parsed = directSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Demande invalide." };
  const { firstName, lastName, email, start, timezone } = parsed.data;
  const tiers = await prisma.pricingTier.findMany({ select: { code: true, countries: true } });
  const tier = resolveTierCode("ZZ", tiers.map((t) => ({ code: t.code, countries: Array.isArray(t.countries) ? (t.countries as string[]) : [] })));
  const lead = await prisma.lead.upsert({
    where: { email },
    create: { firstName, lastName, email, country: "ZZ", tier, consentAt: new Date(), source: "ia_rdv", ...(await firstTouch()), unsubscribeToken: createToken() },
    update: { firstName, lastName, consentAt: new Date(), unsubscribedAt: null },
  });
  return bookCall({ leadId: lead.id, start: new Date(start), timezone, ia: { motive: parsed.data.motive, note: parsed.data.note } });
}

export async function rescheduleIa(input: { rescheduleToken: string; start: string; timezone: string }): Promise<BookResult> {
  const parsed = z.object({ rescheduleToken: z.string().min(10), ...slot }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "Demande invalide." };
  return rescheduleCall({ ...parsed.data, start: new Date(parsed.data.start) });
}

export async function cancelIa(rescheduleToken: string): Promise<{ ok: boolean; error?: string }> {
  if (typeof rescheduleToken !== "string" || rescheduleToken.length < 10) return { ok: false, error: "Demande invalide." };
  return cancelCall(rescheduleToken);
}
