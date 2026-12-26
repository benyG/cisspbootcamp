"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { auth } from "@/auth";
import { LIMITS_INPUT, setAutomationOn, setGuardrailLimits, setGuardrailsStopped } from "@/lib/admin-ops/ops";
import { AUTOMATION_KEYS, type AutomationKey } from "@/lib/guardrails";
import { clearRestart } from "@/lib/restart-server";

async function admin(): Promise<void> {
  const session = await auth();
  if (!session?.user?.email) throw new Error("Non autorisé");
}

function refresh(): void {
  revalidatePath("/admin/garde-fous");
  revalidatePath("/admin");
}

/** The general stop: everything that writes to people pauses at once. */
export async function setStopped(formData: FormData): Promise<void> {
  await admin();
  const parsed = z.object({ stopped: z.enum(["1", "0"]) }).safeParse({ stopped: formData.get("stopped") });
  if (!parsed.success) return;
  const r = await setGuardrailsStopped(parsed.data.stopped === "1");
  refresh();
  if (!r.ok) redirect(`/admin/garde-fous?erreur=${encodeURIComponent(r.error)}`);
}

/** Ben looked at what the general stop had left late. */
export async function clearRestartAction(): Promise<void> {
  await admin();
  await clearRestart();
  refresh();
}

/** One automation on or off. */
export async function setAutomation(formData: FormData): Promise<void> {
  await admin();
  const parsed = z.object({ key: z.enum(AUTOMATION_KEYS as [AutomationKey, ...AutomationKey[]]), on: z.enum(["1", "0"]) }).safeParse({ key: formData.get("key"), on: formData.get("on") });
  if (!parsed.success) return;
  await setAutomationOn(parsed.data.key, parsed.data.on === "1");
  refresh();
}

/** The two numbers: AI budget in USD and automatic messages per person per week. */
export async function setLimits(formData: FormData): Promise<void> {
  await admin();
  const parsed = LIMITS_INPUT.safeParse({ aiBudgetUsd: formData.get("aiBudgetUsd"), pressurePerWeek: formData.get("pressurePerWeek") });
  if (!parsed.success) return;
  await setGuardrailLimits(parsed.data);
  refresh();
}
