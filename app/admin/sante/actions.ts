"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { auth } from "@/auth";
import { type CheckResult, runAllChecks } from "@/lib/health/checks";
import { sendAdminTestEmail } from "@/lib/health/test-email";
import { resolveIncidents } from "@/lib/integration-alerts-server";

async function requireAdmin() {
  const session = await auth();
  if (!session?.user?.email) throw new Error("Non autorisé");
}

/** Runs every integration check (read-only). */
export async function runHealthChecks(): Promise<{ at: string; results: CheckResult[] }> {
  await requireAdmin();
  return { at: new Date().toISOString(), results: await runAllChecks() };
}

/** Sends one test e-mail to the admin address: the only check that writes something, on an explicit click. */
export async function sendTestEmail(): Promise<{ ok: boolean; message: string }> {
  await requireAdmin();
  return sendAdminTestEmail("Admin › Santé des intégrations");
}

/** « C'est réglé » on an open integration alert: closes it and sends the « rétabli » e-mail. */
export async function resolveIncident(form: FormData): Promise<void> {
  await requireAdmin();
  const id = z.coerce.number().int().positive().parse(form.get("id"));
  await resolveIncidents({ id, manual: true });
  revalidatePath("/admin/sante");
  revalidatePath("/admin");
}
