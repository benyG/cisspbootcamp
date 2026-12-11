"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { META_STATE_COOKIE, disconnectMeta, metaConfigured, metaConsentUrl } from "@/lib/meta";
import { createToken } from "@/lib/tokens";

async function requireAdmin() {
  const session = await auth();
  if (!session?.user?.email) throw new Error("Non autorisé");
}

export async function startMetaConnect(): Promise<never> {
  await requireAdmin();
  if (!metaConfigured()) redirect("/admin/parametres/meta?erreur=configuration");
  const state = createToken();
  const jar = await cookies();
  jar.set(META_STATE_COOKIE, state, { httpOnly: true, sameSite: "lax", secure: true, maxAge: 600, path: "/" });
  redirect(metaConsentUrl(state));
}

export async function disconnectMetaAction(): Promise<void> {
  await requireAdmin();
  await disconnectMeta();
  await prisma.actionLog.create({ data: { type: "meta_disconnected", payload: {} } });
  revalidatePath("/admin/parametres/meta");
}
