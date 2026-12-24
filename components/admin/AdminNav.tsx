import Link from "next/link";

import { ADMIN_NAV } from "@/lib/admin-nav";

/** The admin menu by work path: one section per path, its entries below, each with the tabs it gathers. */
export function AdminNav() {
  return (
    <nav aria-label="Menu de l'administration" className="mt-10 grid gap-6">
      {ADMIN_NAV.map(({ title, hint, icon: CategoryIcon, items }) => (
        <section key={title}>
          <h2 className="flex items-center gap-2 text-sm font-extrabold tracking-[.06em] text-ink uppercase">
            <CategoryIcon className="size-4 shrink-0 text-accent" aria-hidden />
            {title}
          </h2>
          <p className="mt-0.5 mb-2 text-sm text-muted">{hint}</p>
          <ul className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
            {items.map(({ href, label, icon: Icon, tabs }) => (
              <li key={href}>
                <Link href={href} className="flex h-full flex-col justify-center gap-0.5 rounded-xl border border-line bg-white px-3 py-2.5 hover:border-ink">
                  <span className="flex items-center gap-2 font-semibold">
                    <Icon className="size-4 shrink-0 text-accent" aria-hidden />
                    {label}
                  </span>
                  {tabs && tabs.length > 1 && <span className="text-xs text-muted">{tabs.map((t) => t.label).join(" · ")}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </nav>
  );
}
