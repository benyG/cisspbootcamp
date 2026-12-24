import type { ReactNode } from "react";

import { AMBER, BRIGHT, CORAL, GREEN, INK, INK2, PALE, Person, SOFT, STEEL, WHITE, WOOD, WOOD2 } from "../person";
import { Desk, Plant, Shell } from "../set";

/** Samuel in front of the year's plan: what is inside the line, what stays outside. */
function Programme() {
  return (
    <Shell w={360} wall="#e8eef6">
      {/* the plan of the building with the scope drawn around one part */}
      <rect x="86" y="20" width="150" height="86" rx="4" fill={WHITE} stroke={STEEL} strokeWidth="2" />
      {[[100, 34], [134, 34], [100, 68], [134, 68]].map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="26" height="24" rx="2" fill={SOFT} stroke={GREEN} strokeWidth="1.5" />)}
      <rect x="186" y="34" width="26" height="24" rx="2" fill={PALE} stroke={STEEL} strokeWidth="1.5" /><rect x="186" y="68" width="26" height="24" rx="2" fill={PALE} stroke={STEEL} strokeWidth="1.5" />
      <rect x="93" y="28" width="76" height="70" rx="6" fill="none" stroke={CORAL} strokeWidth="3" strokeDasharray="7 4" />
      {/* the calendar of the year */}
      <rect x="256" y="24" width="84" height="66" rx="4" fill={WHITE} stroke={STEEL} strokeWidth="2" /><rect x="256" y="24" width="84" height="13" rx="4" fill={INK2} />
      {Array.from({ length: 12 }, (_, i) => <rect key={i} x={263 + (i % 4) * 18} y={43 + Math.floor(i / 4) * 15} width="14" height="11" rx="2" fill={[2, 5, 8, 11].includes(i) ? AMBER : i === 9 ? CORAL : PALE} />)}
      <Person x={66} y={172} skin={4} top={INK2} hair="short" badge pose="point" />
      <Desk x={206} y={172} w={104} />
      <path d="M216 135 h22 M216 131 h22" stroke={WHITE} strokeWidth="3" /><rect x="214" y="129" width="26" height="6" rx="1" fill={GREEN} />
      <Person x={180} y={172} skin={1} top={INK2} hair="scarf" hairColor={AMBER} flip pose="hold" />
      <Person x={334} y={172} skin={2} top="#51657a" hair="long" hairColor="#3a2116" flip pose="hold" />
      <Plant x={22} y={172} s={0.8} />
    </Shell>
  );
}

/** A door on trial, a robot on its round, a wall of screens. */
function Essais() {
  return (
    <Shell w={360} wall="#dfeae6">
      {/* the screens of the watch */}
      {[[196, 22], [250, 22], [304, 22], [196, 62], [250, 62], [304, 62]].map(([x, y], i) => <g key={i}><rect x={x} y={y} width="46" height="33" rx="3" fill={INK} /><rect x={x + 3} y={y + 3} width="40" height="27" rx="1.5" fill={INK2} />{i === 2 ? <path className="at-pulse" d={`M${x + 23} ${y + 7} l9 17 h-18z`} fill={AMBER} /> : i % 2 ? <path d={`M${x + 7} ${y + 22} l7 -8 l7 5 l8 -10 l7 4`} fill="none" stroke={BRIGHT} strokeWidth="2.2" /> : <path d={`M${x + 8} ${y + 10} h22 M${x + 8} ${y + 16} h28 M${x + 8} ${y + 22} h16`} stroke={STEEL} strokeWidth="2.4" />}</g>)}
      {/* a door set in its test frame */}
      <rect x="92" y="52" width="70" height="120" rx="3" fill={WOOD2} /><rect x="99" y="59" width="56" height="113" fill={GREEN} /><rect x="106" y="67" width="42" height="40" rx="2" fill={BRIGHT} opacity=".5" /><rect x="106" y="114" width="42" height="48" rx="2" fill={BRIGHT} opacity=".5" /><circle cx="147" cy="118" r="4" fill={AMBER} />
      <Person x={62} y={172} skin={3} top={STEEL} hair="short" hairColor="#6d3d1f" pose="point" />
      <path d="M86 108 l8 5" stroke={INK} strokeWidth="3" strokeLinecap="round" />
      <Person x={188} y={172} skin={4} top={INK2} hair="short" badge flip pose="hold" />
      <rect x="158" y="124" width="14" height="19" rx="2" fill={WHITE} stroke={INK2} strokeWidth="1.5" /><path d="M161 130 h8 M161 135 h8" stroke={GREEN} strokeWidth="1.8" />
      {/* the round robot, with its lamp */}
      <g transform="translate(246 172)"><rect x="-17" y="-34" width="34" height="26" rx="8" fill={WHITE} stroke={INK2} strokeWidth="2.5" /><circle cx="-6" cy="-22" r="3.4" fill={INK} /><circle cx="7" cy="-22" r="3.4" fill={INK} /><path d="M0 -34 v-8" stroke={INK2} strokeWidth="2.5" /><circle className="at-pulse" cx="0" cy="-44" r="3.6" fill={CORAL} /><circle cx="-9" cy="-4" r="4.5" fill={INK2} /><circle cx="9" cy="-4" r="4.5" fill={INK2} /></g>
      <Person x={318} y={172} skin={0} top="#8fb3cc" bottom="#46688c" hair="bald" badge headset flip />
    </Shell>
  );
}

/** The reading table: printed code, a magnifier, coloured corridors on the wall. */
function Relecture() {
  return (
    <Shell w={360} wall="#f4efe6">
      {/* the map of tested corridors: green where a test went, blank elsewhere */}
      <rect x="112" y="18" width="136" height="76" rx="4" fill={WHITE} stroke={STEEL} strokeWidth="2" />
      <g fill="none" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"><path d="M180 28 V38 L148 52 V66 L180 78 V86" stroke={GREEN} /><path d="M180 38 L212 52 V66 L180 78" stroke={PALE} /></g>
      {[[180, 28], [148, 59], [180, 84]].map(([x, y]) => <circle key={y} cx={x} cy={y} r="6" fill={BRIGHT} />)}<circle cx="212" cy="59" r="6" fill={WHITE} stroke={CORAL} strokeWidth="2.5" />
      {/* shelves of rules */}
      <rect x="292" y="44" width="54" height="128" rx="3" fill={WOOD2} />{[50, 90, 130].map((y, r) => <g key={y}><rect x="297" y={y} width="44" height="34" fill={PALE} />{[0, 1, 2, 3].map((k) => <rect key={k} x={299 + k * 10} y={y + 5 + ((k + r) % 3) * 3} width="8" height={29 - ((k + r) % 3) * 3} rx="1" fill={[GREEN, INK2, CORAL, AMBER][(k + r) % 4]} />)}</g>)}
      <Person x={52} y={172} skin={3} top={INK2} hair="long" hairColor="#b5652b" badge pose="hold" />
      <Person x={266} y={172} skin={4} top={INK2} hair="short" badge flip pose="hold" />
      {/* the table */}
      <rect x="88" y="134" width="148" height="7" rx="2" fill={WOOD} /><rect x="96" y="141" width="6" height="31" fill={WOOD2} /><rect x="222" y="141" width="6" height="31" fill={WOOD2} />
      {[[100, 0], [142, 1], [184, 2]].map(([x, k]) => <g key={x}><path d={`M${x} 134 l4 -26 h30 l-4 26z`} fill={WHITE} stroke={STEEL} strokeWidth="1.2" /><path d={`M${x + 9} 114 h14 M${x + 11} 120 h16 M${x + 7} 126 h12`} stroke={k === 1 ? CORAL : INK2} strokeWidth="2" /></g>)}
      <circle cx="170" cy="112" r="10" fill={SOFT} fillOpacity=".7" stroke={INK} strokeWidth="3" /><path d="M177 119 l9 9" stroke={INK} strokeWidth="4" strokeLinecap="round" />
      <Plant x={20} y={172} s={0.7} />
    </Shell>
  );
}

export const ROOMS: Record<string, () => ReactNode> = { programme: Programme, essais: Essais, relecture: Relecture };
