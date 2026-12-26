import { Film } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { SubmitButton } from "@/components/admin/SubmitButton";
import { prisma } from "@/lib/db";
import { LONG_STATE_LABEL, minutes } from "@/lib/marketing/motion/long";
import { advanceLongVideo, budgetShort, getLongVideo, requote } from "@/lib/marketing/motion/long-server";
import { PUBLICATION_STATE_LABEL } from "@/lib/studio/publication";
import { expiryNotes } from "@/lib/studio/media-retention-server";
import { publicationOf } from "@/lib/studio/publication-server";
import { ORIENTATION_LABEL } from "@/lib/topics/topics";

import { isBuiltinBrand } from "@/lib/brand-kit/builtin";

import { declareSpgAction, longStepAction } from "../../animations/actions";

export const dynamic = "force-dynamic";
// Writing every chapter takes a few minutes.
export const maxDuration = 300;
export const metadata: Metadata = { title: "Vidéo longue", robots: { index: false, follow: false } };

const CHAPTER_STATE: Record<string, string> = { draft: "écrit", rendering: "montage en cours", ready: "prêt", failed: "arrêté" };

/** A long video (piste 10): its plan, its estimate before anything costs, its chapters, its YouTube chapters. */
export default async function LongVideoPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const { ok, erreur } = await searchParams;
  await advanceLongVideo(id).catch(() => null);
  await requote(id).catch(() => false);
  const v = await getLongVideo(id);
  if (!v) notFound();
  const publication = await publicationOf({ longVideoId: id }).catch(() => null);
  const file = v.ready ? await prisma.longVideo.findUnique({ where: { id }, select: { blobPathname: true } }) : null;
  const canRender = (v.status === "written" || v.status === "failed") && v.chapters.length > 0;
  const missing = v.plan.chapters.length - v.chapters.length;
  const short = canRender ? await budgetShort(v.estimate) : null;
  const expiry = file ? (await expiryNotes())(file.blobPathname) : null;

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-5 py-8">
      <Link href="/admin/marketing/animations" className="text-sm text-muted">← Studio vidéo</Link>
      <h1 className="mt-3 flex items-center gap-2 text-2xl font-bold"><Film className="size-6 shrink-0 text-accent" aria-hidden />{v.title}</h1>
      <p className="mt-1 text-sm text-muted">{v.brandId} · {minutes(v.plan.seconds)} · produit : {ORIENTATION_LABEL[v.plan.orientation]} · {LONG_STATE_LABEL[v.status]}{v.error ? ` : ${v.error}` : ""}</p>
      {expiry && <p className="mt-1 text-sm">{expiry}</p>}
      {ok && <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">{ok}</p>}
      {erreur && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-900">{erreur}</p>}
      {!isBuiltinBrand(v.brandId) && v.status === "ready" && (
        <section className="mt-6 rounded-xl border border-line bg-white p-4">
          <h2 className="font-semibold">Remettre à {v.brandId} par la SPG</h2>
          <p className="mt-1 text-sm text-muted">La vidéo est déclarée à la passerelle de publication d’EBOS, par sa référence et son empreinte. C’est l’application de la marque qui la publie, avec l’autorisation de la direction. Rien n’est publié d’ici.</p>
          <form action={declareSpgAction} className="mt-3"><input type="hidden" name="id" value={v.id} /><input type="hidden" name="kind" value="long" /><SubmitButton className="rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white">Déclarer à la SPG</SubmitButton></form>
        </section>
      )}

      <section className="mt-5 rounded-xl border border-line bg-white p-4">
        <h2 className="font-semibold">Devis, avant toute dépense</h2>
        <ul className="mt-2 grid gap-1 text-sm">
          {v.estimate.parts.map((p) => <li key={p.what}>{p.what} : {p.usd === null ? "non mesuré" : `${p.usd} USD`}</li>)}
        </ul>
        <p className="mt-2 text-sm font-semibold">Total connu : {v.estimate.knownUsd} USD{v.estimate.complete ? "" : " (plus des parts non mesurées)"}</p>
        <p className="mt-1 text-xs text-muted">Les dessins font l’essentiel du prix. Qui dessine se choisit dans le <Link href="/admin/marketing/animations#dessins" className="underline">Studio vidéo</Link> ; ce devis suit tant que la production n’est pas lancée.</p>
      </section>

      <section className="mt-5 rounded-xl border border-line bg-white p-4">
        <h2 className="font-semibold">Plan des chapitres ({v.plan.chapters.length})</h2>
        {v.plan.figures?.length ? <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">Chiffres du plan absents des sources : {v.plan.figures.join(", ")}. Les chapitres ne les diront pas ; corrigez-les dans les titres, qui s’affichent sur YouTube.</p> : null}
        {v.writing && <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-sm">Claude écrit les chapitres. Chacun est gardé dès qu’il est écrit : revenez dans quelques minutes.</p>}
        {v.status === "planned" && !v.chapters.length ? (
          <form action={longStepAction} className="mt-2 grid gap-2">
            <input type="hidden" name="id" value={v.id} />
            <input type="hidden" name="step" value="plan" />
            <textarea name="chapters" rows={Math.min(14, v.plan.chapters.length + 2)} defaultValue={v.plan.chapters.map((c) => `${c.title} | ${c.seconds} | ${c.summary}`).join("\n")} className="rounded-lg border border-line px-3 py-2 font-mono text-xs" />
            <p className="text-xs text-muted">Un chapitre par ligne : « titre | secondes | ce qu’il raconte ». Les durées sont remises à l’échelle de la durée totale.</p>
            <SubmitButton className="w-fit rounded-lg border border-line px-4 py-2 text-sm font-semibold">Enregistrer le plan</SubmitButton>
          </form>
        ) : (
          <ol className="mt-2 grid gap-1 text-sm">
            {v.chapters.map((c) => <li key={c.animationId}><Link href={`/admin/marketing/animations/${c.animationId}`} className="underline">{c.index + 1}. {v.plan.chapters[c.index]?.title ?? c.title}</Link> · {minutes(c.seconds)} · {CHAPTER_STATE[c.status] ?? c.status} · {c.drawn} plan{c.drawn > 1 ? "s" : ""} dessiné{c.drawn > 1 ? "s" : ""} sur {c.plans}{c.awaited ? ` · ${c.awaited}` : ""}{c.notes ? ` · ${c.notes} écart${c.notes > 1 ? "s" : ""} accepté${c.notes > 1 ? "s" : ""} ou corrigé${c.notes > 1 ? "s" : ""}` : ""}{c.figures.length ? ` · chiffres sans source à retirer : ${c.figures.join(", ")}` : ""}{c.error ? ` · ${c.error}` : ""}</li>)}
          </ol>
        )}
        {v.chapters.some((c) => c.awaited) && <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-sm">Les dessins sont demandés à Claude en différé, à moitié prix : une heure le plus souvent, un jour au plus. Chaque chapitre continue seul dès que les siens arrivent ; vous pouvez fermer la page.</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          {(v.status === "planned" || v.status === "writing") && !v.writing && (
            <form action={longStepAction}><input type="hidden" name="id" value={v.id} /><input type="hidden" name="step" value="write" /><SubmitButton className="rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white">{v.chapters.length ? `Écrire ${missing > 1 ? `les ${missing} chapitres qui manquent` : "le chapitre qui manque"}` : "Écrire les chapitres"}</SubmitButton></form>
          )}
          {canRender && (
            <form action={longStepAction}><input type="hidden" name="id" value={v.id} /><input type="hidden" name="step" value="render" /><SubmitButton className="rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white">Accepter le devis ({v.estimate.knownUsd} USD connus) et {v.accepted ? "reprendre la production" : "lancer la production"}</SubmitButton></form>
          )}
        </div>
        {short && <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">{short}</p>}
      </section>

      {v.youtubeChapters && (
        <section className="mt-5 rounded-xl border border-line bg-white p-4">
          <h2 className="font-semibold">Chapitres YouTube (à coller dans la description)</h2>
          <textarea readOnly rows={v.chapters.length + 1} defaultValue={v.youtubeChapters} className="mt-2 w-full rounded-lg border border-line px-3 py-2 font-mono text-xs" />
          {v.ready && <a href={`/admin/marketing/longues/${v.id}/mp4`} className="mt-2 inline-block font-semibold text-accent underline">Voir le MP4</a>}
        </section>
      )}

      {publication && (
        <section className="mt-5 rounded-xl border border-line bg-white p-4">
          <h2 className="font-semibold">Publication · {PUBLICATION_STATE_LABEL[publication.state]}</h2>
          <p className="mt-1 text-sm text-muted">Réseaux : {publication.networks.join(", ")}{publication.requestId ? <> · <Link href="/admin/mcp/demandes" className="underline">valider dans Demandes (n° {publication.requestId})</Link></> : null}</p>
          {publication.results && <ul className="mt-2 grid gap-1 text-sm">{publication.results.map((r) => <li key={r.network}>{r.network} : {r.ok ? (r.url ? <a href={r.url} target="_blank" rel="noopener noreferrer" className="underline">publiée</a> : "publiée") : r.error}</li>)}</ul>}
        </section>
      )}
    </main>
  );
}
