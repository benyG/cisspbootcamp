"use client";

import { Zap } from "lucide-react";
import { type ReactNode, useState } from "react";

import { BEAT } from "@/lib/atlas/stage-check";
import { fr } from "@/lib/atlas/typography";

import { Cover } from "../controls";
import { AMBER, BRIGHT, CORAL, INK, PEOPLE, Person, SOFT, STEEL, WHITE } from "../person";
import { Player, useFirstSight, usePlayer } from "../player";
import { PROPS, useBeat } from "../stage";

/**
 * One risk followed by the two schools at once: levels on the left, amounts on the
 * right, five questions in the same order. The second story takes the amount and
 * asks whether a measure is worth its price. Every figure is invented.
 */

const YELLOW = "#fbe08a";
/** From the highest to the lowest. `over`: where the level starts, in dollars a year. */
const LEVELS = [{ name: "Très élevé", over: "> 500 000 $", fill: CORAL }, { name: "Élevé", over: "> 100 000 $", fill: AMBER }, { name: "Moyen", over: "> 20 000 $", fill: YELLOW }, { name: "Faible", over: "> 5 000 $", fill: SOFT }, { name: "Très faible", over: "≤ 5 000 $", fill: "#7fd3bb" }];
/** Two grids that only part on their last threshold: the same 20 is not the same colour. */
const GRIDS = [{ name: "Grille A", max: [16, 12, 5, 2] }, { name: "Grille B", max: [20, 12, 5, 2] }];
const colour = (grid: number, score: number) => { const at = GRIDS[grid].max.findIndex((m) => score > m); return LEVELS[at < 0 ? 4 : at].fill; };

type Point = [x: number, y: number];
type Told = { title: string; text: string; here: string };
const thing = (prop: "server" | "disk" | "laptop" | "desk", state?: string) => PROPS[prop](state, { id: "", prop, x: 0, y: 0 });

function Put({ at: [x, y], shown = true, size = 1, children }: { at: Point; shown?: boolean; size?: number; children: ReactNode }) {
  return <g className="at-item" style={{ transform: `translate(${x}px, ${y}px)`, opacity: shown ? 1 : 0 }}><g transform={`scale(${size})`}>{children}</g></g>;
}

/** A bubble in the band above; `turn` replays its entrance. */
function Say({ at: [x, y], turn, small, children }: { at: Point; turn: string; small: boolean; children?: string }) {
  if (!children) return null;
  const w = children.length * (small ? 7.1 : 8) + 18;
  return <g transform={`translate(${x} ${y})`}><g key={turn} className="at-two-pop"><rect x={-w / 2} y="-13" width={w} height="26" rx="9" fill={INK} /><text y="5" textAnchor="middle" className="at-two-light">{children}</text></g></g>;
}

/** The scale in dollars. `on`: the level reached, `token`: the amount, laid on it. */
function Ladder({ at: [x, y], w, h, title, on, token, goal, dim }: { at: Point; w: number; h: number; title?: string; on?: number; token?: string; goal?: boolean; dim?: boolean }) {
  /** A tall level holds its threshold on a second line, and leaves the right side to the amount. */
  const tall = h > 50, side = x + w * (tall ? 0.74 : 0.47);
  return (
    <g className="at-fade" opacity={dim ? 0.4 : 1}>
      {title && <text x={x} y={y - 9} className="at-two-small">{title}</text>}
      {LEVELS.map((l, i) => <g key={l.name}><rect x={x} y={y + i * h} width={w} height={h - 2} rx="4" fill={l.fill} /><text x={x + 8} y={y + i * h + h / 2 + (tall ? -5 : 4)}>{l.name}</text><text x={tall ? x + 8 : x + w - 8} y={y + i * h + h / 2 + (tall ? 14 : 4)} textAnchor={tall ? "start" : "end"} className={tall ? "at-two-small" : undefined}>{fr(l.over)}</text></g>)}
      {on !== undefined && <rect x={x - 1} y={y - 1} width={w + 2} height={h} rx="5" className="at-two-ring" style={{ transform: `translateY(${on * h}px)` }} />}
      {token && <Put at={[side, y + (on ?? 0) * h + h / 2 - 1]}><rect x="-39" y="-10.5" width="78" height="21" rx="10" fill={INK} /><text y="4.5" textAnchor="middle" className="at-two-light">{fr(token)}</text></Put>}
      {goal && <g transform={`translate(${side} ${y + 4 * h + h / 2 - 1})`} className="at-two-pop"><rect x="-25" y="-10.5" width="50" height="21" rx="10" fill={WHITE} stroke={INK} strokeWidth="2" /><text y="4.5" textAnchor="middle">cible</text></g>}
    </g>
  );
}

/* First story: the same risk, two schools */

type School = Told & { row?: number; net: Net[] };
/** `left`, `right`: how many answers each school has given. The rest lasts one moment. */
type Net = { left?: number; right?: number; risk?: boolean; bad?: boolean; grid?: number; link?: boolean; say?: [left?: string, right?: string]; votes?: number[]; years?: number; part?: boolean; threat?: boolean; weak?: boolean; high?: boolean };

const ROWS: { name: string; left: [string, string]; right: [string, string] }[] = [
  { name: "Valeur", left: ["Très élevée", "le plus haut des trois"], right: ["AV = 500 000 $", "tout ce que l’on perdrait"] },
  { name: "Vraisemblance", left: ["Élevée : 4 sur 5", "1 fois en 1 à 5 ans"], right: ["ARO = 1 ÷ 3 = 0,33", "1 panne en 3 ans"] },
  { name: "Impact", left: ["Très élevé : 5 sur 5", "tout est à refaire"], right: ["SLE = 500 000 $", "AV × EF, EF = 100 %"] },
  { name: "Niveau", left: ["4 × 5 = 20", "un rang, sans unité"], right: ["ALE = 165 000 $", "SLE × ARO, par an"] },
  { name: "Priorité", left: ["", "selon la grille"], right: ["Élevé", "selon les seuils"] },
];

const SCHOOLS: School[] = [
  { title: "Un actif, deux façons de le regarder", text: "Les deux écoles étudient le même risque, avec les mêmes questions, dans le même ordre. L’une répond par des niveaux, l’autre par des montants.", here: "Un serveur porte les tarifs. Il ne contient aucune donnée personnelle, il est mal entretenu, et personne ne l’a jamais copié.", net: [{ say: ["Est-ce grave ?"] }, { say: ["Est-ce grave ?", "Combien ?"] }] },
  { title: "Ce que vaut l’actif", text: "Qualitative : on note chaque pilier et on retient le plus haut. Quantitative : on additionne tout ce que l’on perdrait. Le matériel est souvent la plus petite ligne.", here: "Pas plus de quatre heures d’arrêt : la disponibilité (D) l’emporte. En dollars : 20 000 de matériel, 400 000 de tarifs à refaire, 80 000 d’activité perdue.", row: 0, net: [{ high: true, left: 1 }, { say: [, "Matériel : 20 000 $"] }, { say: [, "Tarifs : 400 000 $"] }, { say: [, "Arrêt : 80 000 $"], right: 1 }] },
  { title: "Le risque, en une phrase", text: "Une menace profite d’une faiblesse et touche l’actif. On l’écrit avant de noter : une note sans phrase ne se discute pas.", here: "La menace : une panne matérielle. Les faiblesses : aucune copie, peu d’entretien.", net: [{ threat: true }, { threat: true, weak: true }, { threat: true, weak: true, risk: true, bad: true }] },
  { title: "La vraisemblance", text: "Qualitative : des experts choisissent un niveau, sur une échelle écrite d’avance. Quantitative : l’ARO, le nombre de fois par an, soit les événements divisés par les années.", here: "Une panne tous les trois ans. Sur l’échelle, « élevée » veut dire : une fois en un à cinq ans. En chiffres : 1 ÷ 3, soit 0,33.", row: 1, net: [{ votes: [3, 4, 5] }, { votes: [4, 4, 4], left: 2 }, { years: 2 }, { years: 3, right: 2 }] },
  { title: "L’impact", text: "Il se juge pour un seul incident, pas pour une année. EF est la part de la valeur qui disparaît. La SLE est le prix d’un incident : AV × EF.", here: "Sans copie, tout est à refaire : EF = 100 %. Une seule panne coûterait 500 000 $.", row: 2, net: [{ votes: [5, 5, 4] }, { votes: [5, 5, 5], left: 3 }, { part: true }, { part: true, right: 3 }] },
  { title: "Le niveau du risque", text: "Qualitative : vraisemblance × impact. Le résultat est un rang, il sert à classer. Quantitative : l’ALE, la perte moyenne par an, soit SLE × ARO.", here: "D’un côté, 4 × 5 = 20. De l’autre, 500 000 × 0,33 = 165 000 $ par an.", row: 3, net: [{ left: 4 }, { right: 4 }] },
  { title: "La priorité dépend de la grille", text: "Le même 20 est « très élevé » sur la grille A et « élevé » sur la grille B. La note ne décide donc rien seule : la direction fixe la grille et les seuils avant de noter.", here: "165 000 $ par an : « élevé » en dollars. La grille B dit la même chose, car ses seuils ont été réglés sur cette échelle.", row: 4, net: [{ left: 5, grid: 0, link: true, say: ["Grille A : rouge !"] }, { grid: 1, link: true, say: ["Grille B : orange"] }, { link: true, right: 5, say: [, "Orange aussi"] }] },
  { title: "Laquelle choisir ?", text: "Souvent les deux. La qualitative trie vite une longue liste, mais dépend de l’avis de chacun. La quantitative défend un budget, mais demande du temps et des données fiables.", here: "Deux cents risques triés en une semaine, puis cinq chiffrés pour la direction.", net: [{ say: ["200 risques, vite"] }, { say: ["200 risques, vite", "Les 5 plus lourds"] }] },
];

type Layout = {
  id: string; w: number; h: number; chips: Point[]; chipW: number; floor: number; server: Point; experts: Point[]; votes: Point[]; counter: Point; desk?: Point; figure: Point; say: [Point, Point]; hint: [Point, Point]; risk: [x: number, y: number, w: number, h: number];
  heads: [Point, Point]; rail: { x: number; w: number; h: number; dy: number; spine?: string }; rows: { y: number; gap: number; h: number; w: number; left: number; right: number };
  grid: { x: number; y: number; w: number; h: number }; ladder: { at: Point; w: number; h: number }; links?: [string, string];
};
const WIDE: Layout = {
  id: "large", w: 982, h: 532, chips: [[373, 14], [491, 14], [609, 14]], chipW: 110, floor: 146, server: [491, 146], experts: [[34, 146], [92, 146], [150, 146]], votes: [[34, 40], [92, 40], [150, 40]], counter: [948, 146], desk: [890, 146], figure: [776, 104], say: [[320, 62], [662, 62]], hint: [[320, 108], [662, 108]], risk: [491, 170, 600, 30],
  heads: [[206, 212], [776, 212]], rail: { x: 491, w: 128, h: 32, dy: 25, spine: "M491 226 V524" }, rows: { y: 228, gap: 60, h: 50, w: 172, left: 326, right: 656 },
  grid: { x: 34, y: 254, w: 36, h: 44 }, ladder: { at: [764, 254], w: 216, h: 44 }, links: ["M240 433 H227 V240 H160 V250", "M742 433 H753 V320 H760"],
};
const TALL: Layout = {
  id: "etroit", w: 360, h: 652, chips: [[59, 12], [180, 12], [301, 12]], chipW: 116, floor: 132, server: [180, 132], experts: [[20, 132]], votes: [[58, 98], [90, 98], [122, 98]], counter: [340, 132], figure: [266, 98], say: [[84, 44], [276, 44]], hint: [[96, 98], [264, 98]], risk: [180, 156, 356, 36],
  heads: [[89, 191], [271, 191]], rail: { x: 180, w: 112, h: 18, dy: -9 }, rows: { y: 228, gap: 56, h: 38, w: 174, left: 89, right: 271 },
  grid: { x: 32, y: 512, w: 29, h: 21 }, ladder: { at: [188, 512], w: 170, h: 21 },
};

/** What stays once every moment has been played; the rest belongs to the last one. */
const reached = (moments: Net[]) => moments.reduce<Net>((was, m) => ({ left: was.left, right: was.right, risk: was.risk, bad: was.bad, grid: was.grid, ...m }), {});

function Schools({ map, step, onRow }: { map: Layout; step: number; onRow: (row: number) => void }) {
  const now = SCHOOLS[step], beat = useBeat(step, now.net.length), turn = `${step}-${beat}`, small = map.id === "etroit";
  const net = reached([...SCHOOLS.slice(0, step).flatMap((s) => s.net), ...now.net.slice(0, beat + 1)]), { left = 0, right = 0, grid = 0 } = net;
  const { rows, rail, grid: g } = map, [rx, ry, rw, rh] = map.risk, [fx, fy] = map.figure;
  const look = (row: number) => (now.row === row ? "now" : left > row || right > row ? "past" : "next");
  const mark: Point = [g.x + 3.5 * g.w, g.y + g.h / 2];
  return (
    <svg viewBox={`0 -4 ${map.w} ${map.h + 4}`} className="at-risk-map at-two-map" data-map={map.id} aria-hidden focusable="false">
      <defs><marker id={`ecoles-${map.id}`} viewBox="0 0 10 10" refX="6" refY="5" markerWidth="11" markerHeight="11" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 0 L10 5 L0 10z" data-look="now" /></marker></defs>
      <rect y={map.floor - 4} width={map.w} height="6" rx="3" fill="#dfe5e3" />
      {["C faible", "I moyenne", "D très élevée"].map((t, i) => <g key={t} transform={`translate(${map.chips[i].join(" ")})`}><rect x={-map.chipW / 2} y="-12" width={map.chipW} height="24" rx="12" className="at-two-chip" data-on={(i === 2 && net.high) || undefined} /><text y="4.5" textAnchor="middle" className={i === 2 && net.high ? "at-two-light" : undefined}>{t}</text></g>)}
      {map.desk && <><Put at={map.desk} size={0.9}>{thing("desk")}</Put><Put at={[map.desk[0] - 8, map.desk[1] - 36]} size={0.9}>{thing("laptop")}</Put></>}
      {map.experts.map((at, i) => <Put key={i} at={at}><Person x={0} y={0} {...PEOPLE[(["samuel", "lina", "oumar"] as const)[i]]} /></Put>)}
      <Put at={map.counter}><Person x={0} y={0} {...PEOPLE.idriss} flip /></Put>
      <Put at={map.server} size={small ? 1 : 1.25}>{thing("server", net.bad ? "bad" : undefined)}</Put>
      {net.votes && map.votes.map(([x, y], i) => <g key={i} transform={`translate(${x} ${y})`}><g key={turn} className="at-two-pop"><rect x="-13" y="-17" width="26" height="34" rx="5" fill={WHITE} stroke={INK} strokeWidth="2.5" /><text y="6" textAnchor="middle" className="at-two-big">{net.votes![i]}</text></g></g>)}
      {net.years && [0, 1, 2].map((i) => { const hit = i === 2 && net.years === 3; return <g key={i} transform={`translate(${fx + (i - 1) * 40} ${fy})`}><rect x="-18" y="-20" width="36" height="40" rx="5" fill={hit ? CORAL : WHITE} stroke={INK} strokeWidth="2.2" /><text y="-5" textAnchor="middle" className="at-two-small">{`an ${i + 1}`}</text>{hit && <Zap x={-8} y={0} width={16} height={16} fill={AMBER} color={INK} strokeWidth={2} />}</g>; })}
      {net.part && <g transform={`translate(${fx} ${fy})`}><rect x="-50" y="-4" width="100" height="18" rx="5" fill="#dfe5e3" /><rect key={turn} x="-50" y="-4" width="100" height="18" rx="5" fill={CORAL} className="at-two-fill" /><text y="-11" textAnchor="middle">{fr("EF = 100 %")}</text></g>}
      {([["threat", "Menace", "une panne", CORAL], ["weak", "Faiblesse", "aucune copie", AMBER]] as const).map(([key, a, b, fill], i) => net[key] && <g key={key} transform={`translate(${map.hint[i].join(" ")})`}><g className="at-two-pop"><rect x="-52" y="-20" width="104" height="40" rx="9" fill={fill} stroke={INK} strokeWidth="2" /><text y="-4" textAnchor="middle" className="at-two-small">{a}</text><text y="12" textAnchor="middle">{b}</text></g></g>)}
      <Say at={map.say[0]} turn={turn} small={small}>{net.say?.[0] && fr(net.say[0])}</Say><Say at={map.say[1]} turn={turn} small={small}>{net.say?.[1] && fr(net.say[1])}</Say>
      <g className="at-fade" opacity={net.risk ? 1 : 0.25}><rect x={rx - rw / 2} y={ry - rh / 2} width={rw} height={rh} rx="9" fill={SOFT} stroke={net.risk ? BRIGHT : STEEL} strokeWidth="2.5" />{net.risk && (small ? ["Risque : perdre les données", "à cause d’une panne matérielle"].map((t, i) => <text key={t} x={rx} y={ry - 3 + i * 15} textAnchor="middle">{fr(t)}</text>) : <text x={rx} y={ry + 5} textAnchor="middle">{fr("Risque : perdre les données à cause d’une panne matérielle")}</text>)}</g>
      {[["Qualitative", "des niveaux"], ["Quantitative", "des montants"]].map(([a, b], i) => <text key={a} x={map.heads[i][0]} y={map.heads[i][1]} textAnchor="middle" className="at-two-head">{small ? `${a}` : `École ${a.toLowerCase()} : ${b}`}</text>)}
      {rail.spine && <path d={rail.spine} className="at-two-spine" />}
      {ROWS.map((r, i) => {
        const y = rows.y + i * rows.gap, l = look(i), py = y + rail.dy;
        const priority: [string, string] = [LEVELS[grid ? 1 : 0].name, r.left[1]];
        return (
          <g key={r.name} className="at-two-row" data-look={l} onClick={() => onRow(i)}>
            {([[rows.left, i === 4 ? priority : r.left, left > i], [rows.right, r.right, right > i]] as [number, [string, string], boolean][]).map(([x, [big, note], told]) => <g key={x}><rect x={x - rows.w / 2} y={y} width={rows.w} height={rows.h} rx="9" className="at-two-cell" />{told && <g className="at-two-pop"><text x={x} y={y + (small ? 16 : 21)} textAnchor="middle" className="at-two-value">{fr(big)}</text><text x={x} y={y + (small ? 31 : 39)} textAnchor="middle" className="at-two-small">{fr(note)}</text></g>}</g>)}
            <rect x={rail.x - rail.w / 2} y={py - rail.h / 2} width={rail.w} height={rail.h} rx={small ? 9 : 8} className="at-two-pill" /><text x={rail.x} y={py + 4.5} textAnchor="middle" className="at-two-name">{r.name}</text>
          </g>
        );
      })}
      <g className="at-fade" opacity={left > 1 ? 1 : 0.4}>
        <text x={g.x} y={g.y - 9} className="at-two-small">{GRIDS[grid].name}</text>
        {[5, 4, 3, 2, 1].flatMap((impact, r) => [1, 2, 3, 4, 5].map((odds, c) => { const score = impact * odds, x = g.x + c * g.w, y = g.y + r * g.h, aimed = left < 4 && ((left > 1 && odds === 4) || (left > 2 && impact === 5)); return <g key={score * 10 + odds}><rect x={x} y={y} width={g.w - 2} height={g.h - 2} rx="3" fill={colour(grid, score)} className="at-two-square" data-aimed={aimed || undefined} /><text x={x + g.w / 2 - 1} y={y + g.h / 2 + 4} textAnchor="middle" className="at-two-small">{score}</text></g>; }))}
        {[1, 2, 3, 4, 5].map((n) => <g key={n} className="at-two-axis"><text x={g.x - 7} y={g.y + (5 - n) * g.h + g.h / 2 + 4} textAnchor="middle">{n}</text><text x={g.x + (n - 0.5) * g.w} y={g.y + 5 * g.h + 13} textAnchor="middle">{n}</text></g>)}
        <text x={g.x + 2.5 * g.w} y={g.y + 5 * g.h + 29} textAnchor="middle" className="at-two-small">Vraisemblance</text><text transform={`translate(${g.x - 19} ${g.y + 2.5 * g.h}) rotate(-90)`} textAnchor="middle" className="at-two-small">Impact</text>
        {left > 3 && <Put at={mark}><g key={left > 4 ? grid : "x"} className="at-two-pop"><circle r={small ? 12 : 16} fill={INK} /><text y="4.5" textAnchor="middle" className="at-two-light">20</text></g></Put>}
      </g>
      <Ladder {...map.ladder} title={small ? "En dollars, par an" : "L’échelle en dollars, par an"} on={right > 4 ? 1 : undefined} dim={right < 4} />
      {map.links?.map((d, i) => (i ? right > 4 : net.link || left > 4) && <path key={d} d={d} className="at-two-link" markerEnd={`url(#ecoles-${map.id})`} />)}
    </svg>
  );
}

/* Second story: is the measure worth its price? */

type Money = { before?: number; after?: number; copy?: boolean; bars?: number; gain?: number; token?: 0 | 1; goal?: boolean; say?: [left?: string, right?: string] };
type Price = Told & { row?: number; net: Money[] };
const FIGURES = [["AV", "valeur", "500 000 $", "500 000 $"], ["EF", "part perdue", "100 %", "30 %"], ["SLE", "un incident", "500 000 $", "150 000 $"], ["ARO", "fois par an", "0,33", "0,33"], ["ALE", "perte par an", "165 000 $", "49 500 $"]];

const PRICE: Price[] = [
  { title: "Avant la mesure", text: "On repart de l’ALE. C’est ce que coûte, en moyenne, une année où l’on ne fait rien.", here: "165 000 $ par an. Certaines années zéro, une autre 500 000 $.", net: [{ before: 4 }, { before: 5, bars: 1, token: 0 }] },
  { title: "Ce que la mesure change", text: "Une sauvegarde n’empêche pas le disque de casser : l’ARO ne bouge pas. Elle réduit la part perdue, donc EF. Un matériel plus fiable ferait l’inverse.", here: "Une copie chaque nuit, avec un essai de restauration chaque mois. EF passe de 100 % à 30 % : la machine, quelques heures d’arrêt, la saisie du jour.", row: 1, net: [{ copy: true, say: ["Et si l’on copiait ?"] }, { after: 2 }, { after: 4 }] },
  { title: "Après la mesure", text: "La nouvelle ALE se calcule comme la première. C’est le risque résiduel : ce qui reste une fois la mesure en place.", here: "150 000 × 0,33 = 49 500 $ par an.", row: 4, net: [{ after: 5 }, { bars: 2, token: 1 }] },
  { title: "Le coût annuel de la mesure (ACS)", text: "En anglais, « annual cost of the safeguard ». On compte l’achat réparti sur sa durée de vie, les licences, l’entretien, les essais et le temps des équipes.", here: "Offre 1 : 100 000 $ par an, tout compris.", net: [{ bars: 3, say: ["Tout compris ?"] }] },
  { title: "La valeur de la mesure", text: "ALE avant, moins ALE après, moins coût annuel. Un résultat positif : elle évite plus qu’elle ne coûte.", here: "165 000 − 49 500 − 100 000 = 15 500 $ gagnés chaque année, en moyenne.", net: [{ gain: 1, say: ["Elle rapporte"] }] },
  { title: "Même protection, autre prix", text: "Un résultat négatif : la mesure coûte plus que ce qu’elle évite. On cherche moins cher, on transfère le risque, ou on l’accepte.", here: "Offre 2 : 150 000 $ par an. 165 000 − 49 500 − 150 000 = −34 500 $.", net: [{ bars: 4 }, { gain: 2, say: ["Trop chère"] }] },
  { title: "Rentable ne veut pas dire suffisant", text: "Le risque résiduel est l’ALE d’après, rien de plus. On le compare à la limite que la direction a fixée. L’écart montre ce qui reste à traiter.", here: "Il reste 49 500 $, la cible est 5 000 $ : l’écart est de 44 500 $. L’autre école le dit aussi : 4 × 5 = 20 devient 4 × 3 = 12, « moyen ».", net: [{ goal: true, say: [, "Encore trop haut"] }] },
  { title: "La direction décide", text: "Réduire encore, transférer, ou accepter ce reste par écrit. La loi ou la sécurité des personnes peut imposer une mesure, même quand le calcul est négatif.", here: "Nadège prend l’offre 1, assure une partie du reste, et signe pour ce qui demeure.", net: [{ say: [, "Offre 1, je signe"] }] },
];

type Books = { id: string; top: number; w: number; h: number; floor: number; counter: Point; desk?: Point; server: Point; copy: Point; boss: Point; say: [Point, Point]; table: { y: number; gap: number; h: number; label: number; cols: [number, number]; w: number }; bars: { base: number; unit: number; cols: [number, number, number]; w: number }; ladder: { at: Point; w: number; h: number } };
const WIDE_BOOKS: Books = {
  id: "large", top: 30, w: 982, h: 500, floor: 122, counter: [30, 122], desk: [88, 122], server: [470, 122], copy: [548, 122], boss: [950, 122], say: [[250, 60], [800, 60]],
  table: { y: 170, gap: 62, h: 50, label: 2, cols: [164, 280], w: 104 }, bars: { base: 470, unit: 1.32, cols: [418, 542, 666], w: 96 }, ladder: { at: [764, 170], w: 216, h: 60 },
};
const TALL_BOOKS: Books = {
  id: "etroit", top: -4, w: 360, h: 652, floor: 110, counter: [22, 110], server: [158, 110], copy: [212, 110], boss: [338, 110], say: [[86, 14], [274, 14]],
  table: { y: 138, gap: 35, h: 31, label: 2, cols: [160, 292], w: 124 }, bars: { base: 510, unit: 0.86, cols: [60, 180, 300], w: 104 }, ladder: { at: [2, 536], w: 356, h: 23 },
};
const LOSS = 49.5, BEFORE = 165, COSTS = [100, 150];

function Worth({ map, step, onRow }: { map: Books; step: number; onRow: (row: number) => void }) {
  const now = PRICE[step], beat = useBeat(step, now.net.length), turn = `${step}-${beat}`, small = map.id === "etroit";
  const net = [...PRICE.slice(0, step).flatMap((s) => s.net), ...now.net.slice(0, beat + 1)].reduce<Money>((was, m) => ({ ...was, say: undefined, ...m }), {});
  const { before = 0, after = 0, bars = 0, gain = 0 } = net, { table: t, bars: b } = map, up = (v: number) => b.base - v * b.unit;
  /** One slice of a bar: from `from` to `to`, in thousands, flat until it is told. */
  const slice = (key: string, x: number, from: number, to: number, fill: string, shown: boolean, amount: string, what: string, light?: boolean) => (
    <g key={key}><rect x={x - b.w / 2} width={b.w} y={shown ? up(to) : up(from)} height={shown ? (to - from) * b.unit : 0} fill={fill} className="at-two-bar" />{shown && <g className="at-two-pop"><text x={x} y={up((from + to) / 2) - 2} textAnchor="middle" className={light ? "at-two-light" : undefined}>{fr(amount)}</text><text x={x} y={up((from + to) / 2) + 14} textAnchor="middle" className={light ? "at-two-light" : "at-two-small"}>{what}</text></g>}</g>
  );
  return (
    <svg viewBox={`0 ${map.top} ${map.w} ${map.h - map.top}`} className="at-risk-map at-two-map" data-map={map.id} aria-hidden focusable="false">
      <rect y={map.floor - 4} width={map.w} height="6" rx="3" fill="#dfe5e3" />
      {map.desk && <><Put at={map.desk} size={0.9}>{thing("desk")}</Put><Put at={[map.desk[0] + 8, map.desk[1] - 36]} size={0.9}>{thing("laptop")}</Put></>}
      <Put at={map.counter}><Person x={0} y={0} {...PEOPLE.idriss} /></Put><Put at={map.boss}><Person x={0} y={0} {...PEOPLE.nadege} pose={step === PRICE.length - 1 ? "hold" : "stand"} flip /></Put>
      <Put at={map.server} size={small ? 1 : 1.25}>{thing("server", net.copy ? undefined : "bad")}</Put><Put at={map.copy} size={small ? 0.8 : 1} shown={Boolean(net.copy)}>{thing("disk")}</Put>
      {net.copy && <path d={`M${map.server[0] + 24} ${map.floor - 26} H${map.copy[0] - 26}`} className="at-wire" data-tone="ok" />}
      <Say at={map.say[0]} turn={turn} small={small}>{net.say?.[0] && fr(net.say[0])}</Say><Say at={map.say[1]} turn={turn} small={small}>{net.say?.[1] && fr(net.say[1])}</Say>
      {["Avant", "Après"].map((name, i) => <text key={name} x={t.cols[i]} y={t.y - 9} textAnchor="middle" className="at-two-head">{name}</text>)}
      {FIGURES.map(([name, what, was, is], i) => { const y = t.y + i * t.gap, mid = y + t.h / 2; return (
        <g key={name} className="at-two-row" data-look={now.row === i ? "now" : before > i ? "past" : "next"} onClick={() => onRow(i)}>
          <text x={t.label} y={mid - (small ? 2 : 3)} className="at-two-value">{name}</text><text x={t.label} y={mid + (small ? 12 : 15)} className="at-two-small">{what}</text>
          {[was, is].map((v, k) => { const told = (k ? after : before) > i, moved = k === 1 && told && was !== is; return <g key={k}><rect x={t.cols[k] - t.w / 2} y={y} width={t.w} height={t.h} rx="8" className="at-two-cell" data-moved={moved || undefined} />{told && <text x={t.cols[k]} y={mid + 5} textAnchor="middle" className="at-two-value at-two-pop">{fr(v)}</text>}</g>; })}
        </g>); })}
      <path d={`M${b.cols[0] - b.w / 2 - 6} ${b.base} H${b.cols[2] + b.w / 2 + 6}`} stroke={INK} strokeWidth="2.5" />
      {slice("avant", b.cols[0], 0, BEFORE, CORAL, bars > 0, "165 000 $", "perte")}
      {COSTS.map((cost, i) => { const x = b.cols[i + 1], shown = bars > 2 + i, top = LOSS + cost, won = gain > i; return (
        <g key={cost}>
          {slice("perte", x, 0, LOSS, AMBER, i ? shown : bars > 1, "49 500 $", "perte")}{slice("cout", x, LOSS, top, "#46688c", shown, `${cost} 000 $`, "coût", true)}
          {won && <g className="at-two-pop"><rect x={x - b.w / 2} y={up(Math.max(top, BEFORE))} width={b.w} height={Math.abs(BEFORE - top) * b.unit} fill={i ? CORAL : BRIGHT} /><text x={x} y={up(Math.max(top, BEFORE)) - 8} textAnchor="middle" className="at-two-value">{fr(i ? "−34 500 $" : "+15 500 $")}</text></g>}
        </g>); })}
      {bars > 1 && <path d={`M${b.cols[0] - b.w / 2} ${up(BEFORE)} H${b.cols[2] + b.w / 2 + 6}`} className="at-two-limit" />}
      {["Avant", "Offre 1", "Offre 2"].map((name, i) => <text key={name} x={b.cols[i]} y={b.base + 17} textAnchor="middle" className="at-fade" opacity={i === 0 || bars > i + (i === 2 ? 1 : 0) ? 1 : 0.35}>{name}</text>)}
      <Ladder {...map.ladder} title={small ? undefined : "Le risque, par an"} on={net.token === undefined ? undefined : net.token + 1} token={net.token === undefined ? undefined : net.token ? "49 500 $" : "165 000 $"} goal={net.goal} dim={net.token === undefined} />
    </svg>
  );
}

/* Both stories in one player */

const STORIES: { name: string; steps: (Told & { row?: number; net: unknown[] })[] }[] = [{ name: "Deux écoles, un même risque", steps: SCHOOLS }, { name: "La mesure vaut-elle son prix ?", steps: PRICE }];

function Story({ which, starts }: { which: number; starts: boolean }) {
  const { steps } = STORIES[which];
  const player = usePlayer(steps.map((s) => s.text + s.here), starts, steps.map((s) => (s.net.length + 1) * BEAT));
  const box = useFirstSight<HTMLDivElement>(() => { if (which === 0 && player.step === 0 && !player.playing) player.play(); });
  const { step } = player;
  /** A line of the drawing leads to the moment that explains it. */
  const find = (row: number) => { const i = steps.findIndex((s) => s.row === row); if (i >= 0) player.go(i); };
  return (
    <div ref={box}>
      {which ? [WIDE_BOOKS, TALL_BOOKS].map((map) => <Worth key={map.id} map={map} step={step} onRow={find} />) : [WIDE, TALL].map((map) => <Schools key={map.id} map={map} step={step} onRow={find} />)}
      <div className="at-tellings" aria-live={player.playing ? "off" : "polite"}>
        {steps.map((s, i) => <div key={s.title} data-on={i === step || undefined} aria-hidden={i !== step || undefined} inert={i !== step || undefined}><p className="at-told-title"><b>{i + 1}</b>{fr(s.title)}</p><p><Cover>{fr(s.text)}</Cover></p><p className="at-risk-here"><b>{fr("À la mutuelle :")}</b> {fr(s.here)}</p></div>)}
      </div>
      <Player {...player} />
    </div>
  );
}

export function TwoSchools(): ReactNode {
  const [at, setAt] = useState({ which: 0, starts: false, turn: 0 });
  return (
    <div className="at-widget at-risk">
      <div className="at-cases" role="group" aria-label="Choisir l’histoire">{STORIES.map((s, i) => <button key={s.name} type="button" aria-pressed={i === at.which} onClick={() => setAt({ which: i, starts: true, turn: at.turn + 1 })}>{fr(s.name)}</button>)}</div>
      <Story key={at.turn} which={at.which} starts={at.starts} />
    </div>
  );
}
