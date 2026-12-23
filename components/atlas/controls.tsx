"use client";

import { Eye, EyeOff, Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useId, useMemo, useRef, useState } from "react";

import { search, type SearchEntry } from "@/lib/atlas/search";
import type { OutlineYear } from "@/lib/atlas/types";

import { useAtlas } from "./store";

/** Which exam: the outline changes on 15 April 2027. */
export function OutlineSwitch() {
  const { outline, setOutline } = useAtlas();
  const choice = (year: OutlineYear, label: string) => (
    <button type="button" aria-pressed={outline === year} onClick={() => setOutline(year)}>{label}</button>
  );
  return (
    <div className="at-switch" role="group" aria-label="Date de votre examen">
      <span>Votre examen</span>
      {choice("2024", "Avant le 15 avril 2027")}
      {choice("2027", "À partir du 15 avril 2027")}
    </div>
  );
}

/** A value that depends on the chosen exam version. */
export function ByOutline({ before, after }: { before: ReactNode; after: ReactNode }) {
  const { outline } = useAtlas();
  return <>{outline === "2027" ? after : before}</>;
}

export function SearchBox({ entries }: { entries: SearchEntry[] }) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const list = useId();
  const results = useMemo(() => search(entries, query), [entries, query]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (e.key !== "/" || e.ctrlKey || e.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
      e.preventDefault();
      input.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const go = (href: string) => {
    setQuery("");
    input.current?.blur();
    router.push(href);
  };

  return (
    <div className="at-search">
      <Search aria-hidden className="size-4" />
      <input
        ref={input} type="search" value={query} placeholder="Chercher : Kerberos, MFA, RBAC…" aria-label="Chercher une notion" role="combobox"
        aria-expanded={query.trim() !== ""} aria-controls={list} aria-activedescendant={results[active] ? `${list}-${active}` : undefined} autoComplete="off"
        onChange={(e) => { setQuery(e.target.value); setActive(0); }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, results.length - 1)); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
          else if (e.key === "Enter" && results[active]) go(results[active].href);
          else if (e.key === "Escape") { setQuery(""); input.current?.blur(); }
        }}
      />
      {query.trim() !== "" && (
        <ul id={list} role="listbox" aria-label="Résultats">
          {results.map((r, i) => (
            <li key={r.href} id={`${list}-${i}`} role="option" aria-selected={i === active}>
              <Link href={r.href} tabIndex={-1} onClick={() => setQuery("")}><b>{r.label}</b><small>{r.hint}</small></Link>
            </li>
          ))}
          {results.length === 0 && <li className="at-none">Rien pour ce mot. Essayez le sigle ou le nom anglais.</li>}
        </ul>
      )}
    </div>
  );
}

/** Hides the answers of a page so the visitor can guess first. */
export function HideSwitch() {
  const { hide, setHide } = useAtlas();
  return (
    <button type="button" className="at-tool" aria-pressed={hide} onClick={() => setHide(!hide)}>
      {hide ? <EyeOff aria-hidden className="size-4" /> : <Eye aria-hidden className="size-4" />}
      {hide ? "Réponses cachées" : "Cacher les réponses"}
    </button>
  );
}

/** Covered while the revision mode is on, until touched. */
export function Cover({ children, label = "Voir la réponse" }: { children: ReactNode; label?: string }) {
  const { hide } = useAtlas();
  const [seen, setSeen] = useState(false);
  useEffect(() => { if (hide) setSeen(false); }, [hide]);
  const covered = hide && !seen;
  return (
    <span className="at-cover" data-covered={covered || undefined}>
      <span className="at-under" aria-hidden={covered || undefined} inert={covered || undefined}>{children}</span>
      {covered && <button type="button" onClick={() => setSeen(true)}>{label}</button>}
    </span>
  );
}

/** Two honest answers; touching the same one again clears it. */
export function MarkButtons({ id }: { id: string }) {
  const { marks, mark } = useAtlas();
  const now = marks[id];
  return (
    <div className="at-marks" role="group" aria-label="Où en êtes-vous sur cette notion ?">
      <button type="button" data-mark="known" aria-pressed={now === "known"} onClick={() => mark(id, now === "known" ? null : "known")}>Je maîtrise</button>
      <button type="button" data-mark="again" aria-pressed={now === "again"} onClick={() => mark(id, now === "again" ? null : "again")}>À revoir</button>
    </div>
  );
}

/** One small lit window per notion known. */
export function Progress({ ids, compact = false }: { ids: string[]; compact?: boolean }) {
  const { marks } = useAtlas();
  const known = ids.filter((id) => marks[id] === "known").length;
  return (
    <span className="at-progress" data-compact={compact || undefined}>
      <span className="at-windows" aria-hidden>{ids.map((id) => <i key={id} data-mark={marks[id]} />)}</span>
      <span>{known} sur {ids.length} maîtrisées</span>
    </span>
  );
}

export function MarkDot({ id }: { id: string }) {
  const { marks } = useAtlas();
  const now = marks[id];
  return <i className="at-dot" data-mark={now} aria-label={now === "known" ? "maîtrisée" : now === "again" ? "à revoir" : undefined} role={now ? "img" : undefined} />;
}

export function PrintButton() {
  return <button type="button" className="at-tool" onClick={() => window.print()}>Imprimer</button>;
}

export function Quiz({ text, options, answer, why }: { text: string; options: string[]; answer: number; why: string }) {
  const [chosen, setChosen] = useState<number | null>(null);
  const done = chosen !== null;
  return (
    <div className="at-quiz">
      <p className="at-quiz-q">{text}</p>
      <ol>
        {options.map((o, i) => (
          <li key={o}>
            <button type="button" disabled={done} data-state={done ? (i === answer ? "right" : i === chosen ? "wrong" : "off") : undefined} onClick={() => setChosen(i)}>
              <b>{"ABCD"[i]}</b><span>{o}</span>
            </button>
          </li>
        ))}
      </ol>
      <div aria-live="polite">
        {done && <p className="at-quiz-why"><b>{chosen === answer ? "Exact." : `La bonne réponse est ${"ABCD"[answer]}.`}</b> {why} <button type="button" onClick={() => setChosen(null)}>Recommencer</button></p>}
      </div>
    </div>
  );
}
