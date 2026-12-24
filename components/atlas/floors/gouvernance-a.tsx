import type { ReactNode } from "react";

import { AMBER, BRIGHT, CORAL, GREEN, INK, INK2, PALE, Person, SOFT, STEEL, WHITE, WOOD, WOOD2 } from "../person";
import { Plant, Shell } from "../set";

const BOOKS = [GREEN, AMBER, INK2, CORAL, STEEL, BRIGHT, INK2, AMBER, GREEN, "#5d86ab", CORAL, INK2];

export const ROOMS: Record<string, () => ReactNode> = {
  /** The council: a long table, the head of the house at its end, the compass on the wall. */
  conseil: () => (
    <Shell w={360} wall="#ebeff4">
      <rect x="26" y="24" width="92" height="62" rx="3" fill={WHITE} stroke={INK} strokeWidth="2.5" /><path d="M38 72 l20 -16 l16 8 l28 -28" fill="none" stroke={BRIGHT} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" /><circle cx="102" cy="36" r="5" fill={AMBER} stroke={INK} strokeWidth="2" />
      <circle cx="180" cy="52" r="26" fill={WHITE} stroke={INK} strokeWidth="3" /><path d="M180 32 l7 20 l-7 20 l-7 -20z" fill={PALE} /><path d="M180 32 l7 20 h-14z" fill={CORAL} /><circle cx="180" cy="52" r="3" fill={INK} />
      <rect x="244" y="24" width="88" height="62" rx="3" fill="#cfe8f2" stroke={INK} strokeWidth="2.5" /><path d="M288 24 v62 M244 55 h88" stroke={INK} strokeWidth="2" />
      <Person x={62} y={166} skin={1} top={GREEN} hair="short" pose="stand" badge /><Person x={124} y={166} skin={4} top="#46688c" hair="bald" pose="stand" />
      <Person x={236} y={166} skin={3} top={CORAL} hair="long" hairColor="#b5652b" pose="stand" flip badge /><Person x={300} y={172} skin={1} top={INK2} hair="scarf" hairColor={AMBER} pose="point" flip />
      <rect x="34" y="128" width="236" height="9" rx="4" fill={WOOD} /><rect x="42" y="137" width="220" height="35" fill={WOOD2} />
      <rect x="86" y="121" width="24" height="7" rx="1.5" fill={WHITE} stroke={INK} strokeWidth="1.5" /><rect x="168" y="121" width="24" height="7" rx="1.5" fill={WHITE} stroke={INK} strokeWidth="1.5" /><path d="M138 128 v-10 h9 v10z" fill="#8fc3d8" />
      <Plant x={338} y={172} s={0.9} />
    </Shell>
  ),
  /** The library of rules: shelves, a ladder, the scales on the desk. */
  reglement: () => (
    <Shell w={360} wall="#f3ece0">
      <rect x="22" y="16" width="176" height="156" rx="3" fill={WOOD2} />{[0, 1, 2].map((r) => <g key={r}><rect x="30" y={24 + r * 48} width="160" height="40" fill="#8f6a45" />{BOOKS.map((c, i) => { const h = 26 + ((i * 7 + r * 5) % 11); return <rect key={i} x={33 + i * 13} y={64 + r * 48 - h} width="11" height={h} rx="1" fill={BOOKS[(i + r * 5) % 12] === c && r ? STEEL : BOOKS[(i + r * 5) % 12]} />; })}</g>)}
      <path d="M150 172 L176 20 M176 172 L200 20" stroke={WOOD} strokeWidth="5" strokeLinecap="round" />{[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M${154 + i * 5} ${148 - i * 29} h25`} stroke={WOOD} strokeWidth="4" />)}
      <Person x={112} y={172} skin={2} top={INK2} hair="bun" hairColor="#2a1a12" pose="hold" /><path d="M126 132 l13 -4 l13 4 v-15 l-13 -4 l-13 4z" fill={WHITE} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <Person x={318} y={172} skin={1} top={AMBER} hair="short" pose="stand" flip badge />
      <rect x="216" y="130" width="84" height="7" rx="3" fill={WOOD} /><rect x="222" y="137" width="72" height="35" fill={WOOD2} />
      <g stroke={INK} strokeLinecap="round" fill="none"><path d="M258 130 v-44 M246 130 h24 M232 90 h52" strokeWidth="4" /><path d="M232 90 l-9 20 M232 90 l9 20 M284 90 l-9 20 M284 90 l9 20" strokeWidth="1.8" /></g><path d="M220 110 h24 q-2 9 -12 9 q-10 0 -12 -9z" fill={AMBER} stroke={INK} strokeWidth="2" /><path d="M272 110 h24 q-2 9 -12 9 q-10 0 -12 -9z" fill={BRIGHT} stroke={INK} strokeWidth="2" />
      <rect x="226" y="24" width="106" height="40" rx="3" fill={WHITE} stroke={INK} strokeWidth="2.5" /><path d="M238 38 h58 M238 50 h40" stroke={STEEL} strokeWidth="5" strokeLinecap="round" /><circle cx="314" cy="48" r="8" fill={CORAL} stroke={INK} strokeWidth="2" />
    </Shell>
  ),
  /** The risk table: the coloured map on the wall, coins against a shield on the table. */
  risques: () => (
    <Shell w={360} wall="#e8f1ee">
      <rect x="118" y="14" width="124" height="96" rx="4" fill={WHITE} stroke={INK} strokeWidth="2.5" />{[0, 1, 2, 3, 4].map((c) => [0, 1, 2, 3, 4].map((r) => { const v = (c + 1) * (5 - r); return <rect key={`${c}${r}`} x={125 + c * 22.4} y={20 + r * 17} width="20" height="15" rx="2" fill={v <= 4 ? SOFT : v <= 9 ? "#fdeec8" : v <= 16 ? AMBER : CORAL} />; }))}
      <circle cx="202" cy="44" r="6" fill={INK} className="at-pulse" />
      <Person x={64} y={172} skin={4} top={INK2} hair="short" pose="point" badge /><Person x={300} y={172} skin={1} top={INK2} hair="scarf" hairColor={AMBER} pose="hold" flip />
      <rect x="102" y="134" width="156" height="8" rx="3" fill={WOOD} /><rect x="112" y="142" width="7" height="30" fill={WOOD2} /><rect x="241" y="142" width="7" height="30" fill={WOOD2} />
      {[0, 6, 12].map((y) => <ellipse key={y} cx="134" cy={130 - y} rx="13" ry="5" fill={AMBER} stroke={INK} strokeWidth="1.8" />)}{[0, 6].map((y) => <ellipse key={y} cx="162" cy={130 - y} rx="13" ry="5" fill={AMBER} stroke={INK} strokeWidth="1.8" />)}
      <path d="M222 100 q8 5 15 4 q1 22 -15 29 q-16 -7 -15 -29 q7 1 15 -4z" fill={BRIGHT} stroke={INK} strokeWidth="2" /><path d="M216 117 l5 5 l8 -10" fill="none" stroke={WHITE} strokeWidth="3" strokeLinecap="round" />
      <rect x="22" y="34" width="60" height="44" rx="3" fill={WHITE} stroke={INK} strokeWidth="2" /><path d="M31 46 h42 M31 56 h42 M31 66 h26" stroke={STEEL} strokeWidth="4" strokeLinecap="round" /><Plant x={340} y={172} s={0.8} />
    </Shell>
  ),
};
