import { createHash } from "node:crypto";

/**
 * A canvas 2D context that records every call and every property set, for
 * non-regression tests of the motion templates (no canvas library needed).
 * measureText is deterministic (0.55 em per character), gradients record
 * their colour stops. Numbers are rounded to 3 decimals.
 */
const METHODS = new Set([
  "fillText", "strokeText", "save", "restore", "beginPath", "closePath", "fill", "stroke", "translate", "scale", "rotate", "lineTo", "moveTo",
  "fillRect", "strokeRect", "clearRect", "arc", "arcTo", "rect", "roundRect", "clip", "setLineDash", "setTransform", "resetTransform", "drawImage",
  "quadraticCurveTo", "bezierCurveTo", "ellipse", "transform",
]);

const round = (v: unknown): unknown => (typeof v === "number" ? Math.round(v * 1000) / 1000 : Array.isArray(v) ? v.map(round) : typeof v === "object" && v !== null ? "[obj]" : v);

export function recordingCtx(width: number, height: number) {
  const log: unknown[] = [];
  const state: Record<string, unknown> = { font: "10px sans-serif", globalAlpha: 1, fillStyle: "#000000", strokeStyle: "#000000", lineWidth: 1, canvas: { width, height } };
  const fontPx = () => Number(/(\d+(?:\.\d+)?)px/.exec(String(state.font))?.[1] ?? 10);
  const gradient = (kind: string, args: unknown[]) => {
    const id = log.length;
    log.push([kind, id, ...args.map(round)]);
    return { addColorStop: (offset: number, color: string) => log.push(["stop", id, round(offset), color]), toString: () => `gradient#${id}` };
  };
  const ctx = new Proxy(state, {
    get(target, prop) {
      if (typeof prop !== "string") return undefined;
      if (prop === "measureText") return (text: string) => ({ width: String(text).length * fontPx() * 0.55, actualBoundingBoxAscent: fontPx() * 0.8, actualBoundingBoxDescent: fontPx() * 0.2 });
      if (prop === "createLinearGradient" || prop === "createRadialGradient") return (...args: unknown[]) => gradient(prop, args);
      if (prop === "getLineDash") return () => [];
      if (METHODS.has(prop)) return (...args: unknown[]) => { log.push([prop, ...args.map(round)]); };
      return target[prop];
    },
    set(target, prop, value) {
      if (typeof prop === "string") {
        const v = typeof value === "object" && value !== null ? String(value) : round(value);
        log.push(["=", prop, v]);
        target[prop] = value;
      }
      return true;
    },
  });
  return { ctx: ctx as unknown as CanvasRenderingContext2D, log, hash: () => createHash("sha256").update(JSON.stringify(log)).digest("hex") };
}
