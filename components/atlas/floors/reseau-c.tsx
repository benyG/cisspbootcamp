import type { ReactNode } from "react";

import { AMBER, BRIGHT, CORAL, GREEN, INK, INK2, PALE, PEOPLE, Person, SOFT, STEEL, WHITE, WOOD, WOOD2 } from "../person";
import { Desk, Plant, Shell } from "../set";

/** The wiring closet: a rack, its cables, a spool on the floor, a laptop kept in quarantine. */
function Equipements() {
  return (
    <Shell w={360} wall="#d5e2ea">
      {/* cable tray along the ceiling, down to the rack */}
      <rect x="0" y="16" width="360" height="9" fill="#aebdc9" /><path d="M0 16 h360 M0 25 h360" stroke="#93a5b3" strokeWidth="1.5" />
      {[[70, BRIGHT], [78, AMBER], [86, CORAL]].map(([x, c]) => <path key={x} d={`M360 ${20.5 + (Number(x) - 78) / 5} H${x} V48`} fill="none" stroke={c as string} strokeWidth="2.4" />)}
      {/* rack: patch panel, two switches, firewall, router, two power supplies */}
      <rect x="34" y="46" width="88" height="126" rx="4" fill={INK} /><rect x="41" y="53" width="74" height="113" rx="2" fill={INK2} />
      {[58, 74, 90].map((y, r) => <g key={y}><rect x="45" y={y} width="66" height="12" rx="2" fill="#46688c" />{[0, 1, 2, 3, 4, 5, 6].map((i) => <rect key={i} x={49 + i * 7} y={y + 4} width="4.5" height="4.5" rx="1" fill={r === 0 ? PALE : i % 3 === 2 ? AMBER : BRIGHT} />)}<circle className={r === 1 ? "at-pulse" : undefined} cx="105" cy={y + 6} r="2.2" fill={BRIGHT} /></g>)}
      {[[51, 65, 84], [65, 79, 98], [79, 51, 84]].map(([a, b, y], i) => <path key={i} d={`M${a} 66 q${(b - a) / 2} ${y - 60} ${b - a} ${y - 70}`} fill="none" stroke={[AMBER, CORAL, BRIGHT][i]} strokeWidth="2" />)}
      <rect x="45" y="108" width="66" height="16" rx="2" fill={CORAL} /><path d="M49 113 h44 M49 119 h44 M60 108 v5 M78 108 v5 M69 113 v6 M87 113 v6 M60 119 v5 M78 119 v5" stroke={WHITE} strokeWidth="1.3" /><circle cx="105" cy="116" r="2.4" fill={WHITE} />
      <rect x="45" y="130" width="66" height="13" rx="6" fill={GREEN} /><path d="M58 136.5 h26 M80 133 l4 3.5 l-4 3.5 M62 133 l-4 3.5 l4 3.5" fill="none" stroke={WHITE} strokeWidth="1.6" />
      {[45, 80].map((x) => <g key={x}><rect x={x} y="149" width="31" height="13" rx="2" fill={STEEL} /><path d={`M${x + 17} 151 l-5 5 h4 l-3 5`} fill="none" stroke={INK} strokeWidth="1.5" /></g>)}
      <Person {...PEOPLE.theo} x={152} y={172} flip pose="point" />
      {/* wall socket, with the visitor's cable and its amber light */}
      <rect x="226" y="126" width="18" height="18" rx="3" fill={WHITE} stroke={STEEL} strokeWidth="1.5" /><rect x="231" y="132" width="8" height="7" rx="1" fill={INK} /><circle className="at-pulse" cx="235" cy="121" r="2.8" fill={AMBER} />
      <path d="M236 140 q10 32 34 -4" fill="none" stroke={AMBER} strokeWidth="2.4" />
      {/* a high table with a laptop waiting for its updates */}
      <rect x="258" y="135" width="66" height="6" rx="2" fill={WOOD} /><rect x="263" y="141" width="5" height="31" fill={WOOD2} /><rect x="314" y="141" width="5" height="31" fill={WOOD2} />
      <rect x="276" y="108" width="34" height="23" rx="2.5" fill={INK} /><rect x="279" y="111" width="28" height="17" rx="1" fill={INK2} /><path d="M272 131 h42 l3 4 h-48z" fill={STEEL} /><path d="M293 114 v8 M289 119 l4 4 l4 -4" fill="none" stroke={AMBER} strokeWidth="2" strokeLinecap="round" />
      <Person {...PEOPLE.admin} x={340} y={172} flip pose="hold" />
      {/* spool of cable */}
      <g transform="translate(200 172)"><ellipse cx="0" cy="-15" rx="15" ry="15" fill={WOOD} /><circle cx="0" cy="-15" r="10.5" fill={INK2} /><path d="M-7 -15 a7 7 0 0 1 14 0 a7 7 0 0 1 -14 0" fill="none" stroke="#46688c" strokeWidth="2" /><circle cx="0" cy="-15" r="3" fill={WOOD2} /></g>
    </Shell>
  );
}

/** The telephone exchange: a board with its plugs, sealed letters in a tube, someone at the desk. */
function Liaisons() {
  return (
    <Shell w={360} wall="#ece6d8">
      {/* the board: some lines are open, each lamp says which */}
      <rect x="20" y="30" width="112" height="142" rx="4" fill={WOOD2} /><rect x="27" y="37" width="98" height="78" rx="2" fill={INK2} />
      {[0, 1, 2, 3].map((r) => [0, 1, 2, 3, 4, 5].map((c) => <g key={`${r}${c}`}><circle cx={38 + c * 15} cy={49 + r * 18} r="4" fill={INK} stroke={STEEL} strokeWidth="1.3" />{(r * 5 + c * 3) % 7 === 0 && <circle cx={38 + c * 15} cy={49 + r * 18} r="2.2" fill={BRIGHT} />}</g>))}
      <path d="M38 49 q22 48 45 18 M113 67 q-14 44 -45 36" fill="none" stroke={AMBER} strokeWidth="2.6" strokeLinecap="round" /><path d="M53 85 q28 40 60 18" fill="none" stroke={CORAL} strokeWidth="2.6" strokeLinecap="round" />
      <rect x="14" y="117" width="124" height="8" rx="2" fill={WOOD} />{[0, 1, 2, 3, 4].map((i) => <rect key={i} x={36 + i * 19} y="108" width="5" height="10" rx="2" fill={i % 2 ? CORAL : AMBER} />)}
      <Person {...PEOPLE.sena} x={158} y={172} flip headset pose="hold" />
      {/* the tube through the wall: a closed letter travels, nobody reads it on the way */}
      <rect x="150" y="36" width="210" height="22" fill={SOFT} stroke={GREEN} strokeWidth="2" /><rect x="146" y="32" width="9" height="30" rx="2" fill={GREEN} /><rect x="246" y="32" width="7" height="30" rx="2" fill={GREEN} />
      {[184, 284].map((x, i) => <g key={x} className={i ? undefined : "at-pulse"}><rect x={x} y="39" width="26" height="16" rx="2" fill={WHITE} stroke={INK2} strokeWidth="1.4" /><path d={`M${x} 40 l13 9 l13 -9`} fill="none" stroke={INK2} strokeWidth="1.4" /><circle cx={x + 13} cy="50" r="3.4" fill={CORAL} /></g>)}
      {/* a desk, its screen, and a phone */}
      <Desk x={206} y={172} w={92} />
      <g transform="translate(258 113)"><rect x="-7" y="0" width="14" height="11" rx="2" fill={AMBER} /><path d="M-4 1 v-4 a4 4 0 0 1 8 0 v4" fill="none" stroke={AMBER} strokeWidth="2.4" /></g>
      <rect x="213" y="126" width="22" height="9" rx="2" fill={CORAL} /><path d="M211 125 q13 -7 26 0" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
      <Person {...PEOPLE.theo} x={318} y={172} flip pose="point" />
      <Plant x={346} y={172} s={0.7} />
    </Shell>
  );
}

export const ROOMS: Record<string, () => ReactNode> = { equipements: Equipements, liaisons: Liaisons };
