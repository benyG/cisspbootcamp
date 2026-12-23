import type { ReactNode } from "react";

/**
 * The drawings: a head office cut open, with people at work. Flat shapes, few
 * colours, no image file: the page stays light on a slow connection.
 * Every scene is decorative; its meaning is always written next to it.
 */

const INK = "#071a33";
const INK2 = "#14324f";
const GREEN = "#0f8e73";
const BRIGHT = "#17b890";
const SOFT = "#cdeee4";
const AMBER = "#f6b73c";
const WOOD = "#d8b48a";
const WOOD2 = "#b98f63";
const STEEL = "#c3ced6";
const PALE = "#e6ecef";
const WHITE = "#ffffff";
const CORAL = "#e2725b";

const SKIN = ["#8d5a3b", "#5f3b26", "#c98f68", "#f0c9a4", "#75482e"];

type Hair = "short" | "afro" | "bun" | "scarf" | "long" | "bald" | "cap" | "hood";
type Pose = "stand" | "sit" | "walk" | "point" | "hold";
type PersonProps = { x: number; y: number; s?: number; skin?: number; top?: string; bottom?: string; hair?: Hair; hairColor?: string; pose?: Pose; flip?: boolean; headset?: boolean; badge?: boolean; className?: string };

/** One person, feet at (x, y), about 74 units tall. */
export function Person({ x, y, s = 1, skin = 0, top = GREEN, bottom = INK, hair = "short", hairColor = "#1d1512", pose = "stand", flip = false, headset = false, badge = false, className }: PersonProps) {
  const face = SKIN[skin % SKIN.length];
  const sit = pose === "sit";
  const lift = sit ? 12 : 0;
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
      <g className={className}>
        {/* legs */}
        {sit ? (
          <path d="M-7 -22 h9 q7 0 7 7 V0 h-7 v-13 h-9z" fill={bottom} />
        ) : pose === "walk" ? (
          <g fill="none" stroke={bottom} strokeWidth="7" strokeLinecap="round"><path className="at-leg-a" d="M-2 -28 L-9 -3" /><path className="at-leg-b" d="M2 -28 L9 -3" /></g>
        ) : (
          <g fill={bottom}><rect x="-8" y="-30" width="7" height="30" rx="2.5" /><rect x="1" y="-30" width="7" height="30" rx="2.5" /></g>
        )}
        <g transform={`translate(0 ${lift})`}>
          {/* back arm */}
          {pose === "walk" && <path d="M-7 -50 L-13 -34" stroke={top} strokeWidth="5.5" strokeLinecap="round" />}
          {/* torso */}
          <path d="M-10 -50 Q-10 -57 -3 -57 H3 Q10 -57 10 -50 V-28 Q10 -26 8 -26 H-8 Q-10 -26 -10 -28Z" fill={top} />
          {/* neck and head */}
          <rect x="-3" y="-61" width="6" height="6" fill={face} />
          {hair === "long" && <path d="M-10 -69 q0 -10 10 -10 q10 0 10 10 v14 h-20z" fill={hairColor} />}
          {hair === "scarf" && <path d="M-11 -68 q0 -12 11 -12 q11 0 11 12 q0 10 -6 13 h-10 q-6 -3 -6 -13z" fill={hairColor} />}
          {hair === "afro" && <circle cx="0" cy="-71" r="12" fill={hairColor} />}
          <circle cx="0" cy="-67" r="8.4" fill={face} />
          {hair === "short" && <path d="M-8.6 -67 q-1 -10 8.6 -10 q9.6 0 8.6 10 q-3 -5 -8.6 -5 q-5.6 0 -8.6 5z" fill={hairColor} />}
          {hair === "bun" && <><circle cx="-4" cy="-79" r="4.5" fill={hairColor} /><path d="M-8.6 -67 q-1 -10 8.6 -10 q9.6 0 8.6 10 q-3 -5 -8.6 -5 q-5.6 0 -8.6 5z" fill={hairColor} /></>}
          {hair === "long" && <path d="M-8.6 -66 q-1 -11 8.6 -11 q9.6 0 8.6 11 q-4 -6 -8.6 -6 q-4.6 0 -8.6 6z" fill={hairColor} />}
          {hair === "cap" && <path d="M-9 -69 q0 -9 9 -9 q9 0 9 9 h5 v2 h-23z" fill={hairColor} />}
          {/* a hooded sweatshirt, face in the shadow, lit eyes: nobody in particular */}
          {hair === "hood" && <><path d="M-10 -53 L-12 -66 Q-11 -78 1 -84 Q11 -78 11 -66 L10 -53 Q0 -48 -10 -53Z" fill={hairColor} /><path d="M-5 -59 Q-7 -73 2 -75 Q10 -73 8 -59 Q2 -55 -5 -59Z" fill="#0b1a2c" /><path d="M-1 -66 h3 M5 -66 h2.5" stroke={AMBER} strokeWidth="1.8" strokeLinecap="round" /><path d="M-3 -51 v9 M4 -51 v7" stroke={PALE} strokeWidth="1.3" strokeLinecap="round" /></>}
          {hair !== "hood" && <><circle cx="2" cy="-67" r="1.1" fill={INK} /><circle cx="6" cy="-67" r="1.1" fill={INK} /></>}
          {headset && <><path d="M-9 -67 a9 9.5 0 0 1 18 0" fill="none" stroke={INK} strokeWidth="2" /><rect x="-10.5" y="-70" width="4" height="7" rx="2" fill={INK} /><path d="M-8 -64 q3 6 11 5" fill="none" stroke={INK} strokeWidth="1.4" /></>}
          {/* front arm */}
          {pose === "point" ? (
            <><path d="M6 -51 L26 -62" stroke={top} strokeWidth="5.5" strokeLinecap="round" /><circle cx="28" cy="-63" r="3" fill={face} /></>
          ) : pose === "hold" || sit ? (
            <><path d="M6 -50 L9 -38 L20 -38" fill="none" stroke={top} strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" /><circle cx="22" cy="-38" r="3" fill={face} /></>
          ) : pose === "walk" ? (
            <><path d="M7 -50 L14 -36" stroke={top} strokeWidth="5.5" strokeLinecap="round" /><circle cx="15" cy="-34" r="2.8" fill={face} /></>
          ) : (
            <><path d="M8 -50 L11 -31" stroke={top} strokeWidth="5.5" strokeLinecap="round" /><circle cx="11" cy="-29" r="2.8" fill={face} /></>
          )}
          {badge && <><path d="M-3 -56 L1 -44 L5 -56" fill="none" stroke={WHITE} strokeWidth="1.3" /><rect x="-3" y="-44" width="8" height="9" rx="1.5" fill={WHITE} /><rect x="-1.5" y="-42" width="5" height="3" fill={AMBER} /></>}
        </g>
      </g>
    </g>
  );
}

function Plant({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M0 -14 q-15 -10 -13 -28 q13 6 13 28z" fill={GREEN} /><path d="M0 -14 q15 -10 13 -28 q-13 6 -13 28z" fill={BRIGHT} /><path d="M0 -14 q-3 -20 1 -36 q6 18 -1 36z" fill={GREEN} />
      <path d="M-9 -15 h18 l-3 15 h-12z" fill={CORAL} />
    </g>
  );
}

function Desk({ x, y, w = 90, screen = true }: { x: number; y: number; w?: number; screen?: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x="4" y="-32" width="5" height="32" fill={WOOD2} /><rect x={w - 9} y="-32" width="5" height="32" fill={WOOD2} /><rect x="0" y="-37" width={w} height="6" rx="2" fill={WOOD} />
      {screen && <g transform={`translate(${w / 2 + 6} -37)`}><rect x="-3" y="-8" width="6" height="8" fill={INK2} /><rect x="-20" y="-36" width="40" height="29" rx="3" fill={INK} /><rect x="-17" y="-33" width="34" height="23" rx="1.5" fill={INK2} /></g>}
    </g>
  );
}

/** A room: wall, skirting, floor. */
function Shell({ wall = "#eef4f2", children, w = 480 }: { wall?: string; children: ReactNode; w?: number }) {
  return (
    <svg viewBox={`0 0 ${w} 190`} className="at-scene" aria-hidden focusable="false" preserveAspectRatio="xMidYMax slice">
      <rect width={w} height="190" fill={wall} />
      <rect y="172" width={w} height="18" fill="#dfe5e3" /><rect y="170" width={w} height="3" fill="#cbd5d2" />
      {children}
    </svg>
  );
}

function Window({ x, y, w = 60, h = 70 }: { x: number; y: number; w?: number; h?: number }) {
  return <g><rect x={x} y={y} width={w} height={h} rx="3" fill={WHITE} /><rect x={x + 4} y={y + 4} width={w - 8} height={h - 8} fill="#cfe8f2" /><path d={`M${x + 4} ${y + h - 18} q${w / 4} -16 ${w / 2 - 4} -4 t${w / 2 - 4} -6 v24 h${-(w - 8)}z`} fill="#a9d6c4" /><path d={`M${x + w / 2} ${y + 4} v${h - 8}`} stroke={WHITE} strokeWidth="3" /></g>;
}

const OFFICES: Record<string, () => ReactNode> = {
  gouvernance: () => (
    <Shell wall="#f3efe6">
      <Window x={20} y={26} /><Window x={400} y={26} />
      {/* risk map on the wall */}
      <rect x="178" y="18" width="124" height="86" rx="4" fill={WHITE} stroke={INK} strokeWidth="2.5" />
      {[0, 1, 2].map((r) => [0, 1, 2].map((c) => { const v = c + (2 - r); return <rect key={`${r}${c}`} x={188 + c * 35} y={26 + r * 24} width="32" height="21" rx="2" fill={v > 2 ? CORAL : v > 1 ? AMBER : v > 0 ? "#fbe3ad" : SOFT} />; }))}
      <circle className="at-pulse" cx="274" cy="36" r="5" fill={INK} />
      <Person x={148} y={172} skin={1} top={INK2} hair="scarf" hairColor={AMBER} pose="point" />
      {/* the board table */}
      <Person x={330} y={172} skin={3} top={GREEN} hair="bun" hairColor="#6d3d1f" pose="sit" flip />
      <Person x={384} y={172} skin={0} top={CORAL} hair="short" pose="sit" flip />
      <rect x="228" y="134" width="136" height="7" rx="3" fill={WOOD} /><path d="M250 141 l-8 31 h7 l8 -31z M342 141 l8 31 h-7 l-8 -31z" fill={WOOD2} />
      <rect x="262" y="128" width="26" height="6" rx="1" fill={WHITE} /><rect x="300" y="129" width="22" height="5" rx="1" fill={SOFT} />
      <Plant x={112} y={172} /><Plant x={452} y={172} s={0.9} />
    </Shell>
  ),
  evaluation: () => (
    <Shell wall="#eaf0f6">
      <rect x="26" y="22" width="104" height="120" rx="4" fill={WHITE} stroke={INK} strokeWidth="2.5" />
      {[0, 1, 2, 3].map((i) => <g key={i}><rect x="38" y={36 + i * 25} width="14" height="14" rx="3" fill={i === 2 ? "#fbe3ad" : SOFT} /><path d={i === 2 ? `M42 ${43 + i * 25} h6` : `M41 ${43 + i * 25} l3 4 l6 -8`} fill="none" stroke={i === 2 ? "#9a6a00" : GREEN} strokeWidth="2.5" strokeLinecap="round" /><rect x="60" y={39 + i * 25} width={i % 2 ? 44 : 56} height="7" rx="3" fill={PALE} /></g>)}
      <Person x={160} y={172} skin={4} top={INK2} hair="short" pose="hold" />
      <rect x="176" y="118" width="20" height="26" rx="2" fill={AMBER} /><rect x="179" y="123" width="14" height="18" fill={WHITE} />
      {/* test bench */}
      <rect x="236" y="134" width="196" height="7" rx="3" fill={WOOD} /><rect x="246" y="141" width="7" height="31" fill={WOOD2} /><rect x="415" y="141" width="7" height="31" fill={WOOD2} />
      {[262, 316, 370].map((x, i) => <g key={x}><path d={`M${x + 7} 112 v-8 a9 9 0 0 1 18 0 v${i === 1 ? 2 : 8}`} fill="none" stroke={INK} strokeWidth="4" /><rect x={x} y="111" width="32" height="23" rx="4" fill={i === 1 ? CORAL : GREEN} /><circle cx={x + 16} cy="121" r="3" fill={WHITE} /></g>)}
      <g className="at-scan"><circle cx="278" cy="112" r="19" fill="#ffffff" opacity=".55" /><circle cx="278" cy="112" r="19" fill="none" stroke={INK} strokeWidth="4" /><path d="M291 126 l14 15" stroke={INK} strokeWidth="6" strokeLinecap="round" /></g>
      <Person x={452} y={172} skin={2} top={GREEN} hair="long" hairColor="#3a2116" pose="hold" flip />
      <rect x="256" y="26" width="150" height="50" rx="4" fill={WHITE} /><path className="at-draw" d="M266 66 l24 -14 l22 8 l26 -22 l24 10 l30 -16" fill="none" stroke={BRIGHT} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </Shell>
  ),
  logiciel: () => (
    <Shell wall="#e9f5f0">
      {/* task board */}
      <rect x="24" y="20" width="150" height="82" rx="4" fill={WHITE} stroke={INK} strokeWidth="2.5" /><path d="M74 24 v74 M124 24 v74" stroke={PALE} strokeWidth="2.5" />
      {[[32, 30, AMBER], [32, 54, SOFT], [82, 30, SOFT], [82, 54, CORAL], [82, 78, AMBER], [132, 30, BRIGHT]].map(([x, y, f], i) => <rect key={i} x={x as number} y={y as number} width="34" height="18" rx="2" fill={f as string} className={i === 4 ? "at-card" : undefined} />)}
      <Person x={196} y={172} skin={0} top={AMBER} hair="afro" pose="stand" flip />
      <Person x={250} y={172} skin={3} top={INK2} hair="long" hairColor="#b5652b" pose="sit" />
      <Desk x={256} y={172} w={86} />
      <g fill="none" strokeWidth="2.5" strokeLinecap="round"><path className="at-type" d="M290 108 h14" stroke={BRIGHT} /><path d="M290 114 h22" stroke={AMBER} /><path className="at-type" d="M294 120 h10" stroke={WHITE} /></g>
      <Person x={450} y={172} skin={1} top={GREEN} hair="bun" pose="sit" flip />
      <g transform="translate(700 0) scale(-1 1)"><Desk x={256} y={172} w={86} /></g>
      <g fill="none" strokeWidth="2.5" strokeLinecap="round"><path d="M386 108 h12" stroke={WHITE} /><path className="at-type" d="M386 114 h20" stroke={BRIGHT} /><path d="M390 120 h12" stroke={AMBER} /></g>
      {/* the gate every version goes through */}
      <rect x="236" y="22" width="216" height="44" rx="22" fill={WHITE} /><path d="M262 44 h164" stroke={PALE} strokeWidth="5" strokeLinecap="round" />{[262, 317, 372, 426].map((x) => <circle key={x} cx={x} cy="44" r="8" fill={SOFT} stroke={GREEN} strokeWidth="2.5" />)}<rect className="at-pipe" x="255" y="37" width="14" height="14" rx="3" fill={INK} />
    </Shell>
  ),
  architecture: () => (
    <Shell wall="#e8eef5">
      {/* plan on the wall */}
      <rect x="22" y="18" width="170" height="96" rx="3" fill={INK2} />
      <g fill="none" stroke="#9fd8c7" strokeWidth="2"><path d="M40 98 V48 l40 -18 l40 18 V98z M40 66 h80 M80 66 v32" /><path className="at-draw" d="M136 38 h40 M136 52 h28 M136 66 h36 M136 80 h22" /></g>
      <Person x={216} y={172} skin={1} top={GREEN} hair="short" pose="point" flip />
      {/* drawing table */}
      <path d="M244 132 l66 -14 v6 l-66 14z" fill={WOOD} /><path d="M256 136 l-6 36 M298 128 l8 44" stroke={WOOD2} strokeWidth="5" /><path d="M252 128 l46 -10" stroke={WHITE} strokeWidth="5" />
      {/* the vault */}
      <rect x="342" y="26" width="118" height="146" rx="6" fill={STEEL} /><rect x="352" y="36" width="98" height="136" rx="4" fill="#9fb0bb" />
      <circle cx="401" cy="98" r="42" fill={PALE} stroke={INK} strokeWidth="4" /><g className="at-wheel"><path d="M401 70 v56 M373 98 h56 M381 78 l40 40 M421 78 l-40 40" stroke={INK} strokeWidth="4" strokeLinecap="round" /><circle cx="401" cy="98" r="11" fill={AMBER} stroke={INK} strokeWidth="3" /></g>
      <circle cx="364" cy="48" r="4" fill={BRIGHT} className="at-pulse" />
    </Shell>
  ),
  operations: () => (
    <Shell wall="#152b45">
      <rect y="172" width="480" height="18" fill="#0c2038" /><rect y="170" width="480" height="3" fill="#274565" />
      {/* wall of screens */}
      {[[26, 20, 104], [138, 20, 204], [350, 20, 104]].map(([x, y, w]) => <rect key={x} x={x} y={y} width={w} height="78" rx="4" fill="#0a1e36" stroke="#3a5c80" strokeWidth="2.5" />)}
      <path className="at-draw" d="M36 66 h18 l8 -22 l10 36 l9 -24 l7 10 h32" fill="none" stroke={BRIGHT} strokeWidth="3" strokeLinejoin="round" />
      <g fill="#2c4d70"><path d="M154 42 q18 -14 38 -6 q6 10 -6 16 q-4 18 -16 18 q-18 -10 -16 -28z M222 38 q24 -10 44 0 q-2 14 -14 14 q-2 24 -14 28 q-14 -14 -16 -42z M284 44 q20 -8 40 2 q2 14 -12 16 q-18 2 -28 -18z" /></g>
      <circle className="at-pulse" cx="244" cy="56" r="6" fill={AMBER} /><circle cx="172" cy="50" r="3.5" fill={BRIGHT} /><circle cx="306" cy="54" r="3.5" fill={BRIGHT} />
      {[0, 1, 2, 3, 4].map((i) => <rect key={i} x={362 + i * 18} y={84 - [22, 34, 18, 44, 28][i]} width="11" height={[22, 34, 18, 44, 28][i]} rx="2" fill={i === 3 ? AMBER : BRIGHT} />)}
      <rect x="92" y="134" width="296" height="8" rx="3" fill="#46688c" /><rect x="110" y="142" width="7" height="30" fill="#34526f" /><rect x="363" y="142" width="7" height="30" fill="#34526f" />
      <Person x={150} y={172} skin={1} top={GREEN} hair="short" pose="sit" headset /><Person x={250} y={172} skin={2} top={AMBER} hair="long" hairColor="#2a1a12" pose="sit" headset />
      <Person x={424} y={172} skin={0} top={PALE} bottom="#46688c" hair="bald" pose="point" flip />
      <rect x="182" y="119" width="28" height="15" rx="2" fill={INK} /><rect x="282" y="119" width="28" height="15" rx="2" fill={INK} />
    </Shell>
  ),
  actifs: () => (
    <Shell wall="#f4efe4">
      {/* shelves */}
      {[0, 1].map((c) => <g key={c} transform={`translate(${24 + c * 118} 16)`}><rect width="108" height="156" rx="3" fill={WOOD2} /><rect x="5" y="5" width="98" height="146" fill="#8d6a45" />{[0, 1, 2, 3].map((r) => <g key={r}><rect x="5" y={37 + r * 37} width="98" height="4" fill={WOOD} />{[0, 1, 2, 3, 4, 5, 6].map((i) => { const h = 22 + ((i * 7 + r * 5 + c * 3) % 8); return <g key={i}><rect x={9 + i * 13} y={37 + r * 37 - h} width="11" height={h} rx="1" fill={[INK2, GREEN, PALE, CORAL, INK2, SOFT, GREEN][(i + r + c) % 7]} /><rect x={11 + i * 13} y={37 + r * 37 - h + 5} width="7" height="5" fill={r === 0 ? CORAL : r === 1 ? AMBER : WHITE} /></g>; })}</g>)}</g>)}
      {/* ladder */}
      <path d="M236 172 l22 -132 M262 172 l16 -132" stroke={WOOD} strokeWidth="5" strokeLinecap="round" /><path d="M240 150 h24 M244 126 h23 M248 102 h22 M252 78 h20" stroke={WOOD} strokeWidth="4" />
      <Person x={262} y={126} skin={0} top={CORAL} hair="scarf" hairColor={GREEN} pose="point" flip />
      {/* label desk, then the shredder */}
      <Desk x={306} y={172} w={74} screen={false} /><rect x="322" y="116" width="34" height="19" rx="2" fill={WHITE} /><rect x="327" y="121" width="16" height="8" rx="1" fill={CORAL} />
      <Person x={390} y={172} skin={3} top={INK2} hair="short" hairColor="#a4622c" pose="hold" />
      <rect x="418" y="122" width="44" height="50" rx="4" fill={STEEL} /><rect x="424" y="118" width="32" height="6" rx="2" fill={INK} /><rect className="at-sheet" x="428" y="94" width="24" height="26" fill={WHITE} /><path d="M426 142 h28 M426 150 h28 M426 158 h28" stroke={WHITE} strokeWidth="2.5" strokeDasharray="4 3" />
    </Shell>
  ),
  acces: () => (
    <Shell wall="#e6f4ee">
      {/* key cabinet */}
      <rect x="24" y="24" width="92" height="66" rx="4" fill={WHITE} stroke={INK} strokeWidth="2.5" />{[0, 1, 2, 3].map((c) => [0, 1].map((r) => <g key={`${c}${r}`} transform={`translate(${38 + c * 21} ${36 + r * 28})`} opacity={c === 2 && r === 1 ? 0.18 : 1}><circle r="5" fill="none" stroke={r ? AMBER : GREEN} strokeWidth="2.5" /><path d="M0 5 v12 m0 -4 h4" stroke={r ? AMBER : GREEN} strokeWidth="2.5" /></g>))}
      <Person x={76} y={172} skin={2} top={INK2} hair="bun" hairColor="#2a1a12" pose="hold" badge />
      <path d="M22 128 h108 v44 h-108z" fill={WOOD} /><rect x="18" y="122" width="116" height="8" rx="3" fill={WOOD2} /><circle cx="76" cy="150" r="11" fill={WHITE} /><path d="M71 150 l4 4 l7 -8" fill="none" stroke={GREEN} strokeWidth="3" strokeLinecap="round" />
      <Person x={176} y={172} skin={0} top={GREEN} hair="afro" pose="hold" flip />
      <rect x="146" y="126" width="12" height="16" rx="2" fill={WHITE} stroke={INK} strokeWidth="1.5" /><circle cx="152" cy="131" r="2.5" fill={INK} />
      {/* the gate */}
      <path d="M232 172 V48 q0 -12 12 -12 h56 q12 0 12 12 V172 h-12 V50 h-56 v122z" fill={INK} /><rect x="246" y="24" width="52" height="16" rx="8" fill={INK} /><circle className="at-pulse" cx="272" cy="32" r="5" fill={BRIGHT} />
      <path className="at-beam" d="M244 80 h56" stroke={BRIGHT} strokeWidth="3" />
      <Person x={346} y={172} skin={1} top={AMBER} hair="short" pose="walk" className="at-stroll" badge />
      {/* doors beyond */}
      {[392, 436].map((x, i) => <g key={x}><rect x={x} y="78" width="36" height="94" rx="2" fill={i ? "#9fb0bb" : GREEN} /><circle cx={x + 28} cy="126" r="3" fill={AMBER} /><rect x={x + 8} y="88" width="20" height="12" rx="2" fill={WHITE} opacity=".85" /></g>)}
    </Shell>
  ),
  reseau: () => (
    <Shell wall="#e9eff6">
      {/* racks */}
      {[24, 92].map((x, k) => <g key={x}><rect x={x} y="24" width="60" height="148" rx="4" fill={INK} />{[0, 1, 2, 3, 4, 5].map((i) => <g key={i}><rect x={x + 6} y={32 + i * 22} width="48" height="16" rx="2" fill={INK2} /><circle className={(i + k) % 3 === 0 ? "at-pulse" : undefined} cx={x + 14} cy={40 + i * 22} r="2.5" fill={(i + k) % 3 === 1 ? AMBER : BRIGHT} /><path d={`M${x + 22} ${40 + i * 22} h26`} stroke="#4a6a8c" strokeWidth="2.5" strokeDasharray="3 3" /></g>)}</g>)}
      {/* cables with messages */}
      <g fill="none" stroke={GREEN} strokeWidth="4"><path d="M152 48 H238 q14 0 14 14 v16" /><path d="M152 92 H214 q12 0 12 -12 V34 q0 -12 12 -12 H446" stroke={AMBER} /></g>
      <circle className="at-msg-a" r="6" fill={INK} /><circle className="at-msg-b" r="6" fill={INK} />
      {/* switchboard */}
      <rect x="196" y="78" width="112" height="60" rx="4" fill={WOOD} /><rect x="203" y="85" width="98" height="34" rx="2" fill={INK} />{[0, 1, 2, 3, 4, 5].map((c) => [0, 1].map((r) => <circle key={`${c}${r}`} cx={214 + c * 15} cy={95 + r * 14} r="3.5" fill={(c + r) % 4 === 0 ? BRIGHT : "#46688c"} />))}<rect x="206" y="138" width="7" height="34" fill={WOOD2} /><rect x="292" y="138" width="7" height="34" fill={WOOD2} />
      <Person x={344} y={172} skin={4} top={GREEN} hair="short" pose="point" flip headset />
      {/* segmented zones */}
      {[[382, INK2], [414, GREEN], [446, CORAL]].map(([x, f]) => <g key={x as number}><rect x={(x as number) - 12} y="62" width="26" height="110" rx="3" fill={WHITE} stroke={f as string} strokeWidth="3" /><rect x={(x as number) - 6} y="74" width="14" height="10" rx="2" fill={f as string} /><rect x={(x as number) - 6} y="94" width="14" height="10" rx="2" fill={f as string} opacity=".6" /></g>)}
    </Shell>
  ),
};

const ROOMS: Record<string, () => ReactNode> = {
  guichet: () => (
    <Shell w={360} wall="#e6f4ee">
      <Person x={86} y={172} skin={2} top={INK2} hair="bun" hairColor="#2a1a12" pose="hold" badge />
      <path d="M32 128 h112 v44 h-112z" fill={WOOD} /><rect x="28" y="122" width="120" height="8" rx="3" fill={WOOD2} />
      <Person x={206} y={172} skin={0} top={GREEN} hair="afro" pose="hold" flip />
      {/* the identity card, enlarged */}
      <rect x="232" y="30" width="108" height="66" rx="7" fill={WHITE} stroke={INK} strokeWidth="2.5" /><circle cx="260" cy="58" r="10" fill={SKIN[0]} /><path d="M246 84 q0 -14 14 -14 q14 0 14 14z" fill={GREEN} /><path d="M284 50 h44 M284 62 h34 M284 74 h40" stroke={STEEL} strokeWidth="5" strokeLinecap="round" />
      <path className="at-beam" d="M236 40 h100" stroke={BRIGHT} strokeWidth="3" />
      <rect x="30" y="28" width="74" height="54" rx="3" fill={WHITE} /><path d="M42 42 h50 M42 54 h50 M42 66 h32" stroke={PALE} strokeWidth="6" strokeLinecap="round" />
    </Shell>
  ),
  sas: () => (
    <Shell w={360} wall="#e9eff6">
      {[58, 236].map((x, i) => <g key={x}><rect x={x} y="28" width="66" height="144" rx="5" fill={INK} /><rect x={x + 7} y="35" width="52" height="137" fill={i ? "#9fb0bb" : "#b9e3d6"} /><circle cx={x + 33} cy="20" r="6" fill={i ? AMBER : BRIGHT} className={i ? "at-pulse" : undefined} /></g>)}
      <rect x="136" y="70" width="26" height="36" rx="3" fill={WHITE} stroke={INK} strokeWidth="2" />{[0, 1, 2].map((c) => [0, 1, 2].map((r) => <rect key={`${c}${r}`} x={140 + c * 7} y={76 + r * 9} width="5" height="6" rx="1" fill={INK2} />))}
      <Person x={184} y={172} skin={0} top={GREEN} hair="afro" pose="hold" />
      <circle cx="214" cy="134" r="5" fill="none" stroke={AMBER} strokeWidth="3" /><path d="M218 137 l10 8 m-4 -3 l3 -4" stroke={AMBER} strokeWidth="3" />
    </Shell>
  ),
  billetterie: () => (
    <Shell w={360} wall="#f3efe6">
      <path d="M30 60 h124 v112 h-124z" fill={GREEN} /><path d="M22 40 h140 l-8 22 h-124z" fill={INK} />{[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M${34 + i * 26} 40 h13 l-2 22 h-13z`} fill={WHITE} opacity=".9" />)}
      <rect x="48" y="74" width="88" height="52" rx="3" fill="#cfe8f2" /><g transform="translate(0 -36)"><Person x={92} y={172} skin={3} top={INK2} hair="short" hairColor="#6d3d1f" pose="stand" /></g><path d="M42 126 h100 v46 h-100z" fill={GREEN} /><rect x="38" y="122" width="108" height="7" rx="3" fill={WOOD} />
      <Person x={196} y={172} skin={0} top={AMBER} hair="afro" pose="hold" flip />
      {[0, 1, 2].map((i) => <g key={i} transform={`translate(${236 + i * 12} ${40 + i * 30}) rotate(-6)`}><path d="M0 0 h72 v8 a5 5 0 0 0 0 10 v8 h-72 v-8 a5 5 0 0 0 0 -10z" fill={[WHITE, SOFT, "#fbe3ad"][i]} stroke={INK} strokeWidth="2" /><path d="M52 3 v20" stroke={INK} strokeWidth="1.5" strokeDasharray="3 3" /><path d="M10 13 h30" stroke={INK2} strokeWidth="4" strokeLinecap="round" /></g>)}
    </Shell>
  ),
  controle: () => (
    <Shell w={360} wall="#e8eef5">
      <rect x="26" y="26" width="100" height="70" rx="3" fill={WHITE} stroke={INK} strokeWidth="2.5" />{[0, 1, 2, 3].map((c) => [0, 1, 2].map((r) => <rect key={`${c}${r}`} x={34 + c * 22} y={34 + r * 19} width="18" height="15" rx="2" fill={(c * 2 + r) % 3 === 0 ? BRIGHT : (c + r) % 4 === 1 ? CORAL : PALE} />))}
      <Person x={96} y={172} skin={1} top={INK2} hair="cap" hairColor={INK} pose="hold" badge /><path d="M60 134 h88 v38 h-88z" fill={WOOD} opacity="0" />
      <rect x="146" y="112" width="18" height="60" rx="3" fill={INK} /><g className="at-barrier"><rect x="150" y="114" width="150" height="10" rx="5" fill={WHITE} stroke={INK} strokeWidth="2" />{[0, 1, 2, 3].map((i) => <rect key={i} x={174 + i * 32} y="115" width="15" height="8" fill={CORAL} />)}</g><circle cx="155" cy="119" r="7" fill={AMBER} stroke={INK} strokeWidth="2" />
      <Person x={326} y={172} skin={3} top={GREEN} hair="long" hairColor="#b5652b" pose="stand" flip badge />
      <rect x="206" y="34" width="122" height="34" rx="17" fill={WHITE} /><path d="M222 51 h52" stroke={STEEL} strokeWidth="6" strokeLinecap="round" /><circle cx="306" cy="51" r="10" fill={BRIGHT} /><path d="M301 51 l4 4 l7 -8" fill="none" stroke={WHITE} strokeWidth="3" strokeLinecap="round" />
    </Shell>
  ),
  mouvements: () => (
    <Shell w={360} wall="#e9f5f0">
      <rect x="20" y="58" width="52" height="114" rx="3" fill={SOFT} stroke={INK} strokeWidth="3" /><rect x="288" y="58" width="52" height="114" rx="3" fill="#fbe3ad" stroke={INK} strokeWidth="3" />
      <path className="at-in" d="M30 40 h28 m-9 -9 l9 9 l-9 9" fill="none" stroke={GREEN} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" /><path className="at-in" d="M300 40 h28 m-9 -9 l9 9 l-9 9" fill="none" stroke="#b07a00" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <Person x={96} y={172} skin={3} top={AMBER} hair="short" hairColor="#a4622c" pose="walk" />
      <Person x={184} y={172} skin={2} top={INK2} hair="bun" hairColor="#2a1a12" pose="stand" badge /><path d="M134 136 h100 v36 h-100z" fill={WOOD} /><rect x="130" y="130" width="108" height="8" rx="3" fill={WOOD2} />
      <Person x={264} y={172} skin={0} top={GREEN} hair="afro" pose="walk" />
      <rect x="116" y="22" width="136" height="56" rx="3" fill={WHITE} />{[0, 1, 2, 3, 4].map((i) => <g key={i} transform={`translate(${132 + i * 26} 36)`}><circle r="5" fill="none" stroke={i === 3 ? STEEL : GREEN} strokeWidth="2.5" /><path d="M0 5 v16 m0 -5 h5 m-5 5 h5" stroke={i === 3 ? STEEL : GREEN} strokeWidth="2.5" /></g>)}
    </Shell>
  ),
  loge: () => (
    <Shell w={360} wall="#152b45">
      <rect y="172" width="360" height="18" fill="#0c2038" /><rect y="170" width="360" height="3" fill="#274565" />
      <rect x="28" y="28" width="88" height="62" rx="4" fill="#0a1e36" stroke="#3a5c80" strokeWidth="2.5" /><rect x="36" y="36" width="34" height="20" fill="#2c4d70" /><rect x="74" y="36" width="34" height="20" fill="#2c4d70" /><rect x="36" y="60" width="34" height="20" fill="#2c4d70" /><rect x="74" y="60" width="34" height="20" fill={AMBER} className="at-pulse" />
      <Person x={104} y={172} skin={1} top={GREEN} hair="cap" hairColor={AMBER} pose="sit" badge /><rect x="118" y="134" width="70" height="7" rx="3" fill="#46688c" /><rect x="174" y="141" width="6" height="31" fill="#34526f" />
      <rect x="216" y="42" width="70" height="130" rx="4" fill="#46688c" /><rect x="223" y="49" width="56" height="123" fill="#274565" /><circle cx="271" cy="116" r="4" fill={AMBER} />
      <g className="at-lurk"><Person x={322} y={172} skin={3} top="#51657a" bottom="#0a1e36" hair="hood" hairColor="#51657a" pose="hold" flip /></g>
      <path d="M232 14 l22 6 l-4 12 l-22 -6z" fill={PALE} /><path d="M228 26 L190 86 L262 92z" fill={AMBER} opacity=".13" />
    </Shell>
  ),
};

export function OfficeScene({ id }: { id: string }) {
  return OFFICES[id]?.() ?? null;
}

export function RoomScene({ id }: { id: string }) {
  return ROOMS[id]?.() ?? null;
}

/** The roof, with the sign of the invented company. */
export function Roof({ name }: { name: string }) {
  return (
    <svg viewBox="0 0 1100 118" className="at-roof" aria-hidden focusable="false">
      <g className="at-cloud" fill={WHITE}><path d="M90 40 q4 -18 24 -16 q12 -14 28 -2 q18 -2 18 18z" /><path d="M880 30 q4 -14 20 -12 q10 -10 22 -2 q14 -2 14 14z" /></g>
      <path d="M0 106 h1100 v12 H0z" fill={INK} /><path d="M24 92 h1052 v14 H24z" fill={INK2} />
      {[120, 168, 216].map((x) => <g key={x}><path d={`M${x} 92 l12 -26 h34 l-12 26z`} fill={INK2} /><path d={`M${x + 5} 88 l9 -19 h25 l-9 19z`} fill="#5d86ab" /></g>)}
      <path d="M940 92 v-40 m-14 10 h28 m-22 -12 h16" stroke={INK} strokeWidth="4" strokeLinecap="round" /><circle className="at-pulse" cx="940" cy="46" r="5" fill={CORAL} />
      <Plant x={330} y={92} /><Plant x={760} y={92} s={1.15} /><Plant x={792} y={92} s={0.8} />
      <Person x={848} y={92} s={0.72} skin={2} top={CORAL} hair="long" hairColor="#2a1a12" pose="hold" />
      <rect x="392" y="22" width="316" height="58" rx="10" fill={WHITE} stroke={INK} strokeWidth="4" /><path d="M420 80 v14 M680 80 v14" stroke={INK} strokeWidth="6" />
      <path d="M424 58 q-6 -20 12 -24 q14 -3 14 8 q0 14 -26 16z" fill={GREEN} /><path d="M424 60 q10 -12 20 -18" stroke={WHITE} strokeWidth="2" fill="none" />
      <text x="462" y="60" fontSize="25" fontWeight="800" fill={INK} letterSpacing="-.6">{name}</text>
    </svg>
  );
}

const FIGURES: Record<string, PersonProps & { prop?: ReactNode }> = {
  "direction-generale": { x: 0, y: 0, skin: 1, top: INK2, hair: "scarf", hairColor: AMBER, pose: "stand" },
  rssi: { x: 0, y: 0, skin: 0, top: GREEN, hair: "short", pose: "hold", badge: true, prop: <path d="M22 -52 q9 -2 12 -6 q3 4 12 6 q0 18 -12 24 q-12 -6 -12 -24z" fill={BRIGHT} stroke={INK} strokeWidth="2.5" /> },
  proprietaire: { x: 0, y: 0, skin: 3, top: CORAL, hair: "bun", hairColor: "#6d3d1f", pose: "hold", prop: <><rect x="21" y="-52" width="22" height="28" rx="2" fill={WHITE} stroke={INK} strokeWidth="2" /><rect x="25" y="-47" width="14" height="6" fill={CORAL} /></> },
  depositaire: { x: 0, y: 0, skin: 4, top: INK2, hair: "bald", pose: "hold", prop: <><rect x="20" y="-46" width="26" height="22" rx="3" fill={STEEL} stroke={INK} strokeWidth="2" /><circle cx="33" cy="-35" r="4" fill={INK} /></> },
  utilisateur: { x: 0, y: 0, skin: 0, top: AMBER, hair: "afro", pose: "hold", badge: true, prop: <><rect x="20" y="-46" width="28" height="18" rx="2" fill={INK} /><rect x="16" y="-28" width="36" height="4" rx="2" fill={STEEL} /></> },
  "auditeur-interne": { x: 0, y: 0, skin: 2, top: "#51657a", hair: "long", hairColor: "#3a2116", pose: "hold", prop: <><circle cx="32" cy="-50" r="10" fill="#fff" fillOpacity=".6" stroke={INK} strokeWidth="3.5" /><path d="M27 -42 l-5 6" stroke={INK} strokeWidth="4" strokeLinecap="round" /></> },
  adherent: { x: 0, y: 0, skin: 1, top: BRIGHT, hair: "short", hairColor: "#8b8b8b", pose: "walk" },
  "sous-traitant": { x: 0, y: 0, skin: 3, top: AMBER, hair: "cap", hairColor: GREEN, pose: "hold", prop: <><rect x="16" y="-52" width="32" height="26" rx="2" fill={WOOD} stroke={INK} strokeWidth="2" /><path d="M32 -52 v26" stroke={WOOD2} strokeWidth="4" /></> },
  regulateur: { x: 0, y: 0, skin: 2, top: INK, bottom: INK2, hair: "short", hairColor: "#8b8b8b", pose: "hold", prop: <><rect x="20" y="-54" width="20" height="30" rx="2" fill={GREEN} stroke={INK} strokeWidth="2" /><text x="30" y="-33" textAnchor="middle" fontSize="17" fontWeight="800" fill={WHITE}>§</text></> },
  "auditeur-externe": { x: 0, y: 0, skin: 0, top: "#51657a", hair: "bun", pose: "hold", prop: <><rect x="18" y="-40" width="30" height="20" rx="3" fill={WOOD2} stroke={INK} strokeWidth="2" /><path d="M28 -40 v-5 h10 v5" fill="none" stroke={INK} strokeWidth="2.5" /></> },
  justice: { x: 0, y: 0, skin: 4, top: INK2, hair: "cap", hairColor: INK, pose: "stand", badge: true },
  attaquant: { x: 0, y: 0, skin: 3, top: "#51657a", hair: "hood", hairColor: "#51657a", pose: "hold", prop: <><circle cx="29" cy="-42" r="5" fill="none" stroke={AMBER} strokeWidth="3" /><path d="M34 -42 h14 m-4 0 v5" stroke={AMBER} strokeWidth="3" /></> },
};

/** A stakeholder, full length, with what they carry. */
export function Figure({ id }: { id: string }) {
  const { prop, ...person } = FIGURES[id];
  return (
    <svg viewBox="-26 -86 78 90" className="at-figure" aria-hidden focusable="false">
      <ellipse cx="0" cy="0" rx="20" ry="3.5" fill={INK} opacity=".12" />
      <Person {...person} />{prop}
    </svg>
  );
}

/** The hero of the journey, alone. */
export function Awa() {
  return <svg viewBox="-22 -88 44 92" className="at-awa" aria-hidden focusable="false"><Person x={0} y={0} skin={0} top={GREEN} hair="afro" pose="walk" badge /></svg>;
}
