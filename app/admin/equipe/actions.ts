"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { agentIdSchema } from "@/lib/agents/profiles";
import { removeAgentPortrait, saveAgentName, saveAgentPortrait } from "@/lib/agents/profiles-server";
import { importAgentSkill, restoreAgentSkill } from "@/lib/agents/skill-store-server";
import { TEAM_MODE_LABEL, isTeamRunner } from "@/lib/agents/team";
import { advanceChain, cancelChain, startChain } from "@/lib/agents/delegation-server";
import { runTeamAgent, saveTeamSettings } from "@/lib/agents/team-server";

async function requireAdmin() {
  const session = await auth();
  if (!session?.user?.email) throw new Error("Non autorisé");
}

const back = (message: string, ok = true) => redirect(`/admin/equipe?${ok ? "ok" : "erreur"}=${encodeURIComponent(message)}`);

/** The first name and, when a file is chosen, the portrait of one agent. Nothing the agent reads changes. */
export async function saveAgentProfileAction(formData: FormData) {
  await requireAdmin();
  const id = agentIdSchema.safeParse(String(formData.get("agent") ?? ""));
  if (!id.success) return back("Agent inconnu.", false);
  let message = "Profil enregistré.";
  try {
    await saveAgentName(id.data, String(formData.get("name") ?? ""));
    if (formData.get("removePortrait") === "yes") await removeAgentPortrait(id.data);
    const file = formData.get("portrait");
    if (file instanceof File && file.size > 0) await saveAgentPortrait(id.data, new Uint8Array(await file.arrayBuffer()));
  } catch (error) {
    message = error instanceof Error ? error.message : "Enregistrement impossible.";
    revalidatePath("/admin/equipe");
    return back(message, false);
  }
  revalidatePath("/admin/equipe");
  return back(message);
}

/** Imports a skill ZIP for one agent, or goes back to the repository's version. */
export async function saveAgentSkillAction(formData: FormData) {
  await requireAdmin();
  const id = agentIdSchema.safeParse(String(formData.get("agent") ?? ""));
  if (!id.success) return back("Agent inconnu.", false);
  const file = formData.get("skill");
  const restore = formData.get("restore") === "yes";
  if (!restore && (!(file instanceof File) || file.size === 0)) return back("Choisissez le fichier ZIP de la skill.", false);
  let result: { ok: boolean; message: string };
  try {
    if (restore) {
      await restoreAgentSkill(id.data);
      result = { ok: true, message: "Skill du dépôt rétablie." };
    } else {
      const f = file as File;
      const r = await importAgentSkill(id.data, new Uint8Array(await f.arrayBuffer()), f.name);
      result = { ok: true, message: `Skill importée (empreinte ${r.sha256.slice(0, 12)}).` };
    }
  } catch (error) {
    result = { ok: false, message: error instanceof Error ? error.message : "Import impossible." };
  }
  revalidatePath("/admin/equipe");
  return back(result.message, result.ok);
}

/** Mode, standing instructions and hour of an internal agent. */
export async function saveTeamSettingsAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("agent") ?? "");
  if (!isTeamRunner(id)) return back("Agent sans moteur interne.", false);
  let message = "Réglages enregistrés.";
  let ok = true;
  try {
    const next = await saveTeamSettings(id, { mode: formData.get("mode"), brief: formData.get("brief") ?? "", hourUtc: formData.get("hourUtc") ?? 9, weekday: formData.get("weekday") ?? "", paidImages: formData.get("paidImages") === "on", maxToolCalls: formData.get("maxToolCalls") ?? undefined });
    message = `Réglages enregistrés : ${TEAM_MODE_LABEL[next.mode]}.`;
  } catch {
    ok = false;
    message = "Réglages refusés.";
  }
  revalidatePath("/admin/equipe");
  return back(message, ok);
}

/** Runs an internal agent now (in this request: several minutes). */
export async function runTeamNowAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("agent") ?? "");
  if (!isTeamRunner(id)) return back("Agent sans moteur interne.", false);
  const r = await runTeamAgent(id, { trigger: "admin" }).catch(() => ({ outcome: "failed" as const }));
  const label: Record<string, string> = { off: "Agent arrêté : choisissez Essai ou Actif.", stopped: "Arrêté par les garde-fous ou le budget IA.", running: "Un passage est déjà en cours.", done: "Passage terminé : voir son rapport.", incomplete: "Passage coupé par son plafond : voir son rapport.", failed: "Le passage a échoué.", not_due: "Pas de passage dû." };
  revalidatePath("/admin/equipe");
  return back(label[r.outcome] ?? r.outcome, r.outcome === "done" || r.outcome === "incomplete");
}

/** Starts a delegation chain (Dispatcher → Strategist → Copywriter → control). Nothing runs yet. */
export async function startChainAction(formData: FormData) {
  await requireAdmin();
  const ebos = Number(formData.get("ebosActionId") ?? 0);
  const r = await startChain({ brand: formData.get("brand"), objective: formData.get("objective"), mode: formData.get("mode"), ebosActionId: ebos > 0 ? ebos : null }, "ben");
  revalidatePath("/admin/equipe");
  return back(r.ok ? `Chaîne n°${r.rootId} lancée : Dispatcher a confié l’analyse à Strategist. Cliquez « Étape suivante ».` : r.error, r.ok);
}

/** Runs the chain's next step now (one agent, a few minutes). */
export async function advanceChainAction(formData: FormData) {
  await requireAdmin();
  const r = await advanceChain(Number(formData.get("chain") ?? 0)).catch(() => ({ outcome: "failed" as const, message: "L’étape a échoué côté serveur." }));
  revalidatePath("/admin/equipe");
  return back(r.message, r.outcome === "advanced" || r.outcome === "complete");
}

export async function cancelChainAction(formData: FormData) {
  await requireAdmin();
  const done = await cancelChain(Number(formData.get("chain") ?? 0));
  revalidatePath("/admin/equipe");
  return back(done ? "Chaîne annulée." : "Rien à annuler.", done);
}
