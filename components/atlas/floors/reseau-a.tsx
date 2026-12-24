import type { ReactNode } from "react";

import { AMBER, BRIGHT, CORAL, GREEN, INK, INK2, PALE, Person, SOFT, STEEL, WHITE, WOOD, WOOD2 } from "../person";
import { Plant, Shell } from "../set";

const PLUGS = [AMBER, BRIGHT, CORAL, "#5d86ab"];

export const ROOMS: Record<string, () => ReactNode> = {
  /** An old switchboard: rows of sockets, cords, an operator with a headset; a line plan on the wall. */
  lignes: () => (
    <Shell w={360} wall="#e8eff6">
      <rect x="22" y="22" width="150" height="104" rx="4" fill={INK2} stroke={INK} strokeWidth="2.5" />
      {[0, 1, 2, 3].map((r) => [0, 1, 2, 3, 4, 5, 6].map((c) => <circle key={`${r}${c}`} cx={36 + c * 20.5} cy={36 + r * 18} r="4.5" fill={(r * 7 + c) % 5 === 0 ? BRIGHT : "#0a1e36"} stroke={STEEL} strokeWidth="1.6" className={(r * 7 + c) % 10 === 0 ? "at-pulse" : undefined} />))}
      <path d="M36 54 q8 66 40 18 M98 36 q30 90 41 36 M56 90 q36 40 62 -18" fill="none" stroke={AMBER} strokeWidth="3" strokeLinecap="round" />
      <path d="M98 72 q14 40 41 18" fill="none" stroke={CORAL} strokeWidth="3" strokeLinecap="round" />
      <rect x="16" y="126" width="162" height="9" rx="3" fill={WOOD2} /><rect x="24" y="135" width="146" height="37" fill={WOOD} />
      {PLUGS.map((c, i) => <g key={c}><rect x={44 + i * 32} y="118" width="5" height="9" fill={STEEL} /><rect x={42 + i * 32} y="109" width="9" height="11" rx="2" fill={c} stroke={INK} strokeWidth="1.5" /></g>)}
      <Person x={206} y={172} skin={4} top={GREEN} hair="short" pose="hold" flip headset badge />
      {/* the plan of the lines */}
      <rect x="242" y="26" width="98" height="70" rx="3" fill={WHITE} stroke={INK} strokeWidth="2.5" />
      <path d="M258 78 L274 46 L302 60 L324 40 M302 60 L314 82 M274 46 L258 78 L314 82" fill="none" stroke={STEEL} strokeWidth="3" strokeLinejoin="round" /><path className="at-beam" d="M258 78 L274 46 L302 60 L324 40" fill="none" stroke={BRIGHT} strokeWidth="3.5" strokeLinejoin="round" />
      {[[258, 78], [274, 46], [302, 60], [324, 40], [314, 82]].map(([x, y], i) => <circle key={x} cx={x} cy={y} r="6" fill={i === 0 || i === 3 ? AMBER : WHITE} stroke={INK} strokeWidth="2.5" />)}
      <Person x={284} y={172} skin={0} top={AMBER} hair="afro" pose="point" badge />
      <Plant x={334} y={172} />
    </Shell>
  ),

  /** An aerial in the middle, its waves going through the walls, someone who receives them outside. */
  ondes: () => (
    <Shell w={360} wall="#e9f5f0">
      <rect x="272" width="88" height="172" fill="#b9d4e4" /><path d="M292 40 q4 -14 18 -12 q8 -10 20 -2 q14 -1 14 14z" fill={WHITE} opacity=".9" />
      <path d="M272 172 h88 v18 h-88z" fill="#9fc3a8" /><rect x="262" width="12" height="172" fill="#9fb0bb" stroke={INK} strokeWidth="2.5" />
      <g fill="none" stroke={BRIGHT} strokeWidth="3.5" strokeLinecap="round"><g className="at-pulse"><path d="M136 32 q-10 14 0 28 M164 32 q10 14 0 28" /><path d="M122 22 q-18 24 0 48 M178 22 q18 24 0 48" opacity=".75" /></g><path d="M108 14 q-26 32 0 64 M192 14 q26 32 0 64" opacity=".45" /><path d="M226 14 q22 32 0 64 M292 62 q12 18 0 36" opacity=".3" /></g>
      <path d="M150 46 L128 172 M150 46 L172 172 M140 104 h20 M134 138 h32 M140 104 L166 138 M160 104 L134 138" fill="none" stroke={INK} strokeWidth="3.5" strokeLinecap="round" /><circle cx="150" cy="45" r="7" fill={CORAL} stroke={INK} strokeWidth="2.5" className="at-pulse" />
      {/* the bench: a headset, a phone, a wave on a screen */}
      <rect x="18" y="128" width="92" height="7" rx="3" fill={WOOD} /><rect x="24" y="135" width="6" height="37" fill={WOOD2} /><rect x="98" y="135" width="6" height="37" fill={WOOD2} />
      <rect x="24" y="84" width="56" height="38" rx="4" fill={INK} /><rect x="49" y="122" width="6" height="6" fill={INK} /><path d="M30 103 q6 -18 11 0 t11 0 t11 0 t11 0" fill="none" stroke={BRIGHT} strokeWidth="3" strokeLinecap="round" />
      <rect x="90" y="108" width="12" height="20" rx="2.5" fill={INK2} /><rect x="92" y="111" width="8" height="12" fill={SOFT} />
      <Person x={218} y={172} skin={4} top={GREEN} hair="short" pose="hold" flip badge /><path d="M184 128 h14 v12 h-14z" fill={PALE} stroke={INK} strokeWidth="2" /><path d="M187 128 v-10" stroke={INK} strokeWidth="2" />
      <Person x={322} y={172} skin={3} top="#51657a" hair="hood" hairColor="#51657a" pose="hold" flip /><rect x="290" y="126" width="11" height="17" rx="2" fill={INK} /><rect x="292" y="129" width="7" height="10" fill={AMBER} />
    </Shell>
  ),
};
