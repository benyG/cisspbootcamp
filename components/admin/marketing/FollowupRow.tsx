"use client";

import { Mail, MessageCircle, Send } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";

import { draftFollowupFor, markFollowupSent, sendFollowupEmail } from "@/app/admin/marketing/actions";

import { CopyButton } from "./Studio";
import { detailGrid, workspacePanel, workspaceAside } from "./workspace-layout";

type Lead = { id: number; firstName: string; lastName: string; heatScore: number; whatsapp: string | null; lastContactAt: string | null; testPercent: number | null; email: string; readiness: string | null };

/** One prospect of a segment: draft a personal message, then send it by hand. */
export function FollowupRow({ lead, cohortId, segment, segmentLabel, segmentHint }: { lead: Lead; cohortId: number; segment: string; segmentLabel: string; segmentHint: string }) {
  const [channel, setChannel] = useState<"whatsapp" | "email" | null>(null);
  const [text, setText] = useState("");
  const [subject, setSubject] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const draft = (c: "whatsapp" | "email") =>
    start(async () => {
      setChannel(c);
      setText("");
      setSubject("");
      setStatus(null);
      const result = await draftFollowupFor({ leadId: lead.id, cohortId, channel: c, segment });
      if (result.ok) {
        setText(result.text);
        setSubject(result.subject ?? "");
      } else setStatus(result.error);
    });

  const whatsappHref = lead.whatsapp ? `https://wa.me/${lead.whatsapp.replace(/[^\d]/g, "")}?text=${encodeURIComponent(text)}` : null;

  return (
    <div className={detailGrid}>
      <article className={workspacePanel}>
        <h3 className="text-lg font-bold">Message pour {lead.firstName} {lead.lastName}</h3>
        <p className="mt-1 text-sm text-muted">Choisissez un canal pour rédiger un message personnel, puis adaptez-le avant l’envoi.</p>
        <div className="mt-3 flex flex-wrap gap-2 text-sm">
          {lead.whatsapp && <button type="button" disabled={pending} aria-pressed={channel === "whatsapp"} onClick={() => draft("whatsapp")} className={ghost}><MessageCircle className="size-4" aria-hidden />WhatsApp</button>}
          <button type="button" disabled={pending} aria-pressed={channel === "email"} onClick={() => draft("email")} className={ghost}><Mail className="size-4" aria-hidden />E-mail</button>
        </div>
      {pending && <p className="mt-2 text-muted">Rédaction du message…</p>}
      {status && <p className="mt-2 rounded bg-slate-50 px-2 py-1">{status}</p>}
      {channel && text && !pending && (
        <div className="mt-3 grid gap-2">
          {channel === "email" && <input value={subject} onChange={(e) => setSubject(e.target.value)} className={input} aria-label="Objet" />}
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={12} aria-label="Message de relance" className={input + " w-full resize-y"} />
          <div className="flex flex-wrap gap-2">
            <CopyButton value={text} label="Copier" />
            {channel === "whatsapp" && whatsappHref && (
              <a href={whatsappHref} target="_blank" rel="noopener" onClick={() => start(async () => { await markFollowupSent({ leadId: lead.id }); setStatus("Marqué comme relancé."); })} className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 font-semibold text-white">
                <MessageCircle className="size-4" aria-hidden />Ouvrir dans WhatsApp
              </a>
            )}
            {channel === "email" && (
              <button type="button" onClick={() => start(async () => { const r = await sendFollowupEmail({ leadId: lead.id, subject, text }); setStatus(r.ok ? "E-mail envoyé." : r.error ?? "Échec."); if (r.ok) setChannel(null); })} className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 font-semibold text-white">
                <Send className="size-4" aria-hidden />Envoyer cet e-mail
              </button>
            )}
          </div>
        </div>
      )}
      </article>
      <aside className={workspaceAside}>
        <h3 className="font-bold">Fiche prospect</h3>
        <Link href={`/admin/leads/${lead.id}`} className="mt-2 block font-semibold text-accent-ink underline">{lead.firstName} {lead.lastName}</Link>
        <dl className="mt-3 grid gap-3 text-sm break-words">
          <div><dt className="text-xs text-muted">Segment</dt><dd className="font-semibold">{segmentLabel}</dd><dd className="text-muted">{segmentHint}</dd></div>
          <div><dt className="text-xs text-muted">E-mail</dt><dd>{lead.email}</dd></div>
          {lead.whatsapp && <div><dt className="text-xs text-muted">WhatsApp</dt><dd>{lead.whatsapp}</dd></div>}
          <div><dt className="text-xs text-muted">Score de chaleur</dt><dd>{lead.heatScore}</dd></div>
          {lead.testPercent !== null && <div><dt className="text-xs text-muted">Score au test</dt><dd>{lead.testPercent} %</dd></div>}
          <div><dt className="text-xs text-muted">Dernière relance</dt><dd>{lead.lastContactAt ? new Date(lead.lastContactAt).toLocaleDateString("fr-FR") : "Aucune"}</dd></div>
        </dl>
      </aside>
    </div>
  );
}

const ghost = "inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 font-semibold";
const input = "rounded-lg border border-line px-3 py-2 text-base";
