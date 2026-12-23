"use client";

import Link from "next/link";
import { type ReactNode, useCallback, useEffect, useState } from "react";

import type { JourneyStep } from "@/lib/atlas/types";

type Step = Omit<JourneyStep, "notions"> & { office: string; domain: string; notions: { href: string; label: string }[] };
type Cell = { id: string; number: number; office: string };

/** Someone walks through the building; each stop is a decision. */
export function JourneyView({ steps, plan, walker, lesson }: { steps: Step[]; plan: Cell[]; walker: ReactNode; lesson: string }) {
  const [at, setAt] = useState(0);
  const go = useCallback((n: number) => setAt(Math.max(0, Math.min(steps.length - 1, n))), [steps.length]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName)) return;
      if (e.key === "ArrowRight") go(at + 1);
      if (e.key === "ArrowLeft") go(at - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [at, go]);

  const index = plan.findIndex((c) => c.id === steps[at].department);
  const seen = new Set(steps.slice(0, at + 1).map((s) => s.department));
  const rows = Math.ceil(plan.length / 2);
  return (
    <div className="at-journey">
      <div className="at-map">
        <div className="at-map-in" aria-hidden>
          {plan.map((c) => <span key={c.id} data-on={c.id === steps[at].department || undefined} data-seen={seen.has(c.id) || undefined}><b>{c.number}</b>{c.office}</span>)}
          <span className="at-walker" style={{ left: `${(index % 2) * 50 + 40}%`, top: `${((Math.floor(index / 2) + 1) / rows) * 100}%` }}>{walker}</span>
        </div>
        <div className="at-player">
          <button type="button" onClick={() => go(at - 1)} disabled={at === 0}>Précédent</button>
          <button type="button" className="at-play" onClick={() => go(at + 1)} disabled={at === steps.length - 1}>Suivant</button>
          <span aria-live="polite">Étape {at + 1} sur {steps.length}</span>
        </div>
      </div>
      <ol className="at-stops">
        {steps.map((s, i) => (
          <li key={i} data-state={i === at ? "now" : i < at ? "past" : "next"}>
            <button type="button" onClick={() => go(i)} aria-expanded={i === at}><b>{i + 1}</b><span><strong>{s.title}</strong><small>{s.office}</small></span></button>
            <div className="at-stop"><p>{s.text}</p>
              <dl><div><dt>Qui décide</dt><dd>{s.decides}</dd></div><div><dt>Réflexe d’examen</dt><dd>{s.reflex}</dd></div></dl>
              {s.notions.length > 0 && <p className="at-go">Pour comprendre : {s.notions.map((n, k) => <span key={n.href}>{k > 0 && ", "}<Link href={n.href}>{n.label}</Link></span>)}</p>}
            </div>
          </li>
        ))}
      </ol>
      {at === steps.length - 1 && <p className="at-lesson">{lesson}</p>}
    </div>
  );
}
