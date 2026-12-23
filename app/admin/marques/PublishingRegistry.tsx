import { listBrands } from "@/lib/brands/server";
import { MODE_LABEL, NETWORK_NAME, ownerLabel } from "@/lib/publishing/registry";
import { type RegistryView, registry } from "@/lib/publishing/server";
import { spgClient } from "@/lib/publishing/spg";

import { decideGrantAction, setModeAction } from "./publishing-actions";

const STATE: Record<string, string> = { proposed: "déjà utilisé, à confirmer", granted: "autorisé", refused: "refusé" };

/**
 * Registry of publishing accounts (EBOS 16/12, step 1): every connected
 * account, its owner, its mode, and which other brands may emit on it.
 * Ben's decisions are applied before each local publication (lib/publishing/port.ts).
 * For each account the direction chooses who publishes: this application,
 * or EBOS (the SPG), never both.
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
  const spgConnected = spgClient() !== null;

  return (
    <section id="registre" className="mt-6 rounded-xl border border-line bg-white p-4">
      <h2 className="font-semibold">Registre des comptes de publication</h2>
      <p className="mt-1 text-sm text-muted">Comptes locaux de cette application (connexions historiques) : marque propriétaire et autres marques autorisées à y publier en local. Vos choix s’appliquent avant chaque publication : un partage refusé n’envoie rien. Pour chaque compte, vous choisissez qui publie : cette application, ou EBOS. Un compte confié à EBOS attend votre accord dans EBOS pour chaque publication, et cette application cesse d’y publier elle-même : jamais les deux.</p>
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
              {(a.mode === "local" || a.mode === "delegated") && (
                <form action={setModeAction} className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                  <input type="hidden" name="accountId" value={a.id} />
                  <input type="hidden" name="mode" value={a.mode === "local" ? "delegated" : "local"} />
                  <label className="flex items-center gap-1.5">
                    <input type="checkbox" name="confirm" value="oui" required />
                    {a.mode === "local"
                      ? "Je confie ce compte à EBOS : chaque publication attendra mon accord dans EBOS, et cette application n’y publiera plus."
                      : "Je reprends ce compte : cette application y publiera de nouveau, et EBOS n’y publiera plus."}
                  </label>
                  <button disabled={a.mode === "local" && !spgConnected} className="rounded-lg border border-line px-3 py-1 text-xs font-semibold">
                    {a.mode === "local" ? "Confier à EBOS" : "Publier par cette application"}
                  </button>
                  {a.mode === "local" && !spgConnected && <span className="text-xs text-muted">SPG non raccordée.</span>}
                </form>
              )}
              {others.length > 0 && a.mode === "local" && (
                <ul className="mt-2 grid gap-1">
                  {others.map((b) => {
                    const g = a.grants.find((x) => x.brandId === b.brandId);
                    return (
                      <li key={b.brandId} className="flex flex-wrap items-center gap-2 text-sm">
                        <span>{b.label} : {g ? STATE[g.state] : "non autorisé"}</span>
                        {g?.state !== "granted" && (
                          <form action={decideGrantAction}><input type="hidden" name="accountId" value={a.id} /><input type="hidden" name="brand" value={b.brandId} /><input type="hidden" name="state" value="granted" /><button className="rounded-lg bg-ink px-3 py-1 text-xs font-semibold text-white">Autoriser</button></form>
                        )}
                        {g && g.state !== "refused" && (
                          <form action={decideGrantAction}><input type="hidden" name="accountId" value={a.id} /><input type="hidden" name="brand" value={b.brandId} /><input type="hidden" name="state" value="refused" /><button className="rounded-lg border border-line px-3 py-1 text-xs font-semibold">Refuser</button></form>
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
