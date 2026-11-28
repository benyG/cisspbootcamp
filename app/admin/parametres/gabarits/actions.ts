"use server";

import { revalidatePath } from "next/cache";

import { auth } from "@/auth";
import { updateTemplateCore } from "@/lib/admin-ops/content";

export async function updateTemplate(formData: FormData): Promise<void> {
  const session = await auth();
  if (!session?.user?.email) throw new Error("Non autorisé");
  const result = await updateTemplateCore({ key: String(formData.get("key") ?? ""), subject: (formData.get("subject") as string | null) ?? undefined, body: String(formData.get("body") ?? "") });
  if (!result.ok) return;
  revalidatePath("/admin/parametres/gabarits");
  revalidatePath("/admin");
}
