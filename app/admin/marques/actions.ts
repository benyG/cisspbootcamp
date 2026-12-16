"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { brandIdSchema, parseFactLines } from "@/lib/brands/charter";
import { activateVersion, importCharter, refuseVersion, saveBrandFacts } from "@/lib/brands/server";

async function requireAdmin() {
  const session = await auth();
  if (!session?.user?.email) throw new Error("Non autorisé");
}

const back = (message: string, ok = true): never => redirect(`/admin/marques?${ok ? "ok" : "erreur"}=${encodeURIComponent(message)}`);

/** Ben imports a charter (a new brand, or a new version of one): his import is used at once. */
export async function importCharterAction(formData: FormData) {
  await requireAdmin();
  const file = formData.get("file");
  const pasted = String(formData.get("charter") ?? "").trim();
  const text = file instanceof File && file.size > 0 ? (file.size > 200_000 ? "" : await file.text()) : pasted;
  if (!text) return back("Choisissez un fichier de charte (JSON, 200 Ko au plus) ou collez-la.", false);
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return back("Ce n'est pas un fichier JSON valide.", false);
  }
  const r = await importCharter({ raw, by: "admin", approve: true, label: String(formData.get("label") ?? "") });
  revalidatePath("/admin/marques");
  if (!r.ok) return back(`${r.error}${r.problems?.length ? ` ${r.problems.slice(0, 4).join(" ; ")}` : ""}`, false);
  return back(`Charte de « ${r.brandId} » en service${r.duplicate ? " (déjà enregistrée à l'identique)" : ""}.${r.warnings.length ? ` À noter : ${r.warnings.join(" ; ")}` : ""}`);
}

export async function activateVersionAction(formData: FormData) {
  await requireAdmin();
  const r = await activateVersion(Number(formData.get("versionId")));
  revalidatePath("/admin/marques");
  return r.ok ? back(`Nouvelle version en service pour « ${r.brandId} ».`) : back(r.error, false);
}

export async function refuseVersionAction(formData: FormData) {
  await requireAdmin();
  const r = await refuseVersion(Number(formData.get("versionId")));
  revalidatePath("/admin/marques");
  return r.ok ? back(`Version refusée pour « ${r.brandId} » : elle ne servira pas.`) : back(r.error, false);
}

export async function saveFactsAction(formData: FormData) {
  await requireAdmin();
  const brand = brandIdSchema.safeParse(String(formData.get("brand") ?? ""));
  if (!brand.success) return back("Marque inconnue.", false);
  const parsed = parseFactLines(String(formData.get("facts") ?? ""));
  if (!parsed.ok) return back(parsed.problems.slice(0, 3).join(" "), false);
  const r = await saveBrandFacts(brand.data, parsed.facts);
  revalidatePath("/admin/marques");
  return r.ok ? back(`${parsed.facts.length} fait(s) enregistré(s) pour « ${brand.data} ».`) : back(r.error, false);
}
