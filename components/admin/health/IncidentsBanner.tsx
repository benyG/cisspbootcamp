import Link from "next/link";

import { SubmitButton } from "@/components/admin/SubmitButton";
import { CAUSE_SHORT, formatSince } from "@/lib/integration-alerts";
import type { OpenIncident } from "@/lib/integration-alerts-server";

/**
 * What is broken right now among the outside services (Ben, 08/12), at the
 * top of the admin. Resend down comes first: its alerts could not be e-mailed.
 * With `resolve`, each line gets a « C'est réglé » button (page Santé).
 */
export function IncidentsBanner({ incidents, resolve }: { incidents: OpenIncident[]; resolve?: (form: FormData) => Promise<void> }) {
  if (!incidents.length) return null;
  const sorted = [...incidents].sort((a, b) => Number(b.service === "email") - Number(a.service === "email"));
  const emailDown = incidents.some((i) => i.service === "email");
  return (
    <div role="alert" className="mt-4 rounded-xl border border-red-300 bg-red-50 p-3.5 text-sm text-red-900">
      <b>{incidents.length === 1 ? "Un service externe est en erreur" : `${incidents.length} erreurs de services externes`}</b>
      {emailDown && <span className="block font-semibold">Les e-mails ne partent pas : les alertes vous attendent ici.</span>}
      <ul className="mt-1.5 space-y-1">
        {sorted.map((i) => (
          <li key={i.id} className="flex flex-wrap items-center justify-between gap-2">
            <span>
              {i.name} : {CAUSE_SHORT[i.cause]}
              <span className="block text-xs text-red-800">depuis {formatSince(i.firstSeenAt)}{i.occurrences > 1 ? ` · ${i.occurrences} erreurs` : ""}{i.missedEmail ? " · alerte non envoyée" : i.emailed ? " · alerte envoyée" : ""}</span>
            </span>
            {resolve && (
              <form action={resolve}>
                <input type="hidden" name="id" value={i.id} />
                <SubmitButton className="rounded-lg border border-red-300 bg-white px-3 py-1 text-xs font-semibold">C&apos;est réglé</SubmitButton>
              </form>
            )}
          </li>
        ))}
      </ul>
      {!resolve && <Link href="/admin/sante" className="mt-1.5 inline-block font-semibold underline">Voir quoi faire</Link>}
    </div>
  );
}
