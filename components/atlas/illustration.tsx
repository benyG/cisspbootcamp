"use client";

import { useState } from "react";

import type { Illustration } from "@/lib/atlas/types";

import { Stage } from "./stage";
import { Widget } from "./widgets";

/** The door of a verdict: it opens, stays ajar or stays shut (data-outcome on a parent). */
export function DoorPicture() {
  return <svg viewBox="0 0 120 150" aria-hidden><path d="M10 146 V10 h100 v136" fill="none" stroke="#071a33" strokeWidth="8" /><rect x="18" y="18" width="84" height="128" fill="#cfe8f2" /><g className="at-leaf"><rect x="18" y="18" width="84" height="128" fill="#0f8e73" /><rect x="30" y="32" width="60" height="38" rx="3" fill="#0d6d5b" /><rect x="30" y="82" width="60" height="50" rx="3" fill="#0d6d5b" /><circle cx="92" cy="80" r="5" fill="#f6b73c" /></g><circle className="at-lamp" cx="60" cy="8" r="7" /></svg>;
}

const FAMILIES = [
  { id: "sais", name: "Je sais", proofs: ["Mot de passe", "Code PIN", "Question secrète"] },
  { id: "ai", name: "J’ai", proofs: ["Code du téléphone", "Clé de sécurité"] },
  { id: "suis", name: "Je suis", proofs: ["Empreinte", "Visage"] },
];
const familyOf = (proof: string) => FAMILIES.find((f) => f.proofs.includes(proof))!;

/** Two proofs, and the only question that counts: do they come from two families? */
function Factors() {
  const [picks, setPicks] = useState<string[]>(["Mot de passe", "Code PIN"]);
  const toggle = (p: string) => setPicks(picks.includes(p) ? picks.filter((x) => x !== p) : [...picks, p].slice(-2));
  const count = new Set(picks.map((p) => familyOf(p).id)).size;
  const [title, why] = picks.length < 2
    ? ["Il manque une preuve", "Choisissez deux preuves pour demander à entrer."]
    : count === 1
      ? ["Deux preuves, un seul facteur", `Les deux viennent de la famille « ${familyOf(picks[0]).name} ». Ce qui permet de prendre l’une permet souvent de prendre l’autre : la porte attend mieux.`]
      : ["Deux facteurs : la porte s’ouvre", picks.includes("Clé de sécurité")
        ? "Deux familles différentes. Et la clé de sécurité signe pour une adresse précise : un faux site n’obtient rien."
        : picks.includes("Code du téléphone")
          ? "Deux familles différentes. Restez prudent : un faux site peut demander ce code et l’utiliser aussitôt."
          : "Deux familles différentes. Le NIST ajoute une règle : une biométrie s’appuie toujours sur un objet que l’on possède, comme le téléphone qui la vérifie."];
  return (
    <div className="at-widget">
      <p className="at-hint">Touchez deux preuves. La porte s’ouvre-t-elle ?</p>
      <div className="at-families">{FAMILIES.map((f) => <fieldset key={f.id} data-on={picks.some((p) => familyOf(p).id === f.id) || undefined}><legend>{f.name}</legend>{f.proofs.map((p) => <button key={p} type="button" aria-pressed={picks.includes(p)} onClick={() => toggle(p)}>{p}</button>)}</fieldset>)}</div>
      <div className="at-verdict" data-outcome={count === 2 ? "ouvert" : picks.length < 2 ? "secret" : "ferme"} aria-live="polite"><DoorPicture /><div><strong>{title}</strong><p>{why}</p></div></div>
    </div>
  );
}

const ALPHABETS = [{ name: "minuscules", size: 26 }, { name: "+ majuscules et chiffres", size: 62 }, { name: "+ symboles", size: 95 }];
const YEAR = 31_557_600;
/** Half of the possibilities on average, at so many tries a second. */
export function guessTime(tries: number, perSecond: number): string {
  const s = tries / 2 / perSecond;
  const say = (n: number, one: string, many = `${one}s`) => { const v = Math.round(n); return `${v.toLocaleString("fr-FR")} ${v > 1 ? many : one}`; };
  if (s < 1) return "moins d’une seconde";
  if (s < 90) return say(s, "seconde");
  if (s < 5400) return say(s / 60, "minute");
  if (s < 129_600) return say(s / 3600, "heure");
  if (s < YEAR) return say(s / 86_400, "jour");
  if (s < YEAR * 1e6) return say(s / YEAR, "an");
  return s < YEAR * 1e9 ? "des millions d’années" : "des milliards d’années";
}

/** What really slows a guess: length, then the way the fingerprint is stored. No real password is typed here. */
function Strength() {
  const [length, setLength] = useState(8);
  const [alphabet, setAlphabet] = useState(2);
  const [known, setKnown] = useState(false);
  const tries = known ? 1e9 : ALPHABETS[alphabet].size ** length;
  const speeds = [{ name: "Base volée, empreinte rapide", note: "SHA-256, cent milliards d’essais par seconde", per: 1e11 }, { name: "Base volée, empreinte lente", note: "Argon2id, dix mille essais par seconde", per: 1e4 }];
  const bar = (per: number) => Math.max(3, Math.min(100, (Math.log10(tries / 2 / per + 1) / 15) * 100));
  const advice = known ? "Un mot connu, même décoré, est dans les listes. La longueur et les symboles n’y changent rien : c’est pour cela qu’on compare à une liste de blocage."
    : length >= 15 ? "Quinze caractères ou plus : la longueur fait le travail, même en minuscules. C’est le minimum du NIST quand le mot de passe est seul."
      : "Ajoutez des caractères plutôt que des symboles, et regardez les deux barres.";
  return (
    <div className="at-widget at-strength">
      <div>
        <label>Longueur : <b>{length} caractères</b><input type="range" min="4" max="24" value={length} disabled={known} onChange={(e) => setLength(Number(e.target.value))} /></label>
        <div className="at-switch" role="group" aria-label="Caractères utilisés">{ALPHABETS.map((a, i) => <button key={a.name} type="button" disabled={known} aria-pressed={alphabet === i} onClick={() => setAlphabet(i)}>{a.name}</button>)}</div>
        <label className="at-check"><input type="checkbox" checked={known} onChange={(e) => setKnown(e.target.checked)} />C’est un mot connu, un peu décoré (« Tamarin2026! »)</label>
      </div>
      <dl>{speeds.map((v) => <div key={v.name}><dt>{v.name}<small>{v.note}</small></dt><dd><i style={{ width: `${bar(v.per)}%` }} data-weak={tries / 2 / v.per < YEAR || undefined} /><b>{guessTime(tries, v.per)}</b></dd></div>)}</dl>
      <p className="at-read" aria-live="polite">{advice}</p>
      <small>Ordres de grandeur, pour un mot de passe tiré au hasard. Ne tapez jamais un vrai mot de passe dans un outil de ce genre : celui-ci n’en demande pas.</small>
    </div>
  );
}

export function IllustrationView({ illustration }: { illustration: Illustration }) {
  switch (illustration.kind) {
    case "stage": return <Stage cases={illustration.cases} />;
    case "factors": return <Factors />;
    case "strength": return <Strength />;
    case "widget": return <Widget floor={illustration.floor} name={illustration.name} />;
  }
}
