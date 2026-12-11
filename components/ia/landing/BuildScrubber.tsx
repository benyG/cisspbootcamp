"use client";

import { useEffect, useRef, useState } from "react";

import { EXAMPLES, type ExampleKey } from "@/lib/ia-landing";

/**
 * The programme (Ben, 05/11; two examples 08/11): pick a journée, see what
 * you ask the AI, what you know afterwards, and an example project
 * on a phone where what is still on the plan is blue and what runs is white.
 * Tours J1 to J6 for Kofi, then for an internal support service, and again, until the reader takes over.
 */
export type ScrubDay = { n: number; title: string; text: string; short: string; skills: readonly string[]; outcome?: string };

const ORDER: ExampleKey[] = ["kofi", "support"];

export function BuildScrubber({ days }: { days: readonly ScrubDay[] }) {
  const [{ who, index }, setStep] = useState<{ who: ExampleKey; index: number }>({ who: "kofi", index: 0 });
  const prompt = EXAMPLES[who].prompts[index] ?? "";
  const [typed, setTyped] = useState(prompt.length);
  const touring = useRef(true);
  const still = useRef(false);
  const day = days[index]!;

  // J1 to J6 for one example, then the other, and again.
  useEffect(() => {
    still.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (still.current) return;
    const timer = window.setInterval(() => {
      if (!touring.current) return;
      setStep((s) => (s.index < days.length - 1 ? { ...s, index: s.index + 1 } : { who: ORDER[(ORDER.indexOf(s.who) + 1) % ORDER.length]!, index: 0 }));
    }, 5200);
    return () => window.clearInterval(timer);
  }, [days.length]);

  // Types the journée's prompt, as in the terminal.
  useEffect(() => {
    if (still.current) { setTyped(prompt.length); return; }
    setTyped(0);
    const timer = window.setInterval(() => setTyped((n) => { if (n >= prompt.length) { window.clearInterval(timer); return n; } return n + 1; }), 22);
    return () => window.clearInterval(timer);
  }, [prompt]);

  const pick = (i: number) => { touring.current = false; setStep((s) => ({ ...s, index: i })); };
  // Picking an example starts its tour from J1; the tour goes on by itself.
  const choose = (k: ExampleKey) => { setStep({ who: k, index: 0 }); touring.current = !still.current; };

  return (
    <>
      <div className="examples" role="group" aria-label="Le projet d’exemple">
        {ORDER.map((k) => <button key={k} type="button" aria-pressed={who === k} onClick={() => choose(k)}>{EXAMPLES[k].tab}</button>)}
      </div>
      <div className="days" role="tablist" aria-label={`Les ${days.length} journées`}>
        {days.map((d, i) => (
          <button key={d.n} type="button" role="tab" id={`journee-${d.n}`} aria-selected={i === index} aria-controls="journee-panel" className={"day" + (i < index ? " done" : "") + (d.n === days.length ? " last" : "")} onClick={() => pick(i)}>
            <b>J{d.n}</b><span>{d.short}</span>
          </button>
        ))}
      </div>
      <div className="progress" aria-hidden="true"><i style={{ width: `${((index + 1) / days.length) * 100}%` }} /></div>

      <div className="build" onPointerDown={() => { touring.current = false; }}>
        <div className="day-copy" role="tabpanel" id="journee-panel" aria-labelledby={`journee-${day.n}`}>
          <span className="label">Journée {day.n} sur {days.length}</span>
          <h3>{day.title}</h3>
          <p>{day.text}</p>
          <span className="label" style={{ display: "block", marginTop: 18 }}>Ce que vous demandez à l’IA</span>
          <div className="prompt" style={{ marginTop: 8 }}>
            <span className="who">vous ›</span> {prompt.slice(0, typed)}<span className="caret" aria-hidden="true" />
          </div>
          <span className="label" style={{ display: "block", marginTop: 18 }}>Compétences visées</span>
          <ul className="delivered" style={{ marginTop: 8 }}>{day.skills.map((s) => <li key={s}>{s}</li>)}</ul>
          {day.outcome && <div className="training-deliverable"><b>Réalisation visée</b><span>{day.outcome}</span></div>}
          <p className="example-tag">{EXAMPLES[who].note} Les étapes sont celles du programme.</p>
        </div>

        <div className="phone" aria-label={`Le projet d’exemple à la fin de la journée ${day.n}`}>
          <div className="screen">
            {EXAMPLES[who].steps.map(([plan, result, status], i) => {
              const built = i <= index;
              return (
                <div key={plan} className={"part" + (i === index ? " fresh" : "")} data-state={built ? "built" : "plan"} data-plan={plan}>
                  <div className="rows"><div><b>{result}</b><span className="pill">{status}</span></div></div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </>
  );
}
