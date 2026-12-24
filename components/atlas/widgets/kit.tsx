"use client";

import { type ReactNode, useState } from "react";

/** The controls every widget is made of, so that they all look and answer alike. */

export function Box({ children, note }: { children: ReactNode; note?: string }) {
  return <div className="at-widget at-kit">{children}{note && <small>{note}</small>}</div>;
}

export function Slider({ label, value, show, min, max, step = 1, onChange }: { label: string; value: number; show: string; min: number; max: number; step?: number; onChange: (v: number) => void }) {
  return <label className="at-slide">{label} : <b>{show}</b><input type="range" min={min} max={max} step={step} value={value} aria-valuetext={show} onChange={(e) => onChange(Number(e.target.value))} /></label>;
}

export function Choice<T extends string | number>({ label, options, value, onChange }: { label: string; options: { id: T; name: string }[]; value: T; onChange: (v: T) => void }) {
  return <div className="at-pick" role="group" aria-label={label}><span>{label}</span>{options.map((o) => <button key={o.id} type="button" aria-pressed={o.id === value} onClick={() => onChange(o.id)}>{o.name}</button>)}</div>;
}

export function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return <label className="at-check"><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />{label}</label>;
}

/** What to understand from the current settings: one or two sentences. */
export function Read({ title, children, tone }: { title?: string; children: ReactNode; tone?: "bad" | "warn" }) {
  return <p className="at-read" data-tone={tone} aria-live="polite">{title && <b>{title}</b>}{children}</p>;
}

/** Horizontal bars, 0 to 100, each with its figure in words. */
export function Bars({ items }: { items: { name: string; note?: string; value: number; show: string; tone?: "bad" | "warn" }[] }) {
  return <dl className="at-bars">{items.map((i) => <div key={i.name}><dt>{i.name}{i.note && <small>{i.note}</small>}</dt><dd><i style={{ width: `${Math.max(2, Math.min(100, i.value))}%` }} data-tone={i.tone} /><b>{i.show}</b></dd></div>)}</dl>;
}

/** Put each card in the right bin; a wrong pick says why, then lets one try again. */
export function Sorter({ bins, cards, ask }: { bins: { id: string; name: string }[]; cards: { text: string; bin: string; why: string }[]; ask: string }) {
  const [at, setAt] = useState(0);
  const [pick, setPick] = useState<string | null>(null);
  const [good, setGood] = useState(0);
  const card = cards[at];
  if (!card) return <div className="at-sorter"><p className="at-sort-card">{good} sur {cards.length} du premier coup.</p><button type="button" className="at-tool" onClick={() => { setAt(0); setGood(0); setPick(null); }}>Recommencer</button></div>;
  const right = pick === card.bin;
  return (
    <div className="at-sorter">
      <p className="at-hint">{ask} <span>{at + 1} / {cards.length}</span></p>
      <p className="at-sort-card">{card.text}</p>
      <div className="at-bins" role="group" aria-label={ask}>{bins.map((b) => <button key={b.id} type="button" disabled={right} data-state={pick && b.id === pick ? (right ? "ok" : "bad") : undefined} onClick={() => { if (b.id === card.bin && pick === null) setGood(good + 1); setPick(b.id); }}>{b.name}</button>)}</div>
      {pick && <p className="at-read" data-tone={right ? undefined : "bad"} aria-live="polite">{right ? card.why : "Pas tout à fait. Regardez ce qui compte vraiment dans cette phrase, et essayez encore."}</p>}
      {right && <button type="button" className="at-tool at-strong" onClick={() => { setAt(at + 1); setPick(null); }}>{at + 1 < cards.length ? "Suivante" : "Voir le résultat"}</button>}
    </div>
  );
}
