import type { ReactNode } from "react";

import { AMBER, BRIGHT, CORAL, GREEN, INK, INK2, PALE, Person, SOFT, STEEL, WHITE, WOOD, WOOD2 } from "../person";
import { Plant, Shell } from "../set";

/** Domain 3: the vault where keys are kept, and the bench where they are attacked. */

export const ROOMS: Record<string, () => ReactNode> = {
  coffre: () => (
    <Shell w={360} wall="#e8eef5">
      {/* the round door, half open on a lit strongroom */}
      <g transform="translate(-6 20) scale(.88)"><circle cx="96" cy="98" r="74" fill={STEEL} stroke={INK} strokeWidth="4" /><circle cx="96" cy="98" r="58" fill="#fbe3ad" stroke={INK} strokeWidth="3" />
      {[70, 98, 126].map((y, r) => <g key={y}><path d={r === 1 ? "M39 98 h114" : `M46 ${y} h100`} stroke={WOOD2} strokeWidth="4" />{[0, 1, 2].map((c) => <g key={c} transform={`translate(${(r === 1 ? 61 : 65) + c * (r === 1 ? 30 : 26)} ${y - 12})`} fill="none" stroke={(r + c) % 3 === 1 ? CORAL : (r + c) % 3 === 2 ? GREEN : INK2} strokeWidth="3" strokeLinecap="round"><circle r="5.5" /><path d="M5 0 h11 M11 0 v5 M16 0 v4" /></g>)}</g>)}
      <g transform="translate(186 98)"><ellipse rx="17" ry="70" fill="#8fa3b1" stroke={INK} strokeWidth="4" /><ellipse cx="4" rx="10" ry="54" fill={STEEL} /><circle cx="5" r="13" fill="none" stroke={INK} strokeWidth="4" /><path d="M5 -13 v26 M-8 0 h26" stroke={INK} strokeWidth="4" /></g></g>
      <Person x={200} y={172} skin={1} top={GREEN} hair="short" hairColor={INK} pose="hold" badge />
      {/* the old rotor machine on its table */}
      <g transform="translate(-34 0)"><path d="M262 130 h78 v42 h-6 v-34 h-66 v34 h-6z" fill={WOOD} /><rect x="258" y="124" width="86" height="8" rx="3" fill={WOOD2} />
      <path d="M274 124 v-26 h54 v26z" fill={INK2} stroke={INK} strokeWidth="3" strokeLinejoin="round" />{[284, 301, 318].map((x, i) => <g key={x}><rect x={x - 6} y="82" width="12" height="20" rx="3" fill={i === 1 ? AMBER : WHITE} stroke={INK} strokeWidth="2.5" /><path d={`M${x - 3} 89 h6 M${x - 3} 95 h6`} stroke={INK} strokeWidth="1.6" /></g>)}{[0, 1, 2, 3, 4].map((i) => <circle key={i} cx={281 + i * 10} cy="113" r="3.2" fill={PALE} />)}
      <circle className="at-pulse" cx="301" cy="68" r="6" fill={BRIGHT} /></g>
      <Person x={336} y={172} skin={0} top={AMBER} hair="afro" pose="hold" flip badge />
    </Shell>
  ),
  banc: () => (
    <Shell w={360} wall="#efeaf4">
      {/* the measuring screen: one trace that gives a secret away */}
      <rect x="118" y="20" width="130" height="68" rx="6" fill={INK} /><rect x="125" y="27" width="116" height="54" rx="3" fill={INK2} /><path d="M125 45 h116 M125 63 h116 M154 27 v54 M183 27 v54 M212 27 v54" stroke="#46688c" strokeWidth="1.2" />
      <path d="M129 62 h12 l4 -12 l4 12 h12 l4 -26 l5 26 h12 l4 -12 l4 12 h12 l4 -26 l5 26 h22" fill="none" stroke={AMBER} strokeWidth="3" strokeLinejoin="round" /><path className="at-scan" d="M130 32 v44" stroke={BRIGHT} strokeWidth="2.5" />
      <Person x={62} y={172} skin={3} top={INK2} hair="short" hairColor="#a4622c" pose="hold" headset />
      <Person x={308} y={172} skin={2} top={CORAL} hair="bun" hairColor="#2a1a12" pose="hold" flip />
      {/* the little safe under test, wired to the screen */}
      <path d="M100 134 h168 v38 h-7 v-29 h-154 v29 h-7z" fill={WOOD} /><rect x="94" y="127" width="180" height="8" rx="3" fill={WOOD2} />
      <rect x="152" y="93" width="44" height="34" rx="4" fill={STEEL} stroke={INK} strokeWidth="3" /><circle cx="174" cy="110" r="9" fill={WHITE} stroke={INK} strokeWidth="2.5" /><path d="M174 110 l4 -5" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
      <path d="M196 108 q18 0 18 -20" fill="none" stroke={CORAL} strokeWidth="3" /><circle className="at-pulse" cx="196" cy="108" r="4" fill={CORAL} />
      <g transform="translate(236 112)"><path d="M-7 -4 v-6 a7 7 0 0 1 14 0" fill="none" stroke={INK} strokeWidth="3.5" /><rect x="-10" y="-4" width="20" height="17" rx="3" fill={AMBER} stroke={INK} strokeWidth="2.5" /></g>
      <g transform="translate(116 112)"><circle r="9" fill={SOFT} stroke={INK} strokeWidth="3" /><path d="M6 7 l8 8" stroke={INK} strokeWidth="4" strokeLinecap="round" /></g>
      <Plant x={26} y={172} />
    </Shell>
  ),
};
