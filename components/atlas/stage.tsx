"use client";

import { type ReactNode, useState } from "react";

import { STAGE_H, STAGE_W, bubble, stateAt } from "@/lib/atlas/stage-check";
import type { Frame, StageCase, StageItem, Who } from "@/lib/atlas/types";

import { Cover } from "./controls";
import { AMBER, BRIGHT, CORAL, GREEN, INK, INK2, PALE, Person, type PersonProps, SOFT, STEEL, WHITE, WOOD, WOOD2 } from "./person";
import { Player, useFirstSight, usePlayer } from "./player";
import { MORE_PROPS } from "./props";

/**
 * The little theatre: a few props on a stage, and frames that say where each
 * one stands and in which state. The browser glides from one to the next.
 * Content only (lib/atlas/*-stages.ts); nothing here knows what is told.
 */

const PEOPLE: Record<Who, Omit<PersonProps, "x" | "y">> = {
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
  oumar: { skin: 0, top: PALE, bottom: "#46688c", hair: "bald", badge: true },
  fatou: { skin: 0, top: CORAL, hair: "scarf", hairColor: GREEN, badge: true },
  theo: { skin: 4, top: GREEN, hair: "short", badge: true },
  auditor: { skin: 2, top: "#51657a", hair: "long", hairColor: "#3a2116" },
  member: { skin: 1, top: BRIGHT, hair: "short", hairColor: "#8b8b8b" },
  police: { skin: 4, top: INK2, bottom: INK2, hair: "cap", hairColor: INK, badge: true },
  thief: { skin: 3, top: "#51657a", bottom: INK, hair: "hood", hairColor: "#51657a" },
};

type Draw = (state: string | undefined, item: StageItem) => ReactNode;
const line = { fill: "none", stroke: INK, strokeWidth: 2.5, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** Every prop stands on (0, 0), its bottom centre. States are plain words, read here and nowhere else. */
const PROPS: Record<StageItem["prop"], Draw> = {
  ...MORE_PROPS,
  person: (state, { who = "awa", flip }) => <Person x={0} y={0} {...PEOPLE[who]} pose={state === "walk" || state === "hold" || state === "point" ? state : "stand"} flip={flip} />,
  door: (state) => (
    <>
      <rect x="-24" y="-96" width="48" height="96" fill={INK} /><rect x="-19" y="-91" width="38" height="91" fill="#cfe8f2" />
      <g className="at-swing" data-open={state === "open" || undefined}><rect x="-19" y="-91" width="38" height="91" fill={GREEN} /><rect x="-13" y="-83" width="26" height="30" rx="2" fill="#0d6d5b" /><rect x="-13" y="-46" width="26" height="38" rx="2" fill="#0d6d5b" /><circle cx="13" cy="-48" r="2.6" fill={AMBER} /></g>
      <circle cx="0" cy="-103" r="5.5" fill={state === "open" ? BRIGHT : state === "no" ? CORAL : STEEL} stroke={INK} strokeWidth="2" />
    </>
  ),
  mantrap: (state) => (
    <>
      <rect x="-48" y="-100" width="96" height="8" fill={INK} /><rect x="-44" y="-92" width="88" height="92" fill="#cfe8f2" opacity=".55" />
      {[-46, 46].map((x) => { const open = state === (x < 0 ? "in" : "out"); return <g key={x} className="at-fade"><rect x={x - 3} y={open ? -92 : -92} width="6" height={open ? 16 : 92} fill={INK} /><circle cx={x} cy="-107" r="5" fill={open ? BRIGHT : CORAL} stroke={INK} strokeWidth="2" /></g>; })}
    </>
  ),
  server: (state) => (
    <>
      <rect x="-22" y="-66" width="44" height="66" rx="4" fill={state === "off" ? "#8b9aa5" : INK2} stroke={INK} strokeWidth="2.5" />
      {[-56, -38, -20].map((y, i) => <g key={y}><rect x="-16" y={y} width="32" height="12" rx="2" fill={state === "off" ? "#a9b6bf" : INK} /><circle cx="-10" cy={y + 6} r="2.6" fill={state === "off" ? STEEL : state === "bad" ? CORAL : i === 1 ? AMBER : BRIGHT} className={state === "off" ? undefined : "at-pulse"} /><path d={`M-3 ${y + 6} h14`} stroke="#5d86ab" strokeWidth="2" /></g>)}
      {state === "off" && <path d="M-14 -50 L14 -16 M14 -50 L-14 -16" stroke={CORAL} strokeWidth="5" strokeLinecap="round" />}
    </>
  ),
  router: (state) => (
    <>
      <rect x="-28" y="-20" width="56" height="20" rx="4" fill={INK2} stroke={INK} strokeWidth="2.5" />{[-18, -8, 2].map((x) => <circle key={x} cx={x} cy="-10" r="2.6" fill={state === "bad" ? CORAL : BRIGHT} className="at-pulse" />)}
      <path d="M18 -20 v-20" stroke={INK} strokeWidth="3" /><path d="M10 -46 q8 -8 16 0 M5 -52 q13 -13 26 0" {...line} stroke={state === "on" ? BRIGHT : STEEL} />
    </>
  ),
  app: (state) => (
    <>
      <rect x="-27" y="-44" width="54" height="44" rx="5" fill={WHITE} stroke={INK} strokeWidth="2.5" /><path d="M-27 -33 h54" stroke={INK} strokeWidth="2.5" /><circle cx="-20" cy="-38.5" r="1.8" fill={CORAL} /><circle cx="-14" cy="-38.5" r="1.8" fill={AMBER} />
      <rect className="at-fade" x="-21" y="-27" width="42" height="21" rx="2" fill={state === "open" ? SOFT : state === "bad" ? "#fbd9cf" : state === "off" ? "#c5cfd5" : PALE} />
      {state === "open" ? <path d="M-8 -17 l5 6 l11 -12" {...line} stroke={GREEN} strokeWidth="4" /> : state === "bad" ? <path d="M0 -23 v8 M0 -10 v.5" {...line} stroke="#a83f29" strokeWidth="4" /> : state === "off" ? <path d="M-7 -23 l14 13 M7 -23 l-14 13" {...line} stroke="#7b8a95" strokeWidth="3.5" /> : <g><rect x="-7" y="-17" width="14" height="9" rx="1.5" fill={INK} /><path d="M-4 -17 v-3 a4 4 0 0 1 8 0 v3" {...line} strokeWidth="2" /></g>}
    </>
  ),
  laptop: (state) => (
    <>
      <rect x="-24" y="-36" width="48" height="31" rx="3" fill={INK} /><rect className="at-fade" x="-20" y="-32" width="40" height="23" rx="1" fill={state === "bad" ? "#fbd9cf" : state === "off" ? "#46566a" : state === "open" ? SOFT : "#cfe8f2"} /><path d="M-32 -5 h64 l-4 5 h-56z" fill={STEEL} stroke={INK} strokeWidth="2" />
      {state === "bad" && <path d="M0 -28 v8 M0 -15 v.5" {...line} stroke="#a83f29" strokeWidth="4" />}
      {state === "open" && <path d="M-7 -20 l5 5 l10 -10" {...line} stroke={GREEN} strokeWidth="4" />}
    </>
  ),
  phone: (state) => (
    <>
      <rect x="-14" y="-50" width="28" height="50" rx="5" fill={INK} /><rect className="at-fade" x="-10.5" y="-44" width="21" height="36" rx="1.5" fill={state === "bad" ? "#fbd9cf" : state === "ring" ? "#fdeec8" : "#cfe8f2"} /><circle cx="0" cy="-4" r="1.8" fill={STEEL} />
      {state === "ring" && <g className="at-pulse"><circle cx="0" cy="-26" r="7" fill={AMBER} /><path d="M0 -30 v5 M0 -22 v.4" {...line} strokeWidth="2.5" /></g>}
    </>
  ),
  key: (state) => <g className={state === "glow" ? "at-pulse" : undefined}><circle cx="-9" cy="-9" r="7" fill="none" stroke={state === "bad" ? CORAL : "#c98a00"} strokeWidth="5" /><path d="M-2 -9 h19 M10 -9 v7 M16 -9 v6" fill="none" stroke={state === "bad" ? CORAL : "#c98a00"} strokeWidth="5" strokeLinecap="round" /></g>,
  card: (state) => <g><rect x="-17" y="-24" width="34" height="24" rx="4" fill={state === "bad" ? "#fbd9cf" : state === "off" ? "#c5cfd5" : WHITE} stroke={INK} strokeWidth="2.5" /><circle cx="-7" cy="-14" r="4" fill={state === "off" ? "#8b9aa5" : AMBER} /><path d="M1 -16 h10 M1 -10 h10 M-12 -5 h9" stroke={state === "off" ? "#8b9aa5" : GREEN} strokeWidth="2.5" strokeLinecap="round" />{state === "off" && <path d="M-15 -2 L15 -22" stroke={CORAL} strokeWidth="4" strokeLinecap="round" />}</g>,
  ticket: (state) => <g><path d="M-20 -24 h40 v7 a5 5 0 0 0 0 10 v7 h-40 v-7 a5 5 0 0 0 0 -10z" fill={state === "bad" ? "#fbd9cf" : "#fbe3ad"} stroke={INK} strokeWidth="2.5" /><path d="M8 -21 v18" stroke={INK} strokeWidth="1.8" strokeDasharray="3 3" /><path d="M-12 -14 h13 M-12 -8 h9" stroke={INK} strokeWidth="2.5" strokeLinecap="round" /></g>,
  folder: (state) => <g><path d="M-22 -34 h16 l5 6 h23 v28 h-44z" fill={state === "bad" ? CORAL : state === "open" ? BRIGHT : AMBER} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />{state === "open" ? <path d="M-8 -13 l5 6 l11 -12" {...line} stroke={WHITE} strokeWidth="4" /> : <><rect x="-7" y="-17" width="14" height="10" rx="1.5" fill={INK} /><path d="M-4 -17 v-2 a4 4 0 0 1 8 0 v2" {...line} strokeWidth="2" /></>}</g>,
  sheet: (state) => <g><rect x="-19" y="-52" width="38" height="52" rx="3" fill={WHITE} stroke={INK} strokeWidth="2.5" />{[0, 1, 2, 3].map((i) => { const on = Number(state ?? 0) > i; return <g key={i} className="at-fade"><circle cx="-11" cy={-43 + i * 11} r="3" fill={on ? BRIGHT : PALE} /><path d={`M-4 ${-43 + i * 11} h${[15, 11, 14, 9][i]}`} stroke={on ? INK : "#d3dce1"} strokeWidth="3" strokeLinecap="round" /></g>; })}</g>,
  vault: (state) => (
    <>
      <rect x="-32" y="-70" width="64" height="70" rx="5" fill={STEEL} stroke={INK} strokeWidth="2.5" /><rect x="-25" y="-63" width="50" height="56" rx="3" fill={INK2} />
      {[-16, 0, 16].map((x, i) => <g key={x}><circle cx={x} cy="-46" r="3.5" fill="none" stroke={AMBER} strokeWidth="2.5" /><path d={`M${x} -42 v${12 + i * 3}`} stroke={AMBER} strokeWidth="2.5" /></g>)}
      <g className="at-swing-left" data-open={state === "open" || undefined}><rect x="-25" y="-63" width="50" height="56" rx="3" fill="#9fb0bb" /><circle cx="0" cy="-35" r="13" fill={PALE} stroke={INK} strokeWidth="3" /><path d="M0 -45 v20 M-10 -35 h20" stroke={INK} strokeWidth="3" strokeLinecap="round" /></g>
    </>
  ),
  camera: (state) => <g><path d="M-16 -22 l27 8 l-4 13 l-27 -8z" fill={INK2} stroke={INK} strokeWidth="2" /><path d="M-4 -22 v-9 h-10" {...line} />{state === "on" && <><path d="M-20 -8 L-62 46 L4 52z" fill={AMBER} opacity=".25" /><circle cx="5" cy="-9" r="3" fill={CORAL} className="at-pulse" /></>}</g>,
  clock: (state) => { const a = Number(state ?? 9) * 30; return <g><circle cx="0" cy="-20" r="19" fill={WHITE} stroke={INK} strokeWidth="3" /><g className="at-turn-hand" style={{ transform: `rotate(${a}deg)` }}><path d="M0 -20 v-10" stroke={INK} strokeWidth="3.5" strokeLinecap="round" /></g><path d="M0 -20 v-14" stroke={CORAL} strokeWidth="2" strokeLinecap="round" /><circle cx="0" cy="-20" r="2.5" fill={INK} /></g>; },
  cloud: (state) => <path d="M-38 0 q-14 -2 -12 -15 q3 -12 17 -11 q7 -17 25 -13 q13 -13 27 0 q19 -2 19 15 q12 3 9 14 q-3 10 -16 10z" fill={state === "off" ? "#c5cfd5" : WHITE} stroke={INK} strokeWidth="2.5" />,
  account: (state) => { const c = state === "bad" ? CORAL : state === "ok" ? BRIGHT : state === "off" ? "#8b9aa5" : state === "try" ? AMBER : STEEL; return <g><rect x="-14" y="-30" width="28" height="30" rx="5" fill={WHITE} stroke={INK} strokeWidth="2" /><circle className="at-fade" cx="0" cy="-19.5" r="5" fill={c} /><path className="at-fade" d="M-9 -4 q0 -9 9 -9 q9 0 9 9z" fill={c} />{state === "off" && <path d="M-11 -27 L11 -3" stroke={CORAL} strokeWidth="3" strokeLinecap="round" />}</g>; },
  desk: () => <g><rect x="-46" y="-40" width="92" height="7" rx="3" fill={WOOD} /><rect x="-40" y="-33" width="80" height="33" fill={WOOD2} /></g>,
  robot: (state) => <g><rect x="-19" y="-34" width="38" height="24" rx="5" fill={SOFT} stroke={INK} strokeWidth="2.5" /><circle cx="-7" cy="-23" r="3" fill={state === "bad" ? CORAL : INK} /><circle cx="7" cy="-23" r="3" fill={state === "bad" ? CORAL : INK} /><path d="M0 -34 v-7" {...line} /><circle cx="0" cy="-43" r="3" fill={AMBER} /><circle cx="-10" cy="-5" r="5" fill={INK} /><circle cx="10" cy="-5" r="5" fill={INK} /></g>,
  coins: () => <g>{[0, 7, 14].map((y) => <ellipse key={y} cx="0" cy={-6 - y} rx="16" ry="6" fill={AMBER} stroke={INK} strokeWidth="2" />)}</g>,
  flame: () => <g className="at-pulse"><path d="M0 0 q-20 -4 -14 -24 q3 6 7 6 q-3 -16 9 -26 q0 12 8 18 q9 14 -10 26z" fill={CORAL} /><path d="M0 0 q-10 -3 -6 -14 q4 4 6 -4 q9 9 0 18z" fill={AMBER} /></g>,
};

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** The picture alone. Its meaning is written next to it, so it stays silent for screen readers. */
export function StagePicture({ items, frames, step }: { items: StageItem[]; frames: Pick<Frame, "set" | "wires">[]; step: number }) {
  const now = stateAt(items, frames, step);
  const at = (id: string) => { const i = now.find((n) => n.id === id)!; return { x: i.x, y: i.y - (i.prop === "person" ? 44 : i.prop === "door" ? 50 : 20) }; };
  return (
    <svg viewBox={`0 0 ${STAGE_W} ${STAGE_H}`} className="at-stage" aria-hidden focusable="false">
      <rect width={STAGE_W} height={STAGE_H} fill="#eef4f2" /><rect y="203" width={STAGE_W} height="27" fill="#dfe5e3" /><rect y="201" width={STAGE_W} height="3" fill="#cbd5d2" />
      {frames[step].wires?.map((w) => { const a = at(w.from), b = at(w.to); return <path key={`${step}-${w.from}-${w.to}`} className="at-wire" data-tone={w.tone} d={`M${a.x} ${a.y} L${b.x} ${b.y}`} />; })}
      {now.map((i) => (
        <g key={i.id} className="at-item" style={{ transform: `translate(${i.x}px, ${i.y}px)`, opacity: i.hidden ? 0 : 1 }}>
          <g transform={i.size ? `scale(${i.size})` : undefined}>{PROPS[i.prop](i.state, i)}</g>
          {i.label && <text className="at-tag" textAnchor="middle" y={i.y > 190 ? 18 : 15}>{i.label}</text>}
        </g>
      ))}
      {now.filter((i) => i.say && !i.hidden).map((i) => {
        const { w, x, y } = bubble(i);
        return <g key={`${step}-${i.id}`} className="at-say" style={{ transformOrigin: `${i.x}px ${y + 6}px` }}><path d={`M${clamp(i.x, x - w / 2 + 12, x + w / 2 - 12) - 6} ${y - 2} l6 9 l6 -9z`} fill={INK} /><rect x={x - w / 2} y={y - 24} width={w} height="24" rx="8" fill={INK} /><text x={x} y={y - 7} textAnchor="middle" fill={WHITE}>{i.say}</text></g>;
      })}
    </svg>
  );
}

/** One situation, played frame by frame. All the texts share one place, so nothing jumps. */
function Situation({ items, frames, lesson, starts }: StageCase & { starts: boolean }) {
  const player = usePlayer(frames.map((f) => f.text), starts);
  const box = useFirstSight<HTMLDivElement>(() => { if (player.step === 0 && !player.playing) player.play(); });
  const { step, count } = player, end = step === count - 1;
  return (
    <div className="at-scene-row" ref={box}>
      <StagePicture items={items} frames={frames} step={step} />
      <div className="at-told">
        <div className="at-tellings" aria-live={player.playing ? "off" : "polite"}>
          {frames.map((f, i) => <div key={f.title} data-on={i === step || undefined} aria-hidden={i !== step || undefined} inert={i !== step || undefined}><p className="at-told-title"><b>{i + 1}</b>{f.title}</p><p><Cover>{f.text}</Cover></p></div>)}
        </div>
        {lesson && <p className="at-told-lesson" data-on={end || undefined} aria-hidden={!end || undefined}>{lesson}</p>}
        <Player {...player} />
      </div>
    </div>
  );
}

/** One or several situations. The first starts by itself when it is seen; the others when they are chosen. */
export function Stage({ cases }: { cases: StageCase[] }) {
  const [pick, setPick] = useState(0);
  const [chosen, setChosen] = useState(false);
  return (
    <div className="at-theatre">
      {cases.length > 1 && <div className="at-cases" role="group" aria-label="Choisir la situation">{cases.map((c, i) => <button key={c.name} type="button" aria-pressed={i === pick} onClick={() => { setPick(i); setChosen(true); }}>{c.name}</button>)}</div>}
      <Situation key={pick} {...cases[pick]} starts={chosen} />
    </div>
  );
}
