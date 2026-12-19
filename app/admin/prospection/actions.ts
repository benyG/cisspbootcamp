"use server";

import { createHash } from "node:crypto";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { readDocument } from "@/lib/onboarding";
import { normalizeEmail } from "@/lib/prospects/rules";
import { check, suppress } from "@/lib/prospects/server";

async function requireAdmin() {
  const session = await auth();
  if (!session?.user?.email) throw new Error("Non autorisé");
}

const back = (message: string, ok = true) => redirect(`/admin/prospection?${ok ? "ok" : "erreur"}=${encodeURIComponent(message)}`);

/** Ben approves a commercial document: its checksum is frozen; files sent later must match it. */
export async function approveDocumentAction(formData: FormData) {
  await requireAdmin();
  const id = Number(formData.get("document") ?? 0);
  const doc = await prisma.document.findUnique({ where: { id } });
  if (!doc || doc.audience !== "commercial") return back("Document commercial introuvable.", false);
  const bytes = await readDocument(doc);
  if (!bytes) return back("Fichier illisible : rien n’est approuvé.", false);
  const sha = createHash("sha256").update(bytes).digest("hex");
  await prisma.document.update({ where: { id }, data: { approvedAt: new Date(), sha256: sha, version: doc.sha256 && doc.sha256 !== sha ? doc.version + 1 : doc.version } });
  revalidatePath("/admin/prospection");
  return back(`« ${doc.name} » approuvé (empreinte ${sha.slice(0, 12)}).`);
}

export async function withdrawDocumentAction(formData: FormData) {
  await requireAdmin();
  const id = Number(formData.get("document") ?? 0);
  await prisma.document.updateMany({ where: { id, audience: "commercial" }, data: { approvedAt: null } });
  revalidatePath("/admin/prospection");
  return back("Document retiré : il ne peut plus être joint.");
}

/** An address Ben never wants contacted. */
export async function suppressAction(formData: FormData) {
  await requireAdmin();
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return back("Adresse invalide.", false);
  await suppress(email, "ben");
  revalidatePath("/admin/prospection");
  return back("Adresse ajoutée à la liste d’opposition.");
}

export async function recheckAction(formData: FormData) {
  await requireAdmin();
  await check(Number(formData.get("prospect") ?? 0));
  revalidatePath("/admin/prospection");
  return back("Dossier revu.");
}

/** Replies reach Ben's own mailbox (reply-to): he notes the outcome here. */
export async function markRepliedAction(formData: FormData) {
  await requireAdmin();
  const id = Number(formData.get("prospect") ?? 0);
  const status = formData.get("status") === "declined" ? "declined" : "replied";
  await prisma.prospect.updateMany({ where: { id, status: "sent" }, data: { status } });
  revalidatePath("/admin/prospection");
  return back(status === "replied" ? "Réponse notée." : "Refus noté.");
}
