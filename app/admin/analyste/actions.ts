"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { auth } from "@/auth";
import { markBetDone as markDone, toggleBetDecision } from "@/lib/admin-ops/analyst";
import { MAX_BETS } from "@/lib/analyst/rules";

async function requireAdmin() {
  const session = await auth();
  if (!session?.user?.email) throw new Error("Non autorisé");
}

const back = (week: string | null, message: string, ok = false): never => redirect(`/admin/analyste?${week ? `s=${week}&` : ""}${ok ? "ok" : "erreur"}=${encodeURIComponent(message)}`);
const weekField = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/** Keeps or drops an orientation; a kept one goes to the action queue. Clicking the same choice again undoes it. */
export async function decideBet(formData: FormData): Promise<void> {
  await requireAdmin();
  const parsed = z.object({ week: weekField, rank: z.coerce.number().int().min(1).max(MAX_BETS), status: z.enum(["kept", "dropped"]) }).safeParse({ week: formData.get("week"), rank: formData.get("rank"), status: formData.get("status") });
  if (!parsed.success) back(null, "Choix invalide.");
  const { week, rank, status } = parsed.data!;
  const result = await toggleBetDecision(week, rank, status);
  if (!result.ok) back(null, result.error);
  revalidatePath("/admin/analyste");
  revalidatePath("/admin");
  redirect(`/admin/analyste?s=${week}#o${rank}`);
}

/** From the action queue: a kept orientation is done. */
export async function markBetDone(formData: FormData): Promise<void> {
  await requireAdmin();
  const parsed = z.object({ week: weekField, rank: z.coerce.number().int().min(1).max(MAX_BETS) }).safeParse({ week: formData.get("week"), rank: formData.get("rank") });
  if (!parsed.success) return;
  await markDone(parsed.data.week, parsed.data.rank);
  revalidatePath("/admin");
}
