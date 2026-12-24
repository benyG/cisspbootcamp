"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { auth } from "@/auth";
import type { SettingResult } from "@/components/admin/Setting";
import { DOMAIN_KEYS, type Domain } from "@/lib/control";
import { setDomainLevel } from "@/lib/control-server";

async function requireAdmin() {
  const session = await auth();
  if (!session?.user?.email) throw new Error("Non autorisé");
}

/** One click on a domain's autonomy level (lot 5c). */
export async function setLevelAction(formData: FormData): Promise<SettingResult> {
  await requireAdmin();
  const parsed = z.object({ domain: z.enum(DOMAIN_KEYS as [Domain, ...Domain[]]), level: z.string().max(12) }).safeParse({ domain: formData.get("domain"), level: formData.get("level") });
  const ok = parsed.success && (await setDomainLevel(parsed.data.domain, parsed.data.level));
  revalidatePath("/admin/controle");
  revalidatePath("/admin/cycle");
  revalidatePath("/admin/equipe");
  return ok ? { ok: true, message: "Enregistré" } : { ok: false, message: "Réglage invalide." };
}
