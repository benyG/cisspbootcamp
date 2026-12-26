"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { isBuiltinBrand } from "@/lib/brand-kit/builtin";
import { brandIdSchema, parseFactLines } from "@/lib/brands/charter";
import { activateVersion, importCharter, refuseVersion, saveBrandFacts } from "@/lib/brands/server";
import { NETWORKS, type Network } from "@/lib/brands/charter";
import type { SettingResult } from "@/components/admin/Setting";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { NETWORK_LABEL, SOCIAL_STATE_COOKIE, consentUrl, makeState } from "@/lib/social/networks";
import { disconnect, networkConfigured } from "@/lib/social/server";
import { setBrandMedia } from "@/lib/studio/brand-media";
import { orderSettingsSchema, saveBrandSettings } from "@/lib/studio/order-settings";
import { createToken } from "@/lib/tokens";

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

const knownBrand = async (formData: FormData): Promise<string | null> => {
  const brand = brandIdSchema.safeParse(String(formData.get("brand") ?? ""));
  if (!brand.success) return null;
  return isBuiltinBrand(brand.data) || (await prisma.brand.findUnique({ where: { brandId: brand.data }, select: { id: true } })) ? brand.data : null;
};

/** Whether the studio takes the orders of this brand. */
export async function setOrdersAction(formData: FormData): Promise<SettingResult> {
  await requireAdmin();
  const brand = await knownBrand(formData);
  if (!brand) return { ok: false, message: "Marque inconnue." };
  await saveBrandSettings(brand, { on: formData.get("orders") === "on" }, "admin");
  revalidatePath("/admin/marques");
  return { ok: true, message: "Enregistré" };
}

/** What the studio may spend for this brand without asking: by short video, by long video, by month. */
export async function saveOrderBudgetAction(formData: FormData) {
  await requireAdmin();
  const brand = await knownBrand(formData);
  if (!brand) return back("Marque inconnue.", false);
  const amount = (name: string) => {
    const text = String(formData.get(name) ?? "").trim().replace(",", ".");
    return text ? Number(text) : NaN;
  };
  const parsed = orderSettingsSchema.safeParse({ short_usd: amount("short_usd"), long_usd: amount("long_usd"), month_usd: amount("month_usd") });
  if (!parsed.success) return back("Chaque plafond est un montant entre 0 et 500 $.", false);
  await saveBrandSettings(brand, parsed.data, "admin");
  revalidatePath("/admin/marques");
  return back(`Plafonds du studio enregistrés pour « ${brand} ».`);
}

/** Voice and filmed plans (MiniMax) for another brand's studio videos: Ben opens or closes them, one click. */
export async function setBrandMediaAction(formData: FormData): Promise<SettingResult> {
  await requireAdmin();
  const brand = brandIdSchema.safeParse(String(formData.get("brand") ?? ""));
  if (!brand.success || !(await prisma.brand.findUnique({ where: { brandId: brand.data }, select: { id: true } }))) return { ok: false, message: "Marque inconnue." };
  const open = formData.get("media") === "on";
  await setBrandMedia(brand.data, open);
  await prisma.actionLog.create({ data: { type: "studio_brand_media", payload: { brand: brand.data, open, by: "admin" } } }).catch(() => undefined);
  revalidatePath("/admin/marques");
  return { ok: true, message: "Enregistré" };
}

const networkOf = (v: FormDataEntryValue | null): Network | null => ((NETWORKS as readonly string[]).includes(String(v)) ? (String(v) as Network) : null);

/** Ben connects a brand's account on a network (piste 14): the network's own consent page, the brand carried in a signed state. */
export async function connectNetworkAction(formData: FormData) {
  await requireAdmin();
  const brand = brandIdSchema.safeParse(formData.get("brand"));
  const network = networkOf(formData.get("network"));
  if (!brand.success || !network) return back("Marque ou réseau inconnu.", false);
  if (!isBuiltinBrand(brand.data)) return back("Cette marque publie par EBOS : ses comptes se relient dans la console d'EBOS.", false);
  if (!networkConfigured(network)) return back(`${NETWORK_LABEL[network]} n'est pas encore configuré sur le serveur : voir docs/SETUP-SOCIAL.md.`, false);
  const state = makeState(brand.data, createToken());
  const jar = await cookies();
  jar.set(SOCIAL_STATE_COOKIE, `${network}:${state}`, { httpOnly: true, sameSite: "lax", secure: true, maxAge: 600, path: "/" });
  redirect(consentUrl(network, { appUrl: env.NEXT_PUBLIC_APP_URL, state, googleClientId: env.AUTH_GOOGLE_ID, tiktokClientKey: env.TIKTOK_CLIENT_KEY, metaAppId: env.META_APP_ID, metaVersion: env.META_GRAPH_VERSION }));
}

export async function disconnectNetworkAction(formData: FormData) {
  await requireAdmin();
  const brand = brandIdSchema.safeParse(formData.get("brand"));
  const network = networkOf(formData.get("network"));
  if (!brand.success || !network) return back("Marque ou réseau inconnu.", false);
  await disconnect(brand.data, network);
  await prisma.actionLog.create({ data: { type: "social_disconnected", payload: { brand: brand.data, network } } }).catch(() => undefined);
  revalidatePath("/admin/marques");
  return back(`${NETWORK_LABEL[network]} déconnecté.`);
}
