"use client";

import { Bot } from "lucide-react";
import { useState, useTransition } from "react";

import { saveWriter } from "@/app/admin/marketing/actions";

const field = "w-full rounded-lg border border-line bg-white px-2.5 py-1.5 text-base";

/**
 * « Rédaction » (Ben, 08/12): the communications are always written with
 * ChatGPT; Ben picks the OpenAI model. Strategy (cycle, analyst, pilot)
 * stays with Claude. Saved at once.
 */
export function WriterPicker({ initial, openaiKey, openaiEnvModel }: { initial: { provider: string; claudeModel: string; openaiModel: string }; openaiKey: boolean; openaiEnvModel: string }) {
  const [openaiModel, setOpenaiModel] = useState(initial.openaiModel);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  const save = () =>
    start(async () => {
      const r = await saveWriter({ provider: "openai", claudeModel: initial.claudeModel, openaiModel });
      setNote(r.ok ? { ok: true, text: "Enregistré : les prochains textes seront écrits avec ce modèle." } : { ok: false, text: r.error });
    });

  return (
    <div className="mb-4 rounded-lg border border-line bg-slate-50 p-3">
      <p className="flex items-center gap-1.5 text-xs font-extrabold tracking-[.06em] text-muted uppercase"><Bot className="size-3.5" aria-hidden />Rédaction : ChatGPT</p>
      <label className="mt-2 flex flex-col gap-1 text-sm"><span className="font-medium">Modèle ChatGPT</span>
        <input value={openaiModel} onChange={(e) => setOpenaiModel(e.target.value)} maxLength={64} placeholder={openaiEnvModel ? `Vide = ${openaiEnvModel} (variable OPENAI_MODEL)` : "Nom exact du modèle, tel que dans votre compte OpenAI"} className={field} autoCapitalize="none" spellCheck={false} /></label>
      {!openaiKey && <p className="mt-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-sm text-amber-900">La clé OPENAI_API_KEY n’est pas encore ajoutée sur Vercel : tant qu’elle manque, la rédaction refusera de partir.</p>}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="button" onClick={save} disabled={pending} className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 text-sm font-semibold">{pending ? "Enregistrement…" : "Enregistrer"}</button>
        <p className="text-xs text-muted">Toutes les communications (posts, fiches de sujet, relances, brouillons de la semaine) s’écrivent avec ChatGPT. Les vidéos sont écrites et dessinées par Claude, comme l’analyse stratégique (cycle, analyste, pilote) et la veille.</p>
      </div>
      {note && <p className={"mt-2 rounded-lg px-2.5 py-1.5 text-sm " + (note.ok ? "bg-accent-soft text-accent-ink" : "bg-red-50 text-red-800")}>{note.text}</p>}
    </div>
  );
}
