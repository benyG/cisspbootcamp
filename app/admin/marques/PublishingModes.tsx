import { SubmitButton } from "@/components/admin/SubmitButton";
import { listBrands } from "@/lib/brands/server";
import { MODE_LABEL, NETWORK_NAME, SETTABLE_MODES, ownerLabel } from "@/lib/publishing/registry";
import { publicationAccounts } from "@/lib/publishing/server";

import { setModeAction } from "./publishing-actions";

const CHOICE: Record<(typeof SETTABLE_MODES)[number], string> = { local: "Ce site publie lui-même", delegated: "Confier à la SPG d’EBOS", disabled: "Ne rien publier" };

/**
 * Who publishes on each account (Ben, 23/12/2026): this site (local), the
 * SPG of EBOS, which knows for each brand where to publish (delegated), or
 * nobody. Every account a publication of this site can go out on is listed,
 * connected here or not, with what the SPG lists for it. Handing an account
 * to the SPG is refused when the SPG has no account for one of its brands.
 */
export async function PublishingModes() {
  let view: Awaited<ReturnType<typeof publicationAccounts>> | null = null;
  try {
    view = await publicationAccounts();
  } catch (error) {
    console.error("[publishing] modes", error);
  }
  const brands = await listBrands();
  const labels = Object.fromEntries(brands.map((b) => [b.brandId, b.label]));
  const delegated = view?.accounts.filter((a) => a.mode === "delegated" || a.mode === "hybrid").length ?? 0;

  return (
    <section id="publication" className="mt-6 rounded-xl border border-line bg-white p-4">
      <h2 className="font-semibold">Qui publie : ce site ou la SPG</h2>
      <p className="mt-1 text-sm text-muted">Pour chaque compte, choisissez qui publie les posts et vidéos du site. Confié à la SPG d’EBOS, un compte n’est plus jamais publié par ce site : la SPG choisit la bonne page de chaque marque. Un compte ne passe à la SPG que si elle liste un compte de ce réseau pour chacune de ses marques.</p>
      {!view && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-900">Comptes illisibles pour le moment.</p>}
      {view && (
        <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-sm">
          {view.spg === "ok" ? "SPG joignable." : view.spg === "inactive" ? "SPG non activée sur ce déploiement." : `SPG injoignable${view.spgError ? ` (${view.spgError})` : ""}.`} {delegated ? `${delegated} compte${delegated > 1 ? "s" : ""} confié${delegated > 1 ? "s" : ""} à la SPG.` : "Aucun compte confié à la SPG : ce site publie lui-même."}
        </p>
      )}
      <ul className="mt-3 grid gap-3">
        {view?.accounts.map((a) => (
          <li key={a.ref} className="rounded-lg border border-line p-3">
            <p className="text-sm">
              <span className="font-semibold">{NETWORK_NAME[a.network]}</span> · {ownerLabel(a.owner, labels)} · <span className="text-muted">{a.displayName}</span>
            </p>
            <p className="mt-0.5 text-xs text-muted">
              Mode : {MODE_LABEL[a.mode]}
              {a.spg ? ` · SPG : ${a.spg.map((c) => `${labels[c.brandId] ?? c.brandId} → ${c.accounts.length ? c.accounts.map((x) => x.label).join(", ") : "aucun compte"}`).join(" ; ")}` : ""}
            </p>
            {!a.handover.ok && a.mode !== "delegated" && <p className="mt-1 text-xs text-amber-800">{a.handover.error}</p>}
            <form action={setModeAction} className="mt-2 flex flex-wrap items-center gap-2">
              <input type="hidden" name="ref" value={a.ref} />
              <select key={String(a.mode === "hybrid" ? "delegated" : a.mode)} name="mode" defaultValue={a.mode === "hybrid" ? "delegated" : a.mode} className="rounded-lg border border-line px-2 py-1 text-sm" aria-label={`Qui publie sur ${NETWORK_NAME[a.network]}`}>
                {SETTABLE_MODES.map((m) => (
                  <option key={m} value={m}>{CHOICE[m]}</option>
                ))}
              </select>
              <SubmitButton className="rounded-lg bg-ink px-3 py-1 text-xs font-semibold text-white">Enregistrer</SubmitButton>
            </form>
          </li>
        ))}
      </ul>
    </section>
  );
}
