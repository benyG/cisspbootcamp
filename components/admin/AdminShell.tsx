"use client";

import { ChevronDown, Gauge, Home, Megaphone, Menu, RefreshCw, Search, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useMemo, useState } from "react";

import { ADMIN_NAV, type AdminNavItem } from "@/lib/admin-nav";

/** Pages without the menu: the sign-in, and the pages a headless browser renders. */
const BARE = ["/admin/connexion"];

/** The four pages Ben opens most, always one tap away on a phone. */
const QUICK: AdminNavItem[] = [
  { href: "/admin", label: "Accueil", icon: Home },
  { href: "/admin/controle", label: "Contrôle", icon: Gauge },
  { href: "/admin/cycle", label: "Cycle", icon: RefreshCw },
  { href: "/admin/marketing", label: "Marketing", icon: Megaphone },
];

/** The page a path belongs to: the longest menu entry it starts with. */
function activeHref(pathname: string): string {
  if (pathname === "/admin") return "/admin";
  // Each entry with the pages it gathers (tabs, settings): the longest match wins.
  const all = ADMIN_NAV.flatMap((c) => c.items.flatMap((i) => [i.href, ...(i.also ?? [])].map((path) => ({ path, href: i.href }))));
  return all.filter(({ path }) => pathname === path || pathname.startsWith(`${path}/`)).sort((a, b) => b.path.length - a.path.length)[0]?.href ?? "";
}

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/**
 * The admin's permanent menu (Ben, 10/12): a sidebar on a computer, a
 * bottom bar on a phone with the four pages he opens most and « Menu » for
 * everything else, with a search. Every admin page gets it, so going from
 * one page to another no longer means going back to the home page.
 */
export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "";
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const active = activeHref(pathname);
  const current = ADMIN_NAV.find((c) => c.items.some((i) => i.href === active))?.title ?? null;
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set(current ? [current] : []));

  // A new page: close the phone menu, and open the sidebar's section of the page.
  useEffect(() => {
    setOpen(false);
    setQuery("");
    if (current) setExpanded((s) => (s.has(current) ? s : new Set(s).add(current)));
  }, [pathname, current]);

  const filtered = useMemo(() => {
    const q = norm(query.trim());
    if (!q) return ADMIN_NAV;
    return ADMIN_NAV.map((c) => ({ ...c, items: c.items.filter((i) => norm(`${i.label} ${c.title}`).includes(q)) })).filter((c) => c.items.length);
  }, [query]);

  if (BARE.some((p) => pathname.startsWith(p))) return <>{children}</>;

  const item = ({ href, label, icon: Icon }: AdminNavItem) => (
    <li key={href}>
      <Link href={href} aria-current={href === active ? "page" : undefined} className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm ${href === active ? "bg-accent-soft font-semibold text-accent-ink" : "text-ink hover:bg-slate-100"}`}>
        <Icon className="size-4 shrink-0 text-accent" aria-hidden />
        <span className="truncate">{label}</span>
      </Link>
    </li>
  );

  const searchBox = (autoFocus: boolean) => (
    <label className="flex items-center gap-2 rounded-lg border border-line bg-white px-2.5 py-1.5 text-sm">
      <Search className="size-4 shrink-0 text-muted" aria-hidden />
      <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Aller à…" aria-label="Chercher une page" autoFocus={autoFocus} className="w-full bg-transparent outline-none" />
    </label>
  );

  return (
    <div className="lg:pl-60">
      {/* Computer: the sidebar, always there. */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-line bg-white lg:flex" aria-label="Menu de l'administration">
        <Link href="/admin" className="flex items-center gap-2 px-4 pt-4 pb-3 font-bold"><Home className="size-4 text-accent" aria-hidden />Administration</Link>
        <div className="px-3 pb-2">{searchBox(false)}</div>
        <nav className="flex-1 overflow-y-auto px-2 pb-6">
          {filtered.map(({ title, icon: Icon, items }) => {
            const isOpen = query.trim() !== "" || expanded.has(title);
            return (
              <section key={title} className="mt-1">
                <button type="button" onClick={() => setExpanded((s) => { const n = new Set(s); if (n.has(title)) n.delete(title); else n.add(title); return n; })} aria-expanded={isOpen} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-extrabold tracking-[.05em] text-muted uppercase hover:bg-slate-50">
                  <Icon className="size-3.5 shrink-0" aria-hidden />
                  <span className="flex-1">{title}</span>
                  <ChevronDown className={`size-3.5 transition-transform ${isOpen ? "" : "-rotate-90"}`} aria-hidden />
                </button>
                {isOpen && <ul className="mt-0.5 grid gap-0.5">{items.map(item)}</ul>}
              </section>
            );
          })}
        </nav>
      </aside>

      <div className="pb-20 lg:pb-0">{children}</div>

      {/* Phone: the bottom bar. */}
      <nav aria-label="Navigation rapide" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 backdrop-blur lg:hidden" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
        <ul className="grid grid-cols-5">
          {QUICK.map(({ href, label, icon: Icon }) => (
            <li key={href}>
              <Link href={href} aria-current={href === active ? "page" : undefined} className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold ${href === active ? "text-accent-ink" : "text-muted"}`}>
                <Icon className="size-5" aria-hidden />
                {label}
              </Link>
            </li>
          ))}
          <li>
            <button type="button" onClick={() => setOpen(true)} aria-expanded={open} className="flex w-full flex-col items-center gap-0.5 py-2 text-[11px] font-semibold text-muted">
              <Menu className="size-5" aria-hidden />
              Menu
            </button>
          </li>
        </ul>
      </nav>

      {/* Phone: the whole menu, over the page. */}
      {open && (
        <div className="fixed inset-0 z-40 flex flex-col bg-paper lg:hidden" role="dialog" aria-modal="true" aria-label="Menu de l'administration">
          <div className="flex items-center gap-2 border-b border-line bg-white px-4 py-3">
            <div className="flex-1">{searchBox(true)}</div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Fermer le menu" className="rounded-lg p-2"><X className="size-5" aria-hidden /></button>
          </div>
          <nav className="flex-1 overflow-y-auto px-3 pt-2 pb-24">
            {filtered.map(({ title, icon: Icon, items }) => (
              <section key={title} className="mt-3">
                <h2 className="flex items-center gap-2 px-2.5 text-xs font-extrabold tracking-[.05em] text-muted uppercase"><Icon className="size-3.5" aria-hidden />{title}</h2>
                <ul className="mt-1 grid gap-0.5">{items.map(item)}</ul>
              </section>
            ))}
            {!filtered.length && <p className="px-2.5 pt-4 text-sm text-muted">Aucune page ne correspond.</p>}
          </nav>
        </div>
      )}
    </div>
  );
}
