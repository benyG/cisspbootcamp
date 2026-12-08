"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { ADJUST_MODES } from "@/lib/cycle/adjust";
import { decideAdjustment, loadAdjustSettings, reviewCycle, saveAdjustSettings, undoAdjustment } from "@/lib/cycle/adjust-server";
import { CYCLE_MODES, type CycleMode, cycleWeekKey } from "@/lib/cycle/rules";
import { draftCycleContent, generateCycle, loadCycleSettings, loadStrategy, saveCycleSettings, saveStrategy, updatePlanItem } from "@/lib/cycle/server";
import { prisma } from "@/lib/db";

async function requireAdmin() {
  const session = await auth();
  if (!session?.user?.email) throw new Error("Non autorisé");
}

const back = (kind: "ok" | "erreur", text: string): never => redirect(`/admin/cycle?${kind}=${encodeURIComponent(text)}`);
const int = (v: FormDataEntryValue | null) => Number.parseInt(String(v ?? "0"), 10) || 0;

/** Ben's strategic frame and the cycle's mode. */
export async function saveFrameAction(formData: FormData) {
  await requireAdmin();
  const before = { frame: await loadStrategy(), settings: await loadCycleSettings() };
  const r = await saveStrategy({
    goals: String(formData.get("goals") ?? ""),
    constraints: String(formData.get("constraints") ?? ""),
    priorities: String(formData.get("priorities") ?? ""),
    hoursPerWeek: int(formData.get("hoursPerWeek")),
    adsBudgetUsd: int(formData.get("adsBudgetUsd")),
  });
  if (!r.ok) back("erreur", r.error);
  const mode = String(formData.get("mode") ?? "trial");
  const settings = await saveCycleSettings({ mode: (CYCLE_MODES as readonly string[]).includes(mode) ? (mode as CycleMode) : "trial" });
  await prisma.actionLog.create({ data: { type: "cycle_settings_saved", payload: { before, after: { frame: r.ok ? r.strategy : null, settings } } } });
  revalidatePath("/admin/cycle");
  back("ok", "Cadre enregistré : le prochain cycle s’en servira.");
}

/** « Écrire le cycle maintenant »: Claude rewrites this week's cycle (it keeps the mode). */
export async function writeCycleNowAction() {
  await requireAdmin();
  const r = await generateCycle(new Date());
  revalidatePath("/admin/cycle");
  if (!r.ok) back("erreur", r.error);
  else back("ok", `Cycle écrit : ${r.objectives} objectifs, ${r.actions} actions${r.drafts ? `, ${r.drafts} posts en brouillon` : ""}.${r.warning ? ` À noter : ${r.warning}` : ""}`);
}

/** « Produire les contenus du plan »: ChatGPT drafts the plan's posts now, whatever the mode (Ben asked for it). */
export async function draftContentNowAction() {
  await requireAdmin();
  const r = await draftCycleContent(cycleWeekKey(new Date()));
  revalidatePath("/admin/cycle");
  if (!r.drafted && r.errors.length) back("erreur", r.errors.join(" · "));
  else back("ok", r.drafted ? `${r.drafted} post${r.drafted > 1 ? "s" : ""} écrit${r.drafted > 1 ? "s" : ""} avec ChatGPT : ils attendent dans Marketing, à relire.` : "Rien à écrire : les posts du plan sont déjà en brouillon, ou le plan n’en prévoit pas.");
}

/** Ben closes an item of the week's plan (his own, or one of the system's): done or dropped. */
export async function closePlanItemAction(formData: FormData) {
  await requireAdmin();
  const itemId = String(formData.get("itemId") ?? "").slice(0, 8);
  const status = formData.get("status") === "skipped" ? "skipped" : "done";
  const r = await updatePlanItem(itemId, { status, note: status === "done" ? "Fait par Ben." : "Abandonné par Ben." }, "ben");
  revalidatePath("/admin/cycle");
  revalidatePath("/admin");
  if (!r.ok) back("erreur", r.error);
  if (formData.get("from") === "queue") redirect("/admin");
  back("ok", status === "done" ? "Action marquée faite." : "Action abandonnée.");
}

// --- The closed loop (lot 4d) -------------------------------------------------------------

/** Ben's perimeter for the system's adjustments. */
export async function saveAdjustSettingsAction(formData: FormData) {
  await requireAdmin();
  const before = await loadAdjustSettings();
  const mode = String(formData.get("mode") ?? "propose");
  const after = await saveAdjustSettings({
    mode: (ADJUST_MODES as readonly string[]).includes(mode) ? mode : "propose",
    maxPerDay: Math.min(10, Math.max(0, int(formData.get("maxPerDay")))),
    maxAddedPerWeek: Math.min(10, Math.max(0, int(formData.get("maxAddedPerWeek")))),
  });
  await prisma.actionLog.create({ data: { type: "cycle_adjust_settings_saved", payload: { before, after } } });
  revalidatePath("/admin/cycle");
  back("ok", "Périmètre des ajustements enregistré.");
}

/** « Faire le point maintenant »: Claude reviews the plan now, even if nothing is behind. */
export async function reviewNowAction() {
  await requireAdmin();
  const r = await reviewCycle(new Date(), { force: true });
  revalidatePath("/admin/cycle");
  if (!r.ok) back("erreur", r.error);
  else back("ok", r.skipped ?? `Point fait : ${r.applied} appliqué${r.applied > 1 ? "s" : ""}, ${r.proposed} proposé${r.proposed > 1 ? "s" : ""} à vous${r.rejected ? `, ${r.rejected} écarté${r.rejected > 1 ? "s" : ""}` : ""}${r.drafted ? `, ${r.drafted} post${r.drafted > 1 ? "s" : ""} écrit${r.drafted > 1 ? "s" : ""} (ChatGPT)` : ""}.`);
}

/** Ben applies or refuses a proposed adjustment, or undoes an applied one. */
export async function adjustmentAction(formData: FormData) {
  await requireAdmin();
  const id = int(formData.get("id"));
  const what = String(formData.get("what") ?? "");
  const r = what === "undo" ? await undoAdjustment(id) : await decideAdjustment(id, what === "apply");
  revalidatePath("/admin/cycle");
  revalidatePath("/admin");
  if (!r.ok) back("erreur", r.error);
  if (formData.get("from") === "queue") redirect("/admin");
  back("ok", what === "undo" ? "Ajustement annulé : le plan est revenu en arrière." : what === "apply" ? "Ajustement appliqué." : "Ajustement refusé.");
}
