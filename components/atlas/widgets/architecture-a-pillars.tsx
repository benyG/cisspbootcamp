"use client";

import { useState } from "react";

import { CORAL, GREEN, INK, INK2, STEEL } from "../person";
import { Box, Check, Read } from "./kit";

/** Every decision helps some pillars and costs others: tick a few, see who pays. */

const PILLARS = ["Sécurité", "Fiabilité", "Exploitation", "Performance", "Coût", "Durabilité"] as const;
type Pillar = (typeof PILLARS)[number];
const DECISIONS: { id: string; name: string; effect: Partial<Record<Pillar, number>> }[] = [
  { id: "region", name: "Une seconde région, toujours allumée", effect: { Fiabilité: 2, Performance: 1, Coût: -2, Exploitation: -1, Durabilité: -1 } },
  { id: "inspect", name: "Inspecter tout le trafic", effect: { Sécurité: 2, Performance: -1, Coût: -1 } },
  { id: "logs", name: "Garder treize mois de journaux", effect: { Sécurité: 1, Coût: -1 } },
  { id: "pipeline", name: "Un seul chemin de livraison, automatique", effect: { Exploitation: 2, Sécurité: 1, Fiabilité: 1, Coût: -1 } },
  { id: "night", name: "Éteindre les essais la nuit", effect: { Coût: 2, Durabilité: 1 } },
];
const STEP = 20, MIDDLE = 215;

export function Piliers() {
  const [on, setOn] = useState<string[]>(["region"]);
  const chosen = DECISIONS.filter((d) => on.includes(d.id));
  const scores = PILLARS.map((name) => ({ name, value: chosen.reduce((sum, d) => sum + (d.effect[name] ?? 0), 0) }));
  const names = (test: (v: number) => boolean) => scores.filter((s) => test(s.value)).map((s) => s.name.toLowerCase());
  const up = names((v) => v > 0), down = names((v) => v < 0);
  const list = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} et ${l[l.length - 1]}` : l[0]);
  const word = (v: number) => (v > 0 ? `+${v}` : v < 0 ? `−${-v}` : "0");
  return (
    <Box note="Les points sont inventés, pour montrer le sens des effets. Dans une vraie revue, on mesure : minutes d’arrêt, dollars, temps de réponse.">
      <div>{DECISIONS.map((d) => <Check key={d.id} label={d.name} checked={on.includes(d.id)} onChange={(v) => setOn(v ? [...on, d.id] : on.filter((id) => id !== d.id))} />)}</div>
      <svg viewBox="0 0 330 178" role="img" aria-label={scores.map((s) => `${s.name} : ${word(s.value)}`).join(", ")} style={{ display: "block", width: "100%", maxWidth: 460 }}>
        <path d={`M${MIDDLE} 4 V174`} stroke={INK} strokeWidth="2" />
        {scores.map((s, i) => { const y = 6 + i * 29, w = Math.abs(s.value) * STEP; return (
          <g key={s.name}>
            <text x="4" y={y + 16} fontSize="13.5" fontWeight="700" fill={INK}>{s.name}</text>
            {s.value === 0 ? <circle cx={MIDDLE} cy={y + 11} r="5" fill={STEEL} stroke={INK} strokeWidth="1.5" /> : <rect x={s.value > 0 ? MIDDLE : MIDDLE - w} y={y} width={w} height="22" rx="4" fill={s.value > 0 ? GREEN : CORAL} stroke={INK} strokeWidth="1.5" />}
            <text x={s.value < 0 ? MIDDLE - w - 6 : MIDDLE + w + 8} y={y + 16} textAnchor={s.value < 0 ? "end" : "start"} fontSize="13" fontWeight="700" fill={INK2}>{word(s.value)}</text>
          </g>
        ); })}
      </svg>
      {chosen.length === 0 ? <Read title="Rien n’est décidé.">Le dessin reste comme il est, avec ses risques. Cochez une décision pour voir qui gagne et qui paie.</Read>
        : down.length === 0 ? <Read title={`Tout le monde y gagne${chosen.length === 1 ? ", ici" : ""}.`}>{`On gagne côté ${list(up)}, et aucun pilier ne recule. Ces décisions-là se prennent en premier : elles n’opposent personne.`}</Read>
          : <Read title={up.length ? `On gagne côté ${list(up)}, on perd côté ${list(down)}.` : `Ici, on ne fait que perdre : ${list(down)}.`} tone="warn">{chosen.length === DECISIONS.length ? "Tout cocher n’est pas choisir. Le métier dit quel recul il accepte, et la revue le garde par écrit." : "Ce n’est pas une faute, c’est un compromis. Celui qui porte le risque l’accepte ou demande autre chose, et sa réponse est écrite."}</Read>}
    </Box>
  );
}
