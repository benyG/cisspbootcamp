import type { ReactNode } from "react";

import { AMBER, BRIGHT, CORAL, GREEN, INK, INK2, PALE, Person, SOFT, STEEL, WHITE, WOOD, WOOD2 } from "../person";
import { Shell } from "../set";

export const ROOMS: Record<string, () => ReactNode> = {
  /** The workshop: a server bay, a robot arm, pipes with their gauge. */
  machines: () => (
    <Shell w={360} wall="#e8eef5">
      <path d="M0 26 h92 v18 h176 v-18 h92" fill="none" stroke={STEEL} strokeWidth="9" />
      <circle cx="150" cy="44" r="15" fill={WHITE} stroke={INK} strokeWidth="3" /><path d="M150 44 l7 -8" stroke={CORAL} strokeWidth="3" strokeLinecap="round" /><circle cx="150" cy="44" r="2.5" fill={INK} />
      <rect x="20" y="62" width="54" height="110" rx="4" fill={INK} />{[0, 1, 2, 3, 4].map((i) => <g key={i}><rect x="26" y={69 + i * 20} width="42" height="14" rx="2" fill={INK2} /><circle cx="33" cy={76 + i * 20} r="2.5" fill={i === 3 ? AMBER : BRIGHT} className={i === 3 ? "at-pulse" : undefined} /><path d={`M42 ${76 + i * 20} h20`} stroke="#46688c" strokeWidth="3" strokeLinecap="round" /></g>)}
      <Person x={108} y={172} skin={1} top={GREEN} hair="short" hairColor={INK} pose="point" />
      <rect x="150" y="134" width="122" height="8" rx="3" fill={WOOD} /><rect x="156" y="142" width="6" height="30" fill={WOOD2} /><rect x="260" y="142" width="6" height="30" fill={WOOD2} />
      <rect x="192" y="116" width="24" height="18" rx="2" fill={WOOD} stroke={INK} strokeWidth="2" /><path d="M204 116 v18" stroke={WOOD2} strokeWidth="4" />
      <rect x="226" y="122" width="34" height="12" rx="3" fill={INK} /><path d="M243 122 L247 92 L210 74 L204 96" fill="none" stroke={AMBER} strokeWidth="9" strokeLinejoin="round" strokeLinecap="round" /><circle cx="247" cy="92" r="6" fill={INK} /><circle cx="210" cy="74" r="6" fill={INK} /><path d="M197 99 h14 M197 99 v10 M211 99 v10" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />
      <Person x={304} y={172} skin={0} top="#46688c" bottom={INK} hair="bald" pose="hold" flip badge />
      <rect x="324" y="78" width="26" height="34" rx="4" fill={AMBER} stroke={INK} strokeWidth="2.5" /><circle cx="337" cy="95" r="8" fill={CORAL} stroke={INK} strokeWidth="2.5" />
    </Shell>
  ),
  /** The building site: a frame going up, a plan on trestles, a generator waiting. */
  chantier: () => (
    <Shell w={360} wall="#e3f0f6">
      <circle cx="322" cy="34" r="14" fill="#fbe3ad" />
      <rect x="29" y="131" width="52" height="41" fill={CORAL} /><path d="M29 145 h52 M29 159 h52 M46 131 v14 M64 131 v14 M38 145 v14 M55 145 v14 M72 145 v14 M46 159 v13 M64 159 v13" stroke={WHITE} strokeWidth="1.8" />
      <rect x="87" y="89" width="52" height="36" fill={SOFT} />{[0, 1, 2].map((i) => <g key={i}><rect x={93 + i * 14} y="96" width="11" height="26" rx="1.5" fill={INK} /><circle cx={98.5 + i * 14} cy="102" r="2" fill={BRIGHT} /></g>)}
      <path d="M26 172 V44 M84 172 V44 M142 172 V44 M20 44 h128 M20 86 h128 M20 128 h128" stroke={INK2} strokeWidth="6" strokeLinecap="round" />
      <path d="M170 172 V20 M162 24 H266 M170 44 L198 24" stroke={AMBER} strokeWidth="5" strokeLinecap="round" fill="none" /><path d="M246 26 v26" stroke={INK} strokeWidth="2" /><rect x="228" y="52" width="36" height="10" rx="1.5" fill={STEEL} stroke={INK} strokeWidth="2" />
      <Person x={202} y={172} skin={1} top={GREEN} hair="cap" hairColor={AMBER} pose="hold" />
      <path d="M218 132 h58" stroke={WOOD} strokeWidth="6" strokeLinecap="round" /><path d="M228 134 l-6 38 M228 134 l6 38 M266 134 l-6 38 M266 134 l6 38" stroke={WOOD2} strokeWidth="3.5" /><rect x="230" y="122" width="34" height="7" rx="1" fill={WHITE} stroke={INK} strokeWidth="1.8" />
      <Person x={294} y={172} skin={1} top={INK2} hair="cap" hairColor={PALE} pose="hold" flip />
      <rect x="312" y="142" width="42" height="28" rx="3" fill={AMBER} stroke={INK} strokeWidth="2.5" /><circle cx="324" cy="156" r="6" fill={INK2} /><path d="M336 151 h12 M336 158 h12" stroke={INK} strokeWidth="2.5" strokeLinecap="round" /><circle cx="346" cy="137" r="3" fill={BRIGHT} className="at-pulse" />
    </Shell>
  ),
};
