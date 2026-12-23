"use client";

import { useState, useTransition } from "react";
import { editLibraryPost } from "@/app/admin/marketing/actions";
import { CopyButton } from "./Studio";

export function PostEditor({ postId, initial, editable }: { postId: number; initial: string; editable: boolean }) {
  const [text, setText] = useState(initial);
  const [baseline, setBaseline] = useState(initial);
  const [status, setStatus] = useState("");
  const [pending, start] = useTransition();
  return (
    <div className="mt-3 grid gap-3">
      <label className="grid gap-1 text-sm font-medium">Texte complet
        <textarea aria-label="Texte complet" readOnly={!editable} value={editable ? text : initial} onChange={(e) => { setText(e.target.value); setStatus(""); }} rows={Math.max(12, Math.min(25, text.split("\n").length + 4))} maxLength={editable ? 6000 : undefined} className="w-full resize-y rounded-lg border border-line p-3 text-base font-normal leading-relaxed" />
      </label>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <CopyButton value={editable ? text : initial} label="Copier le texte" />
        {editable && <button type="button" disabled={pending || text === baseline} onClick={() => start(async () => {
          const result = await editLibraryPost({ postId, text });
          setStatus(result.ok ? "Texte enregistré." : result.error);
          if (result.ok) setBaseline(text);
        })} className="rounded-lg bg-accent px-3 py-2 font-semibold text-white disabled:opacity-50">{pending ? "Enregistrement…" : "Enregistrer le texte"}</button>}
        {!editable && <span className="text-muted">Publication déjà effectuée</span>}
        {editable && text !== baseline && <span className="text-xs text-muted">Modifications non enregistrées</span>}
      </div>
      {status && <p role="status" className="text-sm">{status}</p>}
    </div>
  );
}
