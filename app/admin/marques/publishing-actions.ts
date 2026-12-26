"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod/v4";

import { auth } from "@/auth";
import type { SettingResult } from "@/components/admin/Setting";
import { brandIdSchema } from "@/lib/brands/charter";
import { publisherChangeSchema, savePublisher } from "@/lib/publishing/publisher";
import { PUBLISHING_MODES } from "@/lib/publishing/registry";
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

async function admin(): Promise<string> {
  const session = await auth();
  if (!session?.user?.email) throw new Error("Non autorisé");
  return `admin:${session.user.email}`;
}

/** The one switch: who publishes on the networks, and the hour asked of EBOS (Ben, 26/12/2026). */
export async function setPublisherAction(formData: FormData): Promise<SettingResult> {
  const by = await admin();
  const hour = formData.get("hour");
  const parsed = publisherChangeSchema.safeParse({ publisher: formData.get("publisher") ?? undefined, ...(hour === null ? {} : { hour: Number(hour) }) });
  if (!parsed.success) return { ok: false, message: "Choix inconnu : rechargez la page." };
  const r = await savePublisher(parsed.data, by);
  revalidatePath("/admin/marques");
  return { ok: r.ok, message: r.ok ? r.message : r.error };
}

const modeInput = z.object({ ref: z.string().trim().min(3).max(80), mode: z.enum(PUBLISHING_MODES) });

/** Cuts one account, or opens it again. */
export async function setAccountAction(formData: FormData): Promise<SettingResult> {
  const by = await admin();
  const parsed = modeInput.safeParse({ ref: formData.get("ref"), mode: formData.get("mode") });
  if (!parsed.success) return { ok: false, message: "Demande incomplète : rechargez la page." };
  const r = await setPublishingMode(parsed.data.ref, parsed.data.mode, by);
  revalidatePath("/admin/marques");
  return { ok: r.ok, message: r.ok ? r.message : r.error };
}
