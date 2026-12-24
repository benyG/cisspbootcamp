import type { ReactNode } from "react";

import { AMBER, BRIGHT, CORAL, GREEN, INK, INK2, PALE, Person, SOFT, STEEL, WHITE, WOOD, WOOD2 } from "../person";
import { Plant, Shell } from "../set";

/** The wall of measures: two dials only, one steady and one climbing, and the person who must decide. */
function Mesures() {
  return (
    <Shell w={360} wall="#eaf1ee">
      {/* a steady line */}
      <rect x="88" y="22" width="92" height="72" rx="4" fill={WHITE} stroke={STEEL} strokeWidth="2" />
      <path d="M98 78 H170" stroke={STEEL} strokeWidth="2" /><path d="M100 48 L114 45 L128 48 L142 46 L156 48 L168 46" fill="none" stroke={GREEN} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="168" cy="30" r="4" fill={GREEN} />
      {/* bars that climb past the line */}
      <rect x="192" y="22" width="92" height="72" rx="4" fill={WHITE} stroke={STEEL} strokeWidth="2" />
      {[8, 10, 13, 19, 28, 39].map((h, i) => <rect key={h} x={201 + i * 13} y={84 - h} width="9" height={h} rx="1.5" fill={i > 3 ? CORAL : STEEL} />)}
      <path d="M198 60 H278" stroke={INK} strokeWidth="1.8" strokeDasharray="5 4" /><circle className="at-pulse" cx="274" cy="31" r="4" fill={AMBER} />
      <Person x={64} y={172} skin={4} top={INK2} hair="short" badge pose="point" />
      <Person x={302} y={172} skin={1} top={INK2} hair="scarf" hairColor={AMBER} flip pose="hold" />
      {/* a low table: one page, one pen */}
      <rect x="128" y="138" width="112" height="7" rx="2" fill={WOOD} /><rect x="136" y="145" width="6" height="27" fill={WOOD2} /><rect x="226" y="145" width="6" height="27" fill={WOOD2} />
      <rect x="166" y="133" width="36" height="5" rx="1" fill={WHITE} stroke={STEEL} /><path d="M208 136 h16" stroke={INK2} strokeWidth="3" strokeLinecap="round" />
      <Plant x={338} y={172} s={0.7} />
    </Shell>
  );
}

/** The report room: three findings on the board, each with its risk, its owner and its date. */
function Rapport() {
  return (
    <Shell w={360} wall="#f3efe8">
      <rect x="94" y="18" width="172" height="84" rx="4" fill={WHITE} stroke={STEEL} strokeWidth="2" />
      {[[26, CORAL], [52, AMBER], [78, GREEN]].map(([y, c], i) => (
        <g key={y}>
          <rect x="102" y={y} width="9" height="17" rx="2" fill={c as string} />
          <path d={`M120 ${Number(y) + 5} h58 M120 ${Number(y) + 12} h38`} stroke={STEEL} strokeWidth="3.4" strokeLinecap="round" />
          <circle cx="202" cy={Number(y) + 5} r="4" fill={INK2} /><path d={`M195 ${Number(y) + 16} q7 -9 14 0z`} fill={INK2} />
          <rect x="222" y={Number(y) + 1} width="17" height="15" rx="2" fill={PALE} stroke={INK2} strokeWidth="1.3" /><path d={`M222 ${Number(y) + 6} h17`} stroke={INK2} strokeWidth="2" />
          {i === 2 && <path d={`M247 ${Number(y) + 8} l4 5 l8 -10`} fill="none" stroke={GREEN} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />}
        </g>
      ))}
      <Person x={66} y={172} skin={4} top={INK2} hair="short" badge pose="point" />
      <Person x={286} y={172} skin={4} top="#46688c" hair="bald" badge flip pose="hold" />
      <Person x={322} y={172} skin={3} top={INK2} hair="long" hairColor="#b5652b" badge flip />
      {/* the table and the bound report */}
      <rect x="116" y="138" width="130" height="7" rx="2" fill={WOOD} /><rect x="124" y="145" width="6" height="27" fill={WOOD2} /><rect x="232" y="145" width="6" height="27" fill={WOOD2} />
      <path d="M160 137 v-9 q11 -5 22 0 q11 -5 22 0 v9 q-11 -5 -22 0 q-11 -5 -22 0z" fill={WHITE} stroke={INK2} strokeWidth="1.5" strokeLinejoin="round" /><path d="M182 128 v9" stroke={INK2} strokeWidth="1.5" />
      <Plant x={26} y={172} s={0.7} />
    </Shell>
  );
}

/** The auditor's parlour: a table between two sides, and evidence crossing it. */
function Visite() {
  return (
    <Shell w={360} wall="#e2eaef">
      {/* the glass door she came through */}
      <rect x="296" y="50" width="54" height="122" fill={INK2} /><rect x="301" y="55" width="44" height="117" fill={SOFT} /><path d="M308 118 L332 66 M318 124 L338 82" stroke={WHITE} strokeWidth="3" strokeLinecap="round" /><circle cx="307" cy="116" r="2.6" fill={INK2} />
      {/* a sealed certificate on the wall */}
      <rect x="146" y="24" width="68" height="50" rx="2" fill={WHITE} stroke={WOOD2} strokeWidth="4" /><path d="M158 38 h44 M164 46 h32" stroke={STEEL} strokeWidth="3" strokeLinecap="round" /><circle cx="180" cy="60" r="6.5" fill={AMBER} />
      {/* shelf of files */}
      <rect x="14" y="66" width="56" height="106" rx="3" fill={WOOD2} />
      {[72, 105, 138].map((y, i) => <g key={y}><rect x="19" y={y} width="46" height="28" fill={PALE} />{[0, 1, 2, 3].map((k) => (i === 1 && k === 1 ? null : <rect key={k} x={22 + k * 10.5} y={y + 5} width="8.5" height="23" rx="1" fill={[INK2, GREEN, "#46688c", CORAL][(k + i) % 4]} />))}</g>)}
      <Person x={104} y={172} skin={4} top={INK2} hair="short" badge pose="hold" />
      <Person x={262} y={172} skin={2} top="#51657a" hair="long" hairColor="#3a2116" flip pose="hold" />
      <rect x="126" y="138" width="114" height="7" rx="2" fill={WOOD} /><rect x="134" y="145" width="6" height="27" fill={WOOD2} /><rect x="226" y="145" width="6" height="27" fill={WOOD2} />
      {/* the file taken from the shelf, and her lens */}
      <rect x="148" y="131" width="38" height="7" rx="1.5" fill={GREEN} /><rect x="151" y="127" width="32" height="4" fill={WHITE} stroke={STEEL} />
      <circle cx="210" cy="126" r="8" fill={SOFT} stroke={INK} strokeWidth="2.6" /><path d="M216 132 l7 6" stroke={INK} strokeWidth="3.4" strokeLinecap="round" /><circle className="at-pulse" cx="210" cy="126" r="2.6" fill={BRIGHT} />
    </Shell>
  );
}

export const ROOMS: Record<string, () => ReactNode> = { mesures: Mesures, rapport: Rapport, visite: Visite };
