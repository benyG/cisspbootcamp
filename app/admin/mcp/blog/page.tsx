import { Newspaper } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { SubmitButton } from "@/components/admin/SubmitButton";
import { SITES, SITE_KEYS } from "@/lib/blog";
import { loadGrants } from "@/lib/blog-agent-server";
import { PILOT_CLIENT_ID, SEO_BLOGGER_CLIENT_ID, SCOPES, SCOPE_KEYS, scopesOf } from "@/lib/blog-permissions";
import { prisma } from "@/lib/db";
import { automationRuns } from "@/lib/guardrails";
import { loadGuardrails } from "@/lib/guardrails-server";

import { saveBlogGrantsAction } from "../actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Blog et SEO · Prise MCP", robots: { index: false, follow: false } };

const when = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
const ACTIONS: Record<string, string> = { blog_create: "a créé", blog_update: "a modifié", blog_publish: "a publié", blog_schedule: "a programmé", blog_unpublish: "a dépublié", blog_restore: "a restauré", blog_deleted: "a supprimé" };

/**
 * Blog et SEO (Ben, 11/12/2026): for each connected agent and the automatic
 * pilot, what it may do on each blog. A box ticked for « Publier » lets the
 * agent publish without asking; unticking takes effect at its next call.
 * Deleting an article is never offered here: it stays in Admin › Blog.
 */
export default async function BlogAgentsPage({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  const { ok, erreur } = await searchParams;
  const [grants, clients, guardrails, journal] = await Promise.all([
    loadGrants(),
    prisma.mcpClient.findMany({ where: { authorizedAt: { not: null } }, orderBy: { authorizedAt: "desc" }, select: { clientId: true, name: true, readOnly: true } }),
    loadGuardrails(),
    prisma.actionLog.findMany({ where: { type: { in: Object.keys(ACTIONS) } }, orderBy: { createdAt: "desc" }, take: 15, select: { id: true, type: true, payload: true, createdAt: true } }),
  ]);
  const agents = [...clients.map((c) => ({ id: c.clientId, name: c.name, note: c.readOnly ? "Autorisée en lecture seule : elle ne voit pas les outils d’écriture, quelles que soient ces cases. Reconnectez-la avec « Lecture et actions » pour qu’elle écrive." : null })), { id: PILOT_CLIENT_ID, name: "Pilote automatique", note: null }, { id: SEO_BLOGGER_CLIENT_ID, name: "SEO blogger (agent interne de l’Équipe IA)", note: "Travaille dans la plateforme quand vous l’activez (Équipe IA)." }];
  const running = automationRuns(guardrails, "blogAgents");

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-8">
      <Link href="/admin/mcp" className="text-sm text-muted">← Prise MCP</Link>
      <h1 className="mt-3 flex items-center gap-2 text-2xl font-bold"><Newspaper className="size-6 shrink-0 text-accent" aria-hidden />Blog et SEO</h1>
      <p className="mt-1 text-sm text-muted">Ce que chaque agent peut faire sur chaque blog. Avec « Publier », il met en ligne sans vous demander, après le contrôle qualité. La suppression d’un article reste dans Admin › Blog.</p>
      {ok && <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">{ok}</p>}
      {erreur && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-900">{erreur}</p>}
      {!running && <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">Publication par les agents arrêtée (Garde-fous) : ils ne font que des brouillons.</p>}

      <form action={saveBlogGrantsAction} className="mt-5 grid gap-4">
        {agents.map((a) => {
          const mine = scopesOf(grants, a.id);
          return (
            <fieldset key={a.id} className="rounded-xl border border-line bg-white p-4">
              <legend className="px-1 font-bold">{a.name}</legend>
              <input type="hidden" name="client" value={a.id} />
              {a.note && <p className="mb-2 text-xs text-amber-800">{a.note}</p>}
              {!grants.clients[a.id] && <p className="mb-2 text-xs text-muted">Réglage par défaut : lecture, brouillons, SEO et chiffres. Enregistrez pour le modifier.</p>}
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-muted">
                    <th className="py-1 font-medium">Permission</th>
                    {SITE_KEYS.map((s) => <th key={s} className="w-20 py-1 text-center font-medium">{s === "ia" ? "IA" : "CISSP"}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {SCOPE_KEYS.map((scope) => (
                    <tr key={scope} className="border-t border-dashed border-line">
                      <td className="py-1.5 pr-2">{SCOPES[scope]}</td>
                      {SITE_KEYS.map((site) => (
                        <td key={site} className="text-center">
                          <input type="checkbox" name={`g:${a.id}:${scope}:${site}`} defaultChecked={mine[scope].includes(site)} aria-label={`${SCOPES[scope]}, ${SITES[site]}, ${a.name}`} className="size-5" />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </fieldset>
          );
        })}

        <fieldset className="grid gap-3 rounded-xl border border-line bg-white p-4 text-sm sm:grid-cols-2">
          <legend className="px-1 font-bold">Rythme des publications d’agent (par blog)</legend>
          <label className="grid gap-1">Au plus, par jour<input type="number" name="maxPerDay" min={0} max={20} defaultValue={grants.maxPerDay} className="rounded-lg border border-line px-3 py-2" /></label>
          <label className="grid gap-1">Écart minimal (minutes)<input type="number" name="minGapMinutes" min={0} max={1440} defaultValue={grants.minGapMinutes} className="rounded-lg border border-line px-3 py-2" /></label>
        </fieldset>

        <SubmitButton className="rounded-lg bg-accent px-4 py-2.5 font-semibold text-white">Enregistrer</SubmitButton>
      </form>

      <section className="mt-6 rounded-xl border border-line bg-white p-4 text-sm">
        <h2 className="font-bold">Dernières actions sur les blogs</h2>
        {journal.length === 0 ? (
          <p className="mt-2 text-muted">Aucune pour l’instant.</p>
        ) : (
          <ul className="mt-2 grid gap-1">
            {journal.map((j) => {
              const p = (j.payload ?? {}) as { id?: number; site?: string; slug?: string; byName?: string; by?: string };
              return (
                <li key={j.id} className="flex justify-between gap-3 text-ink-2">
                  <span className="min-w-0">{p.byName ?? p.by ?? "?"} {ACTIONS[j.type]} {p.id ? <Link href={`/admin/blog/${p.id}`} className="underline">{p.slug ?? `n°${p.id}`}</Link> : p.slug}<span className="text-xs text-muted"> · {p.site}</span></span>
                  <span className="shrink-0 text-xs text-muted">{when.format(j.createdAt)}</span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}
