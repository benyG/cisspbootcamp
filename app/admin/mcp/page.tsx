import { Plug } from "lucide-react";
import { headers } from "next/headers";
import Link from "next/link";

import { CopyLink } from "@/components/admin/CopyLink";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { endpoints, requestBase } from "@/lib/mcp/oauth";
import { ALL_TOOLS, READ_TOOLS, REQUEST_TOOLS, WRITE_TOOLS } from "@/lib/mcp/catalog";

import { disconnectMcpClient, saveEmailSupervisorAction, saveProductionAgentAction, saveRequestSupervisorAction } from "./actions";
import { emailSupervisors } from "@/lib/mcp/email-supervision";
import { requestSupervisors } from "@/lib/mcp/request-supervisors";
import { loadAggregateClients } from "@/lib/mcp/aggregate-access";
import { loadMissionsClients } from "@/lib/mcp/missions-access";
import { loadProductionAgents } from "@/lib/production/permission";

export const dynamic = "force-dynamic";

const when = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
const fmt = (d: Date | null) => (d ? when.format(d) : "jamais");

/**
 * The MCP plug (Ben, 09/11; docs/MCP.md): the address to paste into Claude,
 * the applications connected, and the journal of their calls.
 */
export default async function McpPage({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const { ok } = await searchParams;
  const url = endpoints(requestBase(await headers(), env.NEXT_PUBLIC_APP_URL)).resource;
  const [clients, calls, pending, supervisors, aggregate, producers, requestSupers, missions] = await Promise.all([
    prisma.mcpClient.findMany({ where: { authorizedAt: { not: null } }, orderBy: { authorizedAt: "desc" } }),
    prisma.actionLog.findMany({ where: { type: "mcp_call" }, orderBy: { createdAt: "desc" }, take: 20, select: { id: true, payload: true, createdAt: true } }),
    prisma.mcpRequest.count({ where: { status: "pending", expiresAt: { gt: new Date() } } }),
    emailSupervisors(),
    loadAggregateClients().catch(() => [] as string[]),
    loadProductionAgents().catch(() => [] as string[]),
    requestSupervisors().catch(() => [] as string[]),
    loadMissionsClients().catch(() => [] as string[]),
  ]);
  const titles = new Map(ALL_TOOLS.map((t) => [t.name, t.title]));

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-8">
      <Link href="/admin" className="text-sm text-muted">← Administration</Link>
      <h1 className="mt-3 flex items-center gap-2 text-2xl font-bold"><Plug className="size-6 shrink-0 text-accent" aria-hidden />Prise MCP</h1>
      <p className="mt-1 text-sm text-muted">Pilotez l’application depuis Claude (ou un autre outil MCP) : « Où en est la cohorte de janvier ? », « Qui dois-je rappeler aujourd’hui ? ». « Ajoute une note sur ce prospect », « Crée un code promo de 10 % ». Pour encaisser, envoyer, publier tout de suite, changer un prix ou supprimer, Claude prépare une demande : rien ne se fait sans votre clic. Seule exception, les articles de blog : un agent publie seul si vous le lui accordez dans « Blog et SEO ».</p>
      <Link href="/admin/mcp/demandes" className={"mt-4 flex items-center justify-between rounded-xl border px-4 py-3 text-sm " + (pending ? "border-amber-300 bg-amber-50" : "border-line bg-white")}><b>Demandes de Claude à valider</b><span className="rounded-full bg-white px-2.5 py-0.5 font-semibold">{pending}</span></Link>
      <Link href="/admin/mcp/delegation" className="mt-2 flex items-center justify-between rounded-xl border border-line bg-white px-4 py-3 text-sm"><b>Délégation : ce que l’agent peut décider seul</b><span className="text-muted">Régler →</span></Link>
      <Link href="/admin/mcp/blog" className="mt-2 flex items-center justify-between rounded-xl border border-line bg-white px-4 py-3 text-sm"><b>Blog et SEO : qui peut écrire et publier</b><span className="text-muted">Régler →</span></Link>
      {ok && <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">{ok}</p>}

      <section className="mt-5 rounded-xl border border-line bg-white p-4 text-sm">
        <h2 className="font-bold">Brancher Claude</h2>
        <div className="mt-2"><CopyLink value={url} /></div>
        <ol className="mt-3 grid list-decimal gap-1 pl-5 text-ink-2">
          <li>Dans Claude : Paramètres › Connecteurs › <b>Ajouter un connecteur personnalisé</b>.</li>
          <li>Nom : « CISSP Bootcamp », adresse : celle ci-dessus. Laissez les options avancées vides.</li>
          <li>Cliquez « Se connecter » : la connexion Google de l’admin s’ouvre, puis « Autoriser ».</li>
          <li>Dans une conversation, activez le connecteur et posez votre question.</li>
        </ol>
        <p className="mt-2 text-xs text-muted">Claude Code : <code className="break-all">claude mcp add --transport http cisspbootcamp {url}</code></p>
      </section>

      <section className="mt-4 rounded-xl border border-line bg-white p-4 text-sm">
        <h2 className="font-bold">Applications connectées</h2>
        <p className="mt-2 text-xs text-muted">La supervision des courriels autorise la lecture et la correction des relances en attente des autres agents. Elle ne permet ni de changer le destinataire ni d’envoyer : votre validation reste obligatoire.</p>
        <p className="mt-1 text-xs text-muted">La supervision des demandes autorise un agent à modifier et à refuser les demandes en attente des autres agents, dès son prochain appel, sans reconnexion. Une demande qu’il modifie pour un autre agent attend votre clic « Valider » : ni votre code ni la délégation ne la valident.</p>
        <p className="mt-1 text-xs text-muted">La production pour une autre marque autorise à recevoir une mission EBOS et à lancer son rendu, après accord sur le coût. Jamais pour une application « Agrégats seulement ». Le livrable attend toujours votre validation.</p>
        {clients.length === 0 ? (
          <p className="mt-2 text-muted">Aucune pour l’instant.</p>
        ) : (
          <ul className="mt-2 grid gap-2">
            {clients.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-line pb-2">
                <span><b>{c.name}</b><span className="block text-xs text-muted">{missions.includes(c.clientId) ? "Missions EBOS seulement" : aggregate.includes(c.clientId) ? "Agrégats seulement (EBOS)" : c.readOnly ? "Lecture seule" : "Lecture et actions"} · autorisée le {fmt(c.authorizedAt)} · dernier usage : {fmt(c.lastUsedAt)}</span></span>
                {!c.readOnly && <form action={saveEmailSupervisorAction}><input type="hidden" name="clientId" value={c.clientId} /><input type="hidden" name="enabled" value={supervisors.includes(c.clientId) ? "no" : "yes"} /><button className="rounded-lg border border-line px-3 py-1.5 text-xs font-semibold">{supervisors.includes(c.clientId) ? "Retirer la supervision des courriels" : "Autoriser la supervision des courriels"}</button></form>}
                {!c.readOnly && !aggregate.includes(c.clientId) && <form action={saveRequestSupervisorAction}><input type="hidden" name="clientId" value={c.clientId} /><input type="hidden" name="enabled" value={requestSupers.includes(c.clientId) ? "no" : "yes"} /><button className="rounded-lg border border-line px-3 py-1.5 text-xs font-semibold">{requestSupers.includes(c.clientId) ? "Retirer la supervision des demandes" : "Autoriser la supervision des demandes"}</button></form>}
                {!c.readOnly && !aggregate.includes(c.clientId) && <form action={saveProductionAgentAction}><input type="hidden" name="clientId" value={c.clientId} /><input type="hidden" name="enabled" value={producers.includes(c.clientId) ? "no" : "yes"} /><button className="rounded-lg border border-line px-3 py-1.5 text-xs font-semibold">{producers.includes(c.clientId) ? "Retirer la production pour une autre marque" : "Autoriser la production pour une autre marque"}</button></form>}
                <form action={disconnectMcpClient}><input type="hidden" name="clientId" value={c.clientId} /><button className="rounded-lg border border-line px-3 py-1.5 text-xs font-semibold">Déconnecter</button></form>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-4 rounded-xl border border-line bg-white p-4 text-sm">
        <h2 className="font-bold">Ce que Claude peut faire ({ALL_TOOLS.length} outils)</h2>
        <div className="mt-2 grid gap-3 sm:grid-cols-3">
          <div>
            <p className="text-xs font-semibold tracking-wide text-muted uppercase">Lire ({READ_TOOLS.length})</p>
            <ul className="mt-1 grid gap-0.5 text-ink-2">{READ_TOOLS.map((t) => <li key={t.name}>{t.title}</li>)}</ul>
          </div>
          <div>
            <p className="text-xs font-semibold tracking-wide text-muted uppercase">Agir, de façon réversible ({WRITE_TOOLS.length})</p>
            <ul className="mt-1 grid gap-0.5 text-ink-2">{WRITE_TOOLS.map((t) => <li key={t.name}>{t.title}</li>)}</ul>
          </div>
          <div>
            <p className="text-xs font-semibold tracking-wide text-muted uppercase">Préparer, vous validez ({REQUEST_TOOLS.length})</p>
            <ul className="mt-1 grid gap-0.5 text-ink-2">{REQUEST_TOOLS.map((t) => <li key={t.name}>{t.title}</li>)}</ul>
          </div>
        </div>
        <p className="mt-2 text-xs text-muted">Une seule action écrit à un prospect : enregistrer « veut s’inscrire » ou « à relancer » après un appel envoie l’e-mail d’après-appel, comme le bouton de la file. Les actions sensibles attendent votre clic dans « Demandes de Claude à valider » et expirent au bout de 7 jours.</p>
      </section>

      <section className="mt-4 rounded-xl border border-line bg-white p-4 text-sm">
        <h2 className="font-bold">Derniers appels</h2>
        {calls.length === 0 ? (
          <p className="mt-2 text-muted">Aucun appel pour l’instant.</p>
        ) : (
          <ul className="mt-2 grid gap-1">
            {calls.map((c) => {
              const p = (c.payload ?? {}) as { tool?: string; ok?: boolean; client?: string };
              return (
                <li key={c.id} className="flex justify-between gap-3 text-ink-2">
                  <span>{titles.get(p.tool ?? "") ?? p.tool}{p.ok === false && <b className="ml-1 text-red-700">· échec</b>}<span className="text-xs text-muted"> · {p.client}</span></span>
                  <span className="shrink-0 text-xs text-muted">{fmt(c.createdAt)}</span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}
