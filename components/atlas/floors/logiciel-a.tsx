import type { ReactNode } from "react";

import { AMBER, BRIGHT, CORAL, GREEN, INK, INK2, PALE, PEOPLE, Person, SOFT, STEEL, WHITE, WOOD, WOOD2 } from "../person";
import { Plant, Shell } from "../set";

/** Seven steps climbing the wall, a board of cards, Lina and Mariam in front of the first one. */
function Etapes() {
  return (
    <Shell w={360} wall="#e6eef6">
      {/* the board of cards, three columns */}
      <rect x="18" y="24" width="112" height="76" rx="4" fill={WHITE} stroke={STEEL} strokeWidth="2" />
      <path d="M55 28 V96 M93 28 V96" stroke={PALE} strokeWidth="2" />
      {[[24, 32, AMBER], [24, 50, SOFT], [24, 68, AMBER], [61, 32, SOFT], [61, 50, CORAL], [99, 32, BRIGHT], [99, 50, BRIGHT]].map(([x, y, c]) => <rect key={`${x}-${y}`} x={x} y={y} width="26" height="13" rx="2" fill={c as string} />)}
      {/* the seven steps, from the need to the last closed account */}
      {[GREEN, GREEN, BRIGHT, BRIGHT, AMBER, INK2, STEEL].map((c, i) => <g key={i}><rect x={150 + i * 28} y={156 - i * 12} width="28" height={16 + i * 12} fill={i % 2 ? "#d3dee8" : "#c4d2df"} /><rect x={150 + i * 28} y={152 - i * 12} width="28" height="5" rx="1.5" fill={c} /></g>)}
      <path d="M160 128 L332 54" stroke={INK2} strokeWidth="2" strokeDasharray="2 6" strokeLinecap="round" />
      {/* a flag at the top, a file waiting below it */}
      <path d="M334 80 V44" stroke={INK2} strokeWidth="2.5" /><path d="M334 45 h-18 l5 6 -5 6 h18z" fill={CORAL} />
      <Person x={62} y={172} {...PEOPLE.lina} pose="point" />
      <Person x={122} y={172} {...PEOPLE.mariam} flip pose="hold" />
      <Person x={248} y={116} s={0.72} {...PEOPLE.awa} pose="walk" />
      <Plant x={22} y={172} s={0.7} />
    </Shell>
  );
}

/** The workshop: a bench, a wall of tools, a belt that carries a parcel to its seal. */
function Outils() {
  return (
    <Shell w={360} wall="#f1ece2">
      {/* tools on their board, each with its outline */}
      <rect x="20" y="24" width="106" height="62" rx="4" fill={WOOD} /><rect x="25" y="29" width="96" height="52" rx="2" fill="#ead2b2" />
      <path d="M40 38 v30" stroke={INK2} strokeWidth="4" strokeLinecap="round" /><path d="M33 40 h14" stroke={CORAL} strokeWidth="8" strokeLinecap="round" />
      <circle cx="66" cy="44" r="7" fill="none" stroke={STEEL} strokeWidth="5" /><path d="M66 51 v20" stroke={STEEL} strokeWidth="5" strokeLinecap="round" />
      <path d="M84 38 l12 12 M84 70 l12 -12" stroke={GREEN} strokeWidth="4" strokeLinecap="round" /><path d="M104 40 v26 M112 40 v26" stroke={INK2} strokeWidth="3" strokeLinecap="round" />
      {/* bench with a code screen */}
      <rect x="24" y="134" width="106" height="7" rx="2" fill={WOOD} /><rect x="30" y="141" width="6" height="31" fill={WOOD2} /><rect x="118" y="141" width="6" height="31" fill={WOOD2} />
      <rect x="66" y="96" width="54" height="34" rx="3" fill={INK} /><rect x="90" y="130" width="6" height="4" fill={INK2} />
      <path d="M72 104 h16 M78 111 h24 M78 118 h14" stroke={BRIGHT} strokeWidth="2.4" strokeLinecap="round" /><path d="M94 104 h12 M98 118 h10" stroke={AMBER} strokeWidth="2.4" strokeLinecap="round" />
      <Person x={48} y={172} {...PEOPLE.lina} pose="point" />
      {/* the belt */}
      <rect x="164" y="138" width="184" height="10" rx="5" fill={INK2} />{[172, 200, 228, 256, 284, 312, 340].map((x) => <circle key={x} cx={x} cy="143" r="3.2" fill={STEEL} />)}
      <rect x="176" y="148" width="6" height="24" fill={STEEL} /><rect x="328" y="148" width="6" height="24" fill={STEEL} />
      <rect x="176" y="116" width="28" height="22" rx="2" fill={WOOD} /><path d="M190 116 v22" stroke={WOOD2} strokeWidth="4" />
      <rect x="304" y="116" width="28" height="22" rx="2" fill={WOOD} /><path d="M318 116 v22" stroke={WOOD2} strokeWidth="4" /><circle cx="318" cy="127" r="7" fill={GREEN} /><path d="M314.5 127 l2.5 3 4.5 -6" stroke={WHITE} strokeWidth="1.8" fill="none" strokeLinecap="round" />
      {/* the gate where a parcel is looked at */}
      <rect x="230" y="70" width="52" height="68" rx="4" fill="#46688c" /><rect x="237" y="96" width="38" height="42" fill={INK} /><circle className="at-pulse" cx="256" cy="83" r="5" fill={BRIGHT} />
      <Person x={150} y={172} {...PEOPLE.koffi} pose="hold" />
      <Plant x={350} y={172} s={0.55} />
    </Shell>
  );
}

/** The test bench: four instruments around one application, a robot with odd shapes, Samuel with his file. */
function Epreuve() {
  return (
    <Shell w={360} wall="#e4efe9">
      {/* the application under the lamp */}
      <path d="M180 18 v14" stroke={INK2} strokeWidth="3" /><path d="M160 40 q20 -18 40 0z" fill={INK2} /><path d="M164 41 L142 108 H218 L196 41z" fill="#fff7dd" />
      <rect x="140" y="138" width="80" height="7" rx="2" fill={WOOD} /><rect x="147" y="145" width="6" height="27" fill={WOOD2} /><rect x="207" y="145" width="6" height="27" fill={WOOD2} />
      <rect x="152" y="92" width="56" height="44" rx="4" fill={INK} /><rect x="156" y="101" width="48" height="31" rx="2" fill={WHITE} /><circle cx="158" cy="97" r="1.8" fill={CORAL} /><circle cx="164" cy="97" r="1.8" fill={AMBER} />
      <path d="M161 109 h22 M161 116 h34 M161 123 h16" stroke={STEEL} strokeWidth="3" strokeLinecap="round" /><rect x="187" y="121" width="13" height="7" rx="2" fill={BRIGHT} />
      {/* dials on the wall */}
      {[[248, GREEN, "M0 0 L7 -8"], [284, AMBER, "M0 0 L-3 -10"], [320, CORAL, "M0 0 L-9 -4"]].map(([x, c, d]) => <g key={x} transform={`translate(${x} 50)`}><circle r="15" fill={WHITE} stroke={c as string} strokeWidth="4" /><path d={d as string} stroke={INK} strokeWidth="2.5" strokeLinecap="round" /></g>)}
      <rect x="236" y="78" width="98" height="8" rx="4" fill={WHITE} /><rect x="236" y="78" width="62" height="8" rx="4" fill={GREEN} />
      {/* the robot and what it throws */}
      <rect x="28" y="116" width="36" height="34" rx="6" fill={STEEL} /><circle cx="40" cy="130" r="4" fill={INK} /><circle cx="53" cy="130" r="4" fill={INK} /><path d="M39 141 h15" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
      <path d="M46 116 v-9" stroke={INK2} strokeWidth="2.5" /><circle className="at-pulse" cx="46" cy="104" r="4" fill={CORAL} />
      <rect x="32" y="150" width="28" height="14" rx="3" fill={INK2} /><circle cx="38" cy="168" r="4" fill={INK} /><circle cx="54" cy="168" r="4" fill={INK} /><path d="M64 134 l16 -8" stroke={INK2} strokeWidth="5" strokeLinecap="round" />
      <path d="M92 112 l10 -6 5 10 -9 7z" fill={AMBER} /><path d="M112 128 l12 -3 -2 11 -8 1z" fill={CORAL} /><circle cx="112" cy="98" r="5" fill={GREEN} /><path d="M88 92 l7 7 M95 92 l-7 7" stroke={INK2} strokeWidth="2.5" strokeLinecap="round" />
      <Person x={256} y={172} {...PEOPLE.samuel} flip pose="point" />
      <Person x={314} y={172} {...PEOPLE.lina} flip pose="hold" />
      <Plant x={346} y={172} s={0.65} />
    </Shell>
  );
}

export const ROOMS: Record<string, () => ReactNode> = { etapes: Etapes, outils: Outils, epreuve: Epreuve };
