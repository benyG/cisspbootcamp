"use client";

import { Clapperboard, Film, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { createPostAnimation, mountTreatment, produceFinalPostVideo, proposePostTreatments } from "@/app/admin/marketing/animations/actions";
import { isFilm } from "@/lib/marketing/motion/film";
import { type StoredTreatment, stagingWarnings, treatmentPlans } from "@/lib/marketing/motion/staging";
import { CUT_REASONS, TONES, totalSeconds } from "@/lib/marketing/motion/storyboard";
import { MOTION_FORMATS, type MotionFormat } from "@/lib/marketing/motion/storyboard";

export type AnimationRow = { id: number; title: string; status: string; ready: boolean; auto?: boolean };

const STATUS: Record<string, string> = { draft: "Brouillon", rendering: "Rendu en cours", ready: "MP4 prêt", failed: "Échec du rendu" };

/**
 * Motion-design videos of a post (Ben, 28/11): Claude writes the storyboard
 * from the post, the editor opens. Text and product elements in motion, at
 * the brand's colours; MiniMax stays for realistic footage.
 */
export function AnimationPanel({ postId, defaultFormat, initial, footageAvailable = false, finalAvailable = false, treatments: initialTreatments = [] }: { postId: number; defaultFormat: MotionFormat; initial: AnimationRow[]; footageAvailable?: boolean; finalAvailable?: boolean; treatments?: StoredTreatment[] }) {
  const router = useRouter();
  const [format, setFormat] = useState<MotionFormat>(defaultFormat);
  const [brief, setBrief] = useState("");
  const [footage, setFootage] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, run] = useTransition();
  const [treatments, setTreatments] = useState<StoredTreatment[]>(initialTreatments);
  const [count, setCount] = useState(3);

  return (
    <details className="mt-2 w-full rounded-lg bg-slate-50 p-3 text-sm" open={initial.length > 0}>
      <summary className="flex cursor-pointer items-center gap-1.5 font-semibold"><Sparkles className="size-4" aria-hidden />Animation (motion design){initial.length ? ` · ${initial.length}` : ""}</summary>
      {finalAvailable && (
        <div className="mt-2 rounded-lg border border-accent/30 bg-white p-3">
          <button type="button" disabled={pending} onClick={() => run(async () => {
            setError(null);
            const r = await produceFinalPostVideo({ postId, format, brief: brief || undefined });
            if (r.ok) router.push(`/admin/marketing/animations/${r.id}`);
            else setError(r.error);
          })} className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-accent px-4 py-3 font-semibold text-white disabled:opacity-60 sm:w-auto">
            <Film className="size-4" aria-hidden />{pending ? "Scénario en cours d’écriture…" : "Produire la vidéo finale"}
          </button>
          <p className="mt-1.5 text-xs text-muted">Un clic : le scénario, {footageAvailable ? "1 à 3 plans filmés MiniMax (facturés), " : ""}la voix off, la musique et le montage. Le MP4 arrive tout seul : 5 à 10 minutes page ouverte, 20 minutes au plus si vous la fermez. Rien n’est publié.</p>
        </div>
      )}
      <p className="mt-3 text-xs text-muted">Ou pas à pas : Claude écrit le scénario, vous corrigez les textes, puis vous exportez le MP4.</p>
      <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_14rem]">
        <input value={brief} onChange={(e) => setBrief(e.target.value)} maxLength={1200} placeholder="Consigne facultative (ex. : montrer l'analyse de profil)" className="rounded-lg border border-line px-3 py-2 text-base" />
        <select value={format} onChange={(e) => setFormat(e.target.value as MotionFormat)} className="rounded-lg border border-line bg-white px-3 py-2 text-base" aria-label="Format">
          {(Object.keys(MOTION_FORMATS) as MotionFormat[]).map((f) => <option key={f} value={f}>{MOTION_FORMATS[f].label}</option>)}
        </select>
      </div>
      {footageAvailable && (
        <fieldset className="mt-2 flex flex-col gap-1">
          <legend className="font-semibold">Moteur</legend>
          <label className="flex items-start gap-2"><input type="radio" name={`engine-${postId}`} checked={!footage} onChange={() => setFootage(false)} className="mt-1" />Animation : textes et éléments du produit sur le fond de la marque</label>
          <label className="flex items-start gap-2"><input type="radio" name={`engine-${postId}`} checked={footage} onChange={() => setFootage(true)} className="mt-1" />Les deux : un clip MiniMax derrière 1 à 3 scènes, les textes animés par-dessus. Claude choisit chaque plan d’après le sujet : une personne, un lieu, un détail ou un objet. Chaque plan de 6 s est facturé par MiniMax.</label>
        </fieldset>
      )}
      <button type="button" disabled={pending} onClick={() => run(async () => {
        setError(null);
        const r = await createPostAnimation({ postId, format, brief: brief || undefined, footage });
        if (r.ok) router.push(`/admin/marketing/animations/${r.id}`);
        else setError(r.error);
      })} className="mt-2 inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 font-semibold text-white disabled:opacity-60">
        <Sparkles className="size-4" aria-hidden />{pending ? (footage ? "Scénario et plans MiniMax…" : "Claude écrit le scénario…") : "Créer une animation"}
      </button>
      <div className="mt-4 border-t border-line pt-3">
        <p className="flex items-center gap-1.5 font-semibold"><Clapperboard className="size-4" aria-hidden />Mise en scène</p>
        <p className="mt-1 text-xs text-muted">Le Studio cherche d’abord une idée de mise en scène, puis la découpe plan par plan : ce qui se passe, ce qu’on découvre, ce qu’on entend, et pourquoi on coupe. Vous montez celle qui vous plaît : elle arrive dans l’éditeur telle quelle. La consigne ci-dessus sert aussi ici.</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <select value={count} onChange={(e) => setCount(Number(e.target.value))} className="rounded-lg border border-line bg-white px-3 py-2 text-base" aria-label="Nombre de mises en scène">
            {[1, 2, 3].map((n) => <option key={n} value={n}>{n} mise{n > 1 ? "s" : ""} en scène</option>)}
          </select>
          <button type="button" disabled={pending} onClick={() => run(async () => {
            setError(null);
            const r = await proposePostTreatments({ postId, count, brief: brief || undefined });
            if (r.ok) setTreatments(r.treatments);
            else setError(r.error);
          })} className="inline-flex items-center gap-2 rounded-lg border border-line bg-white px-4 py-2 font-semibold disabled:opacity-60">
            <Clapperboard className="size-4" aria-hidden />{pending ? "Mises en scène…" : treatments.length ? "Proposer d’autres mises en scène" : "Proposer des mises en scène"}
          </button>
        </div>
        {treatments.map((t, ti) => (
          <div key={ti} className="mt-3 rounded-lg border border-line bg-white p-3">
            <p className="font-semibold">{t.title} <span className="text-xs font-normal text-muted">· {t.storyboard.concept ? TONES[t.storyboard.concept.tone] : ""} · {t.storyboard.scenes.length} plans · {totalSeconds(t.storyboard)} s</span></p>
            {t.storyboard.concept && <p className="mt-0.5 text-sm">{t.storyboard.concept.treatment}</p>}
            {stagingWarnings(t.storyboard).length > 0 && <ul className="mt-1.5 rounded bg-amber-50 px-2 py-1 text-xs text-amber-900">{stagingWarnings(t.storyboard).map((w) => <li key={w}>{w}</li>)}</ul>}
            <ol className="mt-2 grid gap-1.5 text-xs">
              {treatmentPlans(t.storyboard).map((p) => (
                <li key={p.n} className="rounded bg-slate-50 px-2 py-1.5">
                  <b>{p.n}. {p.seconds} s · {p.source}</b>{p.action && <> — {p.action}</>}
                  {p.reveal && <span className="block">On découvre : {p.reveal}</span>}
                  <span className="block text-muted">On entend : {p.hears}{p.reads && <> · On lit : « {p.reads} »</>}</span>
                  {p.cut && <span className="block text-muted">Coupe : {CUT_REASONS[p.cut as keyof typeof CUT_REASONS].split(" :")[0]}</span>}
                </li>
              ))}
            </ol>
            {!isFilm(t.storyboard) ? <p className="mt-2 rounded bg-slate-50 px-2 py-1.5 text-xs text-muted">Écrit avec l’ancien modèle : il ne se monte plus. « Proposer d’autres mises en scène » en demande de nouvelles à Claude, qui dessine chaque plan.</p> : <button type="button" disabled={pending} onClick={() => run(async () => {
              setError(null);
              const r = await mountTreatment({ postId, index: ti, format });
              if (r.ok) router.push(`/admin/marketing/animations/${r.id}`);
              else setError(r.error);
            })} className="mt-2 inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 font-semibold text-white disabled:opacity-60">
              <Clapperboard className="size-4" aria-hidden />Monter ce découpage
            </button>}
          </div>
        ))}
      </div>
      {error && <p className="mt-2 rounded bg-red-50 px-2 py-1 text-red-800">{error}</p>}
      {initial.length > 0 && (
        <ul className="mt-3 grid gap-1.5">
          {initial.map((a) => (
            <li key={a.id}><Link href={`/admin/marketing/animations/${a.id}`} className="underline">{a.title}</Link> <span className="text-xs text-muted">· {a.auto ? "Production automatique en cours" : (STATUS[a.status] ?? a.status)}</span></li>
          ))}
        </ul>
      )}
    </details>
  );
}
