"use server";

import { revalidatePath } from "next/cache";

import { auth } from "@/auth";
import { depositTestDrafts, diagnoseSpg } from "@/lib/publishing/spg-diagnostic";

async function requireAdmin() {
  const session = await auth();
  if (!session?.user?.email) throw new Error("Non autorisé");
}

/** « Tester le raccordement » : reads the SPG, publishes nothing. */
export async function testSpgAction() {
  await requireAdmin();
  await diagnoseSpg();
  revalidatePath("/admin/connexions");
}

/** One real draft per brand, never validated; checks idempotence and brand isolation. */
export async function spgDraftsAction() {
  await requireAdmin();
  await depositTestDrafts();
  revalidatePath("/admin/connexions");
}
