"use client";

import { ChevronDown, Gauge, Home, Megaphone, Menu, Search, Users, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";

import { ADMIN_NAV, type AdminNavCategory, type AdminNavItem, adminSection } from "@/lib/admin-nav";
import { type SearchHit, searchAdmin } from "@/lib/admin-search";

import { PageTools } from "./PageTools";

/** Pages without the menu: the sign-in, and the pages a headless browser renders. */
const BARE = ["/admin/connexion"];

/** The four pages Ben opens most, always one tap away on a phone. */
const QUICK: AdminNavItem[] = [
  { href: "/admin", label: "Accueil", icon: Home },
  { href: "/admin/controle", label: "Pilotage", icon: Gauge },
  { href: "/admin/leads", label: "Leads", icon: Users },
  { href: "/admin/marketing", label: "Marketing", icon: Megaphone },
];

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
  const section = pathname === "/admin" ? null : adminSection(pathname);
  const active = pathname === "/admin" ? "/admin" : (section?.item.href ?? "");
  const current = section?.category.title ?? null;
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set(current ? [current] : []));
  const page = useRef<HTMLDivElement>(null);
  const sideSearch = useRef<HTMLInputElement>(null);
  const [hits, setHits] = useState<SearchHit[]>([]);

  // Beyond the pages: prospects, cohorts, articles, from two letters on.
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setHits([]);
      return;
    }
    let live = true;
    const t = setTimeout(() => {
      searchAdmin(q).then((r) => live && setHits(r)).catch(() => live && setHits([]));
    }, 250);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [query]);

  // Ctrl+K (or Cmd+K): the search, from any admin page.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (window.matchMedia("(min-width: 1024px)").matches) sideSearch.current?.focus();
        else setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // A new page: close the phone menu, and open the sidebar's section of the page.
  useEffect(() => {
    setOpen(false);
    setQuery("");
    if (current) setExpanded((s) => (s.has(current) ? s : new Set(s).add(current)));
  }, [pathname, current]);

  const filtered = useMemo(() => {
    const q = norm(query.trim());
    if (!q) return ADMIN_NAV;
    // An entry by its name or its path, and each tab by its own name: « Codes promo » finds its tab.
    return ADMIN_NAV.map((c): AdminNavCategory => ({
      ...c,
      items: c.items.flatMap((i) => {
        const self = norm(`${i.label} ${c.title}`).includes(q) ? [i] : [];
        const tabs = (i.tabs ?? []).filter((t) => t.href !== i.href || !self.length).filter((t) => norm(t.label).includes(q)).map((t) => ({ href: t.href, label: t.href === i.href ? i.label : `${t.label} · ${i.label}`, icon: i.icon }));
        return [...self, ...tabs];
      }),
    })).filter((c) => c.items.length);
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
      <input ref={autoFocus ? undefined : sideSearch} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Page, prospect, cohorte…" aria-label="Chercher une page, un prospect, une cohorte ou un article" autoFocus={autoFocus} className="w-full bg-transparent outline-none" />
      <kbd className="hidden shrink-0 rounded border border-line px-1 text-[10px] text-muted lg:inline">Ctrl K</kbd>
    </label>
  );

  const results = hits.length > 0 && (
    <section className="mt-3" aria-label="Résultats">
      <h2 className="px-2.5 text-xs font-extrabold tracking-[.05em] text-muted uppercase">Résultats</h2>
      <ul className="mt-1 grid gap-0.5">
        {hits.map((h) => (
          <li key={h.href}>
            <Link href={h.href} onClick={() => setQuery("")} className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-sm text-ink hover:bg-slate-100">
              <span className="truncate">{h.label}</span>
              <span className="shrink-0 text-[11px] text-muted">{h.kind}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );

  return (
    <div className="lg:pl-60">
      {/* Computer: the sidebar, always there. */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-line bg-white lg:flex" aria-label="Menu de l'administration">
        <Link href="/admin" className="flex items-center gap-2 px-4 pt-4 pb-3 font-bold"><Home className="size-4 text-accent" aria-hidden />Administration</Link>
        <div className="px-3 pb-2">{searchBox(false)}</div>
        <nav className="flex-1 overflow-y-auto px-2 pb-6">
          {results}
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

      <PageTools root={page} />
      {section?.item.tabs && section.item.tabs.length > 1 && <SectionTabs item={section.item} tab={section.tab?.href ?? null} />}
      <div ref={page} className="pb-20 lg:pb-0">{children}</div>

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
            {results}
            {filtered.map(({ title, icon: Icon, items }) => (
              <section key={title} className="mt-3">
                <h2 className="flex items-center gap-2 px-2.5 text-xs font-extrabold tracking-[.05em] text-muted uppercase"><Icon className="size-3.5" aria-hidden />{title}</h2>
                <ul className="mt-1 grid gap-0.5">{items.map(item)}</ul>
              </section>
            ))}
            {!filtered.length && !hits.length && <p className="px-2.5 pt-4 text-sm text-muted">Rien ne correspond.</p>}
          </nav>
        </div>
      )}
    </div>
  );
}

/**
 * The tabs of the entry the page belongs to (Ben, 23/12): the pages that go
 * together, one tap apart, the current one marked. Scrolls sideways on a
 * 360 px phone; plain links, so every tab keeps its address.
 */
function SectionTabs({ item, tab }: { item: AdminNavItem; tab: string | null }) {
  const { icon: Icon, label, tabs = [] } = item;
  return (
    <nav aria-label={`Onglets : ${label}`} className="border-b border-line bg-white">
      <div className="mx-auto flex max-w-5xl items-center gap-3 px-5">
        <span className="hidden shrink-0 items-center gap-1.5 text-sm font-bold text-ink sm:flex">
          <Icon className="size-4 text-accent" aria-hidden />
          {label}
        </span>
        <ul className="-mb-px flex flex-1 gap-1 overflow-x-auto [scrollbar-width:none]">
          {tabs.map((t) => {
            const on = t.href === tab;
            return (
              <li key={t.href} className="shrink-0">
                <Link href={t.href} aria-current={on ? "page" : undefined} className={`inline-block border-b-2 px-2.5 py-2.5 text-sm font-semibold whitespace-nowrap ${on ? "border-accent text-accent-ink" : "border-transparent text-muted hover:text-ink"}`}>
                  {t.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}
