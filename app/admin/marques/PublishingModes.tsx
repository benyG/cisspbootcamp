import { ChoiceSetting, SwitchSetting } from "@/components/admin/Setting";
import { listBrands } from "@/lib/brands/server";
import { PUBLISHERS, PUBLISHER_LABEL } from "@/lib/publishing/publisher";
import { NETWORK_NAME, ownerLabel } from "@/lib/publishing/registry";
import { publicationAccounts } from "@/lib/publishing/server";

import { setAccountAction, setPublisherAction } from "./publishing-actions";

const HOURS = [8, 9, 10, 12, 14, 17, 19];

/**
 * Who publishes (Ben, 26/12/2026): one switch for the whole site, EBOS or
 * this site as a backup. Below it, every account a publication can go out
 * on, connected here or not: the accounts EBOS holds for each brand, and
 * whether this one is cut.
 */
export async function PublishingModes() {
  let view: Awaited<ReturnType<typeof publicationAccounts>> | null = null;
  try {
    view = await publicationAccounts();
  } catch (error) {
    console.error("[publishing] qui publie", error);
  }
  const brands = await listBrands();
  const labels = Object.fromEntries(brands.map((b) => [b.brandId, b.label]));
  const ebos = view?.settings.publisher === "ebos";
  const hours = view && !HOURS.includes(view.settings.hour) ? [...HOURS, view.settings.hour].sort((a, b) => a - b) : HOURS;

  return (
    <section id="publication" className="mt-6 rounded-xl border border-line bg-white p-4">
      <h2 className="font-semibold">Qui publie</h2>
      <p className="mt-1 text-sm text-muted">Un seul réglage pour tout le site : tous les réseaux, les deux marques, les posts programmés, « Publier maintenant » et les vidéos du studio. EBOS publie sur tous les comptes qu’il tient pour chaque marque. S’il ne répond pas, la publication attend et dit pourquoi : ce site ne prend jamais le relais de lui-même.</p>
      {!view && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-900">Réglage illisible pour le moment : rien n’est publié tant qu’il ne peut pas être lu. Rechargez la page.</p>}
      {view && (
        <>
          <div className="mt-3">
            <ChoiceSetting action={setPublisherAction} name="publisher" value={view.settings.publisher} label="Qui publie" options={PUBLISHERS.map((p) => ({ value: p, label: PUBLISHER_LABEL[p] }))} />
          </div>
          <div className="mt-3">
            <p className="text-sm font-semibold">Heure demandée à EBOS (Montréal)</p>
            <ChoiceSetting action={setPublisherAction} name="hour" value={String(view.settings.hour)} label="Heure de publication" options={hours.map((h) => ({ value: String(h), label: `${h} h` }))} />
          </div>
          {view.spg !== "ok" && (
            <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
              {view.spg === "inactive" ? "EBOS n’est pas relié à ce site (SPG_URL et SPG_TOKEN) : les publications attendent." : `EBOS ne répond pas pour le moment${view.spgError ? ` (${view.spgError})` : ""} : les publications attendent et sont retentées toutes les 15 minutes.`}
            </p>
          )}
        </>
      )}
      <ul className="mt-3 grid gap-3">
        {view?.accounts.map((a) => (
          <li key={a.ref} className="rounded-lg border border-line p-3">
            <SwitchSetting action={setAccountAction} fields={{ ref: a.ref }} name="mode" on={a.mode === "open"} values={["open", "disabled"]} words={["Ouvert", "Coupé"]} label={`${NETWORK_NAME[a.network]} · ${ownerLabel(a.owner, labels)}`} detail={ebos ? undefined : a.displayName} />
            {a.spg && (
              <ul className="mt-1 grid gap-0.5 text-xs text-muted">
                {a.spg.map((c) => (
                  <li key={c.brandId}>
                    EBOS, {labels[c.brandId] ?? c.brandId} : {c.accounts.length ? c.accounts.map((x) => `${x.label}${x.active ? "" : " (en pause ou à reconnecter)"}`).join(", ") : "aucun compte, à relier dans EBOS"}
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
