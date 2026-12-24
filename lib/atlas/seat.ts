import type { Look, StageItem, Who } from "./types";

/**
 * People at work: someone seated at a desk with a laptop, and what they read on their screen.
 * A seat takes three items, `id` (the person), `id-d` (the desk) and `id-o` (the laptop, where wires leave).
 */
export function seat(id: string, who: Who, side: "left" | "right", more: Partial<StageItem> = {}): StageItem[] {
  const x = side === "left" ? 32 : 368, at = side === "left" ? 84 : 316, y = 203;
  return [
    { id, prop: "person", who, x, y, state: "sit", flip: side === "right", ...more },
    { id: `${id}-d`, prop: "desk", x: at, y, size: 0.76, hidden: more.hidden },
    { id: `${id}-o`, prop: "laptop", x: at, y: 172, size: 0.8, hidden: more.hidden },
  ];
}

/** Shows or hides a whole seat. */
export const seated = (id: string, there: boolean): Record<string, Look> => ({ [id]: { hidden: !there }, [`${id}-d`]: { hidden: !there }, [`${id}-o`]: { hidden: !there } });

/** The screen above a seat. `text`: three short lines, "|" between them (see `console` in components/atlas/props.tsx). */
export const terminal = (id: string, side: "left" | "right", text: string, more: Partial<StageItem> = {}): StageItem => ({ id, prop: "console", x: side === "left" ? 78 : 322, y: 122, state: text, ...more });
