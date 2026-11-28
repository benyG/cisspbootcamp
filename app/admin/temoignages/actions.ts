"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { auth } from "@/auth";
import { deleteTestimonialRecord, saveTestimonial, testimonialSchema } from "@/lib/admin-ops/offers";

async function requireAdmin() {
  const session = await auth();
  if (!session?.user?.email) throw new Error("Non autorisé");
}

export async function upsertTestimonial(formData: FormData): Promise<void> {
  await requireAdmin();
  const parsed = testimonialSchema.safeParse({
    id: formData.get("id") || undefined,
    name: formData.get("name"),
    role: formData.get("role"),
    country: formData.get("country"),
    text: formData.get("text"),
    videoUrl: formData.get("videoUrl"),
    published: formData.get("published") === "on",
    sortOrder: formData.get("sortOrder") || 0,
  });
  if (!parsed.success) return;

  await saveTestimonial(parsed.data);

  revalidatePath("/admin/temoignages");
  revalidatePath("/");
}

export async function deleteTestimonial(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = z.coerce.number().int().positive().safeParse(formData.get("id"));
  if (!id.success) return;
  await deleteTestimonialRecord(id.data);
  revalidatePath("/admin/temoignages");
  revalidatePath("/");
}
