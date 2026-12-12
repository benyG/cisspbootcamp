"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { auth } from "@/auth";
import { CALENDAR_INPUT, RULE_INPUT, addAvailabilityRuleCore, removeAvailabilityRuleCore, updateCalendarSettingsCore } from "@/lib/admin-ops/ops";
import { STATE_COOKIE, consentUrl } from "@/lib/calendar/google";
import { prisma } from "@/lib/db";
import { createToken } from "@/lib/tokens";

async function requireAdmin() {
  const session = await auth();
  if (!session?.user?.email) throw new Error("Non autorisé");
}

/** Starts the consent flow: mints a state, parks it in a cookie, redirects. */
export async function startGoogleConnect(): Promise<never> {
  await requireAdmin();
  const state = createToken();
  const jar = await cookies();
  jar.set(STATE_COOKIE, state, { httpOnly: true, sameSite: "lax", secure: true, maxAge: 600, path: "/" });
  redirect(consentUrl(state));
}

/** Same consent, with read access to Drive added: the replays are copied from it (Ben, 12/10). */
export async function startGoogleDriveConnect(): Promise<never> {
  await requireAdmin();
  const state = createToken();
  const jar = await cookies();
  jar.set(STATE_COOKIE, state, { httpOnly: true, sameSite: "lax", secure: true, maxAge: 600, path: "/" });
  redirect(consentUrl(state, { drive: true }));
}

/** Same consent, with read access to the Search Console: impressions and clicks for the blog agents (Ben, 11/12/2026). */
export async function startGoogleSearchConsoleConnect(): Promise<never> {
  await requireAdmin();
  const state = createToken();
  const jar = await cookies();
  jar.set(STATE_COOKIE, state, { httpOnly: true, sameSite: "lax", secure: true, maxAge: 600, path: "/" });
  redirect(consentUrl(state, { searchConsole: true }));
}

export async function disconnectGoogle(): Promise<void> {
  await requireAdmin();
  await prisma.googleCredential.deleteMany({ where: { id: 1 } });
  revalidatePath("/admin/parametres/google");
}

export async function updateCalendarSettings(formData: FormData): Promise<void> {
  await requireAdmin();
  const parsed = CALENDAR_INPUT.safeParse({ timeZone: formData.get("timeZone"), calendarId: formData.get("calendarId") });
  if (!parsed.success) return;

  await updateCalendarSettingsCore(parsed.data);
  revalidatePath("/admin/parametres/google");
}

export async function addAvailabilityRule(formData: FormData): Promise<void> {
  await requireAdmin();
  const parsed = RULE_INPUT.safeParse({
    kind: formData.get("kind") ?? "discovery",
    weekday: formData.get("weekday"),
    start: formData.get("start"),
    end: formData.get("end"),
  });
  if (!parsed.success) return;

  await addAvailabilityRuleCore(parsed.data);
  revalidatePath("/admin/parametres/google");
}

export async function removeAvailabilityRule(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = z.coerce.number().int().positive().safeParse(formData.get("id"));
  if (!id.success) return;

  await removeAvailabilityRuleCore(id.data);
  revalidatePath("/admin/parametres/google");
}
