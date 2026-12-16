import { ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { challengeView } from "@/lib/mcp/approve";
import { KIND_LABEL } from "@/lib/mcp/requests";

import { decideApprovalAction } from "../../actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Validation · Prise MCP", robots: { index: false, follow: false } };

const when = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" });

/**
 * A validation an agent presented (« Avec mon oui », docs/VALIDATION-CONVERSATION.md §3):
 * behind Ben's session (admin layout), each request as it is now, its text in full.
 * His yes runs only this set, in this version.
 */
export default async function ValidationPage({ params, searchParams }: { params: Promise<{ ref: string }>; searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  const { ref } = await params;
  if (!/^[A-Za-z0-9_-]{16,40}$/.test(ref)) notFound();
  const { ok, erreur } = await searchParams;
  const v = await challengeView(ref);
  if (!v) notFound();
  const blocked = v.items.some((i) => i.problem);

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-8">
      <Link href="/admin/mcp/demandes" className="text-sm text-muted">← Demandes</Link>
      <h1 className="mt-3 flex items-center gap-2 text-2xl font-bold"><ShieldCheck className="size-6 shrink-0 text-accent" aria-hidden />Validation demandée</h1>
      <p className="mt-1 text-sm text-muted">Présentée par {v.clientName} le {when.format(v.createdAt)} UTC · expire le {when.format(v.expiresAt)} UTC</p>
      {ok && <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">{ok}</p>}
      {erreur && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-900">{erreur}</p>}

      <ol className="mt-5 grid gap-3">
        {v.items.map((i) => (
          <li key={i.id} className="rounded-xl border border-line bg-white p-4 text-sm">
            <p className="font-semibold">N°{i.id} · {KIND_LABEL[i.kind] ?? i.kind} <span className="font-normal text-muted">· version {i.revisions}</span></p>
            <p className="mt-2 whitespace-pre-line">{i.summary}</p>
            {i.problem && v.status === "open" && <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-amber-900">{i.problem}</p>}
          </li>
        ))}
      </ol>

      {v.refusal ? (
        <p className="mt-5 rounded-lg bg-slate-100 px-3 py-2 text-sm">{v.refusal}</p>
      ) : blocked ? (
        <p className="mt-5 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">Une demande a changé depuis sa présentation : rien ne peut être validé ici. Refusez, ou validez chaque demande dans Demandes.</p>
      ) : (
        <div className="mt-5 grid gap-2">
          <p className="text-sm text-muted">Valider exécute {v.items.length > 1 ? "ces demandes, chacune seule, dans l’ordre (ce n’est pas un tout-ou-rien)" : "cette demande"}, dans le texte affiché ici.</p>
          <div className="flex flex-wrap gap-2">
            <form action={decideApprovalAction}>
              <input type="hidden" name="ref" value={v.ref} />
              <input type="hidden" name="digest" value={v.digest} />
              <input type="hidden" name="decision" value="approve" />
              <button className="rounded-lg bg-ink px-4 py-2.5 text-sm font-semibold text-white">Valider {v.items.length > 1 ? `les ${v.items.length} demandes` : "la demande"}</button>
            </form>
            <form action={decideApprovalAction}>
              <input type="hidden" name="ref" value={v.ref} />
              <input type="hidden" name="digest" value={v.digest} />
              <input type="hidden" name="decision" value="refuse" />
              <button className="rounded-lg border border-line px-4 py-2.5 text-sm font-semibold">Refuser</button>
            </form>
          </div>
        </div>
      )}
      {!v.refusal && blocked && (
        <form action={decideApprovalAction} className="mt-2">
          <input type="hidden" name="ref" value={v.ref} />
          <input type="hidden" name="digest" value={v.digest} />
          <input type="hidden" name="decision" value="refuse" />
          <button className="text-sm underline">Refuser</button>
        </form>
      )}

      {v.results && (
        <section className="mt-5 rounded-xl border border-line bg-white p-4 text-sm">
          <h2 className="font-semibold">Résultat</h2>
          <ul className="mt-2 grid gap-1">{v.results.map((r) => <li key={r.demande}>N°{r.demande} : {r.statut} — {r.message}</li>)}</ul>
        </section>
      )}
    </main>
  );
}
