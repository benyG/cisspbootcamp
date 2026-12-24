import type { ReactNode } from "react";

import { AMBER, BRIGHT, CORAL, GREEN, INK, INK2, PALE, PEOPLE, Person, SOFT, STEEL, WHITE, WOOD, WOOD2 } from "../person";
import { Desk, Plant, Shell } from "../set";

export const ROOMS: Record<string, () => ReactNode> = {
  /** The great register, open on its stand, and the shelf of numbered things it lists. */
  registre: () => (
    <Shell w={360} wall="#e6f1f0">
      {/* shelf */}
      <rect x="206" y="24" width="134" height="148" rx="3" fill={WOOD2} /><rect x="212" y="30" width="122" height="42" fill="#f4eadb" /><rect x="212" y="78" width="122" height="42" fill="#f4eadb" /><rect x="212" y="126" width="122" height="46" fill="#f4eadb" />
      <rect x="220" y="38" width="22" height="34" rx="2" fill={INK2} /><circle cx="226" cy="46" r="2.2" fill={BRIGHT} className="at-pulse" /><path d="M224 55 h14 M224 62 h14" stroke="#5d86ab" strokeWidth="2.5" />
      <rect x="252" y="50" width="34" height="19" rx="2" fill={INK} /><path d="M247 69 h44 v3 h-44z" fill={STEEL} />
      <path d="M298 42 v24 q0 6 13 6 q13 0 13 -6 v-24" fill={GREEN} /><ellipse cx="311" cy="42" rx="13" ry="5" fill={BRIGHT} />
      {[0, 1, 2, 3, 4].map((i) => <rect key={i} x={220 + i * 13} y={88 + (i % 2) * 4} width="10" height={32 - (i % 2) * 4} fill={[CORAL, AMBER, GREEN, INK2, AMBER][i]} />)}
      <rect x="294" y="92" width="30" height="28" fill={WOOD} /><path d="M309 92 v28" stroke={WOOD2} strokeWidth="4" />
      <rect x="220" y="140" width="40" height="32" rx="2" fill={WOOD} /><path d="M240 140 v32" stroke={WOOD2} strokeWidth="5" />
      {/* the one nobody listed */}
      <rect x="276" y="146" width="46" height="26" rx="3" fill="none" stroke={CORAL} strokeWidth="2.5" strokeDasharray="5 4" className="at-pulse" /><path d="M295 154 q4 -5 8 0 q0 4 -4 5 M299 164 v.4" fill="none" stroke={CORAL} strokeWidth="3" strokeLinecap="round" />
      {[231, 269, 311].map((x) => <rect key={x} x={x - 8} y="74" width="16" height="7" rx="1.5" fill={WHITE} stroke={INK} strokeWidth="1" />)}
      {[240, 309].map((x) => <rect key={x} x={x - 8} y="122" width="16" height="7" rx="1.5" fill={WHITE} stroke={INK} strokeWidth="1" />)}
      {/* the open book on its stand */}
      <path d="M96 172 L108 116 M132 172 L120 116 M100 154 h28" stroke={WOOD2} strokeWidth="6" strokeLinecap="round" />
      <path d="M72 116 L76 82 Q96 74 114 84 Q132 74 152 82 L156 116 Q134 108 114 118 Q94 108 72 116z" fill={WHITE} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" /><path d="M114 84 v34" stroke={INK} strokeWidth="2" />
      {[0, 1, 2].map((i) => <g key={i}><path d={`M83 ${90 + i * 8} q12 -4 24 1`} fill="none" stroke={i === 2 ? AMBER : STEEL} strokeWidth="3.5" strokeLinecap="round" /><path d={`M121 ${91 + i * 8} q12 -5 23 -1`} fill="none" stroke={STEEL} strokeWidth="3.5" strokeLinecap="round" /></g>)}
      <Person x={48} y={172} {...PEOPLE.fatou} pose="hold" />
      <Person x={180} y={172} {...PEOPLE.idriss} pose="point" />
      <Plant x={18} y={172} s={0.8} />
    </Shell>
  ),

  /** A long table, three heaps, three colours of label. */
  etiquettes: () => (
    <Shell w={360} wall="#f4efe4">
      {/* the board of levels */}
      <rect x="112" y="18" width="136" height="60" rx="4" fill={WHITE} stroke={INK} strokeWidth="2.5" />
      {[SOFT, "#fbe3ad", CORAL].map((c, i) => <g key={c}><path d={`M${126 + i * 40} 32 h22 l8 14 l-8 14 h-22z`} fill={c} stroke={INK} strokeWidth="2" strokeLinejoin="round" /><circle cx={148 + i * 40} cy="46" r="2.6" fill={INK} />{Array.from({ length: i + 1 }, (_, k) => <path key={k} d={`M${131 + i * 40} ${46 - i * 3.5 + k * 7} h10`} stroke={INK} strokeWidth="2.5" strokeLinecap="round" />)}</g>)}
      <Person x={64} y={172} {...PEOPLE.fatou} pose="hold" />
      <Person x={300} y={172} {...PEOPLE.awa} pose="hold" flip />
      {/* table and heaps */}
      <rect x="92" y="136" width="176" height="8" rx="3" fill={WOOD} /><rect x="102" y="144" width="7" height="28" fill={WOOD2} /><rect x="251" y="144" width="7" height="28" fill={WOOD2} />
      {[0, 1, 2].map((i) => <g key={i}>{Array.from({ length: 3 - i }, (_, k) => <rect key={k} x={106 + i * 54 + (k % 2) * 3} y={128 - k * 8} width="40" height="8" rx="1" fill={WHITE} stroke={INK} strokeWidth="1.8" />)}<rect x={118 + i * 54} y={130} width="16" height="5" fill={[BRIGHT, AMBER, CORAL][i]} /></g>)}
      {/* a tag on a string, held up */}
      <path d="M86 134 q8 -22 20 -26" fill="none" stroke={INK} strokeWidth="1.6" /><path d="M104 98 h20 l7 9 l-7 9 h-20z" fill={CORAL} stroke={INK} strokeWidth="2" strokeLinejoin="round" className="at-pulse" />
      {/* the closed cabinet, for what is red */}
      <rect x="322" y="70" width="34" height="102" rx="3" fill={INK2} />{[78, 110, 142].map((y, i) => <g key={y}><rect x="326" y={y} width="26" height="26" rx="2" fill="#274565" /><rect x="334" y={y + 10} width="10" height="4" rx="1" fill={i === 0 ? CORAL : AMBER} /></g>)}
      <Plant x={24} y={172} />
    </Shell>
  ),

  /** Who decides, who keeps, whose data it is: one file between three people. */
  garants: () => (
    <Shell w={360} wall="#e9eef6">
      <rect x="24" y="24" width="60" height="44" rx="3" fill={WHITE} stroke={INK} strokeWidth="2.5" /><path d="M54 34 v22 M40 38 h28 M40 38 l-5 11 h10z M68 38 l-5 11 h10z" fill="none" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
      <Desk x={42} y={172} w={96} screen={false} />
      <Person x={64} y={172} skin={3} top={CORAL} hair="bun" hairColor="#6d3d1f" pose="hold" badge />
      <rect x="42" y="135" width="96" height="6" rx="2" fill={WOOD} /><rect x="42" y="141" width="96" height="31" fill={WOOD2} opacity=".9" />
      {/* the signed decision */}
      <rect x="94" y="110" width="26" height="25" rx="1.5" fill={WHITE} stroke={INK} strokeWidth="2" transform="rotate(-4 107 122)" /><path d="M99 118 h15 M99 124 h9" stroke={STEEL} strokeWidth="2.5" strokeLinecap="round" /><circle cx="114" cy="129" r="4" fill={CORAL} />
      {/* the file, with its label, in the middle of the room */}
      <g className="at-pulse"><path d="M150 44 h22 l6 8 h34 v42 h-62z" fill={AMBER} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" /></g><rect x="166" y="66" width="30" height="16" rx="2" fill={WHITE} stroke={INK} strokeWidth="1.8" /><path d="M171 74 h20" stroke={CORAL} strokeWidth="4" strokeLinecap="round" />
      <path d="M144 84 Q118 88 96 96" fill="none" stroke={GREEN} strokeWidth="3" strokeDasharray="5 5" /><path d="M218 80 Q262 76 306 92" fill="none" stroke={GREEN} strokeWidth="3" strokeDasharray="5 5" />
      {/* the keeper and his safe */}
      <Person x={196} y={172} {...PEOPLE.admin} pose="hold" />
      <rect x="222" y="126" width="46" height="46" rx="4" fill={STEEL} stroke={INK} strokeWidth="2.5" /><circle cx="245" cy="149" r="10" fill={PALE} stroke={INK} strokeWidth="2.5" /><path d="M245 142 v14 M238 149 h14" stroke={INK} strokeWidth="2.5" />
      {/* the person it is about */}
      <rect x="288" y="98" width="52" height="74" rx="3" fill={WHITE} stroke={INK} strokeWidth="3" /><Person x={314} y={172} {...PEOPLE.member} pose="stand" flip />
    </Shell>
  ),
};
