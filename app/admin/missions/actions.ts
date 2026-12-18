"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { auth } from "@/auth";
import { MISSION_STATUS_LABEL, NOTE_MAX } from "@/lib/ebos/missions";
import { moveMission } from "@/lib/ebos/missions-server";

const moveSchema = z.object({
  id: z.coerce.number().int().positive(),
  to: z.enum(["started", "delivered", "blocked", "closed", "cancelled"]),
  note: z.string().trim().max(NOTE_MAX).optional(),
  ref: z.string().trim().max(NOTE_MAX).optional(),
});

/** One click of Ben on an EBOS mission. It moves the mission and tells EBOS at its next reading: nothing is sent. */
export async function moveMissionAction(formData: FormData) {
  const session = await auth();
  if (!session?.user?.email) throw new Error("Non autorisé");
  const parsed = moveSchema.safeParse({ id: formData.get("id"), to: formData.get("to"), note: formData.get("note") ?? undefined, ref: formData.get("ref") ?? undefined });
  if (!parsed.success) redirect(`/admin/missions?erreur=${encodeURIComponent("Action invalide.")}`);
  const { id, to, note, ref } = parsed.data;
  const result = await moveMission({ id, to, note, ref });
  revalidatePath("/admin");
  revalidatePath("/admin/missions");
  redirect(`/admin/missions?${result.ok ? "ok" : "erreur"}=${encodeURIComponent(result.ok ? `Mission ${result.actionId} : ${MISSION_STATUS_LABEL[to].toLowerCase()}.` : result.error)}`);
}
