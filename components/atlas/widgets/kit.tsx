"use client";

import { Children, cloneElement, Fragment, isValidElement, type ReactElement, type ReactNode, useState } from "react";

import { fr } from "@/lib/atlas/typography";

/** The controls every widget is made of, so that they all look and answer alike. */

/** The same French spacing as the sheets, for text written in a component. */
const text = (children: ReactNode) => Children.map(children, (c) => (typeof c === "string" ? fr(c) : c));

/** The same again for everything written straight in a box: drawings, captions, lists. Code is a quotation: untouched. */
const deep = (children: ReactNode): ReactNode => Children.map(children, (c) => {
  if (typeof c === "string") return fr(c);
  if (!isValidElement(c) || !(typeof c.type === "string" || c.type === Fragment) || c.type === "code" || c.type === "pre") return c;
  const el = c as ReactElement<{ children?: ReactNode }>;
  return el.props.children == null ? el : cloneElement(el, undefined, deep(el.props.children));
});

export function Box({ children, note }: { children: ReactNode; note?: string }) {
  return <div className="at-widget at-kit">{deep(children)}{note && <small>{text(note)}</small>}</div>;
}

export function Slider({ label, value, show, min, max, step = 1, onChange }: { label: string; value: number; show: string; min: number; max: number; step?: number; onChange: (v: number) => void }) {
  return <label className="at-slide">{text(label)}{"\u00a0"}: <b>{show}</b><input type="range" min={min} max={max} step={step} value={value} aria-valuetext={show} onChange={(e) => onChange(Number(e.target.value))} /></label>;
}

export function Choice<T extends string | number>({ label, options, value, onChange }: { label: string; options: { id: T; name: string }[]; value: T; onChange: (v: T) => void }) {
  return <div className="at-pick" role="group" aria-label={label}><span>{text(label)}</span>{options.map((o) => <button key={o.id} type="button" aria-pressed={o.id === value} onClick={() => onChange(o.id)}>{text(o.name)}</button>)}</div>;
}

export function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return <label className="at-check"><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />{text(label)}</label>;
}

/** What to understand from the current settings: one or two sentences. */
export function Read({ title, children, tone }: { title?: string; children: ReactNode; tone?: "bad" | "warn" }) {
  return <p className="at-read" data-tone={tone} aria-live="polite">{title && <b>{text(title)}</b>}{text(children)}</p>;
}

/** Horizontal bars, 0 to 100, each with its figure in words. */
export function Bars({ items }: { items: { name: string; note?: string; value: number; show: string; tone?: "bad" | "warn" }[] }) {
  return <dl className="at-bars">{items.map((i) => <div key={i.name}><dt>{text(i.name)}{i.note && <small>{text(i.note)}</small>}</dt><dd><i style={{ width: `${Math.max(2, Math.min(100, i.value))}%` }} data-tone={i.tone} /><b>{text(i.show)}</b></dd></div>)}</dl>;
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
      <p className="at-hint">{text(ask)} <span>{at + 1} / {cards.length}</span></p>
      <p className="at-sort-card">{text(card.text)}</p>
      <div className="at-bins" role="group" aria-label={ask}>{bins.map((b) => <button key={b.id} type="button" disabled={right} data-state={pick && b.id === pick ? (right ? "ok" : "bad") : undefined} onClick={() => { if (b.id === card.bin && pick === null) setGood(good + 1); setPick(b.id); }}>{text(b.name)}</button>)}</div>
      {pick && <p className="at-read" data-tone={right ? undefined : "bad"} aria-live="polite">{right ? text(card.why) : "Pas tout à fait. Regardez ce qui compte vraiment dans cette phrase, et essayez encore."}</p>}
      {right && <button type="button" className="at-tool at-strong" onClick={() => { setAt(at + 1); setPick(null); }}>{at + 1 < cards.length ? "Suivante" : "Voir le résultat"}</button>}
    </div>
  );
}
