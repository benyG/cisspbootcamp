"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { auth } from "@/auth";
import { DOMAIN_KEYS, type Domain } from "@/lib/control";
import { setDomainLevel } from "@/lib/control-server";

async function requireAdmin() {
  const session = await auth();
  if (!session?.user?.email) throw new Error("Non autorisé");
}

/** One click on a domain's autonomy level (lot 5c). */
export async function setLevelAction(formData: FormData) {
  await requireAdmin();
  const parsed = z.object({ domain: z.enum(DOMAIN_KEYS as [Domain, ...Domain[]]), level: z.string().max(12) }).safeParse({ domain: formData.get("domain"), level: formData.get("level") });
  const ok = parsed.success && (await setDomainLevel(parsed.data.domain, parsed.data.level));
  revalidatePath("/admin/controle");
  revalidatePath("/admin/cycle");
  revalidatePath("/admin/pilote");
  redirect(`/admin/controle?${ok ? "ok=Réglage+enregistré." : "erreur=Réglage+invalide."}`);
}
