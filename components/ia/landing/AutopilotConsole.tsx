"use client";

import { useEffect, useRef, useState } from "react";

/**
 * The hero's illustration (Ben, 08/11, from the validated prototype; reduced
 * on 30/11 to his visual): the autopilot card of a small business. The
 * curve draws and the done tasks arrive one by one.
 * An illustration of what each participant builds at J6, said under it.
 * Everything is shown at rest; the loop only replays it.
 */
const CHECKS = ["Relances de devis envoyées", "Facture envoyée", "Rapport de la semaine prêt"] as const;
const LOOP_MS = 9000;
const LINE_MS = 1100;

export function AutopilotConsole() {
  const [shown, setShown] = useState<number>(CHECKS.length);
  const [run, setRun] = useState(0);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const play = () => {
      timers.current.forEach(window.clearTimeout);
      setShown(0);
      setRun((r) => r + 1);
      timers.current = CHECKS.map((_, k) => window.setTimeout(() => setShown(k + 1), 900 + k * LINE_MS));
    };
    const start = window.setTimeout(play, 1200);
    const loop = window.setInterval(play, LOOP_MS);
    return () => { window.clearTimeout(start); window.clearInterval(loop); timers.current.forEach(window.clearTimeout); };
  }, []);

  const count = shown >= 3 ? 13 : shown >= 2 ? 12 : 11;
  return (
    <div className="live-zone">
      <div className="autopilot" aria-label="Exemple : le pilote automatique d’une entreprise">
        <div className="ap-bar"><b>Pilote automatique</b></div>
        <div className="ap-body">
          <div className="ap-goal">
            <div className="ap-goal-head"><span>Objectif · 20 commandes</span><b>{count} · en avance</b></div>
            <svg viewBox="0 0 300 92" role="img" aria-label="Courbe cible et commandes du mois">
              <line x1="8" y1="84" x2="292" y2="84" stroke="#1E3550" strokeWidth="1" />
              <polyline points="8,84 100,66 200,40 292,10" fill="none" stroke="#2F6FB5" strokeWidth="2.5" strokeDasharray="5 4" />
              <polyline key={run} className={run ? "ap-line run" : "ap-line"} points="8,84 40,80 80,68 120,58 150,50 180,38" fill="none" stroke="#17B890" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="180" cy="38" r="4.5" fill="#17B890" />
            </svg>
          </div>
          <ul className="ap-checks">
            {CHECKS.map((text, k) => (
              <li key={text} className={k < shown ? undefined : "off"}><span className="tick" aria-hidden>✓</span>{text}</li>
            ))}
          </ul>
        </div>
      </div>
      <p className="note">Illustration : ce que chacun construit à la J6.</p>
    </div>
  );
}
