"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { resetAllCopyCore, resetSiteSectionCore, saveSiteSectionCore } from "@/lib/admin-ops/content";
import type { SiteSectionKey } from "@/lib/site-settings";

async function requireAdmin() {
  const session = await auth();
  if (!session?.user?.email) throw new Error("Non autorisé");
}

export type SaveResult = { ok: true } | { ok: false; error: string };

/** One section at a time: the form posts a JSON payload built client-side. */
export async function saveSection(key: SiteSectionKey, payload: unknown): Promise<SaveResult> {
  await requireAdmin();
  const result = await saveSiteSectionCore(key, payload);
  if (!result.ok) return result;
  revalidatePath("/admin/parametres/site");
  return { ok: true };
}

/** Back to the copy shipped with the code: the saved row is replaced by the default. */
export async function resetSection(key: SiteSectionKey): Promise<SaveResult> {
  await requireAdmin();
  await resetSiteSectionCore(key);
  revalidatePath("/admin/parametres/site");
  return { ok: true };
}

/** Every section at once, for a new version of the page's copy (docs/LANDING.md). Contact and video are kept. */
export async function resetAllCopy(): Promise<void> {
  await requireAdmin();
  await resetAllCopyCore();
  revalidatePath("/admin/parametres/site");
  redirect("/admin/parametres/site?ok=1");
}
