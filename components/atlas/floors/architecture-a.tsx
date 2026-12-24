import type { ReactNode } from "react";

import { AMBER, BRIGHT, CORAL, GREEN, INK, INK2, PALE, PEOPLE, Person, SOFT, STEEL, WHITE, WOOD, WOOD2 } from "../person";
import { Plant, Shell } from "../set";

export const ROOMS: Record<string, () => ReactNode> = {
  // The drawing table: the plan of the new building, looked at by two people.
  planche: () => (
    <Shell w={360} wall="#e8eef5">
      <rect x="20" y="16" width="152" height="88" rx="3" fill={INK2} />
      <g fill="none" stroke="#9fd8c7" strokeWidth="2"><path d="M34 90 V46 l34 -18 l34 18 V90z M34 62 h68 M68 62 v28" /><rect x="118" y="30" width="40" height="60" /><path d="M118 50 h40 M118 70 h40 M138 30 v60" /></g>
      <circle cx="68" cy="76" r="4" fill={AMBER} /><circle cx="138" cy="60" r="4" fill={AMBER} />
      <Person {...PEOPLE.koffi} x={196} y={172} pose="point" flip />
      <path d="M228 128 l78 -16 v7 l-78 16z" fill={WOOD} /><path d="M242 133 l-7 39 M292 123 l9 49" stroke={WOOD2} strokeWidth="5" /><path d="M238 124 l54 -11" stroke={WHITE} strokeWidth="5" />
      <path d="M262 112 l14 -26 l8 22" fill="none" stroke={STEEL} strokeWidth="3" strokeLinejoin="round" /><circle cx="276" cy="86" r="3.5" fill={INK} />
      <Person {...PEOPLE.lina} x={326} y={172} pose="hold" flip />
      <rect x="226" y="24" width="110" height="7" rx="2" fill={WOOD} />
      {[232, 246, 260].map((x, i) => <g key={x}><rect x={x} y={4 + i * 2} width="9" height={20 - i * 2} rx="4" fill={[WHITE, SOFT, PALE][i]} stroke={STEEL} strokeWidth="1.2" /></g>)}
      <path d="M296 24 v-14 h12 v14z M311 24 v-8 h16 v8z" fill={GREEN} />
      <Plant x={24} y={172} s={0.9} />
    </Shell>
  ),
  // The room of models: a tower of levels, a small safe, a visitor from the audit team.
  modeles: () => (
    <Shell w={360} wall="#eef4f2">
      {[[GREEN, 64], [BRIGHT, 96], [SOFT, 128]].map(([fill, w], i) => <rect key={i} x={98 - Number(w) / 2} y={62 + i * 26} width={w} height="24" rx="3" fill={fill as string} />)}
      <rect x="26" y="142" width="144" height="7" rx="2" fill={WOOD} /><path d="M38 149 v23 M158 149 v23" stroke={WOOD2} strokeWidth="6" />
      <Person {...PEOPLE.koffi} x={196} y={172} pose="point" flip />
      <rect x="226" y="142" width="86" height="7" rx="2" fill={WOOD} /><path d="M238 149 v23 M300 149 v23" stroke={WOOD2} strokeWidth="6" />
      <rect x="244" y="96" width="50" height="46" rx="4" fill={STEEL} stroke={INK} strokeWidth="2.5" /><circle cx="269" cy="119" r="13" fill={PALE} stroke={INK} strokeWidth="2.5" /><path d="M269 111 v16 M261 119 h16" stroke={INK} strokeWidth="2.5" strokeLinecap="round" /><circle cx="269" cy="119" r="3.5" fill={AMBER} />
      <Person {...PEOPLE.samuel} x={334} y={172} pose="hold" flip />
      <rect x="214" y="18" width="112" height="56" rx="3" fill={WHITE} stroke={INK} strokeWidth="2.5" />
      <path d="M232 60 V34 m-6 7 l6 -7 l6 7 M258 32 v26 m-6 -7 l6 7 l6 -7" fill="none" stroke={GREEN} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="282" y="32" width="10" height="28" fill={CORAL} /><path d="M282 41 h10 M282 51 h10" stroke={WHITE} strokeWidth="1.6" /><circle cx="306" cy="46" r="7" fill={AMBER} />
      <path d="M98 14 l26 10 v14 q0 15 -26 22 q-26 -7 -26 -22 v-14z" fill={INK2} /><path d="M87 36 l8 9 l15 -18" fill="none" stroke={BRIGHT} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </Shell>
  ),
};
