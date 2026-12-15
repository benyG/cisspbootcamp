"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { agentIdSchema } from "@/lib/agents/profiles";
import { removeAgentPortrait, saveAgentName, saveAgentPortrait } from "@/lib/agents/profiles-server";
import { importAgentSkill, restoreAgentSkill } from "@/lib/agents/skill-store-server";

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
