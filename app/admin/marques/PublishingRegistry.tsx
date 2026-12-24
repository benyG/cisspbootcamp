import { SubmitButton } from "@/components/admin/SubmitButton";
import { listBrands } from "@/lib/brands/server";
import { MODE_LABEL, NETWORK_NAME, ownerLabel } from "@/lib/publishing/registry";
import { type RegistryView, registry } from "@/lib/publishing/server";

import { decideGrantAction } from "./publishing-actions";

const STATE: Record<string, string> = { proposed: "déjà utilisé, à confirmer", granted: "autorisé", refused: "refusé" };

/**
 * Registry of publishing accounts (EBOS 16/12, step 1): every connected
 * account, its owner, its mode, and which other brands may emit on it.
 * Ben's decisions are applied before each local publication (lib/publishing/port.ts). The mode of each account is set in PublishingModes.tsx.
 */
export async function PublishingRegistry() {
  let accounts: RegistryView[] = [];
  let failed = false;
  try {
    accounts = await registry();
  } catch (error) {
    console.error("[publishing] registre", error);
    failed = true;
  }
  const brands = await listBrands();
  const labels = Object.fromEntries(brands.map((b) => [b.brandId, b.label]));

  return (
    <section id="registre" className="mt-6 rounded-xl border border-line bg-white p-4">
      <h2 className="font-semibold">Registre des comptes de publication</h2>
      <p className="mt-1 text-sm text-muted">Comptes locaux de cette application (connexions historiques) : marque propriétaire et autres marques autorisées à y publier en local. Vos choix s’appliquent avant chaque publication : un partage refusé n’envoie rien. Ces partages ne valent que pour les comptes en mode local ; un compte confié à la SPG suit les autorisations de la SPG (section « Qui publie » ci-dessus).</p>
      {failed && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-900">Registre illisible pour le moment.</p>}
      {!failed && accounts.length === 0 && <p className="mt-3 text-sm text-muted">Aucun compte connecté.</p>}
      <ul className="mt-3 grid gap-3">
        {accounts.map((a) => {
          const others = brands.filter((b) => b.brandId !== a.owner);
          return (
            <li key={a.id} className={`rounded-lg border border-line p-3 ${a.present ? "" : "opacity-60"}`}>
              <p className="text-sm">
                <span className="font-semibold">{NETWORK_NAME[a.network]}</span> · {a.displayName}
                {!a.present && <span className="ml-1 text-xs text-muted">(déconnecté)</span>}
              </p>
              <p className="mt-0.5 text-xs text-muted">Propriétaire : {ownerLabel(a.owner, labels)} · Mode : {MODE_LABEL[a.mode]}</p>
              {others.length > 0 && (
                <ul className="mt-2 grid gap-1">
                  {others.map((b) => {
                    const g = a.grants.find((x) => x.brandId === b.brandId);
                    return (
                      <li key={b.brandId} className="flex flex-wrap items-center gap-2 text-sm">
                        <span>{b.label} : {g ? STATE[g.state] : "non autorisé"}</span>
                        {g?.state !== "granted" && (
                          <form action={decideGrantAction}><input type="hidden" name="accountId" value={a.id} /><input type="hidden" name="brand" value={b.brandId} /><input type="hidden" name="state" value="granted" /><SubmitButton className="rounded-lg bg-ink px-3 py-1 text-xs font-semibold text-white">Autoriser</SubmitButton></form>
                        )}
                        {g && g.state !== "refused" && (
                          <form action={decideGrantAction}><input type="hidden" name="accountId" value={a.id} /><input type="hidden" name="brand" value={b.brandId} /><input type="hidden" name="state" value="refused" /><SubmitButton className="rounded-lg border border-line px-3 py-1 text-xs font-semibold">Refuser</SubmitButton></form>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
