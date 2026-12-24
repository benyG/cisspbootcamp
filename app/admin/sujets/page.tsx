import { Lightbulb, Pin } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { SubmitButton } from "@/components/admin/SubmitButton";
import { SeeAlso } from "@/components/admin/SeeAlso";
import { listBrands } from "@/lib/brands/server";
import { listFeeds, listTopics } from "@/lib/topics/server";
import { ORIENTATIONS, ORIENTATION_LABEL, TOPIC_SOURCE_LABEL, TOPIC_STATUS_LABEL, type TopicStatus } from "@/lib/topics/topics";

import { addFeedAction, addTopicAction, collectAction, feedAction, updateTopicAction } from "./actions";

export const dynamic = "force-dynamic";
// « Collecter maintenant » reads the feeds and asks the model: up to a minute or two.
export const maxDuration = 300;
export const metadata: Metadata = { title: "Sujets", robots: { index: false, follow: false } };

const VIEWS: Array<{ key: "open" | TopicStatus; label: string }> = [
  { key: "open", label: "À traiter" },
  { key: "used", label: "Utilisés" },
  { key: "dropped", label: "Écartés" },
  { key: "archived", label: "Archivés" },
];

/**
 * The topic bank (mission 2, piste 1): per brand, every idea the Monday
 * collection or an agent found, best first. Nothing is asked of Ben: the
 * agents draw from it; he may pin, drop or add, and choose the feeds read.
 */
export default async function TopicsPage({ searchParams }: { searchParams: Promise<{ marque?: string; vue?: string; ok?: string; erreur?: string }> }) {
  const { marque, vue, ok, erreur } = await searchParams;
  const brands = (await listBrands()).filter((b) => b.active);
  const brand = brands.find((b) => b.brandId === marque)?.brandId ?? brands[0]?.brandId ?? "cissp";
  const view = VIEWS.find((v) => v.key === vue)?.key ?? "open";
  const [topics, feeds] = await Promise.all([listTopics({ brandId: brand, ...(view === "open" ? {} : { status: view }), take: 80 }), listFeeds(brand)]);
  const href = (b: string, v = view) => `/admin/sujets?marque=${b}${v === "open" ? "" : `&vue=${v}`}`;

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-5 py-8">
      <Link href="/admin" className="text-sm text-muted">← Administration</Link>
      <h1 className="mt-3 flex items-center gap-2 text-2xl font-bold"><Lightbulb className="size-6 shrink-0 text-accent" aria-hidden />Sujets</h1>
      <SeeAlso links={[{ href: "/admin/marques", label: "Marques" }, { href: "/admin/marketing/animations", label: "Studio vidéo" }, { href: "/admin/blog", label: "Blog" }]} className="mt-2" />
      <p className="mt-2 text-sm text-muted">Chaque lundi, la collecte lit les recherches Google, les tendances, les flux RSS et l’actualité de chaque marque, et garde les meilleurs sujets. Les agents y puisent. Vous pouvez épingler, écarter ou ajouter.</p>
      {ok && <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">{ok}</p>}
      {erreur && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-900">{erreur}</p>}

      <nav className="mt-5 flex flex-wrap gap-2" aria-label="Marques">
        {brands.map((b) => (
          <Link key={b.brandId} href={href(b.brandId)} className={`rounded-full border px-3 py-1 text-sm font-semibold ${b.brandId === brand ? "border-ink bg-ink text-white" : "border-line bg-white"}`}>{b.label}</Link>
        ))}
      </nav>
      <nav className="mt-3 flex flex-wrap gap-3 text-sm" aria-label="Statut">
        {VIEWS.map((v) => (
          <Link key={v.key} href={href(brand, v.key)} className={v.key === view ? "font-semibold underline" : "text-muted"}>{v.label}</Link>
        ))}
        <form action={collectAction} className="ml-auto"><input type="hidden" name="brand" value={brand} /><SubmitButton className="rounded-lg border border-line px-3 py-1 text-xs font-semibold">Collecter maintenant</SubmitButton></form>
      </nav>

      {topics.length === 0 ? (
        <p className="mt-6 text-sm text-muted">Aucun sujet ici pour le moment.</p>
      ) : (
        <ul className="mt-4 grid gap-3">
          {topics.map((t) => (
            <li key={t.id} className="rounded-xl border border-line bg-white p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-semibold">{t.pinned && <Pin className="mr-1 inline size-4 text-accent" aria-label="Épinglé" />}{t.title}</h2>
                <span className="text-sm text-muted">{t.score}/100 · {TOPIC_SOURCE_LABEL[t.source]} · {TOPIC_STATUS_LABEL[t.status]}</span>
              </div>
              <p className="mt-1 text-sm">{t.angle}</p>
              {t.sources.length > 0 && (
                <ul className="mt-2 grid gap-1 text-xs">
                  {t.sources.map((s) => (
                    <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer nofollow" className="text-accent underline">{s.title}</a>{s.published ? ` · ${s.published}` : ""}</li>
                  ))}
                </ul>
              )}
              {t.uses.length > 0 && <p className="mt-1 text-xs text-muted">Déjà fait : {t.uses.map((u) => `${u.kind} n°${u.id}`).join(", ")}</p>}
              <form action={updateTopicAction} className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                <input type="hidden" name="id" value={t.id} />
                <input type="hidden" name="brand" value={brand} />
                <label className="flex items-center gap-1">Produit :
                  <select key={String(t.orientation)} name="orientation" defaultValue={t.orientation} className="rounded border border-line px-1 py-0.5">
                    {ORIENTATIONS.map((o) => <option key={o} value={o}>{ORIENTATION_LABEL[o]}</option>)}
                  </select>
                </label>
                <SubmitButton name="status" value="kept" className="rounded-lg bg-ink px-3 py-1 font-semibold text-white">Retenir</SubmitButton>
                <SubmitButton name="status" value="dropped" className="rounded-lg border border-line px-3 py-1 font-semibold">Écarter</SubmitButton>
                <SubmitButton name="pinned" value={t.pinned ? "no" : "yes"} className="rounded-lg border border-line px-3 py-1 font-semibold">{t.pinned ? "Désépingler" : "Épingler"}</SubmitButton>
                <Link href={`/admin/marketing/animations?sujet=${t.id}&marque=${brand}`} className="rounded-lg border border-line px-3 py-1 font-semibold">Faire une vidéo</Link>
              </form>
            </li>
          ))}
        </ul>
      )}

      <details className="mt-6 rounded-xl border border-line bg-white p-4">
        <summary className="cursor-pointer font-semibold">Ajouter un sujet</summary>
        <form action={addTopicAction} className="mt-3 grid gap-2">
          <input type="hidden" name="brand" value={brand} />
          <input name="title" required minLength={8} maxLength={200} placeholder="Le sujet" className="rounded-lg border border-line px-3 py-2 text-sm" />
          <textarea name="angle" required rows={2} maxLength={1200} placeholder="Pourquoi il intéresse le public maintenant" className="rounded-lg border border-line px-3 py-2 text-sm" />
          <SubmitButton className="w-fit rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white">Ajouter</SubmitButton>
        </form>
      </details>

      <details className="mt-3 rounded-xl border border-line bg-white p-4">
        <summary className="cursor-pointer font-semibold">Flux RSS lus ({feeds.length})</summary>
        <ul className="mt-3 grid gap-2 text-sm">
          {feeds.map((f) => (
            <li key={f.id} className="flex flex-wrap items-center gap-2">
              <span className={f.active ? "" : "text-muted"}>{f.label}</span>
              <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${f.active ? "bg-emerald-50 text-emerald-900" : "bg-slate-100 text-slate-700"}`}>{f.active ? "Lu" : "En pause"}</span>
              <span className="truncate text-xs text-muted">{f.url}</span>
              {f.lastError && <span className="text-xs text-red-800">{f.lastError}</span>}
              <form action={feedAction} className="ml-auto flex gap-1">
                <input type="hidden" name="brand" value={brand} />
                <input type="hidden" name="feedId" value={f.id} />
                <SubmitButton name="op" value={f.active ? "off" : "on"} className="rounded border border-line px-2 py-0.5 text-xs">{f.active ? "Suspendre" : "Reprendre"}</SubmitButton>
                <SubmitButton name="op" value="remove" className="rounded border border-line px-2 py-0.5 text-xs">Retirer</SubmitButton>
              </form>
            </li>
          ))}
        </ul>
        <form action={addFeedAction} className="mt-3 grid gap-2 sm:grid-cols-[2fr_1fr_auto]">
          <input type="hidden" name="brand" value={brand} />
          <input name="url" required type="url" placeholder="https://… (flux RSS ou Atom)" className="rounded-lg border border-line px-3 py-2 text-sm" />
          <input name="label" placeholder="Nom" maxLength={120} className="rounded-lg border border-line px-3 py-2 text-sm" />
          <SubmitButton className="rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white">Ajouter</SubmitButton>
        </form>
      </details>
    </main>
  );
}
