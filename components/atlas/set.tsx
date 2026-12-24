import type { ReactNode } from "react";

import { BRIGHT, CORAL, GREEN, INK, INK2, WOOD, WOOD2 } from "./person";

/** The furniture every still room is made of. */

export function Plant({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M0 -14 q-15 -10 -13 -28 q13 6 13 28z" fill={GREEN} /><path d="M0 -14 q15 -10 13 -28 q-13 6 -13 28z" fill={BRIGHT} /><path d="M0 -14 q-3 -20 1 -36 q6 18 -1 36z" fill={GREEN} />
      <path d="M-9 -15 h18 l-3 15 h-12z" fill={CORAL} />
    </g>
  );
}

export function Desk({ x, y, w = 90, screen = true }: { x: number; y: number; w?: number; screen?: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x="4" y="-32" width="5" height="32" fill={WOOD2} /><rect x={w - 9} y="-32" width="5" height="32" fill={WOOD2} /><rect x="0" y="-37" width={w} height="6" rx="2" fill={WOOD} />
      {screen && <g transform={`translate(${w / 2 + 6} -37)`}><rect x="-3" y="-8" width="6" height="8" fill={INK2} /><rect x="-20" y="-36" width="40" height="29" rx="3" fill={INK} /><rect x="-17" y="-33" width="34" height="23" rx="1.5" fill={INK2} /></g>}
    </g>
  );
}

/** A room: wall, skirting, floor. */
export function Shell({ wall = "#eef4f2", children, w = 480 }: { wall?: string; children: ReactNode; w?: number }) {
  return (
    <svg viewBox={`0 0 ${w} 190`} className="at-scene" aria-hidden focusable="false" preserveAspectRatio="xMidYMax slice">
      <rect width={w} height="190" fill={wall} />
      <rect y="172" width={w} height="18" fill="#dfe5e3" /><rect y="170" width={w} height="3" fill="#cbd5d2" />
      {children}
    </svg>
  );
}
