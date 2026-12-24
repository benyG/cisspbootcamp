import type { ReactNode } from "react";

import { AMBER, BRIGHT, CORAL, GREEN, INK, INK2, PALE, Person, SOFT, STEEL, WHITE } from "../person";
import { Shell } from "../set";

/** Still pictures of two rooms of the switchboard: the partitions, and the test booth. */
export const ROOMS: Record<string, () => ReactNode> = {
  cloisons: () => (
    <Shell w={360} wall="#e8f1f5">
      {/* three cells seen from the corridor, each in its colour, and one doorway being fitted */}
      {([[14, SOFT], [122, "#fbe3ad"], [230, "#dfe6f3"]] as const).map(([x, c]) => <rect key={x} x={x} y="30" width="108" height="142" fill={c} />)}
      <path d="M14 30 h324" stroke={INK} strokeWidth="6" strokeLinecap="round" />{[14, 122, 338].map((x) => <rect key={x} x={x - 4} y="30" width="8" height="142" fill={INK} />)}
      <rect x="226" y="30" width="8" height="54" fill={INK} /><rect x="226" y="84" width="8" height="88" fill={GREEN} /><circle cx="230" cy="128" r="3" fill={AMBER} />
      {/* machines of the first cell, wired together */}
      <path d="M40 78 v-18 h52 v18" fill="none" stroke={INK2} strokeWidth="3" />{[40, 92].map((x) => <g key={x}><rect x={x - 16} y="76" width="32" height="23" rx="3" fill={INK} /><rect x={x - 12} y="80" width="24" height="15" fill={BRIGHT} /><path d={`M${x} 99 v6 M${x - 9} 106 h18`} stroke={INK} strokeWidth="3" strokeLinecap="round" /></g>)}
      <path d="M22 110 h92" stroke="#d8b48a" strokeWidth="6" strokeLinecap="round" /><path d="M30 113 v59 M106 113 v59" stroke="#b98f63" strokeWidth="5" />
      <Person x={68} y={172} skin={2} top={CORAL} hair="bun" hairColor="#2a1a12" pose="stand" />
      <Person x={164} y={172} skin={4} top={GREEN} hair="short" pose="hold" badge />
      <rect x="183" y="110" width="28" height="36" rx="2" fill={WHITE} stroke={INK} strokeWidth="2" />{[119, 128, 137].map((y, i) => <g key={y}><circle cx="189" cy={y} r="2.2" fill={i < 2 ? BRIGHT : STEEL} /><path d={`M194 ${y} h12`} stroke={INK2} strokeWidth="2.4" strokeLinecap="round" /></g>)}
      {/* servers behind the door that has a list */}
      <rect x="284" y="62" width="42" height="110" rx="4" fill={INK2} stroke={INK} strokeWidth="2.5" />{[72, 90, 108, 126, 144].map((y, i) => <g key={y}><rect x="290" y={y} width="30" height="12" rx="2" fill={INK} /><circle cx="296" cy={y + 6} r="2.4" fill={i === 2 ? AMBER : BRIGHT} className="at-pulse" /></g>)}
      <Person x={262} y={172} skin={1} top={INK2} hair="cap" hairColor={INK} pose="stand" flip badge />
    </Shell>
  ),
  brouillage: () => (
    <Shell w={360} wall="#22384f">
      <rect y="172" width="360" height="18" fill="#13263a" /><rect y="170" width="360" height="3" fill="#3a5876" />
      {/* padded wall of a test booth */}
      {Array.from({ length: 27 }, (_, i) => <path key={i} d={`M${8 + (i % 9) * 40} ${14 + Math.floor(i / 9) * 26} l12 -8 l12 8 l-12 8z`} fill="#2d4863" />)}
      {/* the window between the two sides */}
      <rect x="196" y="34" width="8" height="138" fill={INK} />
      <rect x="28" y="60" width="118" height="68" rx="5" fill={INK} stroke="#5d7f9e" strokeWidth="2.5" />
      <path d="M36 96 h18 l5 -14 l6 28 l6 -20 l5 6 h12" fill="none" stroke={BRIGHT} strokeWidth="3" strokeLinejoin="round" /><path className="at-pulse" d="M88 96 l4 -26 l4 48 l5 -44 l5 40 l5 -46 l5 48 l5 -34 l4 14 h12" fill="none" stroke={CORAL} strokeWidth="3" strokeLinejoin="round" />
      <path d="M22 134 h130" stroke="#d8b48a" strokeWidth="7" strokeLinecap="round" /><path d="M32 137 v35 M142 137 v35" stroke="#b98f63" strokeWidth="5" />
      <Person x={172} y={172} skin={4} top={GREEN} hair="short" pose="point" flip headset badge />
      {/* the unplugged line, and the masked caller of the rehearsal */}
      <path d="M204 126 q14 -2 20 8 q6 12 18 8" fill="none" stroke={PALE} strokeWidth="4" strokeLinecap="round" /><path d="M256 140 q-4 2 -6 4" fill="none" stroke={PALE} strokeWidth="4" strokeLinecap="round" /><path className="at-pulse" d="M247 128 l3 -9 M253 131 l7 -6 M244 154 l-3 8" stroke={AMBER} strokeWidth="3" strokeLinecap="round" />
      <g className="at-lurk"><Person x={288} y={172} skin={3} top="#51657a" bottom={INK} hair="hood" hairColor="#51657a" pose="hold" flip /></g>
      <g transform="translate(8 0)"><path d="M328 172 v-62 M318 172 h20" stroke={STEEL} strokeWidth="4" strokeLinecap="round" /><path d="M328 104 m-7 -7 q-7 7 0 14 M335 97 q7 7 0 14 M341 91 q12 13 0 26" fill="none" stroke={CORAL} strokeWidth="3" strokeLinecap="round" className="at-pulse" /><circle cx="328" cy="104" r="4" fill={AMBER} /></g>
      <circle cx="318" cy="38" r="12" fill={CORAL} className="at-pulse" /><path d="M306 38 h24" stroke={WHITE} strokeWidth="4" strokeLinecap="round" />
    </Shell>
  ),
};
