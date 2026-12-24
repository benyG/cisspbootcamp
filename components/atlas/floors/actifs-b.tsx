import type { ReactNode } from "react";

import { AMBER, BRIGHT, CORAL, GREEN, INK, INK2, PALE, PEOPLE, Person, SOFT, STEEL, WHITE, WOOD, WOOD2 } from "../person";
import { Shell } from "../set";

/** An archive box, from its bottom left corner. */
const Carton = ({ x, y, c = AMBER }: { x: number; y: number; c?: string }) => <g><rect x={x} y={y - 26} width="34" height="26" rx="1.5" fill={WOOD} stroke={WOOD2} strokeWidth="1.5" /><rect x={x + 9} y={y - 19} width="16" height="10" rx="1" fill={WHITE} /><path d={`M${x + 12} ${y - 14} h10`} stroke={c} strokeWidth="3.5" strokeLinecap="round" /></g>;

export const ROOMS: Record<string, () => ReactNode> = {
  /** Shelves of dated boxes, a big calendar, one box under seal, one on its way out. */
  reserve: () => (
    <Shell w={360} wall="#f3eee3">
      {/* the calendar, one day circled */}
      <rect x="22" y="22" width="66" height="60" rx="3" fill={WHITE} stroke={INK} strokeWidth="2.5" /><path d="M22 25 a3 3 0 0 1 3 -3 h60 a3 3 0 0 1 3 3 v11 h-66z" fill={CORAL} stroke={INK} strokeWidth="2.5" />{[0, 1, 2, 3].map((c) => [0, 1, 2].map((r) => <rect key={`${c}${r}`} x={30 + c * 14} y={43 + r * 13} width="8" height="7" rx="1" fill={STEEL} />))}<circle cx="62" cy="59.5" r="9" fill="none" stroke={CORAL} strokeWidth="3" className="at-pulse" />
      {/* shelves */}
      <rect x="164" y="18" width="180" height="154" rx="2" fill={WOOD2} /><rect x="170" y="24" width="168" height="42" fill="#e9dcc6" /><rect x="170" y="72" width="168" height="44" fill="#e9dcc6" /><rect x="170" y="122" width="168" height="50" fill="#e9dcc6" />
      {[0, 1, 2, 3].map((i) => <Carton key={i} x={173 + i * 41} y={66} c={[GREEN, GREEN, AMBER, GREEN][i]} />)}
      {[0, 2, 3].map((i) => <Carton key={i} x={173 + i * 41} y={116} c={[AMBER, GREEN, AMBER, GREEN][i]} />)}
      {[1, 2, 3].map((i) => <Carton key={i} x={173 + i * 41} y={172} c={[GREEN, AMBER, GREEN, CORAL][i]} />)}
      {/* the one under legal hold: a chain and a padlock */}
      <Carton x={214} y={116} c={CORAL} /><path d="M212 92 L250 114 M250 92 L212 114" stroke={INK} strokeWidth="3" strokeDasharray="4 3" /><rect x="225" y="100" width="12" height="10" rx="2" fill={AMBER} stroke={INK} strokeWidth="1.8" /><path d="M228 100 v-3 a3 3 0 0 1 6 0 v3" fill="none" stroke={INK} strokeWidth="2" />
      <Person x={128} y={172} {...PEOPLE.fatou} pose="point" />
      {/* the trolley, for what has reached its date */}
      <Person x={36} y={172} {...PEOPLE.idriss} pose="hold" /><path d="M58 134 v30 h40" fill="none" stroke={INK} strokeWidth="3.5" strokeLinecap="round" /><circle cx="66" cy="168" r="4" fill={INK} /><circle cx="93" cy="168" r="4" fill={INK} /><Carton x={62} y={162} c={CORAL} />
    </Shell>
  ),

  /** Three bins, a big shredder at work, and a certificate to sign. */
  broyeur: () => (
    <Shell w={360} wall="#e8edf2">
      {/* the shredder and its strips */}
      <rect x="196" y="58" width="92" height="114" rx="6" fill={INK2} /><path d="M206 58 l10 -18 h52 l10 18z" fill={STEEL} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" /><rect x="210" y="104" width="64" height="58" rx="3" fill={PALE} /><circle cx="274" cy="74" r="5" fill={CORAL} className="at-pulse" /><rect x="208" y="70" width="34" height="8" rx="4" fill="#5d86ab" />
      {[0, 1, 2, 3, 4, 5, 6].map((i) => <path key={i} d={`M${217 + i * 8.5} 104 v${[36, 48, 30, 44, 38, 50, 33][i]}`} stroke={i % 3 === 1 ? AMBER : i % 3 === 2 ? "#8fc3d8" : WHITE} strokeWidth="5" />)}
      {/* paper about to fall in: shredding no longer suits a sensitive drive */}
      <g transform="rotate(-14 242 28)"><rect x="226" y="6" width="32" height="40" rx="2" fill={WHITE} stroke={INK} strokeWidth="2" /><path d="M232 15 h18 M232 23 h20 M232 31 h12" stroke={STEEL} strokeWidth="3.5" strokeLinecap="round" /></g>
      <Person x={176} y={172} {...PEOPLE.admin} pose="point" />
      {/* the three bins */}
      {[SOFT, AMBER, CORAL].map((c, i) => <g key={c}><path d={`M${14 + i * 30} 138 h26 l-3 34 h-20z`} fill={c} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />{Array.from({ length: i + 1 }, (_, k) => <circle key={k} cx={27 + i * 30 + (k - i / 2) * 6} cy="155" r="2.2" fill={INK} />)}</g>)}
      <rect x="18" y="126" width="16" height="12" rx="1" fill={INK2} /><path d="M50 138 v-14 h14 v14" fill={WHITE} stroke={INK} strokeWidth="1.8" /><circle cx="87" cy="131" r="8" fill={STEEL} stroke={INK} strokeWidth="1.8" /><circle cx="87" cy="131" r="2.2" fill={INK} />
      {/* the certificate, signed */}
      <rect x="26" y="26" width="72" height="54" rx="3" fill={WHITE} stroke={INK} strokeWidth="2.5" /><path d="M36 40 h40 M36 50 h50 M36 60 h28" stroke={STEEL} strokeWidth="4" strokeLinecap="round" /><circle cx="83" cy="66" r="8" fill={AMBER} stroke={INK} strokeWidth="2" /><path d="M79 66 l3 3 l5 -6" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />
      <Person x={126} y={172} {...PEOPLE.fatou} pose="hold" flip /><Person x={326} y={172} {...PEOPLE.auditor} pose="hold" flip />
    </Shell>
  ),

  /** The vault, open: a file inside, another under escort towards the cloud. */
  "salle-forte": () => (
    <Shell w={360} wall="#e4ebf3">
      {/* the vault and its round door, swung open */}
      <rect x="24" y="30" width="118" height="142" rx="8" fill={INK2} /><circle cx="83" cy="98" r="48" fill={STEEL} stroke={INK} strokeWidth="3" /><circle cx="83" cy="98" r="38" fill={INK} />
      <path d="M64 118 v-32 h15 l5 7 h21 v25z" fill={AMBER} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" /><rect x="76" y="99" width="18" height="12" rx="1.5" fill={WHITE} /><path d="M80 105 h10" stroke={CORAL} strokeWidth="3" strokeLinecap="round" />
      <ellipse cx="152" cy="98" rx="13" ry="48" fill="#9fb0bb" stroke={INK} strokeWidth="3" /><ellipse cx="155" cy="98" rx="6" ry="26" fill={PALE} stroke={INK} strokeWidth="2" /><path d="M155 82 v32" stroke={INK} strokeWidth="2.5" />{[62, 98, 134].map((y) => <rect key={y} x={y === 98 ? 163 : 158} y={y - 4} width="10" height="8" rx="2" fill={STEEL} stroke={INK} strokeWidth="1.8" />)}
      {/* on its way: a locked case on a line to the cloud */}
      <path d="M206 58 Q252 34 288 48" fill="none" stroke={BRIGHT} strokeWidth="3.5" strokeDasharray="6 6" className="at-pulse" />
      <path d="M296 72 q-14 -1 -13 -14 q3 -11 16 -9 q6 -16 23 -11 q15 4 13 17 q12 1 10 11 q-3 7 -12 6z" fill={WHITE} stroke={INK} strokeWidth="2.5" /><rect x="306" y="54" width="16" height="12" rx="2" fill={AMBER} stroke={INK} strokeWidth="2" /><path d="M310 54 v-3 a4 4 0 0 1 8 0 v3" fill="none" stroke={INK} strokeWidth="2.2" />
      <Person x={202} y={172} {...PEOPLE.fatou} pose="hold" />
      <rect x="216" y="112" width="28" height="22" rx="2.5" fill={GREEN} stroke={INK} strokeWidth="2.2" /><path d="M225 112 v-4 h10 v4" fill="none" stroke={INK} strokeWidth="2.5" /><rect x="226" y="120" width="8" height="7" rx="1.5" fill={AMBER} />
      {/* at work: the same data on a desk */}
      <Person x={326} y={172} {...PEOPLE.awa} pose="hold" flip />
      <rect x="258" y="136" width="56" height="6" rx="2" fill={WOOD} /><rect x="262" y="142" width="5" height="30" fill={WOOD2} /><rect x="305" y="142" width="5" height="30" fill={WOOD2} /><rect x="268" y="112" width="32" height="21" rx="2.5" fill={INK} /><rect x="271" y="115" width="26" height="15" fill={SOFT} /><path d="M263 133 h42 l-2 3 h-38z" fill={STEEL} />
    </Shell>
  ),
};
