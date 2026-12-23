"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod/v4";

import { auth } from "@/auth";
import { brandIdSchema } from "@/lib/brands/charter";
import { CHOSEN_MODES, decideGrant, setAccountMode } from "@/lib/publishing/server";
import { SPG_REVISION, type SpgDiagnostic, spgClient } from "@/lib/publishing/spg";

const input = z.object({ accountId: z.coerce.number().int().positive(), brand: brandIdSchema, state: z.enum(["granted", "refused"]) });

/** Ben allows or refuses a brand the use of a shared publishing account (registry, step 1). */
export async function decideGrantAction(formData: FormData) {
  const session = await auth();
  if (!session?.user?.email) throw new Error("Non autorisé");
  const parsed = input.safeParse({ accountId: formData.get("accountId"), brand: formData.get("brand"), state: formData.get("state") });
  if (!parsed.success) redirect(`/admin/marques?erreur=${encodeURIComponent("Demande incomplète.")}#registre`);
  const r = await decideGrant(parsed.data.accountId, parsed.data.brand, parsed.data.state);
  revalidatePath("/admin/marques");
  redirect(`/admin/marques?${r.ok ? `ok=${encodeURIComponent(r.message)}` : `erreur=${encodeURIComponent(r.error)}`}#registre`);
}

const modeInput = z.object({ accountId: z.coerce.number().int().positive(), mode: z.enum(CHOSEN_MODES), confirm: z.literal("oui") });

/**
 * The direction chooses who publishes on an account: this application, or
 * EBOS. Its admin session only (no agent, no MCP tool), with an explicit
 * confirmation; the change is journaled.
 */
export async function setModeAction(formData: FormData) {
  const session = await auth();
  if (!session?.user?.email) throw new Error("Non autorisé");
  const parsed = modeInput.safeParse({ accountId: formData.get("accountId"), mode: formData.get("mode"), confirm: formData.get("confirm") });
  if (!parsed.success) redirect(`/admin/marques?erreur=${encodeURIComponent("Cochez la confirmation pour changer qui publie sur ce compte.")}#registre`);
  const r = await setAccountMode(parsed.data.accountId, parsed.data.mode, session.user.email, { spgConnected: spgClient() !== null });
  revalidatePath("/admin/marques");
  redirect(`/admin/marques?${r.ok ? `ok=${encodeURIComponent(r.message)}` : `erreur=${encodeURIComponent(r.error)}`}#registre`);
}

export type SpgTest = { state: "idle" } | { state: "absent" } | { state: "error"; message: string } | { state: "done"; diagnostic: SpgDiagnostic };

/** « Tester le raccordement » : GET /v1/diagnostic. Read only: nothing is sent or written, apart from the SPG noting a first call. */
export async function testSpgAction(): Promise<SpgTest> {
  const session = await auth();
  if (!session?.user?.email) throw new Error("Non autorisé");
  const client = spgClient();
  if (!client) return { state: "absent" };
  try {
    return { state: "done", diagnostic: await client.diagnostic(SPG_REVISION) };
  } catch (e) {
    // The client's errors never carry the token.
    return { state: "error", message: e instanceof Error ? e.message.slice(0, 300) : "SPG injoignable." };
  }
}
