"use client";

import { useActionState } from "react";

import type { EditorState } from "@/app/admin/blog/actions";
import { saveArticle } from "@/app/admin/blog/actions";

/**
 * The article form (Ben, 11/12/2026). One screen: where, what Google shows,
 * the text in Markdown, the image, when. A refused save keeps what was typed.
 */

const SITES = [["cissp", "CISSP Bootcamp"], ["ia", "Bâtisseur IA"]] as const;
const STATUSES = [["draft", "Brouillon"], ["review", "À relire"], ["scheduled", "Programmé"], ["published", "Publié"]] as const;

const input = "mt-1 w-full rounded-xl border border-line bg-white px-3 py-2";
const label = "block text-sm font-semibold";

export function BlogEditor({ id, initial }: { id?: number; initial: Record<string, string> }) {
  const [state, action, pending] = useActionState<EditorState, FormData>(saveArticle, { error: null, values: initial });
  const v = state.values;
  return (
    // key: after a refused save, the fields show what was sent, not the old defaults.
    <form action={action} key={JSON.stringify(v)} className="mt-6 grid gap-4">
      {id && <input type="hidden" name="id" value={id} />}
      {state.error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{state.error}</p>}

      <div className="grid gap-4 sm:grid-cols-2">
        <label className={label}>Blog
          <select name="site" defaultValue={v.site || "cissp"} className={input} disabled={Boolean(id)}>
            {SITES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          {id && <input type="hidden" name="site" value={v.site} />}
        </label>
        <label className={label}>État
          <select name="status" defaultValue={v.status || "draft"} className={input}>
            {STATUSES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </label>
      </div>

      <label className={label}>Titre (ce que Google affiche en gros)
        <input name="title" defaultValue={v.title} required maxLength={120} className={input} />
      </label>
      <label className={label}>Description (sous le titre dans Google, 160 caractères au plus)
        <textarea name="description" defaultValue={v.description} required maxLength={160} rows={2} className={input} />
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className={label}>Question à laquelle l’article répond
          <input name="question" defaultValue={v.question} maxLength={240} className={input} placeholder="Combien coûte l’examen CISSP ?" />
        </label>
        <label className={label}>Mot-clé principal
          <input name="keyword" defaultValue={v.keyword} maxLength={120} className={input} placeholder="prix examen CISSP" />
        </label>
      </div>

      <label className={label}>Texte (Markdown : ## pour un intertitre, - pour une liste, [texte](lien))
        <textarea name="body" defaultValue={v.body} rows={18} className={`${input} font-mono text-sm`} />
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className={label}>Image (adresse https)
          <input name="imageUrl" defaultValue={v.imageUrl} maxLength={500} className={input} placeholder="https://…" />
        </label>
        <label className={label}>Description de l’image
          <input name="imageAlt" defaultValue={v.imageAlt} maxLength={200} className={input} />
        </label>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className={label}>Jour de publication
          <input type="date" name="publishDay" defaultValue={v.publishDay} className={input} />
        </label>
        <label className={label}>Adresse (laisser vide : tirée du titre)
          <input name="slug" defaultValue={v.slug} maxLength={120} className={input} placeholder="combien-coute-l-examen-cissp" />
        </label>
      </div>

      <p className="text-sm text-muted">Programmé : l’article paraît le jour choisi, à 7 h UTC. Publié : en ligne tout de suite. Un article en ligne garde son adresse.</p>
      <button disabled={pending} className="justify-self-start rounded-xl bg-ink px-5 py-2.5 font-bold text-white disabled:opacity-60">{pending ? "Enregistrement…" : "Enregistrer"}</button>
    </form>
  );
}
