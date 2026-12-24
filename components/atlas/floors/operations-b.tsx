import type { ReactNode } from "react";

import { AMBER, BRIGHT, CORAL, GREEN, INK, INK2, PALE, Person, SOFT, STEEL, WHITE, WOOD, WOOD2 } from "../person";
import { Plant, Shell } from "../set";

/** Oumar at the board, evidence on the table, the red phone off its hook. */
function Cellule() {
  return (
    <Shell w={360} wall="#c9d8e4">
      {/* the timeline of the incident */}
      <rect x="92" y="24" width="176" height="70" rx="4" fill={WHITE} stroke={STEEL} strokeWidth="2" />
      <path d="M108 60 H252" stroke={INK2} strokeWidth="2.5" />
      {[[116, CORAL], [144, AMBER], [172, AMBER], [206, GREEN], [240, GREEN]].map(([x, c], i) => <g key={x}><circle cx={x} cy="60" r="5" fill={c as string} /><path d={`M${Number(x) - 8} ${i % 2 ? 72 : 44} h16 M${Number(x) - 8} ${i % 2 ? 78 : 38} h11`} stroke={STEEL} strokeWidth="3" strokeLinecap="round" /></g>)}
      {/* the safe where originals sleep */}
      <rect x="306" y="112" width="44" height="60" rx="3" fill={INK2} /><rect x="311" y="118" width="34" height="48" rx="2" fill="#46688c" /><circle cx="328" cy="142" r="8" fill={STEEL} /><path d="M328 136 v12 M322 142 h12" stroke={INK} strokeWidth="1.8" />
      <Person x={72} y={172} skin={0} top="#8fb3cc" bottom="#46688c" hair="bald" badge pose="point" />
      <Person x={284} y={172} skin={1} top={INK2} hair="scarf" hairColor={AMBER} flip pose="hold" />
      <Person x={30} y={172} skin={4} top="#46688c" hair="bald" badge headset />
      {/* the table: a sealed disk, a phone, a log */}
      <rect x="116" y="138" width="138" height="7" rx="2" fill={WOOD} /><rect x="124" y="145" width="6" height="27" fill={WOOD2} /><rect x="240" y="145" width="6" height="27" fill={WOOD2} />
      <rect x="134" y="114" width="34" height="24" rx="3" fill={SOFT} stroke={GREEN} strokeWidth="1.2" /><rect x="140" y="121" width="22" height="13" rx="2" fill={INK2} /><rect x="134" y="114" width="34" height="5" rx="2" fill={CORAL} />
      <rect x="182" y="124" width="26" height="14" rx="3" fill={CORAL} /><path d="M181 122 q14 -8 28 0" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" /><circle className="at-pulse" cx="195" cy="132" r="3" fill={AMBER} />
      <rect x="220" y="134" width="26" height="4" fill={WHITE} stroke={STEEL} /><rect x="222" y="130" width="24" height="4" fill={PALE} stroke={STEEL} />
    </Shell>
  );
}

/** The workshop: a rack open for service, a ladder of rings on the wall, tapes in their crate. */
function Entretien() {
  return (
    <Shell w={360} wall="#f1f1ea">
      {/* rack */}
      <rect x="22" y="52" width="66" height="120" rx="4" fill={INK} /><rect x="28" y="58" width="54" height="108" rx="2" fill={INK2} />
      {[64, 80, 96, 112, 144].map((y, i) => <g key={y}><rect x="32" y={y} width="46" height="12" rx="2" fill="#46688c" /><circle className={i === 1 ? "at-pulse" : undefined} cx="72" cy={y + 6} r="2.4" fill={i === 1 ? AMBER : BRIGHT} /><path d={`M37 ${y + 6} h22`} stroke={STEEL} strokeWidth="2" /></g>)}
      {/* the unit being replaced */}
      <rect x="32" y="128" width="46" height="12" rx="2" fill={INK} />
      <Person x={118} y={172} skin={4} top="#46688c" hair="bald" badge flip pose="hold" />
      {/* the rings of a deployment */}
      <rect x="146" y="22" width="92" height="74" rx="4" fill={WHITE} stroke={STEEL} strokeWidth="2" />
      <circle cx="192" cy="59" r="30" fill="none" stroke={STEEL} strokeWidth="5" /><circle cx="192" cy="59" r="19" fill="none" stroke={AMBER} strokeWidth="5" /><circle cx="192" cy="59" r="7" fill={GREEN} />
      {/* bench with a laptop and a screwdriver */}
      <rect x="152" y="133" width="92" height="7" rx="2" fill={WOOD} /><rect x="158" y="140" width="6" height="32" fill={WOOD2} /><rect x="232" y="140" width="6" height="32" fill={WOOD2} />
      <path d="M170 129 h34 l4 4 h-42z" fill={STEEL} /><rect x="172" y="108" width="30" height="21" rx="2" fill={INK} /><path d="M177 115 h14 M177 120 h9" stroke={BRIGHT} strokeWidth="2" strokeLinecap="round" />
      <path d="M216 130 h10" stroke={CORAL} strokeWidth="5" strokeLinecap="round" /><path d="M226 130 h11" stroke={INK2} strokeWidth="2" />
      {/* shelves of tapes */}
      <rect x="292" y="72" width="58" height="100" rx="3" fill={WOOD2} />
      {[78, 110, 142].map((y, i) => <g key={y}><rect x="297" y={y} width="48" height="26" fill={PALE} />{[0, 1, 2, 3].map((k) => (i === 1 && k === 2 ? null : <rect key={k} x={300 + k * 11} y={y + 6} width="9" height="20" rx="1" fill={k % 2 ? INK2 : "#46688c"} />))}</g>)}
      <Person x={268} y={172} skin={0} top={CORAL} hair="scarf" hairColor={GREEN} badge pose="hold" />
      <rect x="283" y="126" width="10" height="16" rx="1" fill={INK2} />
      <Plant x={134} y={172} s={0.6} />
    </Shell>
  );
}

export const ROOMS: Record<string, () => ReactNode> = { cellule: Cellule, entretien: Entretien };
