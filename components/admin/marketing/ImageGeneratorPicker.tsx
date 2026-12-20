"use client";

import { ImageIcon } from "lucide-react";
import { useState, useTransition } from "react";

import { saveImageGeneratorChoice } from "@/app/admin/marketing/actions";
import { DEFAULT_OPENAI_IMAGE_MODEL, IMAGE_PROVIDERS, IMAGE_PROVIDER_LABEL, type ImageProvider } from "@/lib/media/image-generator-settings";

const field = "w-full rounded-lg border border-line bg-white px-2.5 py-1.5 text-base";

/**
 * « Images » (Ben, 19/12/2026): which generator draws the photographs of the
 * post visuals and the blog covers. MiniMax by default; with OpenAI, Ben
 * types the model his key may use (empty: gpt-image-2.5-flare). If OpenAI
 * fails, the reason is shown and MiniMax takes over when it is configured.
 */
export function ImageGeneratorPicker({ initial, minimaxKey, openaiKey }: { initial: { provider: ImageProvider; openaiModel: string }; minimaxKey: boolean; openaiKey: boolean }) {
  const [provider, setProvider] = useState<ImageProvider>(initial.provider);
  const [openaiModel, setOpenaiModel] = useState(initial.openaiModel);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  const save = () =>
    start(async () => {
      const r = await saveImageGeneratorChoice({ provider, openaiModel });
      setNote(r.ok ? { ok: true, text: provider === "openai" ? `Enregistré : les prochaines images seront faites par OpenAI (${openaiModel.trim() || DEFAULT_OPENAI_IMAGE_MODEL}).` : "Enregistré : les prochaines images seront faites par MiniMax." } : { ok: false, text: r.error });
    });

  return (
    <div className="mb-4 rounded-lg border border-line bg-slate-50 p-3">
      <p className="flex items-center gap-1.5 text-xs font-extrabold tracking-[.06em] text-muted uppercase"><ImageIcon className="size-3.5" aria-hidden />Images : {IMAGE_PROVIDER_LABEL[initial.provider]}</p>
      <label className="mt-2 flex flex-col gap-1 text-sm"><span className="font-medium">Générateur d’images</span>
        <select value={provider} onChange={(e) => setProvider(e.target.value as ImageProvider)} className={field}>
          {IMAGE_PROVIDERS.map((p) => <option key={p} value={p}>{IMAGE_PROVIDER_LABEL[p]}</option>)}
        </select></label>
      {provider === "openai" && (
        <label className="mt-2 flex flex-col gap-1 text-sm"><span className="font-medium">Modèle d’images OpenAI</span>
          <input value={openaiModel} onChange={(e) => setOpenaiModel(e.target.value)} maxLength={64} placeholder={`Vide = ${DEFAULT_OPENAI_IMAGE_MODEL}`} className={field} autoCapitalize="none" spellCheck={false} /></label>
      )}
      {provider === "openai" && !openaiKey && <p className="mt-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-sm text-amber-900">La clé OPENAI_API_KEY n’est pas encore ajoutée sur Vercel : tant qu’elle manque, OpenAI ne pourra pas faire d’image{minimaxKey ? " et MiniMax prendra le relais" : ""}.</p>}
      {provider === "minimax" && !minimaxKey && <p className="mt-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-sm text-amber-900">La clé MINIMAX_API_KEY n’est pas ajoutée sur Vercel : MiniMax ne pourra pas faire d’image.</p>}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="button" onClick={save} disabled={pending} className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 text-sm font-semibold">{pending ? "Enregistrement…" : "Enregistrer"}</button>
        <p className="text-xs text-muted">Pour les visuels des posts et les images du blog. Chaque image est facturée par le générateur choisi. Si OpenAI échoue, la raison s’affiche et MiniMax fait l’image à sa place.</p>
      </div>
      {note && <p className={"mt-2 rounded-lg px-2.5 py-1.5 text-sm " + (note.ok ? "bg-accent-soft text-accent-ink" : "bg-red-50 text-red-800")}>{note.text}</p>}
    </div>
  );
}
