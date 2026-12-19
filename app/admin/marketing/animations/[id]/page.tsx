import { Clapperboard } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { AnimationEditor } from "@/components/admin/marketing/AnimationEditor";
import { minimaxEnabled } from "@/lib/minimax";
import { CAMERA_MOVES } from "@/lib/marketing/motion/storyboard";
import { animationImages, animationKit, animationResearch, expireStaleRenders, getAnimation, headlessRenderEnabled } from "@/lib/marketing/motion/server";

import { addSceneImageAction, declareVideoAction, editPublicationAction, removeAnimation, updateResearchAction } from "../actions";
import { declarationOf } from "@/lib/production/declare";
import { PUBLICATION_STATE_LABEL, type Publication } from "@/lib/studio/publication";
import { publicationOf } from "@/lib/studio/publication-server";
import { noteLines } from "@/lib/research/research";
import { ORIENTATION_LABEL } from "@/lib/topics/topics";

export const dynamic = "force-dynamic";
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
  const [images, research, publication, declaration] = await Promise.all([animationImages(animation.id), animationResearch(animation.id), publicationOf({ animationId: animation.id }) as Promise<Publication | null>, animation.external ? declarationOf(animation.id) : null]);
  const missionVideo = animation.external && animation.brandVersionId === null;

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-8">
      <Link href="/admin/marketing" className="text-sm text-muted">← Marketing</Link>
      <h1 className="mt-3 flex items-center gap-2 text-2xl font-bold"><Clapperboard className="size-6 shrink-0 text-accent" aria-hidden />Animation n° {animation.id}</h1>
      <p className="mt-1 text-sm text-muted">
        {animation.external ? `Production pour ${kit.signature} (${missionVideo ? "mission, " : ""}jamais publiée ici)` : animation.kind === "ia" ? "Bâtisseur IA" : "CISSP Bootcamp"}
        {animation.postId ? ` · post n° ${animation.postId}` : ""}
        {animation.createdBy !== "admin" ? ` · commandée par ${animation.createdBy.replace(/^mcp:/, "l'agent ")}` : ""}
      </p>
      {ok && <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">{ok}</p>}
      {erreur && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-900">{erreur}</p>}
      {animation.external && animation.ready && (
        <section className="mt-6 rounded-xl border border-line bg-white p-4">
          <h2 className="font-semibold">La vidéo</h2>
          <video controls preload="metadata" src={`/admin/marketing/animations/${animation.id}/mp4`} className="mt-3 max-h-[70vh] w-full rounded-lg bg-black" />
          {declaration && (
            <form action={declareVideoAction} className="mt-3 flex flex-wrap items-center gap-3">
              <input type="hidden" name="id" value={animation.id} />
              <p className="min-w-0 flex-1 break-words text-sm text-muted">
                {declaration.declaredAt ? `Déclarée à EBOS le ${declaration.declaredAt.toISOString().slice(0, 10)}.` : "Pas encore déclarée à EBOS : la marque ne peut pas encore l’utiliser dans ses publications."}
                {declaration.outdated ? " Elle a été rendue de nouveau depuis : déclarez-la de nouveau." : ""}
                {declaration.alreadyOn.length ? ` Le studio l’a déjà envoyée sur ${declaration.alreadyOn.join(", ")} : la déclarer permettrait à la marque de la publier une seconde fois.` : ""}
                {declaration.error ? ` Dernier essai : ${declaration.error}` : ""}
              </p>
              <button className="rounded-lg border border-line px-4 py-2 text-sm font-semibold">{declaration.declaredAt ? "Déclarer de nouveau" : "Déclarer à EBOS"}</button>
            </form>
          )}
        </section>
      )}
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
              <button className="w-fit rounded-lg border border-line px-4 py-2 text-sm font-semibold">Enregistrer les textes</button>
            </form>
          )}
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
              <button className="rounded-lg border border-line px-4 py-2 text-sm font-semibold">Enregistrer les notes</button>
              <button name="rewrite" value="yes" className="rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white">Enregistrer et réécrire le scénario</button>
            </div>
          </form>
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
            <button className="w-fit rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white">Ajouter l’image</button>
          </form>
        </section>
      )}
      <form action={removeAnimation} className="mt-8"><input type="hidden" name="id" value={animation.id} /><button className="text-sm text-red-800 underline">Supprimer cette animation</button></form>
    </main>
  );
}
