"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { auth } from "@/auth";
import { deleteQuoteRequest, saveQuoteOffer, updateQuote } from "@/lib/admin-ops/offers";
import { STATUSES, type QuoteStatus } from "@/lib/quotes";

async function requireAdmin() {
  const session = await auth();
  if (!session?.user?.email) throw new Error("Non autorisé");
}

const id = z.coerce.number().int().positive();

export async function updateQuoteAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const quoteId = id.parse(formData.get("id"));
  const status = z.enum(Object.keys(STATUSES) as [QuoteStatus, ...QuoteStatus[]]).parse(formData.get("status"));
  const note = z.string().trim().max(4000).parse(formData.get("note") ?? "");
  const result = await updateQuote(quoteId, status, note || null);
  revalidatePath("/admin/devis");
  redirect(`/admin/devis?id=${quoteId}&${result.ok ? `ok=${encodeURIComponent(result.message)}` : `erreur=${encodeURIComponent(result.error)}`}`);
}

/** Personal data: a request is deleted on demand, with its note (CLAUDE.md, données personnelles). */
export async function deleteQuoteAction(formData: FormData): Promise<void> {
  await requireAdmin();
  if (formData.get("confirm") !== "on") redirect(`/admin/devis?id=${formData.get("id")}&erreur=${encodeURIComponent("Cochez la case pour confirmer la suppression.")}`);
  const result = await deleteQuoteRequest(id.parse(formData.get("id")));
  revalidatePath("/admin/devis");
  redirect(`/admin/devis?${result.ok ? `ok=${encodeURIComponent(result.message)}` : `erreur=${encodeURIComponent(result.error)}`}`);
}

/** Keeps the offer prepared for a request, to print it again later (Ben, 21/10). */
export async function saveOfferAction(input: { quoteId: number; offer: unknown; markSent: boolean }): Promise<{ ok: true; number: string } | { ok: false; error: string }> {
  await requireAdmin();
  const result = await saveQuoteOffer(id.parse(input.quoteId), input.offer, Boolean(input.markSent));
  if (!result.ok) return result;
  revalidatePath("/admin/devis");
  return { ok: true, number: result.number };
}
