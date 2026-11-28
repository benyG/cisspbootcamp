"use client";

import { Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { createPostAnimation } from "@/app/admin/marketing/animations/actions";
import { MOTION_FORMATS, type MotionFormat } from "@/lib/marketing/motion/storyboard";

export type AnimationRow = { id: number; title: string; status: string; ready: boolean };

const STATUS: Record<string, string> = { draft: "Brouillon", rendering: "Rendu en cours", ready: "MP4 prêt", failed: "Échec du rendu" };

/**
 * Motion-design videos of a post (Ben, 28/11): Claude writes the storyboard
 * from the post, the editor opens. Text and product elements in motion, at
 * the brand's colours; MiniMax stays for realistic footage.
 */
export function AnimationPanel({ postId, defaultFormat, initial }: { postId: number; defaultFormat: MotionFormat; initial: AnimationRow[] }) {
  const router = useRouter();
  const [format, setFormat] = useState<MotionFormat>(defaultFormat);
  const [brief, setBrief] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, run] = useTransition();

  return (
    <details className="mt-2 w-full rounded-lg bg-slate-50 p-3 text-sm" open={initial.length > 0}>
      <summary className="flex cursor-pointer items-center gap-1.5 font-semibold"><Sparkles className="size-4" aria-hidden />Animation (motion design){initial.length ? ` · ${initial.length}` : ""}</summary>
      <p className="mt-1 text-xs text-muted">Des textes et des éléments du produit en mouvement, aux couleurs de la marque. Claude écrit le scénario à partir du post ; vous corrigez les textes, puis vous exportez le MP4.</p>
      <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_14rem]">
        <input value={brief} onChange={(e) => setBrief(e.target.value)} maxLength={1200} placeholder="Consigne facultative (ex. : montrer l'analyse de profil)" className="rounded-lg border border-line px-3 py-2 text-base" />
        <select value={format} onChange={(e) => setFormat(e.target.value as MotionFormat)} className="rounded-lg border border-line bg-white px-3 py-2 text-base" aria-label="Format">
          {(Object.keys(MOTION_FORMATS) as MotionFormat[]).map((f) => <option key={f} value={f}>{MOTION_FORMATS[f].label}</option>)}
        </select>
      </div>
      <button type="button" disabled={pending} onClick={() => run(async () => {
        setError(null);
        const r = await createPostAnimation({ postId, format, brief: brief || undefined });
        if (r.ok) router.push(`/admin/marketing/animations/${r.id}`);
        else setError(r.error);
      })} className="mt-2 inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 font-semibold text-white disabled:opacity-60">
        <Sparkles className="size-4" aria-hidden />{pending ? "Claude écrit le scénario…" : "Créer une animation"}
      </button>
      {error && <p className="mt-2 rounded bg-red-50 px-2 py-1 text-red-800">{error}</p>}
      {initial.length > 0 && (
        <ul className="mt-3 grid gap-1.5">
          {initial.map((a) => (
            <li key={a.id}><Link href={`/admin/marketing/animations/${a.id}`} className="underline">{a.title}</Link> <span className="text-xs text-muted">· {STATUS[a.status] ?? a.status}</span></li>
          ))}
        </ul>
      )}
    </details>
  );
}
