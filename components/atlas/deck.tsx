"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { useAtlas } from "./store";

export type Card = { id: string; room: string; front: string; name: string; short: string; keep: string[]; href: string };
type Pick = "new" | "again" | "all";

const mix = (list: Card[]) => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
};

/** Question, silence, answer, honest mark. Cards marked "again" come back at the end of the pile. */
export function Deck({ cards }: { cards: Card[] }) {
  const { marks, mark } = useAtlas();
  const [pile, setPile] = useState<Card[] | null>(null);
  const [turned, setTurned] = useState(false);
  const [score, setScore] = useState({ known: 0, again: 0 });
  const face = useRef<HTMLDivElement>(null);
  const card = pile?.[0];
  const groups: Record<Pick, Card[]> = { new: cards.filter((c) => !marks[c.id]), again: cards.filter((c) => marks[c.id] === "again"), all: cards };

  const start = (pick: Pick) => { setPile(mix(groups[pick])); setTurned(false); setScore({ known: 0, again: 0 }); };
  const answer = (known: boolean) => {
    if (!card || !pile) return;
    mark(card.id, known ? "known" : "again");
    setScore((s) => ({ known: s.known + Number(known), again: s.again + Number(!known) }));
    setPile(known ? pile.slice(1) : [...pile.slice(1), card]);
    setTurned(false);
  };
  useEffect(() => { if (card) face.current?.focus(); }, [card]);

  if (!pile) {
    return (
      <div className="at-start">
        <p>Répondez à voix haute, puis retournez la carte. Soyez honnête : ce que vous marquez reste sur cet appareil.</p>
        <button type="button" onClick={() => start("new")} disabled={!groups.new.length}><b>{groups.new.length}</b>jamais vues</button>
        <button type="button" onClick={() => start("again")} disabled={!groups.again.length}><b>{groups.again.length}</b>à revoir</button>
        <button type="button" onClick={() => start("all")}><b>{groups.all.length}</b>toutes</button>
      </div>
    );
  }
  if (!card) {
    return (
      <div className="at-start" role="status">
        <p><b>Pile terminée.</b> {score.known} carte{score.known > 1 ? "s" : ""} maîtrisée{score.known > 1 ? "s" : ""}{score.again ? `, après ${score.again} hésitation${score.again > 1 ? "s" : ""}` : " du premier coup"}.</p>
        <button type="button" onClick={() => setPile(null)}>Choisir une autre pile</button>
      </div>
    );
  }
  return (
    <div className="at-deck">
      <p className="at-hint">{pile.length} carte{pile.length > 1 ? "s" : ""} dans la pile</p>
      <div className="at-card" data-turned={turned || undefined} ref={face} tabIndex={-1}>
        <small>{card.room}</small><h2>{card.front}</h2>
        {turned ? (
          <div className="at-back"><strong>{card.name}</strong><p>{card.short}</p><ul>{card.keep.map((k) => <li key={k}>{k}</li>)}</ul><Link href={card.href}>Ouvrir la fiche</Link></div>
        ) : <button type="button" className="at-turn" onClick={() => setTurned(true)}>Retourner la carte</button>}
      </div>
      {turned && <div className="at-marks"><button type="button" data-mark="again" onClick={() => answer(false)}>À revoir</button><button type="button" data-mark="known" onClick={() => answer(true)}>Je savais</button></div>}
      <button type="button" className="at-quit" onClick={() => setPile(null)}>Arrêter</button>
    </div>
  );
}
