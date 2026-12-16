"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { brandIdSchema } from "@/lib/brands/charter";
import { addFeed, addTopic, collectTopics, removeFeed, setFeedActive, updateTopic } from "@/lib/topics/server";
import { ORIENTATIONS, TOPIC_STATUSES } from "@/lib/topics/topics";

async function requireAdmin() {
  const session = await auth();
  if (!session?.user?.email) throw new Error("Non autorisé");
}

const back = (brand: string, message: string, ok = true): never => redirect(`/admin/sujets?marque=${encodeURIComponent(brand)}&${ok ? "ok" : "erreur"}=${encodeURIComponent(message)}`);
const brandOf = (f: FormData) => {
  const b = brandIdSchema.safeParse(String(f.get("brand") ?? ""));
  return b.success ? b.data : "cissp";
};

export async function updateTopicAction(formData: FormData) {
  await requireAdmin();
  const brand = brandOf(formData);
  const status = String(formData.get("status") ?? "");
  const orientation = String(formData.get("orientation") ?? "");
  const pinned = formData.get("pinned");
  const r = await updateTopic(Number(formData.get("id")), {
    ...((TOPIC_STATUSES as readonly string[]).includes(status) ? { status: status as (typeof TOPIC_STATUSES)[number] } : {}),
    ...((ORIENTATIONS as readonly string[]).includes(orientation) ? { orientation: orientation as (typeof ORIENTATIONS)[number] } : {}),
    ...(pinned === "yes" ? { pinned: true } : pinned === "no" ? { pinned: false } : {}),
  });
  revalidatePath("/admin/sujets");
  return r.ok ? back(brand, "Sujet mis à jour.") : back(brand, r.error, false);
}

export async function addTopicAction(formData: FormData) {
  await requireAdmin();
  const brand = brandOf(formData);
  const r = await addTopic({ brandId: brand, title: String(formData.get("title") ?? ""), angle: String(formData.get("angle") ?? ""), source: "manual", orientation: "light", by: "admin" });
  revalidatePath("/admin/sujets");
  return r.ok ? back(brand, r.duplicate ? "Ce sujet est déjà dans la banque." : "Sujet ajouté.") : back(brand, r.error, false);
}

export async function collectAction(formData: FormData) {
  await requireAdmin();
  const brand = brandOf(formData);
  const r = await collectTopics(brand, "admin");
  revalidatePath("/admin/sujets");
  return r.ok ? back(brand, `${r.added} nouveau(x) sujet(s) à partir de ${r.read} lecture(s).${r.skipped.length ? ` Non lus : ${r.skipped.slice(0, 3).join(" ; ")}.` : ""}`) : back(brand, r.error, false);
}

export async function addFeedAction(formData: FormData) {
  await requireAdmin();
  const brand = brandOf(formData);
  const r = await addFeed({ brandId: brand, url: String(formData.get("url") ?? ""), label: String(formData.get("label") ?? "") });
  revalidatePath("/admin/sujets");
  return r.ok ? back(brand, `Flux « ${r.feed.label} » ajouté.`) : back(brand, r.error, false);
}

export async function feedAction(formData: FormData) {
  await requireAdmin();
  const brand = brandOf(formData);
  const id = Number(formData.get("feedId"));
  const op = String(formData.get("op") ?? "");
  if (op === "remove") await removeFeed(id);
  else await setFeedActive(id, op === "on");
  revalidatePath("/admin/sujets");
  return back(brand, op === "remove" ? "Flux retiré." : "Flux mis à jour.");
}
