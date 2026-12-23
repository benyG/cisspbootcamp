"use client";

import { useActionState } from "react";

import { type SpgTest, testSpgAction } from "./publishing-actions";

const STEPS = [
  ["connected", "Raccordé"],
  ["compatible", "Compatible"],
  ["ready", "Prêt"],
  ["sending", "Envoi réel"],
  ["published", "Publication attestée"],
] as const;

/**
 * The connection test with EBOS's publishing gateway (SPG, revision 13).
 * Five steps, never merged: connected, compatible, ready, sending,
 * published, each with its reason and, when missing, what to do.
 */
export function SpgConnection() {
  const [test, run, pending] = useActionState<SpgTest>(testSpgAction, { state: "idle" });
  return (
    <section id="spg" className="mt-6 rounded-xl border border-line bg-white p-4">
      <h2 className="font-semibold">Publication par EBOS (SPG)</h2>
      <p className="mt-1 text-sm text-muted">Vérifie que cette application est raccordée à la passerelle de publication d’EBOS. Rien n’est publié ni envoyé.</p>
      <form action={run} className="mt-3">
        <button disabled={pending} className="rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white">{pending ? "Test en cours…" : "Tester le raccordement"}</button>
      </form>
      {test.state === "absent" && <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">Pas raccordée : SPG_URL et SPG_TOKEN manquent dans les réglages du site.</p>}
      {test.state === "error" && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-900">{test.message}</p>}
      {test.state === "done" && (
        <div className="mt-3 grid gap-3">
          <ol className="grid gap-2">
            {STEPS.map(([key, label]) => {
              const s = test.diagnostic.steps[key];
              return (
                <li key={key} className="text-sm">
                  <span className={`mr-2 inline-block w-10 font-semibold ${s.ok ? "text-emerald-700" : "text-red-800"}`}>{s.ok ? "Oui" : "Non"}</span>
                  <span className="font-semibold">{label}</span> : {s.message}
                  {!s.ok && s.action && <span className="mt-0.5 block pl-12 text-muted">À faire : {s.action}</span>}
                </li>
              );
            })}
          </ol>
          {test.diagnostic.accounts.length > 0 && (
            <ul className="grid gap-1 text-sm">
              {test.diagnostic.accounts.map((a) => (
                <li key={`${a.brand_id}-${a.account_id}`}>
                  {a.brand_id} · {a.label} ({a.network}) : {a.ready ? (a.sending ? "prêt, envoi réel ouvert" : `prêt ; envoi réel fermé${a.sending_reason ? ` : ${a.sending_reason}` : ""}`) : `pas prêt${a.reason ? ` : ${a.reason}` : ""}`}
                </li>
              ))}
            </ul>
          )}
          {!test.diagnostic.media.ok && <p className="text-sm">Médias : {test.diagnostic.media.reason}{test.diagnostic.media.action ? ` À faire : ${test.diagnostic.media.action}` : ""}</p>}
          <p className="text-xs text-muted">Vérifié le {test.diagnostic.checked_at}.</p>
        </div>
      )}
    </section>
  );
}
