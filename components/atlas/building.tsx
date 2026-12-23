"use client";

import Link from "next/link";
import { type ReactNode, useState } from "react";

import type { Department } from "@/lib/atlas/types";

import { ByOutline, Progress } from "./controls";

type Office = Pick<Department, "id" | "number" | "name" | "office" | "weights" | "links" | "open"> & { href: string; scene: ReactNode; notions: string[] };

const percent = (n: number) => `${String(n).replace(".", ",")} %`;

/** The head office cut open: pointing at an office shows what it gives to the others. */
export function Building({ offices, roof, lift }: { offices: Office[]; roof: ReactNode; lift: ReactNode }) {
  const [over, setOver] = useState<string | null>(null);
  const links = offices.find((o) => o.id === over)?.links ?? [];
  return (
    <div className="at-building" onMouseLeave={() => setOver(null)}>
      {roof}
      <div className="at-floors">
        <div className="at-lift" aria-hidden><div className="at-cab">{lift}</div></div>
        {offices.map((o) => {
          const link = links.find((l) => l.to === o.id);
          return (
            <Link key={o.id} href={o.href} className="at-office" data-over={over === o.id || undefined} data-linked={link ? true : undefined} data-quiet={over && over !== o.id && !link ? true : undefined}
              onMouseEnter={() => setOver(o.id)} onFocus={() => setOver(o.id)} onBlur={() => setOver(null)}>
              <span className="at-view">{o.scene}{link && <span className="at-bubble">{link.why}</span>}</span>
              <span className="at-plate">
                <b>{o.number}</b>
                <span><strong>{o.office}</strong><small>{o.name}</small></span>
                <em><ByOutline before={percent(o.weights["2024"])} after={percent(o.weights["2027"])} /><i>de l’examen</i></em>
              </span>
              <span className="at-lit">{o.open ? <Progress ids={o.notions} compact /> : "Aperçu, notions à venir"}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
