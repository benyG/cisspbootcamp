"use client";

import { useState, type ReactNode } from "react";

export type WorkspaceItem = {
  id: number;
  title: string;
  subtitle: string;
  group: string;
  searchText?: string;
  detail: ReactNode;
};

import { workspaceGrid, workspacePanel, workspaceAside } from "./workspace-layout";

export function MarketingWorkspace({ items, title, empty, groups, settings }: {
  items: WorkspaceItem[];
  title: string;
  empty: string;
  groups?: { value: string; label: string }[];
  settings?: ReactNode;
}) {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("");
  const [selected, setSelected] = useState<number | null>(null);
  const [visited, setVisited] = useState<number[]>([]);
  const normalize = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const visible = items.filter((item) => (!group || item.group === group) &&
    normalize([item.title, item.subtitle, item.searchText ?? ""].join(" ")).includes(normalize(query.trim())));
  const active = visible.find((item) => item.id === selected) ?? visible[0];

  return (
    <div className={workspaceGrid}>
      <aside className={workspaceAside} aria-label={title}>
        <h3 className="font-bold">{title} <span className="text-sm font-normal text-muted">({visible.length}/{items.length})</span></h3>
        <label className="mt-3 block text-sm font-medium">Rechercher
          <input className="mt-1 w-full rounded-lg border border-line px-3 py-2 font-normal" value={query} onChange={(e) => { if (active) setVisited((ids) => [...new Set([...ids, active.id])]); setQuery(e.target.value); }} placeholder="Nom, sujet, mot-clé…" />
        </label>
        {groups && <label className="mt-2 block text-sm font-medium">Filtrer
          <select className="mt-1 w-full rounded-lg border border-line bg-white px-2 py-2 font-normal" value={group} onChange={(e) => { if (active) setVisited((ids) => [...new Set([...ids, active.id])]); setGroup(e.target.value); }}>
            <option value="">Tous</option>
            {groups.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
          </select>
        </label>}
        <ul className="mt-3 grid max-h-72 gap-2 overflow-y-auto lg:max-h-none lg:overflow-visible">
          {visible.map((item) => <li key={item.id}>
            <button type="button" aria-pressed={active?.id === item.id} onClick={() => { setVisited((ids) => [...new Set([...ids, item.id, ...(active ? [active.id] : [])])]); setSelected(item.id); }}
              className={`w-full rounded-lg border p-3 text-left text-sm break-words ${active?.id === item.id ? "border-accent bg-accent-soft" : "border-line hover:bg-slate-50"}`}>
              <span className="block font-semibold">{item.title}</span>
              <span className="mt-1 block text-xs text-muted">{item.subtitle}</span>
            </button>
          </li>)}
        </ul>
        {!visible.length && <p className="mt-3 text-sm text-muted">{items.length ? "Aucun résultat." : empty}</p>}
        {settings}
      </aside>
      <div className="min-w-0">
        {!active && <div className={workspacePanel}><p className="text-sm text-muted">{items.length ? "Modifiez les filtres pour afficher un résultat." : empty}</p></div>}
        {items.filter((item) => item.id === active?.id || visited.includes(item.id)).map((item) =>
          <div key={item.id} hidden={item.id !== active?.id}>{item.detail}</div>
        )}
      </div>
    </div>
  );
}
