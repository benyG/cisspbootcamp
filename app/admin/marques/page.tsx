import { Download, Palette } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { SubmitButton } from "@/components/admin/SubmitButton";
import { SeeAlso } from "@/components/admin/SeeAlso";
import { SwitchSetting } from "@/components/admin/Setting";
import { charterFile, factLines, networksOf } from "@/lib/brands/charter";
import { activeCharter, brandVersions, listBrands } from "@/lib/brands/server";
import { isBuiltinBrand } from "@/lib/brand-kit/builtin";
import { brandMediaOpen } from "@/lib/studio/brand-media";
import { brandSettings, resolveOrderSettings } from "@/lib/studio/order-settings";
import { brandMonthUsd, listOrders } from "@/lib/studio/orders-server";
import { NETWORK_LABEL } from "@/lib/social/networks";
import { brandConnections, networkConfigured } from "@/lib/social/server";

import { PublishingModes } from "./PublishingModes";
import { PublishingRegistry } from "./PublishingRegistry";
import { StudioOrders } from "./StudioOrders";
import { activateVersionAction, connectNetworkAction, disconnectNetworkAction, importCharterAction, refuseVersionAction, saveFactsAction, setBrandMediaAction } from "./actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Marques", robots: { index: false, follow: false } };

const STATUS: Record<string, string> = { pending: "En attente", approved: "Validée", refused: "Refusée" };
const day = (d: Date) => d.toISOString().slice(0, 10);

/**
 * The brands the studio produces for (mission 2, piste 0): each one's
 * charter, stored once and read by every production (MiniMax included),
 * downloaded, edited and imported again; the versions an agent or a
 * mission brought, waiting for Ben; and the facts a video of the brand may
 * show outside a mission.
 */
export default async function BrandsPage({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  const { ok, erreur } = await searchParams;
  const brands = await listBrands();
  const now = new Date();
  const details = await Promise.all(brands.map(async (b) => ({ versions: await brandVersions(b.brandId), charter: await activeCharter(b.brandId), orders: await listOrders(b.brandId).catch(() => []), monthUsd: await brandMonthUsd(b.brandId, now).catch(() => null), connections: await brandConnections(b.brandId).catch(() => []), media: await brandMediaOpen(b.brandId).catch(() => false) })));
  const budgets = await Promise.all(brands.map((b, i) => brandSettings(b.brandId, details[i]!.charter?.profile).catch(() => resolveOrderSettings(null, b.brandId, details[i]!.charter?.profile))));

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-5 py-8">
      <Link href="/admin" className="text-sm text-muted">← Administration</Link>
      <h1 className="mt-3 flex items-center gap-2 text-2xl font-bold"><Palette className="size-6 shrink-0 text-accent" aria-hidden />Marques</h1>
      <SeeAlso links={[{ href: "/admin/equipe", label: "Équipe IA" }]} className="mt-2" />
      <p className="mt-2 text-sm text-muted">La charte de chaque marque : couleurs, polices, logos, style des images et des vidéos, ton, interdits, et son profil studio (voix, budget, réseaux). Le studio la lit à chaque vidéo. Téléchargez-la, modifiez-la, importez-la de nouveau.</p>
      {ok && <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">{ok}</p>}
      {erreur && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-900">{erreur}</p>}

      <section className="mt-6 rounded-xl border border-line bg-white p-4">
        <h2 className="font-semibold">Ajouter une marque ou une nouvelle version</h2>
        <p className="mt-1 text-sm text-muted">Fichier de charte (studio-charter.v1) ou charte brand-kit.v1 seule. Votre import est mis en service aussitôt.</p>
        <form action={importCharterAction} className="mt-3 grid gap-3">
          <input type="file" name="file" accept="application/json,.json" className="text-sm" />
          <textarea name="charter" rows={3} placeholder="…ou collez la charte (JSON)" className="rounded-lg border border-line px-3 py-2 font-mono text-xs" />
          <input name="label" placeholder="Nom affiché (facultatif)" maxLength={80} className="rounded-lg border border-line px-3 py-2 text-sm" />
          <SubmitButton className="w-fit rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white">Importer</SubmitButton>
        </form>
      </section>

      <ul className="mt-6 grid gap-4">
        {brands.map((b, i) => {
          const { versions, charter, connections, media, orders, monthUsd } = details[i]!;
          const pending = versions.filter((v) => v.status === "pending");
          const budget = budgets[i]!;
          return (
            <li key={b.brandId} className="rounded-xl border border-line bg-white p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-lg font-semibold">{b.label} <span className="text-sm font-normal text-muted">{b.brandId}</span></h2>
                {b.active && (
                  <span className="flex flex-wrap gap-3">
                    <a href={`/admin/marques/${b.brandId}/brand-kit`} className="inline-flex items-center gap-1 text-sm font-semibold text-accent"><Download className="size-4" aria-hidden />Brand kit (brand-kit.v1)</a>
                    <a href={`/admin/marques/${b.brandId}/charte`} className="inline-flex items-center gap-1 text-sm font-semibold text-accent"><Download className="size-4" aria-hidden />Charte complète (studio-charter.v1)</a>
                  </span>
                )}
              </div>
              {b.active ? (
                <p className="mt-1 text-sm">
                  Version {b.active.version} du {b.active.updatedOn}, source {b.active.source === "code" ? "code (celle du dépôt, aucune charte importée)" : "import"}. Empreinte canonique (sha256 du brand kit téléchargé) : <code className="break-all font-mono text-xs">{b.active.sha256}</code>. {b.pending > 0 ? `${b.pending} version${b.pending > 1 ? "s" : ""} en attente. ` : "Aucune version en attente. "}Budget sans demander : {budget.short_usd} $ par vidéo courte, {budget.long_usd} $ par longue, {budget.month_usd} $ par mois. Réseaux : {networksOf(charter?.profile).join(", ")}.
                </p>
              ) : (
                <p className="mt-1 text-sm text-red-800">Aucune charte en service : validez une version ci-dessous.</p>
              )}

              {pending.length > 0 && (
                <div className="mt-3 rounded-lg bg-amber-50 p-3">
                  <p className="text-sm font-semibold">Version(s) en attente de vous</p>
                  <ul className="mt-2 grid gap-2">
                    {pending.map((v) => (
                      <li key={v.id} className="flex flex-wrap items-center gap-2 text-sm">
                        <span>Version {v.version} du {v.updatedOn ?? "?"}, apportée par {v.createdBy} · <span className="font-mono text-xs">{v.sha256.slice(0, 12)}</span> · <a href={`/admin/marques/${b.brandId}/brand-kit?version=${v.id}`} className="underline">brand kit</a> · <a href={`/admin/marques/${b.brandId}/charte?version=${v.id}`} className="underline">charte</a></span>
                        <form action={activateVersionAction}><input type="hidden" name="versionId" value={v.id} /><SubmitButton className="rounded-lg bg-ink px-3 py-1 text-xs font-semibold text-white">Mettre en service</SubmitButton></form>
                        <form action={refuseVersionAction}><input type="hidden" name="versionId" value={v.id} /><SubmitButton className="rounded-lg border border-line px-3 py-1 text-xs font-semibold">Refuser</SubmitButton></form>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {b.active && !isBuiltinBrand(b.brandId) && (
                <div className="mt-3 rounded-lg border border-line p-3">
                  <SwitchSetting action={setBrandMediaAction} fields={{ brand: b.brandId }} name="media" on={media} values={["on", "off"]} label="Voix et plans filmés (MiniMax)" detail={`Pour les vidéos du studio de cette marque, dans la limite de ${budget.short_usd} $ par vidéo et ${budget.month_usd} $ par mois. Les vidéos commandées par une mission EBOS n’en ont pas.`} />
                </div>
              )}

              {b.active && <StudioOrders brand={b.brandId} settings={budget} monthUsd={monthUsd} orders={orders} />}

              <div className="mt-3">
                <p className="text-sm font-semibold">Comptes connectés à ce site (secours)</p>
                <ul className="mt-1 grid gap-1 text-sm">
                  {networksOf(charter?.profile).map((n) => {
                    const c = connections.find((x) => x.network === n);
                    return (
                      <li key={n} className="flex flex-wrap items-center gap-2">
                        <span>{NETWORK_LABEL[n]} : {c ? c.account : "non connecté"}</span>
                        {c && !c.shared ? (
                          <form action={disconnectNetworkAction}><input type="hidden" name="brand" value={b.brandId} /><input type="hidden" name="network" value={n} /><SubmitButton className="rounded-lg border border-line px-3 py-1 text-xs font-semibold">Déconnecter</SubmitButton></form>
                        ) : !isBuiltinBrand(b.brandId) ? (
                          <span className="text-xs text-muted">(publie par EBOS : compte à relier dans sa console)</span>
                        ) : networkConfigured(n) ? (
                          <form action={connectNetworkAction}><input type="hidden" name="brand" value={b.brandId} /><input type="hidden" name="network" value={n} /><SubmitButton className="rounded-lg bg-ink px-3 py-1 text-xs font-semibold text-white">{c ? "Connecter un compte propre" : "Connecter"}</SubmitButton></form>
                        ) : (
                          <span className="text-xs text-muted">(application {NETWORK_LABEL[n]} à configurer)</span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>

              <details className="mt-3">
                <summary className="cursor-pointer text-sm font-semibold">Modifier la charte</summary>
                <form action={importCharterAction} className="mt-2 grid gap-2">
                  <textarea name="charter" rows={14} defaultValue={charter ? JSON.stringify(charterFile(charter.rawKit, charter.profile), null, 2) : ""} className="rounded-lg border border-line px-3 py-2 font-mono text-xs" />
                  <p className="text-xs text-muted">Changez au moins la version et la date de la charte : chaque version reste dans l’historique.</p>
                  <SubmitButton className="w-fit rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white">Enregistrer et mettre en service</SubmitButton>
                </form>
              </details>

              <details className="mt-3">
                <summary className="cursor-pointer text-sm font-semibold">Faits publiables ({b.facts.length})</summary>
                <form action={saveFactsAction} className="mt-2 grid gap-2">
                  <input type="hidden" name="brand" value={b.brandId} />
                  <textarea name="facts" rows={5} defaultValue={factLines(b.facts)} placeholder="Libellé | valeur | unité | AAAA-MM-JJ" className="rounded-lg border border-line px-3 py-2 font-mono text-xs" />
                  <p className="text-xs text-muted">Un fait par ligne. Une vidéo de la marque hors mission n’affiche aucun autre chiffre.</p>
                  <SubmitButton className="w-fit rounded-lg border border-line px-4 py-2 text-sm font-semibold">Enregistrer les faits</SubmitButton>
                </form>
              </details>

              {versions.length > 0 && (
                <details className="mt-3">
                  <summary className="cursor-pointer text-sm font-semibold">Historique ({versions.length})</summary>
                  <ul className="mt-2 grid gap-1 text-sm">
                    {versions.map((v) => (
                      <li key={v.id}>
                        {v.active ? "● " : ""}Version {v.version} · {STATUS[v.status] ?? v.status} · {v.createdBy} · {day(v.createdAt)} · <span className="font-mono text-xs">{v.sha256.slice(0, 12)}</span>
                        {!v.active && v.status !== "refused" && (
                          <form action={activateVersionAction} className="ml-2 inline"><input type="hidden" name="versionId" value={v.id} /><SubmitButton className="text-xs font-semibold text-accent">Remettre en service</SubmitButton></form>
                        )}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </li>
          );
        })}
      </ul>

      <PublishingModes />
      <PublishingRegistry />
    </main>
  );
}
