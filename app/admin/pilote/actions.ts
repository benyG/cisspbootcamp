"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { PILOT_MODES, type PilotMode, pilotSettingsSchema } from "@/lib/pilot/rules";
import { loadPilot, runPilot, savePilot } from "@/lib/pilot/server";

async function requireAdmin() {
  const session = await auth();
  if (!session?.user?.email) throw new Error("Non autorisé");
}

/** Mode and standing instructions of the automatic pilot. */
export async function savePilotAction(formData: FormData) {
  await requireAdmin();
  const mode = String(formData.get("mode") ?? "off");
  const parsed = pilotSettingsSchema.safeParse({ mode: (PILOT_MODES as readonly string[]).includes(mode) ? (mode as PilotMode) : "off", brief: String(formData.get("brief") ?? ""), maxToolCalls: formData.get("maxToolCalls") ?? undefined });
  if (!parsed.success) redirect("/admin/equipe?erreur=" + encodeURIComponent("Consignes de 2 000 caractères au plus, et un plafond de 5 à 60 actions.") + "#pilote");
  const before = await loadPilot();
  const saved = await savePilot(parsed.data);
  await prisma.actionLog.create({ data: { type: "pilot_settings_saved", payload: { before, after: saved } } });
  revalidatePath("/admin/equipe");
  redirect("/admin/equipe?ok=" + encodeURIComponent("Pilote enregistré.") + "#pilote");
}

/** « Lancer maintenant »: a run outside the daily schedule (it still respects the mode and the guardrails). */
export async function runPilotNowAction() {
  await requireAdmin();
  const { outcome, runId } = await runPilot({ trigger: "admin", force: true });
  revalidatePath("/admin/equipe");
  const message: Record<string, string> = {
    off: "Le pilote est arrêté : choisissez Essai ou Actif d’abord.",
    stopped: "Garde-fous : l’arrêt général est en place ou le pilote y est éteint.",
    running: "Un passage est déjà en cours.",
    not_due: "Rien à faire.",
    done: `Passage n°${runId} terminé : le rapport est ci-dessous et dans votre boîte mail.`,
    failed: `Passage n°${runId} en échec : voir ci-dessous.`,
  };
  redirect(`/admin/equipe?${outcome === "done" ? "ok" : "erreur"}=${encodeURIComponent(message[outcome] ?? outcome)}#pilote`);
}
