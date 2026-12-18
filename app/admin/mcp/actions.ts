"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { z } from "zod";

import { auth } from "@/auth";
import { SITE_KEYS, type BlogSite } from "@/lib/blog";
import { loadGrants, saveGrants } from "@/lib/blog-agent-server";
import { SCOPE_KEYS } from "@/lib/blog-permissions";
import { authorizeSchema, redirectWith } from "@/lib/mcp/oauth";
import { findClient, issueCode, revokeClient } from "@/lib/mcp/oauth-server";
import { setAggregateClient } from "@/lib/mcp/aggregate-access";
import { setMissionsClient } from "@/lib/mcp/missions-access";
import { prisma } from "@/lib/db";
import { DEFAULT_DAILY_CAP, LEVELS, type Level, MAX_DAILY_CAP, chosenLevel } from "@/lib/mcp/delegation";
import { LOWERED_KEY, loadDelegation, saveDelegation } from "@/lib/mcp/delegation-server";
import { confirmEnrollment, disableApproval, startEnrollment } from "@/lib/mcp/approval";
import { confirmChallenge, revokeAllChallenges, revokeChallenge } from "@/lib/mcp/approval-challenge";
import { qrSvg } from "@/lib/qr";
import { REQUEST_KINDS, decideRequest } from "@/lib/mcp/requests";
import { editRequest } from "@/lib/mcp/request-edit";
import { setEmailSupervisor } from "@/lib/mcp/email-supervision";
import { setRequestSupervisor } from "@/lib/mcp/request-supervisors";
import { setProductionAgent } from "@/lib/production/permission";

async function requireAdmin() {
  const session = await auth();
  if (!session?.user?.email) throw new Error("Non autorisé");
}

/** Everything re-checked from the form: hidden fields are never trusted. */
async function readRequest(formData: FormData) {
  const parsed = authorizeSchema.safeParse(Object.fromEntries([...formData.entries()].filter(([k]) => !k.startsWith("$")).map(([k, v]) => [k, String(v)])));
  if (!parsed.success) throw new Error("Demande d’autorisation invalide.");
  const client = await findClient(parsed.data.client_id);
  if (!client || !client.redirectUris.includes(parsed.data.redirect_uri)) throw new Error("Application ou adresse de retour inconnue.");
  return parsed.data;
}

/** "Autoriser": a one-time code goes back to the application. */
export async function approveMcpAccess(formData: FormData) {
  await requireAdmin();
  const req = await readRequest(formData);
  const access = formData.get("access");
  // « Agrégats seulement » (EBOS 2D) and « Missions EBOS seulement »: listed before the code exists, so a failure never leaves it wider.
  if (access === "aggregate") await setAggregateClient(req.client_id, true);
  if (access === "missions") await setMissionsClient(req.client_id, true);
  const code = await issueCode({ clientId: req.client_id, redirectUri: req.redirect_uri, codeChallenge: req.code_challenge, readOnly: access !== "full" });
  // Re-authorized with more access: unlisted only once the new code exists (until then it stays restricted).
  if (access !== "aggregate") await setAggregateClient(req.client_id, false);
  if (access !== "missions") await setMissionsClient(req.client_id, false);
  redirect(redirectWith(req.redirect_uri, { code, state: req.state }));
}

/** "Refuser": the application is told no. */
export async function denyMcpAccess(formData: FormData) {
  await requireAdmin();
  const req = await readRequest(formData);
  redirect(redirectWith(req.redirect_uri, { error: "access_denied", state: req.state }));
}

/** "Déconnecter" on /admin/mcp. */
export async function disconnectMcpClient(formData: FormData) {
  await requireAdmin();
  const clientId = String(formData.get("clientId") ?? "");
  if (clientId) await revokeClient(clientId);
  redirect("/admin/mcp?ok=" + encodeURIComponent("Application déconnectée."));
}

/** The version of the request on Ben's screen (EBOS recette): what he read is what runs. */
function shownVersion(formData: FormData): number | undefined {
  const v = Number(formData.get("revisions"));
  return Number.isInteger(v) && v >= 0 ? v : undefined;
}

/** "Valider" or "Refuser" on a request Claude prepared (lot 3): only then does it run. */
export async function decideMcpRequestAction(formData: FormData) {
  await requireAdmin();
  const requestId = Number(formData.get("requestId"));
  const approve = formData.get("decision") === "approve";
  if (!Number.isInteger(requestId) || requestId <= 0) redirect("/admin/mcp/demandes");
  const result = await decideRequest(requestId, approve, new Date(), "ben", shownVersion(formData), { via: "admin" });
  revalidatePath("/admin");
  revalidatePath("/admin/mcp/demandes");
  redirect(`/admin/mcp/demandes?${result.ok ? "ok" : "erreur"}=${encodeURIComponent(`Demande n°${requestId} : ${result.ok ? result.message : result.error}`)}`);
}

/** « Enregistrer » on the delegation page: one level per kind (capped by its ceiling) and the daily quota. */
export async function saveDelegationAction(formData: FormData) {
  await requireAdmin();
  const levels: Record<string, Level> = {};
  for (const kind of REQUEST_KINDS) {
    const value = String(formData.get(`level:${kind}`) ?? "ben");
    if ((LEVELS as readonly string[]).includes(value) && value !== "ben") levels[kind] = chosenLevel(kind, { levels: { [kind]: value as Level }, dailyCap: 0 });
  }
  const cap = Number(formData.get("dailyCap"));
  const dailyCap = Number.isInteger(cap) ? Math.min(Math.max(cap, 0), MAX_DAILY_CAP) : DEFAULT_DAILY_CAP;
  const before = await loadDelegation();
  const saved = await saveDelegation({ levels: Object.fromEntries(Object.entries(levels).filter(([, l]) => l !== "ben")), dailyCap });
  await prisma.actionLog.create({ data: { type: "mcp_delegation_saved", payload: { before, after: saved } } });
  // Ben has seen the levels brought down on 16/12: the notice goes.
  await prisma.siteSetting.deleteMany({ where: { key: LOWERED_KEY } }).catch(() => undefined);
  revalidatePath("/admin/mcp/delegation");
  const delegated = Object.keys(saved.levels).length;
  redirect("/admin/mcp/delegation?ok=" + encodeURIComponent(delegated ? `Délégation enregistrée : ${delegated} type${delegated > 1 ? "s" : ""} de demande délégué${delegated > 1 ? "s" : ""}, ${saved.dailyCap} par jour au plus.` : "Délégation enregistrée : tout passe par vous."));
}

export type EnrollmentState = { secret: string; qr: string } | { error: string } | null;

/**
 * « Activer » / « Réinitialiser » the code validation (VALIDATION-CONVERSATION §3.1):
 * a new secret, returned once to this page (never in a URL), as a QR code and
 * in clear. It approves nothing until Ben types a first code from it.
 */
export async function startApprovalAction(): Promise<EnrollmentState> {
  await requireAdmin();
  try {
    const { secret, uri } = await startEnrollment("Prise MCP");
    return { secret, qr: qrSvg(uri) };
  } catch (error) {
    console.error("[mcp] approval enrollment", error instanceof Error ? error.message : error);
    return { error: "Impossible de créer le code : la clé de chiffrement du serveur (GOOGLE_TOKEN_ENCRYPTION_KEY) manque ou est invalide." };
  }
}

const delegationPage = (key: "ok" | "erreur", text: string) => redirect(`/admin/mcp/delegation?${key}=${encodeURIComponent(text)}#code`);

export async function confirmApprovalAction(formData: FormData) {
  await requireAdmin();
  const code = z.string().trim().regex(/^\d{6}$/).safeParse(formData.get("code"));
  if (!code.success) delegationPage("erreur", "Tapez les 6 chiffres affichés par l’application.");
  const out = await confirmEnrollment(code.data!);
  revalidatePath("/admin/mcp/delegation");
  if (!out.ok) delegationPage("erreur", out.error);
  // A new secret: nothing asked under the old one can still run.
  await revokeAllChallenges();
  delegationPage("ok", "Validation par code activée : pour les demandes « Avec mon oui », vos agents vous donneront un lien vers une page de l’admin où taper votre code.");
}

export async function disableApprovalAction() {
  await requireAdmin();
  await disableApproval();
  await revokeAllChallenges();
  revalidatePath("/admin/mcp/delegation");
  delegationPage("ok", "Validation par code désactivée : les demandes « Avec mon oui » attendent votre clic dans Demandes.");
}

/** « Blog et SEO » (Ben, 11/12/2026): who may read, write, publish… on which blog. Effective at the agent's next call. */
export async function saveBlogGrantsAction(formData: FormData) {
  await requireAdmin();
  const shown = z.array(z.string().trim().min(1).max(80)).max(50).safeParse(formData.getAll("client").map(String));
  const limits = z.object({ maxPerDay: z.coerce.number().int().min(0).max(20), minGapMinutes: z.coerce.number().int().min(0).max(1440) }).safeParse({ maxPerDay: formData.get("maxPerDay"), minGapMinutes: formData.get("minGapMinutes") });
  if (!shown.success || !limits.success) redirect("/admin/mcp/blog?erreur=" + encodeURIComponent("Réglages invalides : limites de 0 à 20 publications par jour et de 0 à 1 440 minutes."));
  const current = await loadGrants();
  const clients = { ...current.clients };
  for (const clientId of shown.data) {
    const scopes: Record<string, BlogSite[]> = {};
    for (const scope of SCOPE_KEYS) scopes[scope] = SITE_KEYS.filter((site) => formData.get(`g:${clientId}:${scope}:${site}`) === "on");
    clients[clientId] = { scopes };
  }
  await saveGrants({ clients, ...limits.data });
  await prisma.actionLog.create({ data: { type: "blog_grants", payload: { clients: shown.data, ...limits.data, by: "ben" } } }).catch(() => undefined);
  revalidatePath("/admin/mcp/blog");
  redirect("/admin/mcp/blog?ok=" + encodeURIComponent("Permissions enregistrées : elles s’appliquent dès le prochain appel de chaque agent."));
}

/** « Enregistrer » or « Enregistrer et valider » on a request Ben edited (Ben, 13/12/2026). */
export async function editMcpRequestAction(formData: FormData) {
  await requireAdmin();
  const requestId = Number(formData.get("requestId"));
  if (!Number.isInteger(requestId) || requestId <= 0) redirect("/admin/mcp/demandes");
  const values = Object.fromEntries([...formData.entries()].filter(([k]) => k.startsWith("f:")).map(([k, v]) => [k.slice(2), String(v)]));
  const edited = await editRequest(requestId, values, new Date(), shownVersion(formData));
  if (!edited.ok) redirect(`/admin/mcp/demandes?erreur=${encodeURIComponent(`Demande n°${requestId} : ${edited.error}`)}`);
  if (formData.get("then") !== "approve") {
    revalidatePath("/admin/mcp/demandes");
    redirect(`/admin/mcp/demandes?ok=${encodeURIComponent(`Demande n°${requestId} : ${edited.message}`)}`);
  }
  const result = await decideRequest(requestId, true, new Date(), "ben", edited.revisions, { via: "admin" });
  revalidatePath("/admin");
  revalidatePath("/admin/mcp/demandes");
  redirect(`/admin/mcp/demandes?${result.ok ? "ok" : "erreur"}=${encodeURIComponent(`Demande n°${requestId} : ${result.ok ? `modifiée puis validée. ${result.message}` : result.error}`)}`);
}

/** Only the authenticated administrator can grant cross-agent email supervision. */
/** One click on a connected application (Ben, 16/12): from its next tool call, it may amend and refuse other agents' requests. */
export async function saveRequestSupervisorAction(formData: FormData) {
  await requireAdmin();
  const clientId = String(formData.get("clientId") ?? "");
  const enabled = formData.get("enabled") === "yes";
  const client = await prisma.mcpClient.findUnique({ where: { clientId }, select: { authorizedAt: true, readOnly: true } });
  if (!client?.authorizedAt || client.readOnly) redirect("/admin/mcp?ok=" + encodeURIComponent("Application non autorisée en lecture et actions."));
  await setRequestSupervisor(clientId, enabled);
  revalidatePath("/admin/mcp");
  redirect("/admin/mcp?ok=" + encodeURIComponent(enabled ? "Supervision des demandes accordée : elle s'applique dès le prochain appel de l'agent." : "Supervision des demandes retirée."));
}

export async function saveEmailSupervisorAction(formData: FormData) {
  await requireAdmin();
  const clientId = String(formData.get("clientId") ?? "");
  const enabled = formData.get("enabled") === "yes";
  const client = await prisma.mcpClient.findUnique({ where: { clientId }, select: { authorizedAt: true, readOnly: true } });
  if (!client?.authorizedAt || client.readOnly) redirect("/admin/mcp?ok=" + encodeURIComponent("Application non autorisée en lecture et actions."));
  await setEmailSupervisor(clientId, enabled);
  revalidatePath("/admin/mcp");
  redirect("/admin/mcp?ok=" + encodeURIComponent(enabled ? "Supervision des courriels accordée." : "Supervision des courriels retirée."));
}

/** Only the authenticated administrator can let an agent produce for another brand (EBOS missions); never an aggregates client. */
export async function saveProductionAgentAction(formData: FormData) {
  await requireAdmin();
  const clientId = String(formData.get("clientId") ?? "");
  const enabled = formData.get("enabled") === "yes";
  const r = await setProductionAgent(clientId, enabled);
  revalidatePath("/admin/mcp");
  redirect("/admin/mcp?ok=" + encodeURIComponent(!r.ok ? r.error : enabled ? "Production pour une autre marque accordée." : "Production pour une autre marque retirée."));
}

const challengeId = z.string().regex(/^[0-9a-f]{32}$/);
const challengePage = (id: string, key: "ok" | "erreur", text: string) => redirect(`/admin/mcp/valider/${id}?${key}=${encodeURIComponent(text)}`);

/** Ben confirms an agent's validation request on its admin page, with his code (never typed in a conversation). */
export async function confirmChallengeAction(formData: FormData) {
  await requireAdmin();
  const id = challengeId.safeParse(formData.get("challenge"));
  if (!id.success) redirect("/admin/mcp/demandes");
  const code = z.string().trim().regex(/^\d{6}$/).safeParse(formData.get("code"));
  if (!code.success) challengePage(id.data, "erreur", "Tapez les 6 chiffres affichés par l’application.");
  const out = await confirmChallenge(id.data, code.data!);
  revalidatePath(`/admin/mcp/valider/${id.data}`);
  revalidatePath("/admin/mcp/demandes");
  if (!out.ok) challengePage(id.data, "erreur", out.error);
  challengePage(id.data, "ok", "Validé. Votre agent peut maintenant l’exécuter ; rien ne part sans lui dans les 10 minutes.");
}

/** Ben refuses it: the agent can no longer run anything with it. The requests stay in Demandes. */
export async function revokeChallengeAction(formData: FormData) {
  await requireAdmin();
  const id = challengeId.safeParse(formData.get("challenge"));
  if (!id.success) redirect("/admin/mcp/demandes");
  await revokeChallenge(id.data);
  revalidatePath(`/admin/mcp/valider/${id.data}`);
  revalidatePath("/admin/mcp/demandes");
  challengePage(id.data, "ok", "Refusé : rien ne sera exécuté avec cette validation. Les demandes restent dans Demandes.");
}
