import { Scale } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { prisma } from "@/lib/db";
import { loadGuardrails } from "@/lib/guardrails-server";
import { DOMAIN_LABEL, type Domain, LEVEL_HINT, LEVEL_LABEL, LEVELS, MAX_DAILY_CAP, allowedLevels, chosenLevel, domainOf, policyOf } from "@/lib/mcp/delegation";
import { approvalStatus } from "@/lib/mcp/approval";
import { autoDecidedToday, capStoredDelegation, loadDelegation } from "@/lib/mcp/delegation-server";
import { KIND_LABEL, REQUEST_KINDS } from "@/lib/mcp/requests";

import { disableApprovalAction, enableApprovalAction, revokeApprovalsAction, saveDelegationAction } from "../actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Délégation · Prise MCP", robots: { index: false, follow: false } };

const when = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
const DOMAINS: Domain[] = ["core", "cohorts", "offers", "content", "ops"];

/**
 * The delegation zone (Ben, 28/11 and 16/12): for each kind of request the
 * agent prepares, who decides — Ben in the admin, Ben on a validation an
 * agent presents him (his own page), the validator agent, or the agent alone. Money received and
 * the guardrails stay Ben's click. The general stop suspends the two
 * levels without Ben.
 */
export default async function DelegationPage({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  const { ok, erreur } = await searchParams;
  // Stored levels above today's ceilings come down first, journaled (§4.4).
  const lowered = await capStoredDelegation().catch(() => [] as string[]);
  const [settings, guardrails, today, approval, recent] = await Promise.all([
    loadDelegation(),
    loadGuardrails(),
    autoDecidedToday(),
    approvalStatus(),
    prisma.mcpRequest.findMany({ where: { decidedBy: { in: ["agent", "validator"] } }, orderBy: { decidedAt: "desc" }, take: 10, select: { id: true, kind: true, status: true, decidedBy: true, decidedAt: true, result: true, reviewNote: true } }),
  ]);
  const openApprovals = await prisma.mcpApprovalChallenge.findMany({ where: { status: "open", expiresAt: { gt: new Date() } }, orderBy: { createdAt: "desc" }, take: 10, select: { ref: true, clientName: true, createdAt: true } }).catch(() => []);
  const delegated = REQUEST_KINDS.filter((k) => chosenLevel(k, settings) !== "ben").length;

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-8">
      <Link href="/admin/mcp" className="text-sm text-muted">← Prise MCP</Link>
      <h1 className="mt-3 flex items-center gap-2 text-2xl font-bold"><Scale className="size-6 shrink-0 text-accent" aria-hidden />Délégation</h1>
      <p className="mt-1 text-sm text-muted">Pour chaque type de demande que votre agent prépare, choisissez qui décide. Les actions réversibles et internes ne passent jamais par ici : l’agent les fait déjà seul.</p>
      <ul className="mt-3 grid gap-1 text-sm">
        {LEVELS.map((l) => <li key={l}><b>{LEVEL_LABEL[l]}</b> : {LEVEL_HINT[l]}</li>)}
      </ul>
      {ok && <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">{ok}</p>}
      {erreur && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-900">{erreur}</p>}
      {lowered.length > 0 && (
        <div className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
          <p>Nouveaux plafonds du 16/12 : ces types sont passés à « {LEVEL_LABEL.ben_chat} » (vérifiez, puis enregistrez pour faire disparaître ce message) :</p>
          <ul className="mt-1 list-disc pl-5">{lowered.map((k) => <li key={k}>{KIND_LABEL[k] ?? k}</li>)}</ul>
        </div>
      )}
      {guardrails.stopped && <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">Arrêt général en place (Garde-fous) : « {LEVEL_LABEL.checked} » et « {LEVEL_LABEL.agent} » sont suspendus. « {LEVEL_LABEL.ben_chat} » ne s’ouvre plus aux agents (les validations en attente sont révoquées) : validez dans Demandes.</p>}
      {approval.state !== "on" && REQUEST_KINDS.some((k) => chosenLevel(k, settings) === "ben_chat") && <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">La validation sur lien n’est pas activée : les types « {LEVEL_LABEL.ben_chat} » attendent votre clic dans Demandes. <a href="#code" className="underline">L’activer</a></p>}
      <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-sm">{delegated ? `${delegated} type${delegated > 1 ? "s" : ""} délégué${delegated > 1 ? "s" : ""}` : "Rien de délégué : tout passe par vous"} · aujourd’hui, {today} demande{today > 1 ? "s" : ""} décidée{today > 1 ? "s" : ""} sans vous sur {settings.dailyCap} au plus.</p>

      <form action={saveDelegationAction} className="mt-5 grid gap-4">
        {DOMAINS.map((domain) => {
          const kinds = REQUEST_KINDS.filter((k) => domainOf(k) === domain);
          if (!kinds.length) return null;
          return (
            <fieldset key={domain} className="rounded-xl border border-line bg-white p-4">
              <legend className="px-1 font-bold">{DOMAIN_LABEL[domain]}</legend>
              <ul className="grid gap-3">
                {kinds.map((kind) => {
                  const allowed = allowedLevels(kind);
                  const why = policyOf(kind).why;
                  return (
                    <li key={kind} className="grid gap-1 border-b border-dashed border-line pb-3 last:border-0 last:pb-0 sm:grid-cols-[1fr_12rem] sm:items-center sm:gap-3">
                      <div className="min-w-0 text-sm">
                        <p className="font-semibold">{KIND_LABEL[kind] ?? kind}</p>
                        {why && <p className="text-xs text-muted">{why}</p>}
                      </div>
                      {allowed.length === 1 ? (
                        <p className="text-sm text-muted">{LEVEL_LABEL.ben} (fixe)<input type="hidden" name={`level:${kind}`} value="ben" /></p>
                      ) : (
                        <select name={`level:${kind}`} defaultValue={chosenLevel(kind, settings)} aria-label={`Qui décide : ${KIND_LABEL[kind] ?? kind}`} className="w-full rounded-lg border border-line bg-white px-3 py-2 text-base">
                          {allowed.map((l) => <option key={l} value={l}>{LEVEL_LABEL[l]}</option>)}
                        </select>
                      )}
                    </li>
                  );
                })}
              </ul>
            </fieldset>
          );
        })}
        <label className="flex flex-col gap-1 rounded-xl border border-line bg-white p-4 text-sm">
          <span className="font-bold">Plafond par jour</span>
          <span className="text-muted">Au-delà de ce nombre de demandes décidées sans vous dans la journée, les suivantes vous attendent, quel que soit leur niveau. 0 = délégation coupée.</span>
          <input type="number" name="dailyCap" min={0} max={MAX_DAILY_CAP} defaultValue={settings.dailyCap} className="mt-1 w-32 rounded-lg border border-line px-3 py-2 text-base" />
        </label>
        <button className="justify-self-start rounded-lg bg-ink px-5 py-2.5 text-sm font-semibold text-white">Enregistrer</button>
      </form>

      <section className="mt-6 rounded-xl border border-line bg-white p-4 text-sm">
        <h2 className="font-bold">Dernières décisions sans vous</h2>
        {recent.length === 0 ? (
          <p className="mt-2 text-muted">Aucune pour l’instant.</p>
        ) : (
          <ul className="mt-2 grid gap-2">
            {recent.map((r) => (
              <li key={r.id}>
                <span className="font-semibold">N°{r.id} · {KIND_LABEL[r.kind] ?? r.kind}</span> <span className="text-xs text-muted">· {r.decidedBy === "agent" ? "agent seul" : "validateur"} · {r.decidedAt ? when.format(r.decidedAt) : ""} · {r.status === "done" ? "fait" : r.status === "failed" ? "échec" : r.status}</span>
                {r.reviewNote && <span className="block text-xs text-muted">{r.reviewNote}</span>}
                {r.result && <span className="block text-xs text-ink-2">{r.result}</span>}
              </li>
            ))}
          </ul>
        )}
        <Link href="/admin/journal?c=mcp" className="mt-2 inline-block text-xs underline">Tout le journal de l’agent</Link>
      </section>

      <section id="code" className="mt-6 scroll-mt-6 rounded-xl border border-line bg-white p-4 text-sm">
        <h2 className="font-bold">Validation sur lien</h2>
        <p className="mt-1 text-muted">Pour les types « {LEVEL_LABEL.ben_chat} », votre agent vous envoie un lien vers une page de votre admin. Vous y lisez le texte exact de chaque demande, puis vous dites oui ou non. La validation ne vaut que pour ces demandes, dans la version présentée ; elle sert une seule fois et expire au bout de 30 minutes. Aucun code ne passe par l’agent. Plusieurs demandes validées ensemble s’exécutent chacune seule : ce n’est pas un tout-ou-rien.</p>
        <p className="mt-2 font-semibold">{approval.state === "on" ? `Activée${approval.enabledAt ? ` depuis le ${when.format(new Date(approval.enabledAt))} UTC` : ""}.` : "Désactivée : les types « Avec mon oui » attendent votre clic dans Demandes."}</p>
        {openApprovals.length > 0 && (
          <ul className="mt-2 grid gap-1">
            {openApprovals.map((a) => <li key={a.ref}><Link href={`/admin/mcp/validation/${a.ref}`} className="underline">Présentée par {a.clientName}</Link> <span className="text-xs text-muted">· {when.format(a.createdAt)} UTC</span></li>)}
          </ul>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          {approval.state === "on" ? (
            <form action={disableApprovalAction}><button className="rounded-lg border border-line px-4 py-2 text-sm font-semibold text-red-700">Désactiver</button></form>
          ) : (
            <form action={enableApprovalAction}><button className="rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white">Activer</button></form>
          )}
          {openApprovals.length > 0 && <form action={revokeApprovalsAction}><button className="rounded-lg border border-line px-4 py-2 text-sm font-semibold">Tout révoquer</button></form>}
        </div>
      </section>
    </main>
  );
}
