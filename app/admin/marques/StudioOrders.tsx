import { SwitchSetting } from "@/components/admin/Setting";
import { SubmitButton } from "@/components/admin/SubmitButton";
import { ORDER_FORMAT_LABEL, ORDER_STATUS_LABEL, type OrderSettings, type OrderStatus } from "@/lib/studio/orders";
import type { OrderLine } from "@/lib/studio/orders-server";

import { saveOrderBudgetAction, setOrdersAction } from "./actions";

const usd = (n: number) => `${n.toLocaleString("fr-CA", { maximumFractionDigits: 2 })} $`;

/** What the studio may make for a brand without asking, and what was ordered from it. */
export function StudioOrders({ brand, settings, monthUsd, orders }: { brand: string; settings: OrderSettings; monthUsd: number | null; orders: OrderLine[] }) {
  const amounts = [["short_usd", "Par vidéo courte ou image", settings.short_usd], ["long_usd", "Par vidéo longue", settings.long_usd], ["month_usd", "Par mois", settings.month_usd]] as const;
  return (
    <div className="mt-3 rounded-lg border border-line p-3">
      <SwitchSetting action={setOrdersAction} fields={{ brand }} name="orders" on={settings.on} values={["on", "off"]} label="Commandes au studio" detail="Le studio produit seul les vidéos et images commandées pour cette marque, dans les plafonds ci-dessous, puis les remet à EBOS, où la direction les valide." />
      <form action={saveOrderBudgetAction} className="mt-3 flex flex-wrap items-end gap-3">
        <input type="hidden" name="brand" value={brand} />
        {amounts.map(([name, label, value]) => (
          <label key={name} className="text-xs text-muted">
            {label} ($ US)
            <input type="number" name={name} defaultValue={value} min={0} max={500} step="0.5" required className="mt-1 block w-32 rounded-lg border border-line px-3 py-1.5 text-sm text-ink" />
          </label>
        ))}
        <SubmitButton className="rounded-lg border border-line px-3 py-1.5 text-sm font-semibold">Enregistrer les plafonds</SubmitButton>
      </form>
      <p className="mt-2 text-xs text-muted">Ces plafonds valent pour toutes les vidéos que les agents produisent pour la marque.{monthUsd !== null && ` Ce mois-ci : ${usd(monthUsd)} sur ${usd(settings.month_usd)}.`}</p>
      {orders.length > 0 && (
        <details className="mt-2">
          <summary className="cursor-pointer text-sm font-semibold">Dernières commandes ({orders.length})</summary>
          <ul className="mt-2 grid gap-1 text-sm">
            {orders.map((o) => (
              <li key={o.id}>
                <b>{o.title}</b> · {ORDER_FORMAT_LABEL[o.format]} · {ORDER_STATUS_LABEL[o.status as OrderStatus] ?? o.status} · {o.origin === "spg" ? "par EBOS" : "par ce site"}, le {o.createdAt.toISOString().slice(0, 10)}
                {o.costUsd !== null ? ` · ${usd(o.costUsd)}` : o.estimateUsd !== null ? ` · environ ${usd(o.estimateUsd)}` : ""}
                {o.note && <span className="block text-xs text-muted">{o.note}</span>}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
