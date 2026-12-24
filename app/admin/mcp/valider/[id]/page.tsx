import { ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { SubmitButton } from "@/components/admin/SubmitButton";
import { loadChallengeView } from "@/lib/mcp/approval-challenge";
import { KIND_LABEL } from "@/lib/mcp/requests";

import { confirmChallengeAction, revokeChallengeAction } from "../../actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Valider · Prise MCP", robots: { index: false, follow: false } };

const when = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
const STATE: Record<string, string> = {
  approved: "Validée : votre agent peut l’exécuter avec son reçu, dans les 10 minutes.",
  used: "Exécutée par votre agent.",
  revoked: "Refusée ou annulée : rien ne sera exécuté avec elle.",
  expired: "Expirée : rien n’a été fait. Votre agent peut la redemander.",
};

/**
 * Ben's yes at « Avec mon oui » (review of #198): the requests an agent asked
 * him to approve, read from the database, and his 6-digit code typed here,
 * in his admin session. The code never goes through the agent.
 */
export default async function ValidatePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  const [{ id }, { ok, erreur }] = await Promise.all([params, searchParams]);
  const view = await loadChallengeView(id);

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-8">
      <Link href="/admin/mcp/demandes" className="text-sm text-muted">← Demandes</Link>
      <h1 className="mt-3 flex items-center gap-2 text-2xl font-bold"><ShieldCheck className="size-6 shrink-0 text-accent" aria-hidden />Valider avec votre code</h1>
      {ok && <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">{ok}</p>}
      {erreur && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{erreur}</p>}
      {!view ? (
        <p className="mt-5 rounded-xl border border-line bg-white p-4 text-sm text-muted">Demande de validation inconnue.</p>
      ) : (
        <>
          <p className="mt-1 text-sm text-muted">
            Demandée par <b className="text-ink">{view.clientName}</b>. Voici exactement ce qui sera exécuté, tel qu’enregistré. Ne donnez jamais votre code dans une conversation : il se tape ici seulement.
          </p>
          <ul className="mt-4 grid gap-3">
            {view.requests.map((r) => {
              const [title, ...lines] = r.summary.split("\n");
              return (
                <li key={r.id} className={"rounded-xl border bg-white p-4 " + (r.changed ? "border-red-300" : "border-line border-l-4 border-l-amber-400")}>
                  <p className="text-xs font-semibold tracking-wide text-muted uppercase">N°{r.id} · {KIND_LABEL[r.kind] ?? title}</p>
                  <p className="mt-2 text-sm whitespace-pre-line break-words">{lines.join("\n") || title}</p>
                  {r.changed && <p className="mt-2 text-xs font-semibold text-red-800">{r.changed}</p>}
                </li>
              );
            })}
          </ul>
          {view.status !== "pending" ? (
            <p className="mt-5 rounded-lg bg-slate-50 px-3 py-2 text-sm">{STATE[view.status]}</p>
          ) : view.blocked.length ? (
            <div className="mt-5 grid gap-2">
              <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">Cette validation ne peut plus aboutir telle quelle : votre agent doit la redemander. Vous pouvez aussi décider chaque demande dans Demandes.</p>
              <form action={revokeChallengeAction}><input type="hidden" name="challenge" value={view.id} /><SubmitButton className="rounded-lg border border-line px-4 py-2 text-sm font-semibold">Annuler cette validation</SubmitButton></form>
            </div>
          ) : (
            <div className="mt-5 grid gap-3 rounded-xl border border-line bg-white p-4">
              <form action={confirmChallengeAction} className="flex flex-wrap items-end gap-2">
                <input type="hidden" name="challenge" value={view.id} />
                <label className="grid gap-1 text-sm">
                  <span className="font-semibold">Votre code à 6 chiffres</span>
                  <input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required className="w-36 rounded-lg border border-line px-3 py-2 text-base tracking-widest" />
                </label>
                <SubmitButton className="rounded-lg bg-ink px-4 py-2.5 text-sm font-semibold text-white">Valider {view.requests.length > 1 ? `les ${view.requests.length} demandes` : "la demande"}</SubmitButton>
              </form>
              <form action={revokeChallengeAction}><input type="hidden" name="challenge" value={view.id} /><SubmitButton className="text-sm text-red-700 underline">Refuser</SubmitButton></form>
              <p className="text-xs text-muted">Valable jusqu’à {when.format(view.expiresAt)} UTC. Les demandes sont vérifiées ensemble avant que votre code serve ; elles s’exécutent ensuite une par une{view.requests.length > 1 ? " : si l’une échoue, celles déjà faites restent faites" : ""}.</p>
            </div>
          )}
        </>
      )}
    </main>
  );
}
