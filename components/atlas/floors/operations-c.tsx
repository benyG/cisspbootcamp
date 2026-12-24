import type { ReactNode } from "react";

import { AMBER, BRIGHT, CORAL, GREEN, INK, INK2, PALE, PEOPLE, Person, SOFT, STEEL, WHITE, WOOD, WOOD2 } from "../person";
import { Plant, Shell } from "../set";

/** The recovery room: the red binder in Oumar's hands, tapes in the open safe, two sites on the wall. */
function Reprise() {
  return (
    <Shell w={360} wall="#dbe8e2">
      {/* two sites and the road between them */}
      <rect x="104" y="20" width="150" height="76" rx="4" fill={WHITE} stroke={STEEL} strokeWidth="2" />
      <path d="M142 80 q38 -34 76 0" fill="none" stroke={INK2} strokeWidth="2.5" strokeDasharray="5 5" /><path className="at-pulse" d="M176 56 l8 6 l-8 7" fill="none" stroke={GREEN} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="116" y="44" width="28" height="42" fill="#f3c6ba" stroke={INK} strokeWidth="1.8" /><rect x="214" y="44" width="28" height="42" fill={SOFT} stroke={INK} strokeWidth="1.8" />
      {[52, 64].map((y) => <g key={y}><rect x="121" y={y} width="6" height="6" fill={INK2} /><rect x="133" y={y} width="6" height="6" fill={INK2} /><rect x="219" y={y} width="6" height="6" fill={GREEN} /><rect x="231" y={y} width="6" height="6" fill={GREEN} /></g>)}
      {/* the safe and its seven tapes */}
      <rect x="282" y="66" width="70" height="106" rx="4" fill={INK2} /><rect x="289" y="73" width="56" height="92" rx="2" fill={INK} />
      {[96, 126, 156].map((y, row) => <g key={y}><path d={`M291 ${y} h52`} stroke={STEEL} strokeWidth="2" />{[0, 1, 2].map((k) => (row === 1 && k === 1 ? null : <rect key={k} x={294 + k * 16} y={y - 15} width="13" height="14" rx="2" fill={k === 0 && row === 0 ? BRIGHT : "#46688c"} />))}</g>)}
      <path d="M282 66 l-22 8 v104 l22 -6z" fill="#46688c" stroke={INK} strokeWidth="1.5" /><circle cx="270" cy="124" r="6" fill={STEEL} stroke={INK} strokeWidth="1.5" />
      <Person x={64} y={172} {...PEOPLE.oumar} pose="hold" />
      <rect x="72" y="120" width="22" height="26" rx="2" fill={CORAL} stroke={INK} strokeWidth="1.5" /><path d="M76 120 v26" stroke={INK} strokeWidth="1.5" /><rect x="80" y="126" width="10" height="6" fill={WHITE} />
      <Person x={236} y={172} {...PEOPLE.admin} pose="hold" />
      <rect x="246" y="127" width="15" height="13" rx="2" fill={BRIGHT} stroke={INK} strokeWidth="1.2" />
      {/* a table: telephone, paper list, lamp */}
      <rect x="112" y="138" width="98" height="7" rx="2" fill={WOOD} /><rect x="119" y="145" width="6" height="27" fill={WOOD2} /><rect x="197" y="145" width="6" height="27" fill={WOOD2} />
      <rect x="122" y="125" width="28" height="13" rx="3" fill={INK2} /><path d="M121 123 q15 -8 30 0" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" /><circle className="at-pulse" cx="136" cy="132" r="3" fill={AMBER} />
      <rect x="160" y="134" width="30" height="4" fill={WHITE} stroke={STEEL} /><path d="M164 131 h22" stroke={STEEL} strokeWidth="3" />
      <Plant x={22} y={172} s={0.9} />
    </Shell>
  );
}

/** Night round: a lit fence, a camera, the guard with a torch and his dog; Sena at the lit front desk. */
function Ronde() {
  return (
    <Shell w={360} wall="#2b4460">
      <circle cx="46" cy="30" r="11" fill="#f6ecc9" /><circle cx="51" cy="27" r="10" fill="#2b4460" />
      {[[92, 22], [128, 44], [182, 18], [20, 62], [206, 46]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="1.5" fill={PALE} />)}
      {/* lamp post and its cone */}
      <path d="M148 172 V48 q0 -12 -14 -12 h-14" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" /><rect x="100" y="32" width="26" height="9" rx="3" fill={INK} />
      <path d="M102 41 L54 172 H166 L124 41z" fill="#f6ecc9" opacity="0.28" />
      {/* the fence */}
      <g stroke={STEEL} strokeWidth="1.3">{Array.from({ length: 17 }, (_, i) => <path key={i} d={`M${2 + i * 13} 172 l13 -13 l-13 -13 l13 -13 l-13 -13 l13 -13 M${15 + i * 13} 172 l-13 -13 l13 -13 l-13 -13 l13 -13 l-13 -13`} fill="none" />)}</g>
      {[4, 82, 160, 228].map((x) => <path key={x} d={`M${x} 172 V100 l-9 -11`} stroke={STEEL} strokeWidth="4" fill="none" strokeLinecap="round" />)}
      <path d="M0 107 H228 M-4 97 H222 M-8 91 H219" stroke={STEEL} strokeWidth="1.8" />
      {/* the house: a lit hall */}
      <rect x="244" y="24" width="116" height="148" fill="#51657a" /><rect x="238" y="18" width="122" height="9" rx="2" fill={INK} />
      <rect x="256" y="66" width="98" height="106" rx="3" fill="#fbf3dc" stroke={INK} strokeWidth="2.5" />
      {[262, 294, 326].map((x) => <rect key={x} x={x} y="36" width="22" height="18" rx="2" fill={x === 294 ? AMBER : INK2} />)}
      <Person x={318} y={172} {...PEOPLE.sena} s={0.92} />
      <rect x="292" y="142" width="58" height="30" rx="2" fill={WOOD} stroke={WOOD2} strokeWidth="1.5" /><rect x="300" y="134" width="22" height="7" rx="1" fill={GREEN} /><circle cx="339" cy="138" r="4" fill={CORAL} />
      {/* camera */}
      <path d="M244 52 h-12" stroke={INK} strokeWidth="4" /><rect x="212" y="45" width="24" height="13" rx="3" fill={WHITE} stroke={INK} strokeWidth="1.8" transform="rotate(-14 224 52)" /><circle className="at-pulse" cx="215" cy="56" r="2.6" fill={CORAL} />
      <Person x={106} y={172} {...PEOPLE.guard} pose="point" flip />
      <path className="at-beam" d="M80 124 L18 104 V150z" fill="#f6ecc9" opacity="0.55" /><rect x="76" y="120" width="13" height="7" rx="2" fill={AMBER} stroke={INK} strokeWidth="1.2" />
      {/* the dog */}
      <path d="M134 158 q3 -9 14 -9 h16 q8 0 9 6 l1 17 h-5 l-2 -11 h-20 l-2 11 h-5z" fill={WOOD2} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" /><path d="M138 155 l-14 -2 q-4 -7 3 -12 l3 -7 l6 6 q9 3 9 11z" fill={WOOD2} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" /><circle cx="131" cy="145" r="1.5" fill={INK} /><path d="M173 153 q9 -3 9 -11" fill="none" stroke={WOOD2} strokeWidth="4" strokeLinecap="round" /><path d="M116 132 Q128 142 141 149" fill="none" stroke={CORAL} strokeWidth="1.8" />
    </Shell>
  );
}

export const ROOMS: Record<string, () => ReactNode> = { reprise: Reprise, ronde: Ronde };
