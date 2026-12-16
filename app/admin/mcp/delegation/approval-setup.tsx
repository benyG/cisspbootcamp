"use client";

import { useActionState } from "react";

import { type EnrollmentState, confirmApprovalAction, startApprovalAction } from "../actions";

/**
 * « Activer » / « Réinitialiser »: the secret comes back once, to this
 * screen only, then a first code from the phone confirms it.
 */
export function ApprovalSetup({ active }: { active: boolean }) {
  const [state, start, pending] = useActionState<EnrollmentState>(startApprovalAction, null);
  if (state && "secret" in state) {
    return (
      <div className="mt-3 grid gap-3">
        <p>1. Dans votre application d’authentification (Google Authenticator, Microsoft Authenticator…), ajoutez un compte en scannant ce code :</p>
        <div className="w-48 max-w-full rounded-lg border border-line bg-white p-2" dangerouslySetInnerHTML={{ __html: state.qr }} />
        <p className="text-xs text-muted">Ou tapez cette clé à la main : <code className="break-all rounded bg-slate-100 px-1 font-mono text-sm text-ink">{state.secret.replace(/(.{4})/g, "$1 ").trim()}</code></p>
        <p className="text-xs text-amber-900">Elle ne sera plus jamais affichée. Ne la donnez à personne, ni à un agent.{active ? " Votre code actuel reste valable jusqu’à la confirmation." : ""}</p>
        <form action={confirmApprovalAction} className="flex flex-wrap items-end gap-2">
          <label className="grid gap-1">
            <span>2. Tapez le code à 6 chiffres affiché</span>
            <input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required className="w-36 rounded-lg border border-line px-3 py-2 text-base tracking-widest" />
          </label>
          <button className="rounded-lg bg-ink px-4 py-2.5 text-sm font-semibold text-white">Confirmer</button>
        </form>
      </div>
    );
  }
  return (
    <form action={start} className="mt-3">
      {state && "error" in state && <p className="mb-2 rounded-lg bg-red-50 px-3 py-2 text-red-900">{state.error}</p>}
      <button disabled={pending} className="rounded-lg bg-ink px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{active ? "Réinitialiser le code" : "Activer"}</button>
    </form>
  );
}
