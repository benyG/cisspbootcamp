import { Gauge } from "lucide-react";
import Link from "next/link";

import { PILOTAGE_TABS, type PilotageTab } from "@/lib/admin-nav";

/**
 * The top of every Pilotage tab (Ben, 16/12): one title, the five tabs,
 * the current one marked. Scrolls sideways on a 360 px phone.
 */
export function PilotageHeader({ current }: { current: PilotageTab }) {
  return (
    <header>
      <h1 className="flex items-center gap-2 text-2xl font-bold"><Gauge className="size-6 shrink-0 text-accent" aria-hidden />Pilotage</h1>
      <nav aria-label="Onglets du pilotage" className="-mx-5 mt-3 overflow-x-auto border-b border-line px-5">
        <ul className="flex min-w-max gap-1">
          {PILOTAGE_TABS.map((t) => {
            const on = t.key === current;
            return (
              <li key={t.key}>
                <Link
                  href={t.href}
                  aria-current={on ? "page" : undefined}
                  className={`-mb-px inline-block border-b-2 px-3 py-2 text-sm font-semibold whitespace-nowrap ${on ? "border-accent text-ink" : "border-transparent text-muted hover:text-ink"}`}
                >
                  {t.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </header>
  );
}
