/**
 * The people of the office and the colours they are drawn with, shared by
 * the still rooms (art.tsx) and the animated scenes (stage.tsx).
 */

import type { Who } from "@/lib/atlas/types";

export const INK = "#071a33";
export const INK2 = "#14324f";
export const GREEN = "#0f8e73";
export const BRIGHT = "#17b890";
export const SOFT = "#cdeee4";
export const AMBER = "#f6b73c";
export const WOOD = "#d8b48a";
export const WOOD2 = "#b98f63";
export const STEEL = "#c3ced6";
export const PALE = "#e6ecef";
export const WHITE = "#ffffff";
export const CORAL = "#e2725b";

export const SKIN = ["#8d5a3b", "#5f3b26", "#c98f68", "#f0c9a4", "#75482e"];

type Hair = "short" | "afro" | "bun" | "scarf" | "long" | "bald" | "cap" | "hood";
type Pose = "stand" | "sit" | "walk" | "point" | "hold";
export type PersonProps = { x: number; y: number; s?: number; skin?: number; top?: string; bottom?: string; hair?: Hair; hairColor?: string; pose?: Pose; flip?: boolean; headset?: boolean; badge?: boolean; className?: string };

export const PEOPLE: Record<Who, Omit<PersonProps, "x" | "y">> = {
  awa: { skin: 0, top: AMBER, hair: "afro", badge: true },
  idriss: { skin: 1, top: GREEN, hair: "short", badge: true },
  sena: { skin: 2, top: CORAL, hair: "bun", hairColor: "#2a1a12" },
  mariam: { skin: 0, top: INK2, hair: "scarf", hairColor: BRIGHT, badge: true },
  guard: { skin: 1, top: INK2, hair: "cap", hairColor: INK, badge: true },
  admin: { skin: 4, top: "#46688c", hair: "bald", badge: true },
  visitor: { skin: 3, top: STEEL, hair: "short", hairColor: "#6d3d1f" },
  courier: { skin: 3, top: WOOD2, hair: "cap", hairColor: AMBER },
  nadege: { skin: 1, top: INK2, hair: "scarf", hairColor: AMBER },
  samuel: { skin: 4, top: INK2, hair: "short", badge: true },
  lina: { skin: 3, top: INK2, hair: "long", hairColor: "#b5652b", badge: true },
  koffi: { skin: 1, top: GREEN, hair: "short", hairColor: INK },
  oumar: { skin: 0, top: "#8fb3cc", bottom: "#46688c", hair: "bald", badge: true },
  fatou: { skin: 0, top: CORAL, hair: "scarf", hairColor: GREEN, badge: true },
  theo: { skin: 4, top: GREEN, hair: "short", badge: true },
  auditor: { skin: 2, top: "#51657a", hair: "long", hairColor: "#3a2116" },
  member: { skin: 1, top: BRIGHT, hair: "short", hairColor: "#8b8b8b" },
  police: { skin: 4, top: INK2, bottom: INK2, hair: "cap", hairColor: INK, badge: true },
  thief: { skin: 3, top: "#51657a", bottom: INK, hair: "hood", hairColor: "#51657a" },
};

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
