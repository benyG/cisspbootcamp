import type { Moves, StageItem, Who } from "../types";
import type { Share } from "./types";

type More = Partial<Omit<StageItem, "id" | "prop">>;

export const FLOOR = 203;

/** What the picture cuts off on each side of the stage. */
export const SIDE = 30;

/** The scene as one moment of the theatre, bubbles included. */
export const moment = ({ items, wires }: Share["scene"]): Moves[] => [{ wires, set: Object.fromEntries(items.filter((i) => i.say).map((i) => [i.id, { say: i.say }])) }];

/** Someone standing on the floor, with a bubble when they speak. */
export const who = (name: Who, x: number, say?: string, more?: More): StageItem => ({ id: name, prop: "person", who: name, x, y: FLOOR, say, ...more });

/** A thing on the floor, or hung higher with `y`. The id is the prop's name, numbered when there are several. */
export const it = (id: string, x: number, label?: string, more?: More): StageItem => ({ id, prop: id.replace(/\d+$/, "") as StageItem["prop"], x, y: FLOOR, label, ...more });
