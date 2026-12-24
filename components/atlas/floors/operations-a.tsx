import type { ReactNode } from "react";

import { AMBER, BRIGHT, CORAL, GREEN, INK, INK2, PALE, Person, STEEL, WHITE, WOOD, WOOD2 } from "../person";
import { Plant, Shell } from "../set";

/** The wall of screens, one long desk, Oumar standing behind it. */
function Ecrans() {
  return (
    <Shell w={360} wall="#b9cbd9">
      {/* the wall: a map, a curve, bars, a list */}
      <rect x="62" y="14" width="236" height="78" rx="5" fill={INK} />
      {[68, 145, 222].map((x) => <rect key={x} x={x} y="20" width="70" height="66" rx="2" fill={INK2} />)}
      <path d="M103 30 L80 48 L92 72 L122 66 L128 40 Z M103 30 L92 72 M80 48 L128 40" fill="none" stroke="#5d86ab" strokeWidth="1.8" />
      {[[103, 30], [80, 48], [92, 72], [128, 40]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="4" fill={BRIGHT} />)}<circle className="at-pulse" cx="122" cy="66" r="5.5" fill={CORAL} />
      <path d="M150 74 l9 -6 l9 4 l9 -8 l9 5 l8 -34 l8 30 l8 -3" fill="none" stroke={AMBER} strokeWidth="2.5" strokeLinejoin="round" /><path d="M150 44 h60" stroke={STEEL} strokeWidth="1.5" strokeDasharray="4 3" />
      {[30, 41, 52, 63, 74].map((y, i) => <g key={y}><circle cx="231" cy={y} r="3" fill={i === 2 ? CORAL : BRIGHT} /><path d={`M239 ${y} h${[42, 34, 46, 30, 38][i]}`} stroke={i === 2 ? CORAL : "#5d86ab"} strokeWidth="3.5" strokeLinecap="round" /></g>)}
      {/* the clock everybody follows */}
      <circle cx="328" cy="40" r="17" fill={WHITE} stroke={INK} strokeWidth="3" /><path d="M328 40 v-11 M328 40 l8 5" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
      <path d="M20 24 h24 v32 h-24z" fill={WHITE} stroke={STEEL} strokeWidth="2" /><path d="M25 32 h14 M25 39 h10 M25 46 h13" stroke={STEEL} strokeWidth="2.5" strokeLinecap="round" />
      <Person x={184} y={172} skin={0} top="#8fb3cc" bottom="#46688c" hair="bald" badge />
      <Person x={76} y={172} skin={2} top={GREEN} hair="short" headset />
      <Person x={290} y={172} skin={1} top={CORAL} hair="scarf" hairColor={AMBER} headset flip />
      {/* the long desk stands in front of them */}
      <rect x="40" y="139" width="280" height="8" rx="2" fill={WOOD} /><rect x="48" y="147" width="264" height="25" fill={WOOD2} />
      {[108, 232].map((x) => <g key={x}><rect x={x - 3} y="131" width="6" height="8" fill={INK2} /><rect x={x - 21} y="106" width="42" height="27" rx="3" fill={INK} /><rect x={x - 17} y="110" width="34" height="19" rx="1" fill="#46688c" /><path d={`M${x - 12} 116 h18 M${x - 12} 122 h12`} stroke={BRIGHT} strokeWidth="2" strokeLinecap="round" /></g>)}
      <path d="M150 135 h12 v4 h-12z" fill={PALE} stroke={STEEL} /><rect x="204" y="129" width="8" height="10" rx="1.5" fill={WHITE} stroke={STEEL} />
      <Plant x={24} y={172} s={0.8} />
    </Shell>
  );
}

/** The lure on its pedestal, the glass test room, the gate on the wire. */
function Pieges() {
  return (
    <Shell w={360} wall="#ece6dc">
      {/* a chest that is not a treasure: a thread runs from it to a bell */}
      <path d="M62 126 V34 H112" fill="none" stroke={CORAL} strokeWidth="1.8" strokeDasharray="4 3" /><path d="M106 44 q0 -16 10 -16 q10 0 10 16 l3 4 h-26z" fill={AMBER} stroke={INK} strokeWidth="1.8" /><circle className="at-pulse" cx="116" cy="51" r="3.4" fill={CORAL} />
      <rect x="40" y="146" width="44" height="26" fill={WOOD2} /><rect x="35" y="141" width="54" height="6" rx="2" fill={WOOD} />
      <path d="M43 141 v-19 h38 v19z" fill={AMBER} stroke={INK} strokeWidth="2" /><path d="M43 122 q0 -13 19 -13 q19 0 19 13z" fill={AMBER} stroke={INK} strokeWidth="2" /><rect x="57" y="119" width="10" height="10" rx="2" fill={INK} />
      <Person x={122} y={172} skin={0} top="#8fb3cc" bottom="#46688c" hair="bald" badge flip pose="point" />
      {/* the test room */}
      <rect x="166" y="60" width="100" height="112" rx="4" fill="#cfe8f2" stroke={INK2} strokeWidth="4" /><path d="M176 72 l18 -8 M176 92 l44 -20" stroke={WHITE} strokeWidth="4" strokeLinecap="round" opacity=".8" />
      <rect x="186" y="138" width="60" height="6" rx="2" fill={WOOD} /><path d="M193 144 v28 M239 144 v28" stroke={WOOD2} strokeWidth="5" />
      <rect x="200" y="114" width="32" height="21" rx="2" fill={INK} /><rect x="203" y="117" width="26" height="15" rx="1" fill="#fbd9cf" /><path d="M194 135 h44 l-3 3 h-38z" fill={STEEL} />
      <g stroke={INK} strokeWidth="1.8" fill={CORAL}><path d="M207 101 l-7 -5 M207 105 h-8 M207 109 l-7 4 M225 101 l7 -5 M225 105 h8 M225 109 l7 4" fill="none" /><ellipse cx="216" cy="105" rx="10" ry="7.5" /></g>
      <rect x="254" y="110" width="7" height="16" rx="2" fill={INK2} />
      <Person x={290} y={172} skin={3} top={INK2} hair="bun" hairColor="#8a5a2b" badge flip pose="hold" />
      {/* the wire, and the gate that sits on it */}
      <path d="M306 60 H360" stroke={INK2} strokeWidth="5" /><rect x="318" y="36" width="28" height="48" rx="3" fill={INK2} /><path d="M325 44 v32 M332 44 v32 M339 44 v32" stroke={BRIGHT} strokeWidth="2.5" /><circle cx="332" cy="28" r="4.5" fill={BRIGHT} stroke={INK} strokeWidth="1.5" />
      <Plant x={336} y={172} s={0.8} />
    </Shell>
  );
}

export const ROOMS: Record<string, () => ReactNode> = { ecrans: Ecrans, pieges: Pieges };
