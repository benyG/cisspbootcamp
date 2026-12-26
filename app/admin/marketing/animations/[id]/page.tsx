import { Clapperboard } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { SubmitButton } from "@/components/admin/SubmitButton";
import { AnimationEditor } from "@/components/admin/marketing/AnimationEditor";
import { prisma } from "@/lib/db";
import { minimaxEnabled } from "@/lib/minimax";
import { type DrawingBatch, waitingWords } from "@/lib/marketing/motion/drawing";
import { isFilm, openingLabel } from "@/lib/marketing/motion/film";
import { CAMERA_MOVES } from "@/lib/marketing/motion/storyboard";
import { animationImages, animationKit, animationResearch, expireStaleRenders, getAnimation, headlessRenderEnabled } from "@/lib/marketing/motion/server";

import { addSceneImageAction, correctFilmAction, declareSpgAction, editPublicationAction, produceFilmAction, removeAnimation, updateResearchAction } from "../actions";
import { PUBLICATION_STATE_LABEL, type Publication } from "@/lib/studio/publication";
import { expiryNotes } from "@/lib/studio/media-retention-server";
import { publicationOf } from "@/lib/studio/publication-server";
import { noteLines } from "@/lib/research/research";
import { ORIENTATION_LABEL } from "@/lib/topics/topics";

export const dynamic = "force-dynamic";
// Claude writes a story again, or draws a plan again, while the page waits.
export const maxDuration = 300;
export const metadata: Metadata = { title: "Animation · Marketing", robots: { index: false, follow: false } };

/** One motion-design video (Ben, 28/11): preview, words of each scene, MP4. */
const MOVE_LABEL: Record<(typeof CAMERA_MOVES)[number], string> = { push: "Avancée", pull: "Recul", pan_left: "Panoramique vers la gauche", pan_right: "Panoramique vers la droite", rise: "Montée" };

export default async function AnimationPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  const id = Number((await params).id);
  const { ok, erreur } = await searchParams;
  if (!Number.isInteger(id) || id <= 0) notFound();
  await expireStaleRenders();
  const animation = await getAnimation(id, { sync: true });
  if (!animation) notFound();
  const kit = await animationKit(animation);
  const [images, research, publication] = await Promise.all([animationImages(animation.id), animationResearch(animation.id), publicationOf({ animationId: animation.id }) as Promise<Publication | null>]);
  const files = animation.ready ? await prisma.marketingAnimation.findUnique({ where: { id: animation.id }, select: { blobPathname: true } }) : null;
  const expiry = files ? (await expiryNotes())(files.blobPathname) : null;
  const missionVideo = animation.external && animation.brandVersionId === null;
  const film = isFilm(animation.storyboard);
  const { review, opening } = animation.storyboard;
  const busy = animation.auto || animation.status === "rendering";
  const batch = busy && film ? ((await prisma.marketingAnimation.findUnique({ where: { id: animation.id }, select: { drawingBatch: true } }))?.drawingBatch as DrawingBatch | null) : null;

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-8">
      <Link href="/admin/marketing" className="text-sm text-muted">← Marketing</Link>
      <h1 className="mt-3 flex items-center gap-2 text-2xl font-bold"><Clapperboard className="size-6 shrink-0 text-accent" aria-hidden />Animation n° {animation.id}</h1>
      <p className="mt-1 text-sm text-muted">
        {animation.external ? `Production pour ${kit.signature} (${missionVideo ? "mission, " : ""}jamais publiée ici)` : animation.kind === "ia" ? "Bâtisseur IA" : "CISSP Bootcamp"}
        {animation.postId ? ` · post n° ${animation.postId}` : ""}
        {animation.createdBy !== "admin" ? ` · commandée par ${animation.createdBy.replace(/^mcp:/, "l'agent ")}` : ""}
      </p>
      {expiry && <p className="mt-1 text-sm">{expiry}</p>}
      {ok && <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">{ok}</p>}
      {erreur && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-900">{erreur}</p>}
      {publication && (
        <section className="mt-6 rounded-xl border border-line bg-white p-4">
          <h2 className="font-semibold">Publication · {PUBLICATION_STATE_LABEL[publication.state]}</h2>
          <p className="mt-1 text-sm text-muted">Réseaux : {publication.networks.join(", ")}{publication.requestId ? <> · <Link href="/admin/mcp/demandes" className="underline">valider dans Demandes (n° {publication.requestId})</Link></> : null}</p>
          {publication.checks && (publication.checks.fixed.length > 0 || publication.checks.notes.length > 0) && <p className="mt-1 text-xs text-muted">Contrôles : {[...publication.checks.fixed, ...publication.checks.notes].join(" ")}</p>}
          {publication.results && <ul className="mt-2 grid gap-1 text-sm">{publication.results.map((r) => <li key={r.network}>{r.network} : {r.ok ? (r.url ? <a href={r.url} target="_blank" rel="noopener noreferrer" className="underline">publiée</a> : "publiée") : r.error}</li>)}</ul>}
          {publication.final && publication.state === "awaiting" && (
            <form action={editPublicationAction} className="mt-3 grid gap-2">
              <input type="hidden" name="id" value={animation.id} />
              <input name="youtubeTitle" defaultValue={publication.final.youtubeTitle} maxLength={100} className="rounded-lg border border-line px-3 py-2 text-sm" />
              <textarea name="youtube" rows={4} defaultValue={publication.final.youtube} className="rounded-lg border border-line px-3 py-2 text-sm" />
              <textarea name="instagram" rows={3} defaultValue={publication.final.instagram} className="rounded-lg border border-line px-3 py-2 text-sm" />
              <textarea name="tiktok" rows={2} defaultValue={publication.final.tiktok} className="rounded-lg border border-line px-3 py-2 text-sm" />
              <SubmitButton className="w-fit rounded-lg border border-line px-4 py-2 text-sm font-semibold">Enregistrer les textes</SubmitButton>
            </form>
          )}
        </section>
      )}
      {animation.external && animation.status === "ready" && (
        <section className="mt-6 rounded-xl border border-line bg-white p-4">
          <h2 className="font-semibold">Remettre à {kit.signature} par la SPG</h2>
          <p className="mt-1 text-sm text-muted">La vidéo est déclarée à la passerelle de publication d’EBOS, par sa référence et son empreinte. C’est l’application de la marque qui la publie, avec l’autorisation de la direction. Rien n’est publié d’ici.</p>
          <form action={declareSpgAction} className="mt-3"><input type="hidden" name="id" value={animation.id} /><SubmitButton className="rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white">Déclarer à la SPG</SubmitButton></form>
        </section>
      )}
      {research && (
        <section className="mt-6 rounded-xl border border-line bg-white p-4">
          <h2 className="font-semibold">Recherche ({research.notes.length} notes sourcées)</h2>
          <p className="mt-1 text-sm">Demande : {research.request}{research.link ? <> · <a href={research.link} target="_blank" rel="noopener noreferrer nofollow" className="text-accent underline">page de départ</a></> : null} · Produit : {ORIENTATION_LABEL[research.orientation]} · {research.seconds} s</p>
          <form action={updateResearchAction} className="mt-3 grid gap-2">
            <input type="hidden" name="id" value={animation.id} />
            <textarea name="notes" rows={Math.min(16, research.notes.length + 2)} defaultValue={noteLines(research.notes)} className="rounded-lg border border-line px-3 py-2 font-mono text-xs" />
            <p className="text-xs text-muted">Une note par ligne : « Fait|Date|Chiffre|Citation | texte | adresse https | titre de la source ». Le scénario n’affirme rien d’autre que ces notes.</p>
            <div className="flex flex-wrap gap-2">
              <SubmitButton className="rounded-lg border border-line px-4 py-2 text-sm font-semibold">Enregistrer les notes</SubmitButton>
              <SubmitButton name="rewrite" value="yes" className="rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white">Enregistrer et réécrire le scénario</SubmitButton>
            </div>
          </form>
        </section>
      )}
      {film && !missionVideo && (
        <section className="mt-6 rounded-xl border border-line bg-white p-4">
          <h2 className="font-semibold">Le récit</h2>
          {review && (
            <div className={`mt-2 rounded-lg px-3 py-2 text-sm ${review.clear ? "bg-emerald-50 text-emerald-900" : "bg-amber-50 text-amber-900"}`}>
              <p className="font-semibold">{review.clear ? "Compris par quelqu’un qui découvre le produit" : "Pas encore clair pour quelqu’un qui découvre le produit"}</p>
              {review.understood && <p className="mt-1">Ce qu’il a compris : {review.understood}</p>}
              {review.remarks.length > 0 && <ul className="mt-1 list-disc pl-5">{review.remarks.map((r) => <li key={r}>{r}</li>)}</ul>}
              {!review.clear && <p className="mt-1">Rien n’est commandé ni dessiné pour l’instant. La production réécrit d’abord le récit.</p>}
            </div>
          )}
          {opening && (
            <div className={`mt-2 rounded-lg px-3 py-2 text-sm ${opening.stays === false ? "bg-amber-50 text-amber-900" : "bg-slate-50"}`}>
              <p className="font-semibold">Accroche : {openingLabel(opening.technique).toLowerCase()}{opening.stays === false ? ", à renforcer" : ""}</p>
              {opening.why && <p className="mt-1">Avis d’un regard neuf : {opening.why}</p>}
              {opening.others?.length ? <ul className="mt-1 list-disc pl-5">{opening.others.map((o) => <li key={o.technique}>Écrite aussi, non retenue ({openingLabel(o.technique).toLowerCase()}) : {o.line || o.screen}</li>)}</ul> : null}
            </div>
          )}
          {batch?.id && <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-sm">{waitingWords(batch)}, en différé à moitié prix : une heure le plus souvent, un jour au plus. La suite part toute seule.</p>}
          {animation.storyboard.figures?.length ? <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">Chiffres absents des sources, encore dans le récit : {animation.storyboard.figures.join(", ")}. « Produire la vidéo » fait réécrire ces phrases d’abord ; vous pouvez aussi les corriger plus bas.</p> : null}
          {animation.storyboard.notes?.length ? (
            <div className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-sm">
              <p className="font-semibold">Ce que le studio a accepté ou corrigé</p>
              <ul className="mt-1 list-disc pl-5">{animation.storyboard.notes.map((n, i) => <li key={i}>{n}</li>)}</ul>
            </div>
          ) : null}
          <ol className="mt-3 grid gap-1 text-sm">
            {animation.storyboard.scenes.map((s, i) => <li key={i}><span className="font-semibold">Plan {i + 1}</span> · {s.audio?.line || ("text" in s ? s.text : "")}{s.shot || s.clip ? " (plan filmé)" : ""}</li>)}
          </ol>
          {!busy && (
            <>
              {!animation.ready && <form action={produceFilmAction} className="mt-3"><input type="hidden" name="id" value={animation.id} /><SubmitButton className="rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white">Produire la vidéo</SubmitButton></form>}
              <form action={correctFilmAction} className="mt-4 grid gap-2">
                <input type="hidden" name="id" value={animation.id} />
                <label className="text-sm">Dites ce qui ne va pas, Claude le refait
                  <textarea name="wish" rows={2} required maxLength={1000} placeholder="Exemple : on ne comprend pas qui est attaqué" className="mt-1 w-full rounded-lg border border-line px-3 py-2 text-sm" />
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <select name="plan" defaultValue="0" className="rounded-lg border border-line px-2 py-2 text-sm">
                    <option value="0">Tout le récit</option>
                    {animation.storyboard.scenes.map((_, i) => <option key={i} value={i + 1}>Seulement le dessin du plan {i + 1}</option>)}
                  </select>
                  <SubmitButton className="rounded-lg border border-line px-4 py-2 text-sm font-semibold">Refaire</SubmitButton>
                </div>
              </form>
            </>
          )}
        </section>
      )}
      <AnimationEditor initial={animation} kit={kit} headless={headlessRenderEnabled()} footage={!missionVideo && (minimaxEnabled() || animation.clips.length > 0)} />
      {!missionVideo && (
        <section className="mt-8 rounded-xl border border-line bg-white p-4">
          <h2 className="font-semibold">Images des plans</h2>
          <p className="mt-1 text-sm text-muted">Une image fixe, animée par un mouvement de caméra : générée par MiniMax selon la charte de la marque (facturée), ou prise dans une banque libre (Openverse, Wikimedia Commons ; usage commercial seulement, crédit indiqué).</p>
          {images.length > 0 && (
            <ul className="mt-3 grid gap-1 text-sm">
              {images.map((img) => (
                <li key={img.id}>
                  n° {img.id} · {img.title} · {img.author ?? "auteur inconnu"} · {img.licenceUrl ? <a href={img.licenceUrl} target="_blank" rel="noopener noreferrer" className="underline">{img.licence}</a> : img.licence}
                  {img.sourceUrl && <> · <a href={img.sourceUrl} target="_blank" rel="noopener noreferrer nofollow" className="text-accent underline">source</a></>}
                </li>
              ))}
            </ul>
          )}
          <form action={addSceneImageAction} className="mt-3 grid gap-2 sm:grid-cols-2">
            <input type="hidden" name="id" value={animation.id} />
            <label className="text-sm">Plan n°<input name="plan" type="number" min={1} max={animation.storyboard.scenes.length} defaultValue={1} className="ml-2 w-16 rounded border border-line px-2 py-1" /></label>
            <select name="source" className="rounded-lg border border-line px-2 py-1 text-sm"><option value="free">Banque libre (gratuit)</option><option value="minimax">MiniMax (facturé)</option></select>
            <input name="text" required maxLength={600} placeholder="Recherche (banque) ou description en anglais (MiniMax)" className="rounded-lg border border-line px-3 py-2 text-sm sm:col-span-2" />
            <select name="move" className="rounded-lg border border-line px-2 py-1 text-sm"><option value="">Mouvement au choix du studio</option>{CAMERA_MOVES.map((m) => <option key={m} value={m}>{MOVE_LABEL[m]}</option>)}</select>
            <label className="text-sm"><input type="checkbox" name="veil" value="light" className="mr-1" />L’image porte le plan (voile léger)</label>
            <label className="text-sm sm:col-span-2"><input type="checkbox" name="cast" value="yes" className="mr-1" />C’est le personnage ou le lieu de la vidéo : première image de ses plans filmés</label>
            <SubmitButton className="w-fit rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white">Ajouter l’image</SubmitButton>
          </form>
        </section>
      )}
      <form action={removeAnimation} className="mt-8"><input type="hidden" name="id" value={animation.id} /><SubmitButton className="text-sm text-red-800 underline">Supprimer cette animation</SubmitButton></form>
    </main>
  );
}
