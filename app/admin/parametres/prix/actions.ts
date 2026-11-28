"use server";

import { revalidatePath } from "next/cache";

import { auth } from "@/auth";
import { PROGRAM_PRICE_INPUT, TIER_INPUT, updateProgramPriceCore, updateTierCore } from "@/lib/admin-ops/ops";

/** Payment in two instalments (lib/installments.ts): each instalment in whole USD; empty or 0 = not offered. */
const installmentInput = (formData: FormData) => ({ installmentUsd: formData.get("installmentUsd") ?? "", netticketInstallmentCode: formData.get("netticketInstallmentCode") ?? "" });

/** Amount entered in whole USD, stored in cents (CLAUDE.md). Country list as codes. */
export async function updateTier(formData: FormData): Promise<void> {
  const session = await auth();
  if (!session?.user?.email) throw new Error("Non autorisé");
  const parsed = TIER_INPUT.safeParse({ code: formData.get("code"), label: formData.get("label"), amountUsd: formData.get("amountUsd"), countries: formData.get("countries"), netticketTicketCode: formData.get("netticketTicketCode"), ...installmentInput(formData) });
  if (!parsed.success) return;
  await updateTierCore(parsed.data);
  revalidatePath("/admin/parametres/prix");
  revalidatePath("/");
}

/** Prices of the entry-level programmes (docs/OFFRES.md §3), whole USD per tier. */
export async function updateProgramPrice(formData: FormData): Promise<void> {
  const session = await auth();
  if (!session?.user?.email) throw new Error("Non autorisé");
  const parsed = PROGRAM_PRICE_INPUT.safeParse({ program: formData.get("program"), tier: formData.get("tier"), amountUsd: formData.get("amountUsd"), netticketTicketCode: formData.get("netticketTicketCode"), ...installmentInput(formData) });
  if (!parsed.success) return;
  await updateProgramPriceCore(parsed.data);
  revalidatePath("/admin/parametres/prix");
  revalidatePath("/demarrer");
  revalidatePath("/ia");
}
