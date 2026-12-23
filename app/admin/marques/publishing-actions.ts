"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod/v4";

import { auth } from "@/auth";
import { brandIdSchema } from "@/lib/brands/charter";
import { SETTABLE_MODES } from "@/lib/publishing/registry";
import { decideGrant, setPublishingMode } from "@/lib/publishing/server";

const input = z.object({ accountId: z.coerce.number().int().positive(), brand: brandIdSchema, state: z.enum(["granted", "refused"]) });

/** Ben allows or refuses a brand the use of a shared publishing account (registry, step 1). */
export async function decideGrantAction(formData: FormData) {
  const session = await auth();
  if (!session?.user?.email) throw new Error("Non autorisé");
  const parsed = input.safeParse({ accountId: formData.get("accountId"), brand: formData.get("brand"), state: formData.get("state") });
  if (!parsed.success) redirect(`/admin/marques?erreur=${encodeURIComponent("Demande incomplète.")}#registre`);
  const r = await decideGrant(parsed.data.accountId, parsed.data.brand, parsed.data.state);
  revalidatePath("/admin/marques");
  redirect(`/admin/marques?${r.ok ? `ok=${encodeURIComponent(r.message)}` : `erreur=${encodeURIComponent(r.error)}`}#registre`);
}

const modeInput = z.object({ ref: z.string().trim().min(3).max(80), mode: z.enum(SETTABLE_MODES) });

/** The administrator chooses who publishes on an account: this site, the SPG of EBOS, or nobody (Ben, 23/12/2026). */
export async function setModeAction(formData: FormData) {
  const session = await auth();
  if (!session?.user?.email) throw new Error("Non autorisé");
  const parsed = modeInput.safeParse({ ref: formData.get("ref"), mode: formData.get("mode") });
  if (!parsed.success) redirect(`/admin/marques?erreur=${encodeURIComponent("Demande incomplète.")}#publication`);
  const r = await setPublishingMode(parsed.data.ref, parsed.data.mode, `admin:${session.user.email}`);
  revalidatePath("/admin/marques");
  redirect(`/admin/marques?${r.ok ? `ok=${encodeURIComponent(r.message)}` : `erreur=${encodeURIComponent(r.error)}`}#publication`);
}
