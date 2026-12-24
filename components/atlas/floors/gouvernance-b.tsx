import type { ReactNode } from "react";

import { AMBER, BRIGHT, CORAL, GREEN, INK, INK2, PALE, Person, SKIN, SOFT, STEEL, WHITE, WOOD, WOOD2 } from "../person";
import { Desk, Plant, Shell } from "../set";

export const ROOMS: Record<string, () => ReactNode> = {
  scenarios: () => (
    <Shell w={360} wall="#eaf1f4">
      {/* the plan on the wall, with its trust boundary */}
      <rect x="92" y="16" width="176" height="86" rx="4" fill={WHITE} stroke={INK} strokeWidth="2.5" />
      <rect x="104" y="46" width="30" height="22" rx="2" fill={PALE} stroke={INK} strokeWidth="2" /><circle cx="186" cy="57" r="15" fill={SOFT} stroke={INK} strokeWidth="2" /><path d="M228 47 h28 M228 67 h28" stroke={INK} strokeWidth="3" /><rect x="228" y="49" width="28" height="16" fill="#cfe8f2" />
      <path d="M136 57 h30 m-6 -5 l6 5 l-6 5 M203 57 h20 m-6 -5 l6 5 l-6 5" fill="none" stroke={INK2} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /><path d="M150 24 v70" stroke={CORAL} strokeWidth="3" strokeDasharray="6 5" />
      {[[176, 26, AMBER], [206, 82, CORAL], [236, 28, BRIGHT], [112, 80, AMBER]].map(([x, y, c]) => <rect key={`${x}${y}`} x={x} y={y} width="13" height="12" fill={c as string} transform={`rotate(-5 ${x} ${y})`} />)}
      <Person x={56} y={172} skin={1} top={GREEN} hair="short" hairColor={INK} pose="point" />
      {/* the model of the building, on the bench */}
      <rect x="126" y="134" width="122" height="7" rx="3" fill={WOOD} /><rect x="134" y="141" width="6" height="31" fill={WOOD2} /><rect x="234" y="141" width="6" height="31" fill={WOOD2} />
      <rect x="168" y="106" width="26" height="28" fill={PALE} stroke={INK} strokeWidth="2" />{[0, 1].map((r) => [0, 1].map((c) => <rect key={`${r}${c}`} x={173 + c * 10} y={111 + r * 11} width="6" height="6" fill={r + c === 2 ? CORAL : AMBER} />))}
      <circle cx="215" cy="129" r="5" fill="#51657a" /><path d="M210 134 q5 -8 10 0z" fill="#51657a" /><circle cx="149" cy="129" r="5" fill={GREEN} /><path d="M144 134 q5 -8 10 0z" fill={GREEN} />
      <Person x={286} y={172} skin={3} top={INK2} hair="long" hairColor="#b5652b" pose="hold" flip badge />
      <Plant x={334} y={172} />
    </Shell>
  ),
  personnel: () => (
    <Shell w={360} wall="#f5efe6">
      <rect x="22" y="22" width="58" height="42" rx="3" fill={WHITE} stroke={INK} strokeWidth="2" /><path d="M32 34 h30 M32 43 h22" stroke={STEEL} strokeWidth="4" strokeLinecap="round" /><circle cx="66" cy="52" r="6" fill={AMBER} stroke={INK} strokeWidth="1.5" />
      {/* staff photographs */}
      <rect x="120" y="18" width="122" height="54" rx="3" fill={WHITE} stroke={INK} strokeWidth="2" />{[0, 1, 2, 3].map((i) => <g key={i} transform={`translate(${137 + i * 29} 45)`}><rect x="-11" y="-20" width="22" height="34" rx="2" fill={i === 3 ? PALE : "#cfe8f2"} strokeDasharray={i === 3 ? "4 3" : undefined} stroke={i === 3 ? STEEL : "none"} strokeWidth="2" />{i < 3 && <><circle cy="-5" r="6" fill={SKIN[i + 1]} /><path d="M-8 12 q0 -10 8 -10 q8 0 8 10z" fill={[AMBER, GREEN, INK2][i]} /></>}</g>)}
      <Person x={104} y={172} skin={1} top={INK2} hair="scarf" hairColor={AMBER} pose="sit" />
      <Desk x={124} y={172} w={92} screen={false} />
      <rect x="152" y="129" width="24" height="5" rx="1" fill={WHITE} stroke={INK} strokeWidth="1.2" /><path d="M184 134 l3 -14" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
      <Person x={238} y={172} skin={3} top={BRIGHT} hair="short" hairColor="#6d3d1f" pose="sit" flip />
      <rect x="282" y="44" width="56" height="128" rx="3" fill={INK} /><rect x="288" y="50" width="44" height="122" fill={GREEN} /><rect x="294" y="58" width="32" height="42" rx="2" fill="#cfe8f2" /><circle cx="325" cy="118" r="3.2" fill={AMBER} />
      <Plant x={46} y={172} s={1.15} />
    </Shell>
  ),
  crise: () => (
    <Shell w={360} wall="#1b3550">
      <rect y="172" width="360" height="18" fill="#0c2038" /><rect y="170" width="360" height="3" fill="#2c4d70" />
      {/* the wall screen: a timeline and the incident on it */}
      <rect x="84" y="14" width="192" height="78" rx="5" fill="#0a1e36" stroke="#5d86ab" strokeWidth="2.5" />
      <path d="M98 54 h164" stroke="#5d86ab" strokeWidth="3" strokeLinecap="round" /><rect x="112" y="46" width="42" height="16" fill={AMBER} /><rect x="158" y="46" width="52" height="16" fill="#46688c" /><rect x="210" y="46" width="24" height="16" fill={BRIGHT} /><path d="M156 32 v42" stroke={CORAL} strokeWidth="4" className="at-pulse" /><path d="M248 38 v30" stroke={WHITE} strokeWidth="2.5" strokeDasharray="4 4" />
      {[34, 322].map((x, i) => <g key={x}><circle cx={x} cy="42" r="17" fill={WHITE} stroke="#5d86ab" strokeWidth="3" /><path d={i ? `M${x} 42 v-10 M${x} 42 l8 5` : `M${x} 42 v-10 M${x} 42 l-7 4`} stroke={INK} strokeWidth="3" strokeLinecap="round" /></g>)}
      <Person x={76} y={172} skin={1} top={GREEN} hair="scarf" hairColor={AMBER} pose="point" />
      <Person x={180} y={172} skin={0} top={PALE} bottom="#46688c" hair="bald" badge />
      <Person x={290} y={172} skin={4} top={AMBER} hair="short" pose="hold" flip />
      <rect x="112" y="134" width="144" height="8" rx="4" fill={WOOD} /><path d="M124 142 h120 l-6 30 h-108z" fill={WOOD2} />
      <rect x="136" y="126" width="30" height="8" rx="3" fill={CORAL} /><path d="M137 124 q14 -9 28 0" fill="none" stroke={CORAL} strokeWidth="5" strokeLinecap="round" /><rect x="206" y="130" width="30" height="4" rx="1" fill={WHITE} />
    </Shell>
  ),
};
