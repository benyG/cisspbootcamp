import type { ReactNode } from "react";

import { AMBER, BRIGHT, CORAL, GREEN, INK, INK2, PALE, Person, SOFT, STEEL, WHITE, WOOD, WOOD2 } from "../person";
import { Plant, Shell } from "../set";

/** The delivery bay: the door is up, a truck waits, Lina reads the label before anything comes in. */
function Quai() {
  return (
    <Shell w={360} wall="#e9e4d8">
      {/* the bay, open on the street */}
      <rect x="20" y="28" width="142" height="142" fill={INK2} /><rect x="26" y="46" width="130" height="124" fill="#cfe3ef" /><rect x="26" y="150" width="130" height="20" fill={STEEL} />
      {[32, 37, 42].map((y) => <path key={y} d={`M26 ${y} H156`} stroke="#46688c" strokeWidth="2.5" />)}
      {/* the truck, from behind */}
      <rect x="42" y="66" width="84" height="84" rx="4" fill={WHITE} stroke={STEEL} strokeWidth="2" /><path d="M84 68 v80" stroke={STEEL} strokeWidth="2" /><rect x="76" y="106" width="4" height="12" rx="1" fill={INK2} /><rect x="88" y="106" width="4" height="12" rx="1" fill={INK2} />
      <rect x="50" y="150" width="14" height="14" rx="3" fill={INK} /><rect x="104" y="150" width="14" height="14" rx="3" fill={INK} /><circle className="at-pulse" cx="49" cy="143" r="3" fill={CORAL} /><circle cx="119" cy="143" r="3" fill={CORAL} />
      <Person x={138} y={172} skin={2} top={AMBER} bottom={INK2} hair="cap" hairColor={CORAL} pose="hold" />
      {/* the bench where one opens and looks */}
      <rect x="176" y="138" width="104" height="7" rx="2" fill={WOOD} /><rect x="183" y="145" width="6" height="27" fill={WOOD2} /><rect x="267" y="145" width="6" height="27" fill={WOOD2} />
      <rect x="186" y="112" width="36" height="26" rx="2" fill={WOOD2} /><path d="M204 112 v26" stroke={AMBER} strokeWidth="5" /><rect x="211" y="124" width="8" height="8" fill={WHITE} />
      <rect x="236" y="120" width="30" height="18" rx="2" fill={GREEN} /><path d="M236 126 h30" stroke={SOFT} strokeWidth="3" />
      {/* the list of what each parcel holds */}
      <rect x="186" y="28" width="80" height="60" rx="4" fill={WHITE} stroke={STEEL} strokeWidth="2" />
      {[40, 53, 66, 79].map((y, i) => <g key={y}><rect x="194" y={y - 4} width="8" height="8" rx="1.5" fill={i === 2 ? AMBER : GREEN} /><path d={`M208 ${y} h${[46, 34, 42, 28][i]}`} stroke={STEEL} strokeWidth="3.5" strokeLinecap="round" /></g>)}
      <Person x={302} y={172} skin={3} top={INK2} hair="long" hairColor="#b5652b" badge flip pose="point" />
      {/* parcels already checked */}
      <rect x="324" y="146" width="30" height="26" rx="2" fill={WOOD} /><path d="M339 146 v26" stroke={GREEN} strokeWidth="4" /><rect x="328" y="122" width="24" height="24" rx="2" fill={WOOD2} /><path d="M340 122 v24" stroke={GREEN} strokeWidth="4" />
    </Shell>
  );
}

/** Six lit cases on a dark wall, each with its flaw; Lina guides one visitor. */
function Failles() {
  const box = (x: number, y: number, inside: ReactNode) => <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}><rect x="-3" y="-3" width="62" height="50" rx="4" fill={WOOD2} /><rect width="56" height="44" rx="2" fill="#fbf4e2" />{inside}</g>;
  return (
    <Shell w={360} wall="#2b4560">
      {/* a question with an order slipped in */}
      {box(96, 22, <><path d="M8 14 h24 M8 23 h16" stroke={STEEL} strokeWidth="4" strokeLinecap="round" /><path d="M30 23 h18 M8 32 h30" stroke={CORAL} strokeWidth="4" strokeLinecap="round" /></>)}
      {/* a page with something in it */}
      {box(168, 22, <><rect x="10" y="7" width="36" height="30" rx="3" fill={WHITE} stroke={INK2} strokeWidth="2" /><path d="M10 14 h36" stroke={INK2} strokeWidth="3" /><ellipse cx="28" cy="26" rx="6" ry="5" fill={CORAL} /><path d="M20 21 l4 3 M36 21 l-4 3 M19 27 h4 M37 27 h-4 M21 33 l4 -3 M35 33 l-4 -3" stroke={INK} strokeWidth="1.5" /></>)}
      {/* a forged letter */}
      {box(240, 22, <><rect x="9" y="11" width="38" height="24" rx="2" fill={WHITE} stroke={INK2} strokeWidth="2" /><path d="M9 12 l19 13 19 -13" fill="none" stroke={INK2} strokeWidth="2" /><circle className="at-pulse" cx="42" cy="33" r="6" fill={CORAL} /></>)}
      {/* a glass too full */}
      {box(96, 84, <><path d="M17 12 h22 l-3 25 h-16z" fill={WHITE} stroke={INK2} strokeWidth="2" /><path d="M18 14 h20 l-2.5 21 h-15z" fill="#8fc1dd" /><path d="M14 11 q3 -5 14 -4 q12 -1 14 5 M13 13 v13 M43 14 v18" fill="none" stroke="#5a9dc4" strokeWidth="3.5" strokeLinecap="round" /></>)}
      {/* two numbered boxes, one open */}
      {box(168, 84, <><rect x="8" y="10" width="18" height="24" rx="2" fill={GREEN} /><rect x="30" y="10" width="18" height="24" rx="2" fill={INK} /><path d="M48 10 l5 4 v24 l-5 -4z" fill={CORAL} /><circle cx="22" cy="22" r="2" fill={WHITE} /></>)}
      {/* a clock between two moments */}
      {box(240, 84, <><circle cx="28" cy="22" r="15" fill={WHITE} stroke={INK2} strokeWidth="2.5" /><path d="M28 22 L28 7 A15 15 0 0 1 41 29 Z" fill={AMBER} /><path d="M28 22 V11 M28 22 L37 27" stroke={INK} strokeWidth="2.5" strokeLinecap="round" /></>)}
      {/* lamps */}
      {[124, 196, 268].map((x) => <path key={x} d={`M${x - 8} 12 h16 l5 6 h-26z`} fill={AMBER} />)}
      <Person x={62} y={172} skin={3} top={GREEN} hair="long" hairColor="#b5652b" badge pose="point" />
      <Person x={314} y={172} skin={1} top={AMBER} hair="afro" flip />
      {/* the rope that keeps hands away */}
      {[110, 196, 282].map((x) => <g key={x}><rect x={x - 2} y="142" width="4" height="28" fill={AMBER} /><circle cx={x} cy="141" r="4" fill={AMBER} /><rect x={x - 8} y="169" width="16" height="4" rx="1" fill={AMBER} /></g>)}
      <path d="M110 145 q43 16 86 0 q43 16 86 0" fill="none" stroke={CORAL} strokeWidth="4" />
      <Plant x={28} y={172} s={0.7} />
    </Shell>
  );
}

/** The wall of rules: six cards, one being pinned, a pair of developers at the screen. */
function Regles() {
  const card = (x: number, y: number, tone: string, sign: ReactNode) => <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}><rect width="38" height="44" rx="3" fill={WHITE} stroke={STEEL} /><rect width="38" height="7" rx="3" fill={tone} /><circle cx="19" cy="2" r="3" fill={INK2} />{sign}<path d="M8 37 h22" stroke={STEEL} strokeWidth="3" strokeLinecap="round" /></g>;
  return (
    <Shell w={360} wall="#dfeae6">
      <rect x="84" y="16" width="160" height="112" rx="4" fill={WOOD} stroke={WOOD2} strokeWidth="3" />
      {card(94, 24, GREEN, <path d="M12 21 l5 6 10 -11" fill="none" stroke={GREEN} strokeWidth="3.5" strokeLinecap="round" />)}
      {card(145, 24, CORAL, <><circle cx="19" cy="21" r="8" fill="none" stroke={CORAL} strokeWidth="3" /><path d="M14 26 l10 -10" stroke={CORAL} strokeWidth="3" /></>)}
      {card(196, 24, AMBER, <><circle cx="13" cy="21" r="5" fill="none" stroke={AMBER} strokeWidth="3" /><path d="M18 21 h12 v5 M25 21 v4" fill="none" stroke={AMBER} strokeWidth="3" /></>)}
      {card(94, 76, AMBER, <path d="M19 13 l9 4 v6 q-1 6 -9 9 q-8 -3 -9 -9 v-6z" fill={SOFT} stroke={GREEN} strokeWidth="2" />)}
      {card(145, 76, GREEN, <><rect x="11" y="20" width="16" height="12" rx="2" fill={INK2} /><path d="M14 20 v-4 a5 5 0 0 1 10 0 v4" fill="none" stroke={INK2} strokeWidth="2.5" /></>)}
      <rect x="196" y="76" width="38" height="44" rx="3" fill="none" stroke={WOOD2} strokeWidth="2" strokeDasharray="4 3" />
      <Person x={256} y={172} skin={3} top={INK2} hair="long" hairColor="#b5652b" badge flip pose="hold" />
      <g transform="translate(222 118) rotate(-8)"><rect width="26" height="30" rx="2" fill={WHITE} stroke={STEEL} /><rect width="26" height="6" rx="2" fill={CORAL} /><path d="M6 14 h14 M6 20 h9" stroke={STEEL} strokeWidth="2.5" strokeLinecap="round" /></g>
      {/* two at one screen */}
      <Person x={34} y={172} skin={1} top={AMBER} hair="short" badge pose="stand" />
      <Person x={74} y={172} skin={4} top="#46688c" hair="bun" flip pose="hold" />
      <rect x="96" y="138" width="92" height="7" rx="2" fill={WOOD2} /><rect x="103" y="145" width="6" height="27" fill="#8f6b45" /><rect x="175" y="145" width="6" height="27" fill="#8f6b45" />
      <rect x="112" y="134" width="40" height="4" rx="1" fill={STEEL} /><rect x="160" y="128" width="10" height="10" rx="2" fill={CORAL} />
      {/* the shelf of references */}
      <rect x="284" y="62" width="66" height="110" rx="3" fill={WOOD2} />
      {[68, 104, 140].map((y, i) => <g key={y}><rect x="289" y={y} width="56" height="28" fill={PALE} />{[0, 1, 2, 3, 4].map((k) => <rect key={k} x={292 + k * 10} y={y + 5 + ((k + i) % 3) * 2} width="8" height={23 - ((k + i) % 3) * 2} rx="1" fill={[GREEN, INK2, AMBER, "#46688c", CORAL][(k + i) % 5]} />)}</g>)}
      <circle className="at-pulse" cx="317" cy="50" r="5" fill={BRIGHT} /><rect x="307" y="55" width="20" height="7" rx="2" fill={INK} />
    </Shell>
  );
}

export const ROOMS: Record<string, () => ReactNode> = { quai: Quai, failles: Failles, regles: Regles };
