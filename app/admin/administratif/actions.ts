"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { auth } from "@/auth";
import { BUSINESS_FIELDS, BUSINESS_INPUT, addDeadlineCore, addPrivacyRequestCore, completeDeadlineCore, completePrivacyRequestCore, deleteDeadlineCore, purgeRetentionCore, saveBusinessCore } from "@/lib/admin-ops/ops";
import { PRIVACY_KINDS, RECURRENCES } from "@/lib/admin-records";

async function admin(): Promise<void> {
  const session = await auth();
  if (!session?.user?.email) throw new Error("Non autorisé");
}

const done = (anchor: string) => {
  revalidatePath("/admin/administratif");
  revalidatePath("/admin");
  redirect(`/admin/administratif#${anchor}`);
};

const field = (max: number) => z.string().trim().max(max).default("");

export async function saveBusinessAction(formData: FormData): Promise<void> {
  await admin();
  const parsed = BUSINESS_INPUT.safeParse(Object.fromEntries(BUSINESS_FIELDS.map((k) => [k, String(formData.get(k) ?? "")])));
  if (!parsed.success) return;
  await saveBusinessCore(parsed.data);
  done("identite");
}

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).transform((d) => new Date(`${d}T09:00:00Z`));

export async function addDeadline(formData: FormData): Promise<void> {
  await admin();
  const parsed = z
    .object({ title: z.string().trim().min(2).max(160), dueAt: day, recurrence: z.enum(RECURRENCES), note: field(2000) })
    .safeParse({ title: formData.get("title"), dueAt: formData.get("dueAt"), recurrence: formData.get("recurrence"), note: formData.get("note") ?? "" });
  if (!parsed.success) return;
  await addDeadlineCore(parsed.data);
  done("echeances");
}

export async function completeDeadlineAction(formData: FormData): Promise<void> {
  await admin();
  const id = z.coerce.number().int().positive().safeParse(formData.get("id"));
  if (!id.success) return;
  await completeDeadlineCore(id.data);
  done("echeances");
}

export async function deleteDeadline(formData: FormData): Promise<void> {
  await admin();
  const id = z.coerce.number().int().positive().safeParse(formData.get("id"));
  if (!id.success) return;
  await deleteDeadlineCore(id.data);
  done("echeances");
}

export async function addPrivacyRequest(formData: FormData): Promise<void> {
  await admin();
  const parsed = z
    .object({ email: z.string().trim().toLowerCase().email().max(180), kind: z.enum(PRIVACY_KINDS), receivedAt: day, note: field(2000) })
    .safeParse({ email: formData.get("email"), kind: formData.get("kind"), receivedAt: formData.get("receivedAt"), note: formData.get("note") ?? "" });
  if (!parsed.success) return;
  await addPrivacyRequestCore(parsed.data);
  done("demandes");
}

export async function completePrivacyRequest(formData: FormData): Promise<void> {
  await admin();
  const id = z.coerce.number().int().positive().safeParse(formData.get("id"));
  if (!id.success) return;
  await completePrivacyRequestCore(id.data);
  done("demandes");
}

/** Deletes the prospects past the retention period, after Ben ticks the box. */
export async function purgeRetention(formData: FormData): Promise<void> {
  await admin();
  if (formData.get("confirm") !== "on") return;
  await purgeRetentionCore();
  done("conservation");
}
