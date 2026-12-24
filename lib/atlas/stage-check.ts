import type { Frame, Look, StageItem } from "./types";

/** Width and height of each prop, from its bottom centre, as drawn at size 1. */
const SIZE: Record<StageItem["prop"], [number, number]> = {
  person: [30, 78], door: [48, 108], mantrap: [96, 112], server: [44, 66], router: [56, 46], app: [54, 44], laptop: [60, 36], phone: [28, 50], key: [34, 18], card: [34, 24], ticket: [40, 24],
  folder: [44, 34], sheet: [38, 52], vault: [64, 70], camera: [32, 28], clock: [38, 40], cloud: [90, 42], account: [28, 30], desk: [92, 40], robot: [38, 44], coins: [32, 26], flame: [28, 48],
  wall: [40, 84], envelope: [38, 26], disk: [44, 53], shield: [44, 48], book: [40, 50], bug: [40, 34], building: [64, 88], truck: [76, 42], parcel: [42, 34], scales: [84, 60], gauge: [60, 38], padlock: [32, 42], tape: [44, 30],
  shredder: [44, 55], antenna: [36, 64], lens: [38, 42], battery: [54, 32], generator: [68, 46], extinguisher: [28, 47], chip: [44, 46], seal: [48, 40], siren: [40, 34], chart: [56, 46], screen: [72, 58], machine: [80, 57], block: [34, 26], code: [42, 46],
  fence: [64, 66], lamp: [40, 94], aircon: [60, 30], usb: [40, 16], quantum: [54, 80], switch: [68, 24], satellite: [68, 30],
};

export const STAGE_W = 400;
export const STAGE_H = 230;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/**
 * `state: undefined` puts an object back to normal. A key whose value is undefined is
 * lost between the server and the browser, a null is not: frames travel with nulls.
 */
export function sendable<F extends Pick<Frame, "set">>(frames: F[]): F[] {
  const nulls = (look: Look) => Object.fromEntries(Object.entries(look).map(([k, v]) => [k, v ?? null])) as Look;
  return frames.map((f) => (f.set ? { ...f, set: Object.fromEntries(Object.entries(f.set).map(([id, look]) => [id, nulls(look)])) } : f));
}

/** Where everything stands at `step`: each frame only says what changes. */
export function stateAt(items: StageItem[], frames: Pick<Frame, "set">[], step: number): (StageItem & Look)[] {
  return items.map((item) => {
    const now = frames.slice(0, step + 1).reduce<StageItem & Look>((was, f) => ({ ...was, say: undefined, ...f.set?.[item.id] }), item);
    return Object.fromEntries(Object.entries(now).map(([k, v]) => [k, v ?? undefined])) as StageItem & Look;
  });
}

/** Where a bubble is drawn: above who speaks, kept inside the stage. */
export function bubble(i: StageItem & Look) {
  const w = i.say!.length * 8.3 + 18;
  const lift = i.prop === "person" ? 92 : i.prop === "door" ? 114 : i.prop === "building" ? 98 : i.prop === "wall" ? 94 : ["server", "vault", "screen", "antenna", "scales"].includes(i.prop) ? 76 : 56;
  return { w, x: clamp(i.x, w / 2 + 4, STAGE_W - w / 2 - 4), y: clamp(i.y - lift, 26, 190) };
}

type Box = { l: number; r: number; t: number; b: number };
const shared = (a: Box, b: Box) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
const area = (b: Box) => (b.r - b.l) * (b.b - b.t);
function box(i: StageItem & Look): Box { const [w, h] = SIZE[i.prop], s = i.size ?? 1; return { l: i.x - (w * s) / 2, r: i.x + (w * s) / 2, t: i.y - h * s, b: i.y }; }

/** What a reader could not see: a bubble over an object, two bubbles, two objects or two labels in one place. */
export function crowded(items: StageItem[], frames: Pick<Frame, "set">[]): string[] {
  const found: string[] = [];
  frames.forEach((_, step) => {
    const now = stateAt(items, frames, step).filter((i) => !i.hidden && i.x >= 0 && i.x <= STAGE_W);
    const say = now.filter((i) => i.say).map((i) => { const b = bubble(i); return { i, box: { l: b.x - b.w / 2, r: b.x + b.w / 2, t: b.y - 24, b: b.y } }; });
    const tags = now.filter((i) => i.label).map((i) => { const w = i.label!.length * 6.2, y = i.y + (i.y > 190 ? 18 : 15); return { i, box: { l: i.x - w / 2, r: i.x + w / 2, t: y - 10, b: y + 2 } }; });
    const add = (what: string) => found.push(`image ${step + 1} : ${what}`);
    say.forEach((s, k) => {
      for (const o of now) if (o.id !== s.i.id && o.prop !== "cloud" && o.prop !== "mantrap" && shared(s.box, box(o)) > 0.3 * Math.min(area(box(o)), area(s.box))) add(`la bulle de ${s.i.id} cache ${o.id}`);
      for (const t of say.slice(k + 1)) if (shared(s.box, t.box) > 60) add(`les bulles de ${s.i.id} et ${t.i.id} se touchent`);
    });
    tags.forEach((a, k) => {
      if (a.box.l < 0 || a.box.r > STAGE_W) add(`l'étiquette de ${a.i.id} sort de la scène`);
      for (const b of tags.slice(k + 1)) if (shared(a.box, b.box) > 30) add(`les étiquettes de ${a.i.id} et ${b.i.id} se touchent`);
    });
    now.forEach((a, k) => { for (const b of now.slice(k + 1)) { if ([a.prop, b.prop].some((p) => p === "cloud" || p === "desk" || p === "vault" || p === "building" || p === "camera" || p === "mantrap" || p === "door")) continue; if (shared(box(a), box(b)) > 0.6 * Math.min(area(box(a)), area(box(b)))) add(`${a.id} et ${b.id} sont l'un sur l'autre`); } });
  });
  return [...new Set(found)];
}
