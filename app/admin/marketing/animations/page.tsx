import { Clapperboard } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { ChoiceSetting } from "@/components/admin/Setting";
import { SubmitButton } from "@/components/admin/SubmitButton";
import { SeeAlso } from "@/components/admin/SeeAlso";
import { listBrands } from "@/lib/brands/server";
import { listAnimations } from "@/lib/marketing/motion/server";
import { MOTION_FORMATS, MOTION_FORMAT_KEYS } from "@/lib/marketing/motion/storyboard";
import { ORIENTATIONS, ORIENTATION_LABEL } from "@/lib/topics/topics";

import { createFromRequestAction, planLongAction, produceAction, saveDrawingAction, saveRetentionAction } from "./actions";
import { DRAWING_LABEL, DRAWING_MODELS } from "@/lib/marketing/motion/drawing";
import { loadDrawing } from "@/lib/marketing/motion/drawing-server";
import { LONG_STATE_LABEL, minutes } from "@/lib/marketing/motion/long";
import { listLongVideos } from "@/lib/marketing/motion/long-server";
import { RETENTION_DAYS_MAX, RETENTION_DEFAULTS } from "@/lib/studio/media-retention";
import { loadRetention } from "@/lib/studio/media-retention-server";

export const dynamic = "force-dynamic";
// The research searches the web, then the script is written: a minute or two.
export const maxDuration = 300;
export const metadata: Metadata = { title: "Studio vidéo", robots: { index: false, follow: false } };

const STATUS: Record<string, string> = { draft: "Brouillon", rendering: "Rendu en cours", ready: "Prête", failed: "Échec" };

/**
 * The video studio (mission 2, piste 9): a video from a simple request
 * (a sentence, a link or a topic of the bank), researched then written,
 * and the latest videos of every brand.
 */
export default async function StudioPage({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string; sujet?: string; marque?: string }> }) {
  const { ok, erreur, sujet, marque } = await searchParams;
  const [brands, videos, longs, retention, drawing] = await Promise.all([listBrands(), listAnimations({ take: 30 }), listLongVideos(10), loadRetention().catch(() => RETENTION_DEFAULTS), loadDrawing()]);
  const usable = brands.filter((b) => b.active);

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-5 py-8">
      <Link href="/admin/marketing" className="text-sm text-muted">← Marketing</Link>
      <h1 className="mt-3 flex items-center gap-2 text-2xl font-bold"><Clapperboard className="size-6 shrink-0 text-accent" aria-hidden />Studio vidéo</h1>
      <SeeAlso links={[{ href: "/admin/sujets", label: "Banque de sujets" }]} className="mt-2" />
      {ok && <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">{ok}</p>}
      {erreur && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-900">{erreur}</p>}

      <section className="mt-6 rounded-xl border border-line bg-white p-4">
        <h2 className="font-semibold">Une vidéo à partir d’une demande</h2>
        <p className="mt-1 text-sm text-muted">Une phrase, un lien ou un sujet de la banque. Claude cherche des sources (faits, dates, chiffres, citations) et écrit le récit à partir de ces seules notes, pour quelqu’un qui ne connaît pas le produit. Un regard neuf le relit ; il est réécrit s’il n’est pas clair. Ensuite viennent la voix, le dessin de chaque plan et le montage. Rien n’est publié sans votre validation.</p>
        <form action={createFromRequestAction} className="mt-3 grid gap-2 sm:grid-cols-2">
          <textarea name="request" rows={2} maxLength={1200} placeholder="Le sujet, en une phrase" className="rounded-lg border border-line px-3 py-2 text-sm sm:col-span-2" />
          <input name="link" type="url" placeholder="…ou une page d’où partir (https://…)" className="rounded-lg border border-line px-3 py-2 text-sm" />
          <input name="topicId" type="number" min={1} defaultValue={sujet} placeholder="…ou le n° d’un sujet de la banque" className="rounded-lg border border-line px-3 py-2 text-sm" />
          <label className="text-sm">Marque
            <select key={String(marque ?? "")} name="brand" defaultValue={marque ?? ""} className="ml-2 rounded border border-line px-2 py-1">
              <option value="">Celle du sujet, sinon CISSP Bootcamp</option>
              {usable.map((b) => <option key={b.brandId} value={b.brandId}>{b.label}</option>)}
            </select>
          </label>
          <label className="text-sm">Produit
            <select name="orientation" defaultValue="light" className="ml-2 rounded border border-line px-2 py-1">
              {ORIENTATIONS.map((o) => <option key={o} value={o}>{ORIENTATION_LABEL[o]}</option>)}
            </select>
          </label>
          <label className="text-sm">Format
            <select name="format" defaultValue="vertical" className="ml-2 rounded border border-line px-2 py-1">
              {MOTION_FORMAT_KEYS.map((f) => <option key={f} value={f}>{MOTION_FORMATS[f].label}</option>)}
            </select>
          </label>
          <label className="text-sm">Durée <input name="seconds" type="number" min={15} max={40} defaultValue={30} className="ml-2 w-16 rounded border border-line px-2 py-1" /> s</label>
          <label className="text-sm">Cohorte (faits de l’offre, facultatif) <input name="cohortId" type="number" min={1} className="ml-2 w-20 rounded border border-line px-2 py-1" /></label>
          <label className="text-sm sm:col-span-2"><input type="checkbox" name="footage" value="yes" className="mr-1" />Plans filmés MiniMax, si le récit en a besoin (0,28 $ chacun). Chaque plan est commandé en dernier, après vérification d’une photo de la scène ; sinon le passage est dessiné.</label>
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <SubmitButton className="rounded-lg border border-line px-4 py-2 text-sm font-semibold">Chercher et écrire</SubmitButton>
            <SubmitButton formAction={produceAction} className="rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white">Tout produire jusqu’à la validation</SubmitButton>
          </div>
        </form>
      </section>

      <section className="mt-6 rounded-xl border border-line bg-white p-4">
        <h2 className="font-semibold">Une vidéo longue (5 à 15 min, YouTube 16:9)</h2>
        <p className="mt-1 text-sm text-muted">La recherche, puis le plan des chapitres et son devis : rien d’autre n’est lancé. Vous relisez le plan, puis les chapitres s’écrivent, puis le rendu se lance seulement quand vous acceptez le devis.</p>
        <form action={planLongAction} className="mt-3 grid gap-2 sm:grid-cols-2">
          <textarea name="request" rows={2} maxLength={1200} placeholder="Le sujet, en une phrase" className="rounded-lg border border-line px-3 py-2 text-sm sm:col-span-2" />
          <input name="link" type="url" placeholder="…ou une page d’où partir (https://…)" className="rounded-lg border border-line px-3 py-2 text-sm" />
          <input name="topicId" type="number" min={1} defaultValue={sujet} placeholder="…ou le n° d’un sujet" className="rounded-lg border border-line px-3 py-2 text-sm" />
          <label className="text-sm">Marque
            <select key={String(marque ?? "")} name="brand" defaultValue={marque ?? ""} className="ml-2 rounded border border-line px-2 py-1">
              <option value="">Celle du sujet, sinon CISSP Bootcamp</option>
              {usable.map((b) => <option key={b.brandId} value={b.brandId}>{b.label}</option>)}
            </select>
          </label>
          <label className="text-sm">Produit
            <select name="orientation" defaultValue="light" className="ml-2 rounded border border-line px-2 py-1">
              {ORIENTATIONS.map((o) => <option key={o} value={o}>{ORIENTATION_LABEL[o]}</option>)}
            </select>
          </label>
          <label className="text-sm">Durée <input name="minutes" type="number" min={5} max={15} defaultValue={8} className="ml-2 w-16 rounded border border-line px-2 py-1" /> min</label>
          <label className="text-sm">Plans filmés MiniMax <input name="clips" type="number" min={0} max={36} defaultValue={0} className="ml-2 w-16 rounded border border-line px-2 py-1" /></label>
          <SubmitButton className="w-fit rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white sm:col-span-2">Chercher et écrire le plan</SubmitButton>
        </form>
        {longs.length > 0 && (
          <ul className="mt-4 grid gap-1 text-sm">
            {longs.map((l) => <li key={l.id}><Link href={`/admin/marketing/longues/${l.id}`} className="underline">{l.title}</Link> · {minutes(l.plan.seconds)} · {LONG_STATE_LABEL[l.status]}</li>)}
          </ul>
        )}
      </section>

      <h2 className="mt-8 font-semibold">Dernières vidéos</h2>
      <ul className="mt-3 grid gap-2">
        {videos.map((v) => (
          <li key={v.id} className="flex flex-wrap items-baseline justify-between gap-2 rounded-lg border border-line bg-white px-3 py-2 text-sm">
            <Link href={`/admin/marketing/animations/${v.id}`} className="font-semibold underline">n° {v.id} · {v.title}</Link>
            <span className="text-muted">{MOTION_FORMATS[v.format].label} · {STATUS[v.status] ?? v.status}</span>
          </li>
        ))}
      </ul>

      <section id="dessins" className="mt-8 rounded-xl border border-line bg-white p-4">
        <h2 className="font-semibold">Qui dessine les plans</h2>
        <p className="mt-1 text-sm text-muted">Claude Opus écrit toujours le récit. Pour les dessins, Sonnet coûte la moitié d’Opus.</p>
        <div className="mt-3 flex flex-wrap gap-6">
          {([["short", "Vidéos courtes, en direct"], ["long", "Vidéos longues, en différé"]] as const).map(([key, label]) => (
            <div key={key} className="text-sm"><p className="mb-1">{label}</p><ChoiceSetting action={saveDrawingAction} name={key} value={drawing[key]} options={DRAWING_MODELS.map((m) => ({ value: m, label: DRAWING_LABEL[m] }))} label={label} /></div>
          ))}
        </div>
      </section>

      <section id="conservation" className="mt-8 rounded-xl border border-line bg-white p-4">
        <h2 className="font-semibold">Durée de conservation des fichiers</h2>
        <p className="mt-1 text-sm text-muted">Passé ce délai, le fichier est supprimé définitivement ; le scénario et les textes restent. Une image montrée par un article de blog est toujours gardée. La date prévue est affichée sur la page de chaque vidéo : téléchargez avant ce que vous voulez garder.</p>
        <form action={saveRetentionAction} className="mt-3 flex flex-wrap items-end gap-3 text-sm">
          <label>Utilisé nulle part<br /><input name="unusedDays" type="number" required min={1} max={RETENTION_DAYS_MAX} defaultValue={retention.unusedDays} className="w-20 rounded border border-line px-2 py-1" /> jours</label>
          <label>Après la publication sur les réseaux<br /><input name="postedDays" type="number" required min={1} max={RETENTION_DAYS_MAX} defaultValue={retention.postedDays} className="w-20 rounded border border-line px-2 py-1" /> jours</label>
          <SubmitButton className="rounded-lg border border-line px-4 py-2 font-semibold">Enregistrer</SubmitButton>
        </form>
      </section>
    </main>
  );
}
