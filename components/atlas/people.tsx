"use client";

import Link from "next/link";
import { type ReactNode, useState } from "react";

import type { Stakeholder } from "@/lib/atlas/types";

type Entry = Stakeholder & { figure: ReactNode; offices: { href: string; label: string }[] };

/** Everyone around the building; touching one says what they decide. */
export function People({ people }: { people: Entry[] }) {
  const [id, setId] = useState(people[0].id);
  const now = people.find((p) => p.id === id)!;
  const row = (where: Stakeholder["where"], title: string) => (
    <div className="at-row" data-where={where}><h3>{title}</h3>
      <ul>{people.filter((p) => p.where === where).map((p) => <li key={p.id}><button type="button" aria-pressed={p.id === id} aria-controls="qui-decide" onClick={() => setId(p.id)}>{p.figure}<span>{p.name}</span></button></li>)}</ul>
    </div>
  );
  return (
    <div className="at-people">
      {row("inside", "Dans l’immeuble")}
      {row("outside", "Dans la rue")}
      <div className="at-who" id="qui-decide" aria-live="polite">
        <h3>{now.name} <small lang="en">{now.en}</small></h3><p>{now.role}</p>
        <dl><div><dt>Décide</dt><dd>{now.decides}</dd></div><div><dt>À l’examen</dt><dd>{now.trap}</dd></div></dl>
        <p className="at-go">Le voir au travail : {now.offices.map((o, i) => <span key={o.href}>{i > 0 && ", "}<Link href={o.href}>{o.label}</Link></span>)}</p>
      </div>
    </div>
  );
}
