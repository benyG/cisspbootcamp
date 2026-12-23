"use client";

import { AppWindow, BadgeCheck, BookOpen, Globe, KeyRound, Pause, Play, Server, Shuffle, Smartphone, User } from "lucide-react";
import Link from "next/link";
import { type CSSProperties, useEffect, useMemo, useState } from "react";

import { MODEL_NAMES, MODEL_ORDER, MODEL_READS, PEOPLE, RESOURCES, LEVELS, type Request, decide } from "@/lib/atlas/decision";
import type { Actor, DecisionModel, Diagram } from "@/lib/atlas/types";

import { Cover } from "./controls";
import { useAtlas } from "./store";

const ICONS = { person: User, browser: Globe, server: Server, key: KeyRound, phone: Smartphone, badge: BadgeCheck, book: BookOpen, app: AppWindow } as const;

/** Steps that can be played, or walked one by one. */
function useSteps(count: number, delay: number) {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => (step >= count - 1 ? setPlaying(false) : setStep(step + 1)), delay);
    return () => clearTimeout(timer);
  }, [playing, step, count, delay]);
  return {
    step, playing,
    go: (n: number) => { setPlaying(false); setStep(Math.max(0, Math.min(count - 1, n))); },
    play: () => { if (playing) return setPlaying(false); if (step >= count - 1) setStep(0); setPlaying(true); },
  };
}

function Player({ step, count, playing, go, play }: { step: number; count: number; playing: boolean; go: (n: number) => void; play: () => void }) {
  return (
    <div className="at-player">
      <button type="button" onClick={() => go(step - 1)} disabled={step === 0}>Précédent</button>
      <button type="button" className="at-play" onClick={play}>{playing ? <Pause aria-hidden className="size-4" /> : <Play aria-hidden className="size-4" />}{playing ? "Pause" : "Dérouler"}</button>
      <button type="button" onClick={() => go(step + 1)} disabled={step === count - 1}>Suivant</button>
      <span>Étape {step + 1} sur {count}</span>
    </div>
  );
}

/** Who says what to whom, in order. */
function Exchange({ actors, steps }: { actors: Actor[]; steps: { from: string; to: string; label: string; detail: string }[] }) {
  const player = useSteps(steps.length, 2600);
  const at = (id: string) => ((actors.findIndex((a) => a.id === id) + 0.5) / actors.length) * 100;
  const now = steps[player.step];
  return (
    <div className="at-exchange" style={{ "--n": actors.length } as CSSProperties}>
      <ul className="at-actors">
        {actors.map((a) => { const Icon = ICONS[a.icon]; return <li key={a.id} data-on={now.from === a.id || now.to === a.id || undefined}><i><Icon aria-hidden /></i><span>{a.name}</span></li>; })}
      </ul>
      <ol className="at-lanes">
        {actors.map((a) => <span key={a.id} className="at-lane" style={{ left: `${at(a.id)}%` }} aria-hidden />)}
        {steps.map((s, i) => {
          const from = at(s.from), to = at(s.to), self = s.from === s.to;
          const left = Math.min(from, to), width = Math.abs(to - from);
          const names = `${actors.find((a) => a.id === s.from)!.name} vers ${actors.find((a) => a.id === s.to)!.name}`;
          return (
            <li key={i} data-state={i === player.step ? "now" : i < player.step ? "past" : "next"}>
              <button type="button" onClick={() => player.go(i)} aria-current={i === player.step ? "step" : undefined}>
                <span className="at-label" style={{ "--mid": `${(from + to) / 2}%` } as CSSProperties}><b>{i + 1}</b>{s.label}<span className="sr-only"> ({self ? actors.find((a) => a.id === s.from)!.name : names})</span></span>
                {self
                  ? <span className="at-self" style={{ left: `${from}%` }} aria-hidden />
                  : <span className="at-arrow" data-back={to < from || undefined} style={{ left: `${left}%`, width: `${width}%` }} aria-hidden><i /></span>}
              </button>
              <p className="at-detail"><Cover>{s.detail}</Cover></p>
            </li>
          );
        })}
      </ol>
      <Player {...player} count={steps.length} />
    </div>
  );
}

/** A sequence to read, then to put back in order from memory. */
function Flow({ steps, loop }: { steps: { title: string; text: string }[]; loop?: boolean }) {
  const player = useSteps(steps.length, 2200);
  const [order, setOrder] = useState<number[] | null>(null);
  const [found, setFound] = useState(0);
  const [miss, setMiss] = useState<number | null>(null);

  const start = () => {
    const mixed = steps.map((_, i) => i);
    for (let i = mixed.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [mixed[i], mixed[j]] = [mixed[j], mixed[i]]; }
    if (mixed.every((v, i) => v === i)) mixed.reverse();
    setOrder(mixed); setFound(0); setMiss(null);
  };

  if (order) {
    const over = found === steps.length;
    return (
      <div className="at-flow">
        <p className="at-hint" aria-live="polite">{over ? "Tout est dans l’ordre." : miss !== null ? `Pas encore « ${steps[miss].title} ». Qu’est-ce qui vient avant ?` : `Touchez les étapes dans l’ordre : la numéro ${found + 1}.`}</p>
        <ol className="at-steps" data-game>
          {order.map((i) => (
            <li key={i} data-state={i < found ? "past" : miss === i ? "miss" : "next"}>
              <button type="button" disabled={i < found} onClick={() => { if (i === found) { setFound(found + 1); setMiss(null); } else setMiss(i); }}><b>{i < found ? i + 1 : "?"}</b><strong>{steps[i].title}</strong></button>
            </li>
          ))}
        </ol>
        <div className="at-player"><button type="button" onClick={start}>Mélanger encore</button><button type="button" onClick={() => setOrder(null)}>Revenir au schéma</button></div>
      </div>
    );
  }
  return (
    <div className="at-flow">
      <ol className="at-steps" data-loop={loop || undefined}>
        {steps.map((s, i) => (
          <li key={s.title} data-state={i === player.step ? "now" : i < player.step ? "past" : "next"}>
            <button type="button" onClick={() => player.go(i)} aria-current={i === player.step ? "step" : undefined}><b>{i + 1}</b><strong>{s.title}</strong></button>
            <p><Cover>{s.text}</Cover></p>
          </li>
        ))}
      </ol>
      {loop && <p className="at-loop">Puis on recommence : c’est un cycle.</p>}
      <Player {...player} count={steps.length} />
      <button type="button" className="at-game" onClick={start}><Shuffle aria-hidden className="size-4" />Remettre dans l’ordre de mémoire</button>
    </div>
  );
}

function Compare({ columns, rows }: { columns: string[]; rows: { label: string; cells: string[] }[] }) {
  return (
    <table className="at-compare" style={{ "--n": columns.length } as CSSProperties}>
      <thead><tr><th scope="col"><span className="sr-only">Critère</span></th>{columns.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
      <tbody>
        {rows.map((r) => <tr key={r.label}><th scope="row">{r.label}</th>{r.cells.map((c, i) => <td key={i} data-col={columns[i]}><Cover label="Voir">{c}</Cover></td>)}</tr>)}
      </tbody>
    </table>
  );
}

/** Error rates of an imagined reader, 0 to 100 on the sensitivity slider. */
const far = (s: number) => 50 * Math.exp(-s / 21);
const frr = (s: number) => 50 * Math.exp(-(100 - s) / 21);

function Crossover() {
  const [s, setS] = useState(50);
  const x = (v: number) => 34 + v * 3.1;
  const y = (v: number) => 168 - v * 2.8;
  const line = (f: (v: number) => number) => Array.from({ length: 51 }, (_, i) => `${i ? "L" : "M"}${x(i * 2).toFixed(1)} ${y(f(i * 2)).toFixed(1)}`).join(" ");
  const wrongIn = far(s), rightOut = frr(s);
  const advice = Math.abs(s - 50) < 4
    ? "Vous êtes au point de croisement (CER) : les deux erreurs sont égales. Il sert à comparer deux lecteurs."
    : s > 50 ? "Réglage sévère : peu d’intrus, mais des employés bloqués. Le bon choix pour une salle des serveurs." : "Réglage souple : l’entrée est fluide, mais un intrus peut passer. Acceptable pour une cantine, pas pour un coffre.";
  return (
    <div className="at-crossover">
      <svg viewBox="0 0 360 200" role="img" aria-label="Deux courbes : les faux accès baissent quand la sensibilité monte, les faux rejets augmentent">
        <path d="M34 20 V168 H346" fill="none" stroke="#9fb0bb" strokeWidth="2" />
        <text x="34" y="13" className="at-axis">erreurs</text><text x="346" y="186" textAnchor="end" className="at-axis">sensibilité du lecteur</text>
        <path d={line(far)} fill="none" stroke="#e2725b" strokeWidth="4" strokeLinecap="round" /><path d={line(frr)} fill="none" stroke="#0f8e73" strokeWidth="4" strokeLinecap="round" />
        <text x="62" y="44" className="at-curve" fill="#a83f29">FAR<tspan x="70" dy="14">un intrus entre</tspan></text><text x="318" y="44" textAnchor="end" className="at-curve" fill="#0d6d5b">FRR<tspan x="308" dy="14">un employé dehors</tspan></text>
        <circle cx={x(50)} cy={y(far(50))} r="6" fill="#fff" stroke="#071a33" strokeWidth="3" />
        <path d={`M${x(s)} 24 V168`} stroke="#071a33" strokeWidth="2" strokeDasharray="4 4" /><circle cx={x(s)} cy={y(wrongIn)} r="5" fill="#e2725b" /><circle cx={x(s)} cy={y(rightOut)} r="5" fill="#0f8e73" />
        <text x={x(50)} y={y(far(50)) - 14} textAnchor="middle" className="at-curve" fill="#071a33" stroke="#fff" strokeWidth="5" paintOrder="stroke">CER</text>
      </svg>
      <label>Sensibilité du lecteur<input type="range" min="0" max="100" value={s} onChange={(e) => setS(Number(e.target.value))} aria-valuetext={`${s} sur 100`} /></label>
      <dl><div data-kind="far"><dt>Faux accès</dt><dd>{wrongIn.toFixed(1).replace(".", ",")} %</dd></div><div data-kind="frr"><dt>Faux rejets</dt><dd>{rightOut.toFixed(1).replace(".", ",")} %</dd></div></dl>
      <p aria-live="polite">{advice}</p><small>Courbes d’illustration, pas celles d’un produit réel.</small>
    </div>
  );
}

const MATRIX: Record<string, Record<string, string>> = {
  awa: { dossier: "lire, écrire", comptes: "", planning: "lire, écrire" },
  idriss: { dossier: "", comptes: "lire, écrire", planning: "" },
  sena: { dossier: "", comptes: "", planning: "lire" },
};

function Matrix() {
  const [pick, setPick] = useState<{ kind: "row" | "col"; id: string }>({ kind: "col", id: "dossier" });
  const person = PEOPLE.find((p) => p.id === pick.id), resource = RESOURCES.find((r) => r.id === pick.id);
  const lit = (p: string, r: string) => (pick.kind === "row" ? p === pick.id : r === pick.id);
  const list = pick.kind === "row"
    ? RESOURCES.filter((r) => MATRIX[pick.id][r.id]).map((r) => `${r.name} : ${MATRIX[pick.id][r.id]}`)
    : PEOPLE.filter((p) => MATRIX[p.id][pick.id]).map((p) => `${p.name} : ${MATRIX[p.id][pick.id]}`);
  return (
    <div className="at-matrix">
      <p className="at-hint">Touchez une ressource pour lire sa colonne, une personne pour lire sa ligne.</p>
      <table>
        <thead><tr><td />{RESOURCES.map((r) => <th key={r.id} scope="col"><button type="button" aria-pressed={pick.kind === "col" && pick.id === r.id} onClick={() => setPick({ kind: "col", id: r.id })}>{r.name}</button></th>)}</tr></thead>
        <tbody>{PEOPLE.map((p) => <tr key={p.id}><th scope="row"><button type="button" aria-pressed={pick.kind === "row" && pick.id === p.id} onClick={() => setPick({ kind: "row", id: p.id })}>{p.name}</button></th>{RESOURCES.map((r) => <td key={r.id} data-lit={lit(p.id, r.id) || undefined}>{MATRIX[p.id][r.id] || <span aria-label="aucun droit">—</span>}</td>)}</tr>)}</tbody>
      </table>
      <p className="at-read" aria-live="polite"><b>{pick.kind === "col" ? `ACL de « ${resource?.name} »` : `Capacités de ${person?.name}`}</b> {list.join(" · ")}</p>
    </div>
  );
}

const OUTCOME = { ouvert: "La porte s’ouvre", preuve: "Une preuve de plus", ferme: "La porte reste fermée" } as const;

/** The same request under the six models. */
function Decision({ model, base }: { model: DecisionModel; base: string }) {
  const [request, setRequest] = useState<Request>({ person: "awa", resource: "dossier", shared: false, night: false, managed: true });
  const { hide } = useAtlas();
  const [guess, setGuess] = useState(false);
  const verdict = useMemo(() => decide(model, request), [model, request]);
  const reads = MODEL_READS[model];
  const person = PEOPLE.find((p) => p.id === request.person)!, resource = RESOURCES.find((r) => r.id === request.resource)!;
  const set = (patch: Partial<Request>) => { setRequest({ ...request, ...patch }); setGuess(false); };
  const secret = hide && !guess;
  const dim = (key: keyof Request) => (reads.includes(key) ? undefined : true);
  return (
    <div className="at-decision">
      <div className="at-form">
        <fieldset data-dim={dim("person")}><legend>Qui demande ?</legend>{PEOPLE.map((p) => <button key={p.id} type="button" aria-pressed={request.person === p.id} onClick={() => set({ person: p.id })}><b>{p.name}</b><small>{p.role} · habilitation {LEVELS[p.clearance].toLowerCase()}</small></button>)}</fieldset>
        <fieldset data-dim={dim("resource")}><legend>Pour lire quoi ?</legend>{RESOURCES.map((r) => <button key={r.id} type="button" aria-pressed={request.resource === r.id} onClick={() => set({ resource: r.id })}><b>{r.name}</b><small>{LEVELS[r.label]} · propriétaire : {PEOPLE.find((p) => p.id === r.owner)!.name}</small></button>)}</fieldset>
        <fieldset className="at-context"><legend>Dans quelles conditions ?</legend>
          <label data-dim={dim("shared")}><input type="checkbox" checked={request.shared} onChange={(e) => set({ shared: e.target.checked })} />Le propriétaire l’a ajouté à sa liste</label>
          <label data-dim={dim("night")}><input type="checkbox" checked={request.night} onChange={(e) => set({ night: e.target.checked })} />Il est 3 h du matin</label>
          <label data-dim={dim("managed")}><input type="checkbox" checked={!request.managed} onChange={(e) => set({ managed: !e.target.checked })} />L’appareil est inconnu</label>
        </fieldset>
      </div>
      <div className="at-verdict" data-outcome={secret ? "secret" : verdict.outcome} aria-live="polite">
        <svg viewBox="0 0 120 150" aria-hidden><path d="M10 146 V10 h100 v136" fill="none" stroke="#071a33" strokeWidth="8" /><rect x="18" y="18" width="84" height="128" fill="#cfe8f2" /><g className="at-leaf"><rect x="18" y="18" width="84" height="128" fill="#0f8e73" /><rect x="30" y="32" width="60" height="38" rx="3" fill="#0d6d5b" /><rect x="30" y="82" width="60" height="50" rx="3" fill="#0d6d5b" /><circle cx="92" cy="80" r="5" fill="#f6b73c" /></g><circle className="at-lamp" cx="60" cy="8" r="7" /></svg>
        <div>
          <small>{MODEL_NAMES[model]} · {person.name} veut lire {resource.name.charAt(0).toLowerCase() + resource.name.slice(1)}</small>
          {secret ? <button type="button" onClick={() => setGuess(true)}>Devinez, puis touchez pour voir</button> : <><strong>{OUTCOME[verdict.outcome]}</strong><p>{verdict.why}</p></>}
        </div>
      </div>
      {!secret && (
        <div className="at-models"><p>La même demande, jugée par les six modèles :</p>
          <ul>{MODEL_ORDER.map((m) => { const v = decide(m, request); return <li key={m}><Link href={`${base}/${m}`} data-outcome={v.outcome} aria-current={m === model ? "page" : undefined}><b>{MODEL_NAMES[m]}</b><span>{v.outcome === "ouvert" ? "ouvre" : v.outcome === "preuve" ? "vérifie" : "ferme"}</span></Link></li>; })}</ul>
        </div>
      )}
      <p className="at-hint">Les réglages grisés n’influencent pas ce modèle.</p>
    </div>
  );
}

export function DiagramView({ diagram, base }: { diagram: Diagram; base: string }) {
  switch (diagram.kind) {
    case "exchange": return <Exchange {...diagram} />;
    case "flow": return <Flow {...diagram} />;
    case "compare": return <Compare {...diagram} />;
    case "crossover": return <Crossover />;
    case "matrix": return <Matrix />;
    case "decision": return <Decision model={diagram.model} base={base} />;
  }
}
