import Link from "next/link";

/**
 * Tabs for the busiest admin pages (Ben, 11/12/2026): one subject on screen
 * at a time. Plain links (?onglet=…): the server renders and loads only the
 * open tab, a tab can be bookmarked, and the back button works.
 */

export type Tab = { key: string; label: string; href: string; count?: number | null };

export function Tabs({ tabs, active, label }: { tabs: Tab[]; active: string; label: string }) {
  return (
    <nav aria-label={label} className="mt-4 border-b border-line">
      <ul className="-mb-px flex gap-0.5 overflow-x-auto sm:gap-1 [scrollbar-width:none]">
        {tabs.map((t) => {
          const on = t.key === active;
          return (
            <li key={t.key} className="shrink-0">
              <Link href={t.href} aria-current={on ? "page" : undefined} className={`flex items-center gap-1 border-b-2 px-1.5 py-2 text-sm font-semibold sm:gap-1.5 sm:px-3 ${on ? "border-accent text-accent-ink" : "border-transparent text-muted hover:text-ink"}`}>
                {t.label}
                {t.count ? <span className={`rounded-full px-1.5 text-xs ${on ? "bg-accent-soft" : "bg-slate-100"}`}>{t.count}</span> : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** The open tab from the address, or the first one. */
export function pickTab<K extends string>(keys: readonly K[], value: string | undefined): K {
  return (keys as readonly string[]).includes(value ?? "") ? (value as K) : keys[0];
}
