"use client";

import { Bot } from "lucide-react";
import { useState, useTransition } from "react";

import { saveWriter } from "@/app/admin/marketing/actions";
import { CLAUDE_WRITER_MODELS, WRITER_LABEL, type WriterProvider } from "@/lib/ai/writer-settings";

const field = "w-full rounded-lg border border-line bg-white px-2.5 py-1.5 text-base";

/** « Rédiger avec » : Claude or ChatGPT, and the model (Ben, 30/11). Saved at once, used by every text the Studio writes. */
export function WriterPicker({ initial, openaiKey, openaiEnvModel }: { initial: { provider: WriterProvider; claudeModel: string; openaiModel: string }; openaiKey: boolean; openaiEnvModel: string }) {
  const [provider, setProvider] = useState<WriterProvider>(initial.provider);
  const [claudeModel, setClaudeModel] = useState(initial.claudeModel);
  const [openaiModel, setOpenaiModel] = useState(initial.openaiModel);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  const save = () =>
    start(async () => {
      const r = await saveWriter({ provider, claudeModel, openaiModel });
      setNote(r.ok ? { ok: true, text: "Enregistré : les prochains textes seront écrits ainsi." } : { ok: false, text: r.error });
    });

  return (
    <div className="mb-4 rounded-lg border border-line bg-slate-50 p-3">
      <p className="flex items-center gap-1.5 text-xs font-extrabold tracking-[.06em] text-muted uppercase"><Bot className="size-3.5" aria-hidden />Rédiger avec</p>
      <fieldset className="mt-2 grid gap-2 sm:grid-cols-2">
        <legend className="sr-only">IA qui écrit les posts, les idées et les relances</legend>
        {(["claude", "openai"] as const).map((p) => (
          <label key={p} className={"flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold " + (provider === p ? "border-ink bg-white" : "border-line bg-white/60")}>
            <input type="radio" name="writer" value={p} checked={provider === p} onChange={() => setProvider(p)} />
            {WRITER_LABEL[p]}
          </label>
        ))}
      </fieldset>
      {provider === "claude" ? (
        <label className="mt-2 flex flex-col gap-1 text-sm"><span className="font-medium">Modèle Claude</span>
          <select value={claudeModel} onChange={(e) => setClaudeModel(e.target.value)} className={field}>{CLAUDE_WRITER_MODELS.map((m) => <option key={m} value={m}>{m}</option>)}</select></label>
      ) : (
        <div className="mt-2 grid gap-1 text-sm">
          <label className="flex flex-col gap-1"><span className="font-medium">Modèle ChatGPT</span>
            <input value={openaiModel} onChange={(e) => setOpenaiModel(e.target.value)} maxLength={64} placeholder={openaiEnvModel ? `Vide = ${openaiEnvModel} (variable OPENAI_MODEL)` : "Nom exact du modèle, tel que dans votre compte OpenAI"} className={field} autoCapitalize="none" spellCheck={false} /></label>
          {!openaiKey && <p className="rounded-lg bg-amber-50 px-2.5 py-1.5 text-amber-900">La clé OPENAI_API_KEY n’est pas encore ajoutée sur Vercel : tant qu’elle manque, la rédaction refusera de partir.</p>}
        </div>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="button" onClick={save} disabled={pending} className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 text-sm font-semibold">{pending ? "Enregistrement…" : "Enregistrer"}</button>
        <p className="text-xs text-muted">Vaut pour les posts, les fiches de sujet, les relances, les animations et les brouillons automatiques de la semaine. ChatGPT par défaut. La veille d’actualité reste sur Claude (recherche web).</p>
      </div>
      {note && <p className={"mt-2 rounded-lg px-2.5 py-1.5 text-sm " + (note.ok ? "bg-accent-soft text-accent-ink" : "bg-red-50 text-red-800")}>{note.text}</p>}
    </div>
  );
}
