import { BRAND_COLORS, type BrandColors, rgbOf } from "../brand";
import { FORMAT_RULES } from "./formats";
import { CISSP_DOMAINS, MOTION_FORMATS, type MotionFormat, type Risk, type Scene, type Storyboard, type Trend } from "./storyboard";
import { captionAt } from "./voice";
import { type Accent, type Entrance, type SceneStyle, type Transition, type VideoStyle, rng, stagedStyle } from "./style";
import { clamp01, countUp, draftTiming, easeOut, paceFor, sceneAt, stagger, wrapWords } from "./timeline";

/**
 * The scene templates (Ben, 28/11; 05/12: a look drawn from each video's
 * seed, so no two videos share a pattern), drawn on a 2D canvas: the same
 * code draws the preview in the admin and every frame of the MP4. Colours and
 * fonts are the site's; the moving background, the transitions, the text
 * entrances, the keyword marks, the camera moves and the variant of each
 * scene come from style.ts. Whatever the model wrote, a video cannot leave
 * the charter: night blue, one green, off-white, the signature line.
 */

/** What changes from one brand to the other. */
export type MotionKit = {
  signature: string;
  domain: string;
  dots: number;
  /** Another brand's colours (CTF Factory, 15/12/2026); absent = the site's. */
  colors?: BrandColors;
};

export const DISPLAY_FONT = "Inter Tight";
export const TEXT_FONT = "Inter";

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
type Word = { text: string; green: boolean };
type Box = { x: number; y: number; w: number; h: number };
/** What every scene template receives. */
/** w is the frame's size unit (its shorter side: the width but in 16:9), fw its full width. */
type Frame = { box: Box; u: number; local: number; duration: number; w: number; fw?: number; h: number; k: number; st: SceneStyle; t: number; fitted?: boolean; still?: boolean; clip?: ClipFrame | null };

/**
 * The palette of the frame being drawn. The templates read C and the soft
 * tints below; drawFrame and drawStill set them from the kit, so a brand
 * other than the site's (MotionKit.colors) recolours every template at once.
 */
let C: BrandColors = BRAND_COLORS;
let GREEN_SOFT = rgbOf(C.green);
let PAPER_SOFT = rgbOf(C.paper);
let NIGHT_SOFT = rgbOf(C.night);
let NIGHT2_SOFT = rgbOf(C.night2);
let NIGHT_MID = "#0b2238";

function setPalette(kit: MotionKit) {
  const next = kit.colors ?? BRAND_COLORS;
  if (next === C) return;
  C = next;
  GREEN_SOFT = rgbOf(C.green);
  PAPER_SOFT = rgbOf(C.paper);
  NIGHT_SOFT = rgbOf(C.night);
  NIGHT2_SOFT = rgbOf(C.night2);
  NIGHT_MID = kit.colors ? C.night2 : "#0b2238";
}

const font = (ctx: Ctx, weight: number, size: number, family: string) => {
  ctx.font = `${weight} ${Math.round(size)}px "${family}", system-ui, sans-serif`;
};
const lerp = (a: number, b: number, x: number) => a + (b - a) * x;
const easeInOut = (x: number) => {
  const v = clamp01(x);
  return v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2;
};

const coreWord = (w: string) => w.toLocaleLowerCase("fr").replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");

/**
 * The words of a text, French punctuation kept with its word: « ? », « ! »,
 * « : », « ; » and a closing guillemet stick to the word before, an opening
 * guillemet to the word after, so a line never starts with a lone « ? ».
 */
export function tokens(text: string): string[] {
  const out: string[] = [];
  let open = "";
  for (const t of text.trim().split(/\s+/).filter(Boolean)) {
    if (/^[?!:;»%]+$/.test(t) && out.length) out[out.length - 1] += `\u00A0${t}`;
    else if (t === "«") open = "«\u00A0";
    else {
      out.push(open + t);
      open = "";
    }
  }
  if (open) out.push(open.trim());
  return out;
}

/** The words of a line, the keyword's words in green (first match only). */
export function keywordWords(text: string, keyword: string): Word[] {
  const words = tokens(text);
  const key = keyword.trim().split(/\s+/).map(coreWord).filter(Boolean);
  const at = key.length ? words.findIndex((_, i) => key.every((k, j) => coreWord(words[i + j] ?? "") === k)) : -1;
  return words.map((t, i) => ({ text: t, green: at >= 0 && i >= at && i < at + key.length }));
}

const plain = (text: string): Word[] => tokens(text).map((t) => ({ text: t, green: false }));

/** The largest size (down to 45 % of the start) at which the words fit the box. */
function fit(ctx: Ctx, words: Word[], start: number, maxWidth: number, maxHeight: number, weight: number, family: string, lineHeight: number) {
  let size = start;
  for (;;) {
    font(ctx, weight, size, family);
    const lines = wrapWords(words, maxWidth, (s) => ctx.measureText(s).width, size * 0.26);
    if (lines.length * size * lineHeight <= maxHeight || size <= start * 0.45) return { size, lines };
    size *= 0.92;
  }
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

// --- Text ------------------------------------------------------------------

type TextOpts = { weight: number; family: string; align: "left" | "center"; width: number; delay?: number; step?: number; entrance: Entrance; accent: Accent; color?: string };

/**
 * Words appearing by the scene's entrance: rising, sliding, popping,
 * revealed line by line behind a mask, typed with a cursor, falling letter
 * by letter, or stretching into place. The keyword is then marked: in green,
 * by a green band sweeping behind it, or by a green underline drawing itself.
 * Returns the time (local seconds) at which the text is complete.
 */
function drawText(ctx: Ctx, lines: Word[][], size: number, x: number, top: number, lh: number, local: number, o: TextOpts): number {
  font(ctx, o.weight, size, o.family);
  const gap = size * 0.26;
  const base = ctx.globalAlpha;
  const delay = o.delay ?? 0.05;
  const step = o.step ?? 0.07;
  const total = lines.reduce((n, l) => n + l.length, 0);
  const chars = lines.reduce((n, l) => n + l.reduce((m, wd) => m + wd.text.length + 1, 0), 0);
  const cps = Math.max(28, chars / 1.3);
  const done = o.entrance === "type" ? delay + chars / cps : o.entrance === "mask" ? delay + lines.length * 0.12 + 0.55 : o.entrance === "cascade" ? delay + chars * 0.016 + 0.35 : delay + total * step + 0.5;
  const ap = o.accent === "color" ? 1 : stagger(local, done + 0.05, 0.45);
  ctx.textBaseline = "alphabetic";
  let n = 0;
  let c = 0;
  let cursor: { x: number; y: number } | null = null;
  lines.forEach((line, li) => {
    const widths = line.map((wd) => ctx.measureText(wd.text).width);
    const lineWidth = widths.reduce((a, b, i) => a + b + (i ? gap : 0), 0);
    let cx = o.align === "center" ? x + (o.width - lineWidth) / 2 : x;
    const baseline = top + size * lh * li + size * 0.9;
    const pl = stagger(local, delay + li * 0.12, 0.55);
    if (o.entrance === "mask") {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x - size, baseline - size * 1.02, o.width + 2 * size, size * lh + size * 0.15);
      ctx.clip();
    }
    line.forEach((word, wi) => {
      const ww = widths[wi]!;
      const colour = word.green && o.accent === "color" ? C.green : (o.color ?? C.paper);
      const p = stagger(local, delay + n * step, 0.5);
      ctx.fillStyle = colour;
      switch (o.entrance) {
        case "mask":
          ctx.globalAlpha = base;
          ctx.fillText(word.text, cx, baseline + (1 - pl) * size * lh);
          break;
        case "slide":
          ctx.globalAlpha = base * p;
          ctx.fillText(word.text, cx - (1 - p) * size * 0.9, baseline);
          break;
        case "scale":
          ctx.save();
          ctx.globalAlpha = base * p;
          ctx.translate(cx + ww / 2, baseline - size * 0.35);
          ctx.scale(0.45 + 0.55 * p, 0.45 + 0.55 * p);
          ctx.fillText(word.text, -ww / 2, size * 0.35);
          ctx.restore();
          break;
        case "stretch":
          // Wide and faint, tightening into place around its own centre.
          ctx.save();
          ctx.globalAlpha = base * p * p;
          ctx.translate(cx + ww / 2, baseline);
          ctx.scale(1 + (1 - p) * 0.3, 1 - (1 - p) * 0.15);
          ctx.fillText(word.text, -ww / 2, 0);
          ctx.restore();
          break;
        case "type": {
          const shown = Math.max(0, Math.min(word.text.length, Math.floor((local - delay) * cps) - c));
          if (shown > 0) {
            ctx.globalAlpha = base;
            const part = word.text.slice(0, shown);
            ctx.fillText(part, cx, baseline);
            cursor = { x: cx + ctx.measureText(part).width + size * 0.06, y: baseline };
          }
          break;
        }
        case "cascade": {
          let lx = cx;
          for (let i = 0; i < word.text.length; i++) {
            const ch = word.text[i]!;
            const pc = stagger(local, delay + (c + i) * 0.016, 0.35);
            ctx.globalAlpha = base * pc;
            ctx.fillText(ch, lx, baseline - (1 - pc) * size * 0.55);
            lx += ctx.measureText(ch).width;
          }
          break;
        }
        default:
          ctx.globalAlpha = base * p;
          ctx.fillText(word.text, cx, baseline + (1 - p) * size * 0.45);
      }
      // The keyword's mark, once the text is in.
      if (word.green && o.accent !== "color" && ap > 0) {
        const span = ww + (line[wi + 1]?.green ? gap : 0);
        ctx.globalAlpha = base;
        if (o.accent === "sweep") {
          ctx.save();
          ctx.fillStyle = C.green;
          ctx.fillRect(cx - size * 0.08, baseline - size * 0.82, (span + size * 0.16) * ap, size * 1.0);
          ctx.beginPath();
          ctx.rect(cx - size * 0.08, baseline - size * 0.82, (span + size * 0.16) * ap, size * 1.0);
          ctx.clip();
          ctx.fillStyle = C.night;
          ctx.fillText(word.text, cx, baseline);
          ctx.restore();
        } else {
          ctx.fillStyle = C.green;
          ctx.fillRect(cx, baseline + size * 0.12, span * ap, Math.max(3, size * 0.075));
        }
      }
      cx += ww + gap;
      n++;
      c += word.text.length + 1;
    });
    if (o.entrance === "mask") ctx.restore();
  });
  if (o.entrance === "type" && cursor && (local < done + 0.8 || Math.floor(local * 2.2) % 2 === 0) && local < done + 1.6) {
    const { x: kx, y: ky } = cursor as { x: number; y: number };
    ctx.globalAlpha = base;
    ctx.fillStyle = C.green;
    ctx.fillRect(kx, ky - size * 0.8, Math.max(3, size * 0.08), size * 0.9);
  }
  ctx.globalAlpha = base;
  return done;
}

/** Where a block of a given height sits in the box, by the scene's vertical position. */
const place = (box: Box, height: number, valign: SceneStyle["valign"]) =>
  box.y + Math.max(0, (box.h - height) * (valign === "top" ? 0.1 : valign === "bottom" ? 0.88 : 0.5));

/** The small graphic framing a headline: a bar that grows, corner brackets, three dots, or nothing. */
function drawDecor(ctx: Ctx, f: Frame, left: number, top: number, width: number, height: number) {
  const { u, local, st } = f;
  const p = easeOut(local / 0.6);
  ctx.save();
  ctx.fillStyle = C.green;
  ctx.strokeStyle = C.green;
  ctx.lineWidth = 8 * u;
  if (st.decor === "bar") {
    const bx = st.align === "center" ? left + width / 2 - 70 * u * p : left;
    ctx.fillRect(bx, top - 56 * u, 140 * u * p, 10 * u);
  } else if (st.decor === "bracket") {
    const s = 46 * u * p;
    const m = 26 * u;
    ctx.beginPath();
    ctx.moveTo(left - m, top - m + s);
    ctx.lineTo(left - m, top - m);
    ctx.lineTo(left - m + s, top - m);
    ctx.moveTo(left + width + m, top + height + m - s);
    ctx.lineTo(left + width + m, top + height + m);
    ctx.lineTo(left + width + m - s, top + height + m);
    ctx.stroke();
  } else if (st.decor === "dots") {
    for (let i = 0; i < 3; i++) {
      const q = stagger(local, i * 0.12, 0.4);
      ctx.globalAlpha = q;
      ctx.beginPath();
      const dx = st.align === "center" ? left + width / 2 + (i - 1) * 34 * u : left + 12 * u + i * 34 * u;
      ctx.arc(dx, top - 50 * u, 10 * u * q, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

// --- Backgrounds -----------------------------------------------------------

const dotCache = new Map<number, Array<{ x: number; y: number; r: number; s: number; ph: number }>>();
function dotsFor(seed: number) {
  let dots = dotCache.get(seed);
  if (!dots) {
    const r = rng(seed ^ 0x5bd1e995);
    dots = Array.from({ length: 46 }, () => ({ x: r(), y: r(), r: 1.5 + r() * 4, s: 0.2 + r() * 0.8, ph: r() * Math.PI * 2 }));
    if (dotCache.size > 50) dotCache.clear();
    dotCache.set(seed, dots);
  }
  return dots;
}

/** The night-blue ground, with one of seven slow movements in green. */
function drawBackground(ctx: Ctx, w: number, h: number, t: number, progress: number, vs: VideoStyle) {
  const cx = w / 2 + Math.cos(vs.angle) * w * 0.6;
  const cy = h / 2 + Math.sin(vs.angle) * h * 0.6;
  const bg = ctx.createLinearGradient(cx, cy, w - cx, h - cy);
  bg.addColorStop(0, C.night2);
  bg.addColorStop(0.55, C.night);
  bg.addColorStop(1, C.night);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  const T = t * vs.tempo;
  const glow = (gx: number, gy: number, radius: number, alpha: number) => {
    const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, radius);
    g.addColorStop(0, `${GREEN_SOFT}${alpha})`);
    g.addColorStop(1, `${GREEN_SOFT}0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  };
  ctx.save();
  switch (vs.background) {
    case "glow":
      glow(w * (0.85 - 0.5 * progress), h * (0.18 + 0.12 * Math.sin(progress * Math.PI)), w * 0.75, 0.16);
      break;
    case "orbs":
      glow(w * (0.2 + 0.25 * Math.sin(T * 0.35)), h * (0.25 + 0.1 * Math.cos(T * 0.3)), w * 0.55, 0.13);
      glow(w * (0.8 - 0.25 * Math.sin(T * 0.28)), h * (0.75 - 0.12 * Math.cos(T * 0.33)), w * 0.6, 0.1);
      break;
    case "grid": {
      const cell = w / 9;
      const off = (T * 18) % cell;
      ctx.strokeStyle = `${GREEN_SOFT}0.1)`;
      ctx.lineWidth = Math.max(1, w / 1080);
      ctx.beginPath();
      for (let gx = -cell + off; gx < w + cell; gx += cell) { ctx.moveTo(gx, 0); ctx.lineTo(gx, h); }
      for (let gy = -cell + off; gy < h + cell; gy += cell) { ctx.moveTo(0, gy); ctx.lineTo(w, gy); }
      ctx.stroke();
      glow(w * 0.2, h * 0.15, w * 0.6, 0.1);
      break;
    }
    case "rays": {
      ctx.translate(w / 2, h / 2);
      ctx.rotate(vs.angle);
      const span = Math.hypot(w, h);
      const off = (T * 40) % (span / 14);
      ctx.strokeStyle = `${GREEN_SOFT}0.085)`;
      ctx.lineWidth = w / 260;
      ctx.beginPath();
      for (let i = -span; i < span; i += span / 14) { ctx.moveTo(i + off, -span); ctx.lineTo(i + off, span); }
      ctx.stroke();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      glow(w * 0.75, h * 0.8, w * 0.7, 0.12);
      break;
    }
    case "rings": {
      const rx = w * (0.95 - 0.1 * Math.sin(T * 0.2));
      const ry = h * 0.12;
      ctx.lineWidth = w / 300;
      for (let i = 1; i <= 5; i++) {
        ctx.strokeStyle = `${GREEN_SOFT}${0.12 - i * 0.018})`;
        ctx.setLineDash([w / 40, w / 60]);
        ctx.lineDashOffset = -T * 20 * i;
        ctx.beginPath();
        ctx.arc(rx, ry, (w * 0.18) * i, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      glow(rx, ry, w * 0.5, 0.12);
      break;
    }
    case "dots": {
      for (const d of dotsFor(vs.seed)) {
        const y = ((d.y - T * 0.012 * d.s) % 1 + 1) % 1;
        ctx.globalAlpha = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(T * 1.3 + d.ph));
        ctx.fillStyle = C.green;
        ctx.beginPath();
        ctx.arc(d.x * w, y * h, d.r * (w / 1080) * 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      glow(w * 0.5, h * 1.05, w * 0.8, 0.12);
      break;
    }
    case "split": {
      const sx = w * (0.62 + 0.06 * Math.sin(T * 0.25));
      ctx.fillStyle = `${NIGHT2_SOFT}0.55)`;
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(w, 0);
      ctx.lineTo(w, h);
      ctx.lineTo(sx - w * 0.35, h);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = `${GREEN_SOFT}0.35)`;
      ctx.lineWidth = w / 360;
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx - w * 0.35, h);
      ctx.stroke();
      break;
    }
  }
  ctx.restore();
}

/** The signature line: one dot per day, filled as the video moves on; brand name and address. */
function drawFooter(ctx: Ctx, kit: MotionKit, w: number, h: number, u: number, progress: number) {
  const pad = 80 * u;
  const dot = 12 * u;
  const y = h - pad - 78 * u;
  const span = w - 2 * pad;
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = C.green;
  ctx.fillRect(pad, y - 1 * u, span, 2 * u);
  ctx.globalAlpha = 1;
  ctx.fillRect(pad, y - 1 * u, span * progress, 2 * u);
  for (let i = 0; i < kit.dots; i++) {
    const cx = pad + dot / 2 + ((span - dot) * i) / Math.max(kit.dots - 1, 1);
    const lit = progress >= i / Math.max(kit.dots - 1, 1) - 1e-6;
    ctx.beginPath();
    ctx.arc(cx, y, dot / 2, 0, Math.PI * 2);
    ctx.fillStyle = lit ? C.green : C.night;
    ctx.fill();
    if (!lit) {
      ctx.lineWidth = 2 * u;
      ctx.strokeStyle = `${GREEN_SOFT}0.55)`;
      ctx.stroke();
    }
  }
  ctx.textBaseline = "alphabetic";
  font(ctx, 600, 36 * u, TEXT_FONT);
  ctx.fillStyle = C.paper;
  ctx.fillText(kit.signature, pad, h - pad);
  font(ctx, 600, 26 * u, TEXT_FONT);
  ctx.globalAlpha = 0.7;
  const dw = ctx.measureText(kit.domain).width;
  ctx.fillText(kit.domain, w - pad - dw, h - pad);
  ctx.globalAlpha = 1;
}

// --- Scenes ----------------------------------------------------------------

function sceneHeadline(ctx: Ctx, scene: Extract<Scene, { type: "hook" | "statement" }>, f: Frame) {
  const { box, u, local, w, k, st } = f;
  const hook = scene.type === "hook";
  const words = keywordWords(scene.text, scene.keyword);
  const len = scene.text.length;
  const start = hook ? (len <= 24 ? 0.125 : len <= 45 ? 0.098 : 0.08) * w * k : (len <= 60 ? 0.07 : 0.06) * w * k;
  const lh = hook ? 1.06 : 1.16;
  const quote = !hook && st.variant === 1;
  const panel = !hook && st.variant === 2;
  const inset = (scene.type === "statement" && st.variant === 0) || quote ? 40 * u : panel ? 56 * u : 0;
  const { size, lines } = fit(ctx, words, start, box.w - inset * (panel ? 2 : 1), box.h * 0.75, 800, DISPLAY_FONT, lh);
  const height = lines.length * size * lh;
  const top = place(box, height + (panel ? 112 * u : 0), st.valign) + (panel ? 56 * u : 0);
  const left = box.x + (panel ? inset : 0);
  if (hook && st.variant === 1 && scene.keyword.trim()) {
    // The keyword, huge and faint, drifting behind the line.
    const key = scene.keyword.trim();
    ctx.save();
    font(ctx, 800, w * 0.34, DISPLAY_FONT);
    ctx.globalAlpha = 0.07 * easeOut(local / 0.8);
    ctx.strokeStyle = C.green;
    ctx.lineWidth = 3 * u;
    ctx.strokeText(key.toUpperCase(), box.x - local * 18 * u, top + height / 2 + w * 0.12);
    ctx.restore();
  }
  if (hook && st.variant === 2) {
    // A frame that draws itself around the line.
    const m = 34 * u;
    const per = 2 * (box.w + 2 * m) + 2 * (height + 2 * m);
    ctx.save();
    ctx.strokeStyle = C.green;
    ctx.lineWidth = 4 * u;
    ctx.setLineDash([per * easeInOut(local / 1.1), per]);
    ctx.strokeRect(box.x - m, top - m, box.w + 2 * m, height + 2 * m);
    ctx.restore();
  } else if (panel) {
    const p = easeOut(local / 0.5);
    ctx.save();
    ctx.globalAlpha *= p;
    roundRect(ctx, box.x, top - 56 * u, box.w * (0.9 + 0.1 * p), height + 112 * u, 32 * u);
    ctx.fillStyle = `${NIGHT2_SOFT}0.85)`;
    ctx.fill();
    ctx.restore();
  } else if (quote) {
    ctx.save();
    font(ctx, 800, size * 2.2, DISPLAY_FONT);
    ctx.globalAlpha *= easeOut(local / 0.5);
    ctx.fillStyle = C.green;
    ctx.fillText("«", box.x - 10 * u, top + size * 1.1);
    ctx.restore();
  } else if (!hook) {
    ctx.fillStyle = C.green;
    ctx.fillRect(box.x, top, 10 * u, height * easeOut(local / 0.6));
  } else {
    drawDecor(ctx, f, box.x, top, box.w, height);
  }
  drawText(ctx, lines, size, left + (panel ? 0 : inset), top, lh, local, { weight: 800, family: DISPLAY_FONT, align: panel || quote || !hook ? "left" : st.align, width: box.w - inset * (panel ? 2 : 1), entrance: st.entrance, accent: st.accent });
}

function sceneFigure(ctx: Ctx, scene: Extract<Scene, { type: "figure" }>, f: Frame) {
  const { box, u, local, w, k, st } = f;
  const ring = st.variant === 1;
  const center = ring || st.align === "center";
  const shown = countUp(scene.value, clamp01(local / 1.1));
  let size = (ring ? 0.17 : 0.3) * w;
  font(ctx, 800, size, DISPLAY_FONT);
  const full = ctx.measureText(scene.value).width;
  const room = ring ? box.w * 0.5 : box.w;
  if (full > room) size *= room / full;
  const label = fit(ctx, plain(scene.label), 0.058 * w * k, box.w, box.h * 0.3, 600, TEXT_FONT, 1.2);
  const disc = ring ? Math.min(box.w * 0.72, box.h * 0.5) : 0;
  const height = (ring ? disc : size) + 40 * u + label.lines.length * label.size * 1.2;
  const top = place(box, height, st.valign);
  const p = stagger(local, 0, 0.5);
  ctx.save();
  if (ring) {
    const rx = box.x + box.w / 2;
    const ry = top + disc / 2;
    const r = disc / 2 - 12 * u;
    ctx.lineWidth = 16 * u;
    ctx.strokeStyle = `${GREEN_SOFT}0.18)`;
    ctx.beginPath();
    ctx.arc(rx, ry, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = C.green;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(rx, ry, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * easeInOut(local / 1.2));
    ctx.stroke();
    font(ctx, 800, size, DISPLAY_FONT);
    ctx.globalAlpha *= p;
    ctx.fillStyle = C.paper;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(shown, rx, ry + (1 - p) * 30 * u);
  } else {
    font(ctx, 800, size, DISPLAY_FONT);
    ctx.globalAlpha *= p;
    ctx.fillStyle = C.green;
    ctx.textAlign = center ? "center" : "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillText(shown, center ? box.x + box.w / 2 : box.x, top + size * 0.86 + (1 - p) * 40 * u);
  }
  ctx.restore();
  drawText(ctx, label.lines, label.size, box.x, top + (ring ? disc : size) + 40 * u, 1.2, local, { weight: 600, family: TEXT_FONT, align: center ? "center" : "left", width: box.w, delay: 0.5, step: 0.04, entrance: st.entrance === "type" ? "rise" : st.entrance, accent: "color" });
}

function sceneList(ctx: Ctx, scene: Extract<Scene, { type: "list" }>, f: Frame) {
  const { box, u, local, w, k, st } = f;
  const A = ctx.globalAlpha;
  const title = fit(ctx, plain(scene.title), 0.075 * w * k, box.w, box.h * 0.28, 800, DISPLAY_FONT, 1.08);
  const itemSize = 0.05 * w * k;
  const cards = st.variant === 2;
  font(ctx, 600, itemSize, TEXT_FONT);
  const indent = cards ? 60 * u : 92 * u;
  const itemLines = scene.items.map((item) => wrapWords(plain(item), box.w - indent - (cards ? 40 * u : 0), (s) => ctx.measureText(s).width, itemSize * 0.26));
  const rowGap = cards ? 30 * u : 44 * u;
  const itemsHeight = itemLines.reduce((sum, l) => sum + l.length * itemSize * 1.2 + rowGap + (cards ? 44 * u : 0), 0);
  const titleH = title.lines.length * title.size * 1.08;
  const height = titleH + 60 * u + itemsHeight;
  let top = place(box, height, st.valign);
  drawText(ctx, title.lines, title.size, box.x, top, 1.08, local, { weight: 800, family: DISPLAY_FONT, align: st.align, width: box.w, entrance: st.entrance, accent: "color" });
  top += titleH + 60 * u;
  itemLines.forEach((lines, i) => {
    const p = stagger(local, 0.45 + i * 0.32, 0.45);
    const blockH = lines.length * itemSize * 1.2 + (cards ? 44 * u : 0);
    ctx.save();
    ctx.globalAlpha = A * p;
    if (cards) {
      const from = i % 2 === 0 ? -1 : 1;
      ctx.translate(from * (1 - p) * box.w * 0.25, 0);
      roundRect(ctx, box.x, top, box.w, blockH, 22 * u);
      ctx.fillStyle = `${NIGHT2_SOFT}0.9)`;
      ctx.fill();
      ctx.fillStyle = C.green;
      ctx.fillRect(box.x, top + 18 * u, 8 * u, blockH - 36 * u);
    } else if (st.variant === 1) {
      font(ctx, 800, itemSize * 1.25, DISPLAY_FONT);
      ctx.fillStyle = C.green;
      ctx.fillText(String(i + 1).padStart(2, "0"), box.x, top + itemSize * 1.0 + (1 - p) * 24 * u);
    } else {
      const shift = (1 - p) * -30 * u;
      ctx.beginPath();
      ctx.arc(box.x + 24 * u + shift, top + itemSize * 0.55, 22 * u, 0, Math.PI * 2);
      ctx.fillStyle = C.green;
      ctx.fill();
      ctx.strokeStyle = C.night;
      ctx.lineWidth = 6 * u;
      const ck = stagger(local, 0.6 + i * 0.32, 0.3);
      ctx.beginPath();
      ctx.moveTo(box.x + 13 * u + shift, top + itemSize * 0.56);
      ctx.lineTo(box.x + 21 * u + shift, top + itemSize * 0.56 + 9 * u * ck);
      if (ck > 0.5) ctx.lineTo(box.x + 21 * u + 15 * u * (ck - 0.5) * 2 + shift, top + itemSize * 0.56 + 9 * u - 18 * u * (ck - 0.5) * 2);
      ctx.stroke();
    }
    font(ctx, 600, itemSize, TEXT_FONT);
    ctx.fillStyle = C.paper;
    const tx = box.x + (cards ? 40 * u : indent) + (cards ? 0 : (1 - p) * 20 * u);
    const ty = top + (cards ? 22 * u : 0);
    lines.forEach((line, li) => ctx.fillText(line.map((wd) => wd.text).join(" "), tx, ty + itemSize * 0.92 + li * itemSize * 1.2));
    ctx.restore();
    top += blockH + rowGap;
  });
}

function sceneProduct(ctx: Ctx, scene: Extract<Scene, { type: "product" }>, f: Frame) {
  const { box, u, local, w, k, st } = f;
  const A = ctx.globalAlpha;
  const { x, w: bw, h: bh } = box;
  const title = fit(ctx, plain(scene.title), 0.068 * w * k, bw, bh * 0.2, 800, DISPLAY_FONT, 1.08);
  const titleH = title.lines.length * title.size * 1.08;
  const caption = fit(ctx, plain(scene.caption), 0.042 * w * k, bw, bh * 0.16, 600, TEXT_FONT, 1.25);
  const captionH = caption.lines.length * caption.size * 1.25;
  const want = (r: number) => 120 * u + r * 1.37 + scene.rows.length * r * 2.1 + 30 * u + r * 2 + 48 * u;
  const room = bh - titleH - captionH - 180 * u;
  const s = Math.min(k, room / want(0.038 * w));
  const rowSize = 0.038 * w * s;
  const cardH = want(rowSize);
  let top = place(box, titleH + 50 * u + cardH + 50 * u + captionH, st.valign);
  drawText(ctx, title.lines, title.size, x, top, 1.08, local, { weight: 800, family: DISPLAY_FONT, align: "left", width: bw, entrance: st.entrance, accent: "color" });
  top += titleH + 50 * u;
  const p = stagger(local, 0.3, 0.7);
  ctx.save();
  ctx.globalAlpha = A * p;
  ctx.translate(x + bw / 2, top + cardH / 2);
  if (st.variant === 1) {
    ctx.translate((1 - p) * bw * 0.6, 0);
    ctx.rotate((1 - p) * 0.12);
  } else if (st.variant === 2) {
    ctx.scale(Math.max(0.02, p), 1);
  } else {
    ctx.translate(0, (1 - p) * 120 * u);
    ctx.scale(0.9 + 0.1 * p, 0.9 + 0.1 * p);
  }
  ctx.translate(-(x + bw / 2), -(top + cardH / 2));
  ctx.shadowColor = "rgba(0,0,0,0.35)";
  ctx.shadowBlur = 40 * u;
  ctx.shadowOffsetY = 18 * u;
  roundRect(ctx, x, top, bw, cardH, 36 * u);
  ctx.fillStyle = C.paper;
  ctx.fill();
  ctx.shadowColor = "transparent";
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(x + 44 * u + i * 30 * u, top + 42 * u, 8 * u, 0, Math.PI * 2);
    ctx.fillStyle = i === 0 ? C.green : `${NIGHT2_SOFT}0.25)`;
    ctx.fill();
  }
  const inner = x + 48 * u;
  const headSize = rowSize * 1.37;
  font(ctx, 800, headSize, DISPLAY_FONT);
  ctx.fillStyle = C.night;
  ctx.fillText(scene.heading, inner, top + 80 * u + headSize);
  let ry = top + 120 * u + headSize;
  scene.rows.forEach((row, i) => {
    const rp = stagger(local, 0.75 + i * 0.25, 0.4);
    ctx.globalAlpha = A * p * rp;
    roundRect(ctx, inner - 12 * u + (1 - rp) * 30 * u, ry, bw - 72 * u, rowSize * 1.75, 16 * u);
    ctx.fillStyle = `${NIGHT2_SOFT}0.06)`;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(inner + 12 * u, ry + rowSize * 0.875, 9 * u * Math.max(s, 0.5), 0, Math.PI * 2);
    ctx.fillStyle = C.green;
    ctx.fill();
    font(ctx, 600, rowSize, TEXT_FONT);
    ctx.fillStyle = C.night2;
    ctx.fillText(row, inner + 40 * u, ry + rowSize * 1.22);
    ry += rowSize * 2.1;
  });
  ctx.globalAlpha = A * p * stagger(local, 0.85 + scene.rows.length * 0.25, 0.4);
  const bSize = rowSize * 1.05;
  font(ctx, 800, bSize, TEXT_FONT);
  const bwidth = ctx.measureText(scene.button).width + 80 * u;
  const by = ry + 30 * u;
  roundRect(ctx, inner - 12 * u, by, bwidth, bSize * 1.9, bSize * 0.95);
  ctx.fillStyle = C.green;
  ctx.fill();
  ctx.fillStyle = C.paper;
  ctx.fillText(scene.button, inner - 12 * u + 40 * u, by + bSize * 1.3);
  ctx.restore();
  top += cardH + 50 * u;
  ctx.save();
  ctx.globalAlpha = A * 0.85;
  drawText(ctx, caption.lines, caption.size, x, top, 1.25, local, { weight: 600, family: TEXT_FONT, align: "left", width: bw, delay: 1.0, step: 0.03, entrance: "rise", accent: "color" });
  ctx.restore();
}

/** A path of steps: a line that draws itself from node to node, each label arriving with its node. */
function sceneSteps(ctx: Ctx, scene: Extract<Scene, { type: "steps" }>, f: Frame) {
  const { box, u, local, w, k, st } = f;
  const A = ctx.globalAlpha;
  const title = fit(ctx, plain(scene.title), 0.07 * w * k, box.w, box.h * 0.24, 800, DISPLAY_FONT, 1.08);
  const titleH = title.lines.length * title.size * 1.08;
  const n = scene.items.length;
  const labelSize = 0.046 * w * k;
  const rowH = Math.min(150 * u * k, (box.h - titleH - 80 * u) / n);
  const height = titleH + 70 * u + rowH * n;
  const top = place(box, height, st.valign);
  drawText(ctx, title.lines, title.size, box.x, top, 1.08, local, { weight: 800, family: DISPLAY_FONT, align: st.align, width: box.w, entrance: st.entrance, accent: "color" });
  const y0 = top + titleH + 70 * u;
  if (st.variant === 2) {
    // A staircase of cards, each one a step further right, sliding in one after the other.
    const shift = Math.min(36 * u, (box.w * 0.3) / Math.max(n - 1, 1));
    const cardW = box.w - shift * (n - 1);
    scene.items.forEach((item, i) => {
      const p = stagger(local, 0.45 + i * 0.4, 0.45);
      if (p <= 0) return;
      const cx = box.x + shift * i;
      const cy = y0 + rowH * i;
      ctx.save();
      ctx.globalAlpha = A * p;
      ctx.translate((1 - p) * -box.w * 0.2, 0);
      roundRect(ctx, cx, cy, cardW, rowH - 16 * u, 22 * u);
      ctx.fillStyle = i === n - 1 ? C.green : `${NIGHT2_SOFT}0.92)`;
      ctx.fill();
      font(ctx, 800, (rowH - 16 * u) * 0.5, DISPLAY_FONT);
      ctx.fillStyle = i === n - 1 ? C.night : C.green;
      ctx.textBaseline = "middle";
      ctx.fillText(String(i + 1).padStart(2, "0"), cx + 28 * u, cy + (rowH - 16 * u) / 2);
      font(ctx, 700, labelSize, TEXT_FONT);
      ctx.fillStyle = i === n - 1 ? C.night : C.paper;
      const lx = cx + 28 * u + (rowH - 16 * u) * 0.75;
      const lines = wrapWords(plain(item), cx + cardW - lx - 24 * u, (q) => ctx.measureText(q).width, labelSize * 0.26);
      lines.forEach((line, li) => ctx.fillText(line.map((wd) => wd.text).join(" "), lx, cy + (rowH - 16 * u) / 2 + (li - (lines.length - 1) / 2) * labelSize * 1.12));
      ctx.restore();
    });
    return;
  }
  const zig = st.variant === 1;
  const nodeX = (i: number) => box.x + 34 * u + (zig ? (box.w * 0.42 * i) / Math.max(n - 1, 1) : 0);
  const nodeY = (i: number) => y0 + rowH * i + rowH * 0.35;
  const draw = clamp01((local - 0.4) / (0.45 * n));
  // The connecting line, drawn up to the current node.
  ctx.save();
  ctx.strokeStyle = C.green;
  ctx.lineWidth = 6 * u;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(nodeX(0), nodeY(0));
  const reach = draw * (n - 1);
  for (let i = 1; i < n; i++) {
    const seg = clamp01(reach - (i - 1));
    if (seg <= 0) break;
    ctx.lineTo(lerp(nodeX(i - 1), nodeX(i), seg), lerp(nodeY(i - 1), nodeY(i), seg));
  }
  ctx.stroke();
  ctx.restore();
  scene.items.forEach((item, i) => {
    const arrive = clamp01((reach - (i - 1)) * 1.4);
    const p = i === 0 ? stagger(local, 0.35, 0.4) : easeOut(arrive);
    ctx.save();
    ctx.globalAlpha = A * p;
    ctx.beginPath();
    ctx.arc(nodeX(i), nodeY(i), 30 * u * (0.6 + 0.4 * p), 0, Math.PI * 2);
    ctx.fillStyle = C.night;
    ctx.fill();
    ctx.lineWidth = 6 * u;
    ctx.strokeStyle = C.green;
    ctx.stroke();
    font(ctx, 800, 30 * u, DISPLAY_FONT);
    ctx.fillStyle = C.green;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(i + 1), nodeX(i), nodeY(i) + 1 * u);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    font(ctx, 600, labelSize, TEXT_FONT);
    ctx.fillStyle = C.paper;
    const lx = nodeX(i) + 60 * u + (1 - p) * 24 * u;
    const lines = wrapWords(plain(item), box.x + box.w - lx, (s) => ctx.measureText(s).width, labelSize * 0.26);
    lines.forEach((line, li) => ctx.fillText(line.map((wd) => wd.text).join(" "), lx, nodeY(i) + labelSize * 0.36 + (li - (lines.length - 1) / 2) * labelSize * 1.15));
    ctx.restore();
  });
}

/** Messages or notifications arriving, as on a phone. */
function sceneMessages(ctx: Ctx, scene: Extract<Scene, { type: "messages" }>, f: Frame) {
  const { box, u, local, w, k, st } = f;
  const A = ctx.globalAlpha;
  const size = 0.04 * w * k;
  const toasts = st.variant === 1;
  const frameW = toasts ? box.w : Math.min(box.w, 760 * u);
  const fx = toasts ? box.x : st.align === "center" ? box.x + (box.w - frameW) / 2 : box.x;
  const inner = frameW - (toasts ? 120 * u : 120 * u);
  font(ctx, 600, size, TEXT_FONT);
  const bubbles = scene.items.map((m) => wrapWords(plain(m), inner, (s) => ctx.measureText(s).width, size * 0.26));
  const bubbleH = (l: Word[][]) => l.length * size * 1.25 + (toasts ? 96 * u : 48 * u);
  const contentH = bubbles.reduce((a, l) => a + bubbleH(l) + 24 * u, 0);
  const headH = 110 * u;
  const height = headH + contentH + 40 * u;
  const top = place(box, Math.min(height, box.h), st.valign);
  const appear = (i: number) => 0.5 + i * 0.7;
  // Too tall for a square or landscape frame: the whole block shrinks to fit.
  const shrink = Math.min(1, box.h / height);
  ctx.save();
  if (shrink < 1) {
    ctx.translate(fx + frameW / 2, top);
    ctx.scale(shrink, shrink);
    ctx.translate(-(fx + frameW / 2), -top);
  }
  if (!toasts) {
    // The phone: a dark panel with its header.
    const p = easeOut(local / 0.5);
    ctx.save();
    ctx.globalAlpha = A * p;
    ctx.translate(0, (1 - p) * 60 * u);
    roundRect(ctx, fx, top, frameW, height, 48 * u);
    ctx.fillStyle = `${NIGHT2_SOFT}0.92)`;
    ctx.fill();
    ctx.strokeStyle = `${GREEN_SOFT}0.35)`;
    ctx.lineWidth = 3 * u;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(fx + 64 * u, top + 56 * u, 24 * u, 0, Math.PI * 2);
    ctx.fillStyle = C.green;
    ctx.fill();
    font(ctx, 800, 34 * u, TEXT_FONT);
    ctx.fillStyle = C.paper;
    ctx.fillText(scene.title, fx + 104 * u, top + 68 * u);
    ctx.restore();
  } else {
    ctx.save();
    ctx.globalAlpha = A * stagger(local, 0, 0.4);
    font(ctx, 800, 30 * u, TEXT_FONT);
    ctx.fillStyle = C.green;
    ctx.fillText(scene.title.toUpperCase(), fx, top + 50 * u);
    ctx.restore();
  }
  let y = top + headH;
  bubbles.forEach((lines, i) => {
    const at = appear(i);
    const p = stagger(local, at, 0.45);
    const bh = bubbleH(lines);
    // Typing dots just before a message lands.
    if (!toasts && local > at - 0.45 && local < at + 0.05) {
      ctx.save();
      ctx.globalAlpha = A;
      roundRect(ctx, fx + 36 * u, y, 140 * u, 64 * u, 32 * u);
      ctx.fillStyle = PAPER_SOFT + "0.12)";
      ctx.fill();
      for (let d = 0; d < 3; d++) {
        ctx.beginPath();
        ctx.arc(fx + 76 * u + d * 30 * u, y + 32 * u - Math.max(0, Math.sin((local * 9) - d)) * 8 * u, 8 * u, 0, Math.PI * 2);
        ctx.fillStyle = C.paper;
        ctx.fill();
      }
      ctx.restore();
    }
    if (p > 0) {
      ctx.save();
      ctx.globalAlpha = A * p;
      if (toasts) {
        ctx.translate(0, -(1 - p) * 80 * u);
        roundRect(ctx, fx, y, frameW, bh, 28 * u);
        ctx.fillStyle = C.paper;
        ctx.fill();
        roundRect(ctx, fx + 28 * u, y + 26 * u, 44 * u, 44 * u, 12 * u);
        ctx.fillStyle = C.green;
        ctx.fill();
        font(ctx, 600, 28 * u, TEXT_FONT);
        ctx.fillStyle = C.night2;
        ctx.fillText(scene.title, fx + 90 * u, y + 58 * u);
        const tw = ctx.measureText("maintenant").width;
        ctx.globalAlpha = A * p * 0.6;
        ctx.fillText("maintenant", fx + frameW - 28 * u - tw, y + 56 * u);
        ctx.globalAlpha = A * p;
        font(ctx, 600, size, TEXT_FONT);
        ctx.fillStyle = C.night;
        lines.forEach((line, li) => ctx.fillText(line.map((wd) => wd.text).join(" "), fx + 28 * u, y + 96 * u + size * 0.9 + li * size * 1.25));
      } else {
        const widest = Math.max(...lines.map((line) => ctx.measureText(line.map((wd) => wd.text).join(" ")).width));
        ctx.translate(fx + 36 * u, y + bh);
        ctx.scale(0.7 + 0.3 * p, 0.7 + 0.3 * p);
        roundRect(ctx, 0, -bh, widest + 48 * u, bh, 30 * u);
        ctx.fillStyle = i % 2 === 0 ? C.paper : C.green;
        ctx.fill();
        font(ctx, 600, size, TEXT_FONT);
        ctx.fillStyle = C.night;
        lines.forEach((line, li) => ctx.fillText(line.map((wd) => wd.text).join(" "), 24 * u, -bh + 24 * u + size * 0.92 + li * size * 1.25));
      }
      ctx.restore();
    }
    y += bh + 24 * u;
  });
  ctx.restore();
}

/** Before and after, revealed by a wipe, or by a card turning over. */
function sceneBeforeAfter(ctx: Ctx, scene: Extract<Scene, { type: "beforeafter" }>, f: Frame) {
  const { box, u, local, w, k, st, duration } = f;
  const A = ctx.globalAlpha;
  const title = fit(ctx, plain(scene.title), 0.068 * w * k, box.w, box.h * 0.22, 800, DISPLAY_FONT, 1.08);
  const titleH = title.lines.length * title.size * 1.08;
  const size = 0.04 * w * k;
  const colW = st.variant === 0 ? (box.w - 30 * u) / 2 : box.w;
  font(ctx, 600, size, TEXT_FONT);
  const wrapAll = (items: string[]) => items.map((t) => wrapWords(plain(t), colW - 90 * u, (s) => ctx.measureText(s).width, size * 0.26));
  const before = wrapAll(scene.items);
  const after = wrapAll(scene.rows);
  const listH = (ls: Word[][][]) => ls.reduce((a, l) => a + l.length * size * 1.25 + 34 * u, 0);
  const cardH = 120 * u + Math.max(listH(before), listH(after)) + 30 * u;
  const top = place(box, titleH + 60 * u + cardH, st.valign);
  drawText(ctx, title.lines, title.size, box.x, top, 1.08, local, { weight: 800, family: DISPLAY_FONT, align: st.align, width: box.w, entrance: st.entrance, accent: "color" });
  const cy = top + titleH + 60 * u;
  const card = (x: number, label: string, lines: Word[][][], good: boolean, alpha: number) => {
    ctx.save();
    ctx.globalAlpha = A * alpha;
    roundRect(ctx, x, cy, colW, cardH, 30 * u);
    ctx.fillStyle = good ? `${GREEN_SOFT}0.16)` : `${NIGHT2_SOFT}0.9)`;
    ctx.fill();
    ctx.strokeStyle = good ? C.green : `${PAPER_SOFT}0.18)`;
    ctx.lineWidth = 3 * u;
    ctx.stroke();
    font(ctx, 800, 30 * u, TEXT_FONT);
    ctx.fillStyle = good ? C.green : `${PAPER_SOFT}0.6)`;
    ctx.fillText(label.toUpperCase(), x + 36 * u, cy + 66 * u);
    let ly = cy + 120 * u;
    font(ctx, 600, size, TEXT_FONT);
    lines.forEach((l) => {
      ctx.fillStyle = good ? C.green : `${PAPER_SOFT}0.45)`;
      ctx.fillText(good ? "✓" : "–", x + 36 * u, ly + size * 0.9);
      ctx.fillStyle = good ? C.paper : `${PAPER_SOFT}0.7)`;
      l.forEach((line, li) => ctx.fillText(line.map((wd) => wd.text).join(" "), x + 80 * u, ly + size * 0.9 + li * size * 1.25));
      ly += l.length * size * 1.25 + 34 * u;
    });
    ctx.restore();
  };
  const turn = Math.min(duration * 0.5, 1.6);
  if (st.variant === 0) {
    card(box.x, "Avant", before, false, stagger(local, 0.25, 0.5));
    const wipe = easeInOut((local - turn) / 0.8);
    if (wipe > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(box.x + colW + 30 * u, cy - 10 * u, colW * wipe + 10 * u, cardH + 20 * u);
      ctx.clip();
      card(box.x + colW + 30 * u, "Après", after, true, 1);
      ctx.restore();
      ctx.fillStyle = C.green;
      ctx.fillRect(box.x + colW + 30 * u + colW * wipe - 4 * u, cy - 20 * u, 8 * u, cardH + 40 * u);
    }
  } else {
    // One card that turns over from « before » to « after ».
    const flip = clamp01((local - turn) / 0.7);
    const showAfter = flip >= 0.5;
    const sy = Math.abs(Math.cos(flip * Math.PI));
    ctx.save();
    ctx.translate(0, cy + cardH / 2);
    ctx.scale(1, Math.max(0.02, sy));
    ctx.translate(0, -(cy + cardH / 2));
    card(box.x, showAfter ? "Après" : "Avant", showAfter ? after : before, showAfter, stagger(local, 0.25, 0.5));
    ctx.restore();
  }
}

/**
 * The risk matrix (Ben, 05/12): likelihood across, impact up, the cells
 * shaded by level in the brand's green, the risks dropping into their cells,
 * the highest one pulsing, the decision underneath.
 */
function sceneRiskMatrix(ctx: Ctx, scene: Extract<Scene, { type: "riskmatrix" }>, f: Frame) {
  const { box, u, local, w, k, st } = f;
  const A = ctx.globalAlpha;
  const title = fit(ctx, plain(scene.title), 0.064 * w * k, box.w, box.h * 0.18, 800, DISPLAY_FONT, 1.08);
  const titleH = title.lines.length * title.size * 1.08;
  const caption = fit(ctx, plain(scene.caption), 0.04 * w * k, box.w, box.h * 0.14, 600, TEXT_FONT, 1.25);
  const captionH = caption.lines.length * caption.size * 1.25;
  // Square or landscape: the legend goes beside the grid, not under it.
  const side = box.w > box.h * 0.9;
  const legendSize = (side ? 0.03 : 0.036) * w * k;
  const legendH = scene.cells.length * legendSize * 1.5;
  const axis = 56 * u;
  const grid = side
    ? Math.min(box.w * 0.5, box.h - titleH - captionH - axis - 130 * u)
    : Math.min(box.w - axis - 20 * u, box.h - titleH - captionH - legendH - 200 * u);
  const height = titleH + 50 * u + grid + axis + (side ? 0 : 30 * u + legendH) + 30 * u + captionH;
  const top = place(box, height, st.valign);
  drawText(ctx, title.lines, title.size, box.x, top, 1.08, local, { weight: 800, family: DISPLAY_FONT, align: st.align, width: box.w, entrance: st.entrance, accent: "color" });
  const gx = side ? box.x + axis : box.x + axis + (box.w - axis - grid) / 2;
  const gy = top + titleH + 50 * u;
  const cell = grid / 3;
  const scan = st.variant === 1;
  ctx.save();
  if (scan) {
    // One continuous heat field, low risk bottom-left to high risk top-right, revealed top-down by a scan line.
    const sl = clamp01((local - 0.3) / 1.1);
    const heat = ctx.createLinearGradient(gx, gy + grid, gx + grid, gy);
    heat.addColorStop(0, `${GREEN_SOFT}0.04)`);
    heat.addColorStop(0.55, `${GREEN_SOFT}0.28)`);
    heat.addColorStop(1, `${GREEN_SOFT}0.8)`);
    ctx.save();
    ctx.beginPath();
    ctx.rect(gx, gy, grid, grid * easeInOut(sl));
    ctx.clip();
    ctx.globalAlpha = A;
    ctx.fillStyle = heat;
    ctx.fillRect(gx, gy, grid, grid);
    ctx.strokeStyle = `${PAPER_SOFT}0.16)`;
    ctx.lineWidth = 2 * u;
    ctx.setLineDash([8 * u, 8 * u]);
    ctx.beginPath();
    for (let i = 1; i < 3; i++) {
      ctx.moveTo(gx + cell * i, gy);
      ctx.lineTo(gx + cell * i, gy + grid);
      ctx.moveTo(gx, gy + cell * i);
      ctx.lineTo(gx + grid, gy + cell * i);
    }
    ctx.stroke();
    ctx.restore();
  }
  for (let li = 0; li < 3 && !scan; li++) {
    for (let im = 0; im < 3; im++) {
      // li: likelihood 1..3 left to right; im: impact 1..3 bottom to top.
      const level = (li + 1) * (im + 1);
      const order = li + (2 - im);
      const p = stagger(local, 0.3 + order * 0.1, 0.4);
      ctx.globalAlpha = A * p;
      roundRect(ctx, gx + li * cell + 5 * u, gy + (2 - im) * cell + 5 * u, cell - 10 * u, cell - 10 * u, 14 * u);
      ctx.fillStyle = `${GREEN_SOFT}${0.05 + Math.pow(level / 9, 1.3) * 0.72})`;
      ctx.fill();
    }
  }
  if (scan) {
    const sl = clamp01((local - 0.3) / 1.1);
    if (sl > 0 && sl < 1) {
      ctx.globalAlpha = A * 0.8;
      ctx.fillStyle = C.green;
      ctx.fillRect(gx, gy + grid * easeInOut(sl) - 3 * u, grid, 6 * u);
    }
  }
  // Axes.
  ctx.globalAlpha = A * stagger(local, 0.2, 0.4);
  ctx.strokeStyle = `${PAPER_SOFT}0.5)`;
  ctx.lineWidth = 3 * u;
  ctx.beginPath();
  ctx.moveTo(gx, gy);
  ctx.lineTo(gx, gy + grid);
  ctx.lineTo(gx + grid, gy + grid);
  ctx.stroke();
  font(ctx, 600, 30 * u, TEXT_FONT);
  ctx.fillStyle = `${PAPER_SOFT}0.75)`;
  ctx.fillText("Probabilité →", gx, gy + grid + 44 * u);
  ctx.save();
  ctx.translate(gx - 22 * u, gy + grid);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText("Impact →", 0, 0);
  ctx.restore();
  // The risks, dropping into their cells.
  const worst = scene.cells.reduce((best, c, i) => (c.likelihood * c.impact > scene.cells[best]!.likelihood * scene.cells[best]!.impact ? i : best), 0);
  const centre = (r: Risk, i: number) => {
    const same = scene.cells.slice(0, i).filter((o) => o.likelihood === r.likelihood && o.impact === r.impact).length;
    return { x: gx + (r.likelihood - 0.5) * cell + (same ? (same % 2 ? 1 : -1) * cell * 0.22 : 0), y: gy + (3 - r.impact + 0.5) * cell };
  };
  scene.cells.forEach((r, i) => {
    const at = 1.2 + i * 0.35;
    const p = stagger(local, at, 0.45);
    if (p <= 0) return;
    const { x, y } = centre(r, i);
    ctx.globalAlpha = A * p;
    if (i === worst && local > at + 0.5) {
      const pulse = ((local - at - 0.5) % 1.2) / 1.2;
      ctx.beginPath();
      ctx.arc(x, y, 34 * u + pulse * 46 * u, 0, Math.PI * 2);
      ctx.strokeStyle = `${GREEN_SOFT}${0.7 * (1 - pulse)})`;
      ctx.lineWidth = 5 * u;
      ctx.stroke();
    }
    ctx.beginPath();
    if (scan) roundRect(ctx, x - 32 * u, y - (1 - p) * 120 * u - 32 * u, 64 * u, 64 * u, 14 * u);
    else ctx.arc(x, y - (1 - p) * 120 * u, 34 * u, 0, Math.PI * 2);
    ctx.fillStyle = i === worst ? C.green : C.paper;
    ctx.fill();
    font(ctx, 800, 30 * u, DISPLAY_FONT);
    ctx.fillStyle = C.night;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(i + 1), x, y - (1 - p) * 120 * u + 2 * u);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  });
  // The legend: number and name of each risk.
  const lx = side ? gx + grid + 50 * u : box.x;
  let ly = side ? gy + grid / 2 - legendH / 2 - legendSize * 0.5 : gy + grid + axis + 30 * u;
  scene.cells.forEach((r, i) => {
    const p = stagger(local, 1.3 + i * 0.35, 0.4);
    ctx.globalAlpha = A * p;
    font(ctx, 800, legendSize, TEXT_FONT);
    ctx.fillStyle = i === worst ? C.green : C.paper;
    ctx.fillText(`${i + 1}.`, lx + (1 - p) * 20 * u, ly + legendSize);
    font(ctx, 600, legendSize, TEXT_FONT);
    ctx.fillStyle = C.paper;
    ctx.fillText(r.label, lx + legendSize * 1.8 + (1 - p) * 20 * u, ly + legendSize);
    ly += legendSize * 1.5;
  });
  ctx.restore();
  drawText(ctx, caption.lines, caption.size, box.x, side ? gy + grid + axis + 20 * u : ly + 30 * u, 1.25, local, { weight: 600, family: TEXT_FONT, align: "left", width: box.w, delay: 1.5 + scene.cells.length * 0.35, step: 0.03, entrance: "rise", accent: "color" });
}

function sceneCta(ctx: Ctx, scene: Extract<Scene, { type: "cta" }>, f: Frame) {
  const { box, u, local, w, k, st } = f;
  const A = ctx.globalAlpha;
  const { x, w: bw } = box;
  const center = st.align === "center";
  const head = fit(ctx, plain(scene.text), 0.085 * w * k, bw, box.h * 0.4, 800, DISPLAY_FONT, 1.08);
  const headH = head.lines.length * head.size * 1.08;
  const bSize = 0.052 * w * k;
  const pillH = bSize * 2.1;
  const height = headH + 70 * u + pillH + 60 * u + 0.045 * w * k;
  let top = place(box, height, st.valign);
  drawText(ctx, head.lines, head.size, x, top, 1.08, local, { weight: 800, family: DISPLAY_FONT, align: center ? "center" : "left", width: bw, entrance: st.entrance, accent: "color" });
  top += headH + 70 * u;
  const p = stagger(local, 0.45, 0.5);
  font(ctx, 800, bSize, TEXT_FONT);
  const arrow = st.variant === 1;
  const outline = st.variant === 2;
  const label = arrow ? `${scene.button}  →` : scene.button;
  const pw = Math.min(bw, ctx.measureText(label).width + 120 * u);
  const px = center ? x + bw / 2 : x + pw / 2;
  ctx.save();
  ctx.globalAlpha = A * p;
  const pulse = st.variant === 0 ? 1 + 0.035 * Math.sin(Math.max(0, local - 1) * Math.PI * 1.6) * clamp01(local - 1) : 1;
  ctx.translate(px, top + pillH / 2);
  ctx.scale(pulse * (0.9 + 0.1 * p), pulse * (0.9 + 0.1 * p));
  roundRect(ctx, -pw / 2, -pillH / 2, pw, pillH, outline ? 18 * u : pillH / 2);
  if (outline) {
    ctx.lineWidth = 5 * u;
    ctx.strokeStyle = C.green;
    ctx.stroke();
    const fill = easeInOut((local - 0.9) / 0.6);
    ctx.save();
    ctx.clip();
    ctx.fillStyle = C.green;
    ctx.fillRect(-pw / 2, -pillH / 2, pw * fill, pillH);
    ctx.restore();
  } else {
    ctx.fillStyle = C.green;
    ctx.fill();
  }
  ctx.fillStyle = C.paper;
  ctx.textAlign = "center";
  if (arrow) {
    const nudge = Math.max(0, Math.sin(Math.max(0, local - 1) * Math.PI * 2)) * 10 * u;
    ctx.fillText(scene.button, -bSize * 0.6, bSize * 0.36);
    ctx.fillText("→", pw / 2 - 70 * u + nudge, bSize * 0.36);
  } else {
    ctx.fillText(scene.button, 0, bSize * 0.36);
  }
  ctx.restore();
  top += pillH + 60 * u;
  const q = stagger(local, 0.8, 0.5);
  ctx.save();
  ctx.globalAlpha = A * q;
  font(ctx, 600, 0.045 * w * k, TEXT_FONT);
  ctx.fillStyle = C.paper;
  ctx.textAlign = center ? "center" : "left";
  const ux = center ? x + bw / 2 : x;
  ctx.fillText(scene.url, ux, top + 0.045 * w * k);
  if (outline) {
    const uw = ctx.measureText(scene.url).width;
    ctx.fillStyle = C.green;
    ctx.fillRect(center ? ux - uw / 2 : ux, top + 0.045 * w * k + 14 * u, uw * easeInOut((local - 1.1) / 0.6), 4 * u);
  }
  ctx.restore();
}

// --- Lot 2 (Ben, 07/12): curves, comparisons, timelines, decisions, the 8 domains, flows, dashboards, inboxes ---

/**
 * A scene taller than its box (a square frame, long texts) is laid out again
 * in a larger virtual box and drawn scaled down to fit: nothing ever runs into
 * the signature line. Returns true when it has drawn the scene itself.
 */
function shrink(ctx: Ctx, f: Frame, total: number, redraw: (g: Frame) => void): boolean {
  if (f.fitted || total <= f.box.h + 1) return false;
  const s = Math.max(0.6, f.box.h / total);
  ctx.save();
  ctx.translate(f.box.x, f.box.y);
  ctx.scale(s, s);
  ctx.translate(-f.box.x, -f.box.y);
  redraw({ ...f, box: { ...f.box, w: f.box.w / s, h: f.box.h / s }, fitted: true });
  ctx.restore();
  return true;
}

/** The scene's title, fitted; drawn where `top` says. */
function titleBlock(ctx: Ctx, f: Frame, title: string, scale = 0.068, share = 0.2) {
  const t = fit(ctx, plain(title), scale * f.w * f.k, f.box.w, f.box.h * share, 800, DISPLAY_FONT, 1.08);
  return { ...t, h: t.lines.length * t.size * 1.08 };
}
function drawTitle(ctx: Ctx, f: Frame, t: { lines: Word[][]; size: number }, top: number) {
  drawText(ctx, t.lines, t.size, f.box.x, top, 1.08, f.local, { weight: 800, family: DISPLAY_FONT, align: f.st.align, width: f.box.w, entrance: f.st.entrance, accent: "color" });
}
/** A caption under a scene, arriving once the drawing is done. */
function captionBlock(ctx: Ctx, f: Frame, text: string) {
  const c = fit(ctx, plain(text), 0.04 * f.w * f.k, f.box.w, f.box.h * 0.14, 600, TEXT_FONT, 1.25);
  return { ...c, h: c.lines.length * c.size * 1.25 };
}
function drawCaption(ctx: Ctx, f: Frame, c: { lines: Word[][]; size: number }, top: number, delay: number) {
  drawText(ctx, c.lines, c.size, f.box.x, top, 1.25, f.local, { weight: 600, family: TEXT_FONT, align: f.st.align, width: f.box.w, delay, step: 0.03, entrance: "rise", accent: "color" });
}
/** Wrapped lines of plain text at a size and width, drawn from a top-left or a centre. */
function paragraph(ctx: Ctx, text: string, size: number, width: number, weight = 600) {
  font(ctx, weight, size, TEXT_FONT);
  return wrapWords(plain(text), width, (s) => ctx.measureText(s).width, size * 0.26).map((l) => l.map((wd) => wd.text).join(" "));
}
function fillLines(ctx: Ctx, lines: string[], x: number, top: number, size: number, lh = 1.2, align: "left" | "center" = "left") {
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  lines.forEach((line, i) => ctx.fillText(line, x, top + size * 0.9 + i * size * lh));
  ctx.textAlign = "left";
}
/** How fast the parts of a scene arrive, so that all is in place before the scene's last second. */
// The tone sets how fast parts arrive (rapport studio vidéo, piste 3); a video without tone keeps its pace.
let PACE = 1;
const pace = (f: Frame, parts: number, start = 0.5) => (PACE === 1 ? paceFor(f.duration, parts, start) : Math.min(paceFor(f.duration, parts, start) * PACE, Math.max(0.18, (f.duration - start - 1.2) / Math.max(parts, 1))));

/** A direction only, never values (no invented figures): 0 (low) to 1 (high) at each mark. */
export function trendValues(trend: Trend, n: number): number[] {
  const wobble = [0, 0.05, -0.03, 0.04, -0.02, 0.03];
  return Array.from({ length: n }, (_, i) => {
    const x = n > 1 ? i / (n - 1) : 0;
    const wb = i > 0 && i < n - 1 ? wobble[i % wobble.length]! : 0;
    const v = trend === "down" ? 0.86 - 0.68 * Math.pow(x, 1.1) : trend === "plateau" ? 0.14 + 0.66 * (1 - Math.exp(-4.2 * x)) : trend === "dip" ? 0.66 - 0.5 * Math.sin(Math.PI * Math.min(1, x * 1.15)) + 0.22 * x : 0.12 + 0.74 * Math.pow(x, 1.25);
    return Math.min(0.95, Math.max(0.05, v + wb));
  });
}

function sceneChart(ctx: Ctx, scene: Extract<Scene, { type: "chart" }>, f: Frame) {
  const { box, u, local, w, k, st } = f;
  const A = ctx.globalAlpha;
  const title = titleBlock(ctx, f, scene.title);
  const cap = captionBlock(ctx, f, scene.caption);
  const labelSize = 0.032 * w * k;
  const chartH = Math.min(box.w * 0.8, box.h - title.h - cap.h - labelSize * 2 - 150 * u);
  const top = place(box, title.h + 50 * u + chartH + labelSize * 2 + 40 * u + cap.h, st.valign);
  drawTitle(ctx, f, title, top);
  const gx = box.x;
  const gy = top + title.h + 50 * u;
  const n = scene.items.length;
  const values = trendValues(scene.trend, n);
  const px = (i: number) => gx + 30 * u + ((box.w - 60 * u) * i) / Math.max(n - 1, 1);
  const py = (v: number) => gy + chartH * (1 - v);
  const draw = easeInOut((local - 0.45) / Math.min(2, Math.max(0.8, f.duration - 1.8)));
  ctx.save();
  // Baseline and faint guides, no scale: the curve shows a direction, not figures.
  ctx.globalAlpha = A * stagger(local, 0.1, 0.4);
  ctx.strokeStyle = `${PAPER_SOFT}0.35)`;
  ctx.lineWidth = 3 * u;
  ctx.beginPath();
  ctx.moveTo(gx, gy + chartH);
  ctx.lineTo(gx + box.w, gy + chartH);
  ctx.stroke();
  ctx.strokeStyle = `${PAPER_SOFT}0.08)`;
  ctx.lineWidth = 2 * u;
  for (let g = 1; g <= 3; g++) {
    ctx.beginPath();
    ctx.moveTo(gx, gy + (chartH * g) / 4);
    ctx.lineTo(gx + box.w, gy + (chartH * g) / 4);
    ctx.stroke();
  }
  font(ctx, 600, labelSize, TEXT_FONT);
  ctx.fillStyle = `${PAPER_SOFT}0.75)`;
  ctx.textAlign = "center";
  scene.items.forEach((label, i) => {
    ctx.globalAlpha = A * stagger(local, 0.3 + i * 0.08, 0.4);
    ctx.fillText(label, Math.min(Math.max(px(i), gx + ctx.measureText(label).width / 2), gx + box.w - ctx.measureText(label).width / 2), gy + chartH + labelSize * 1.6);
  });
  ctx.textAlign = "left";
  ctx.globalAlpha = A;
  if (st.variant === 1) {
    // Columns rising one after the other, the last one in green.
    const bw = Math.min(110 * u, ((box.w - 60 * u) / n) * 0.55);
    values.forEach((v, i) => {
      const p = easeOut(clamp01((draw * n - i) * 1.3));
      const bh = chartH * v * p;
      roundRect(ctx, px(i) - bw / 2, gy + chartH - bh, bw, bh, 12 * u);
      ctx.fillStyle = i === n - 1 ? C.green : `${GREEN_SOFT}0.35)`;
      ctx.fill();
    });
  } else {
    const reach = draw * (n - 1);
    const pts: Array<[number, number]> = [];
    for (let i = 0; i < n; i++) {
      if (i <= reach) pts.push([px(i), py(values[i]!)]);
      else {
        const s = reach - (i - 1);
        if (s > 0) pts.push([lerp(px(i - 1), px(i), s), lerp(py(values[i - 1]!), py(values[i]!), s)]);
        break;
      }
    }
    if (pts.length > 1) {
      const area = ctx.createLinearGradient(0, gy, 0, gy + chartH);
      area.addColorStop(0, `${GREEN_SOFT}0.35)`);
      area.addColorStop(1, `${GREEN_SOFT}0)`);
      ctx.beginPath();
      ctx.moveTo(pts[0]![0], gy + chartH);
      pts.forEach(([x, y]) => ctx.lineTo(x, y));
      ctx.lineTo(pts[pts.length - 1]![0], gy + chartH);
      ctx.closePath();
      ctx.fillStyle = area;
      ctx.fill();
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.strokeStyle = C.green;
      ctx.lineWidth = 8 * u;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.stroke();
      const [hx, hy] = pts[pts.length - 1]!;
      const pulse = (local * 1.4) % 1;
      ctx.beginPath();
      ctx.arc(hx, hy, 14 * u + pulse * 26 * u, 0, Math.PI * 2);
      ctx.strokeStyle = `${GREEN_SOFT}${0.6 * (1 - pulse)})`;
      ctx.lineWidth = 4 * u;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(hx, hy, 14 * u, 0, Math.PI * 2);
      ctx.fillStyle = C.paper;
      ctx.fill();
    }
  }
  ctx.restore();
  drawCaption(ctx, f, cap, gy + chartH + labelSize * 2 + 40 * u, Math.min(f.duration - 1.2, 1.6));
}

function sceneCompare(ctx: Ctx, scene: Extract<Scene, { type: "compare" }>, f: Frame) {
  const { box, u, local, w, k, st } = f;
  const A = ctx.globalAlpha;
  const title = titleBlock(ctx, f, scene.title);
  const size = 0.042 * w * k;
  const gap = 36 * u;
  const colW = (box.w - gap) / 2;
  const rowsOf = (items: string[]) => items.map((t) => paragraph(ctx, t, size, colW - 70 * u));
  const left = rowsOf(scene.items);
  const right = rowsOf(scene.rows);
  const pairs = Math.max(left.length, right.length);
  const rowH = (i: number) => Math.max(left[i]?.length ?? 1, right[i]?.length ?? 1) * size * 1.2 + 34 * u;
  const headH = 90 * u;
  const bodyH = Array.from({ length: pairs }, (_, i) => rowH(i)).reduce((a, b) => a + b, 0);
  if (shrink(ctx, f, title.h + 50 * u + headH + bodyH + 30 * u, (g) => sceneCompare(ctx, scene, g))) return;
  const top = place(box, title.h + 50 * u + headH + bodyH + 30 * u, st.valign);
  drawTitle(ctx, f, title, top);
  const y0 = top + title.h + 50 * u;
  const step = pace(f, pairs + 1, 0.4);
  const table = st.variant === 1;
  // The two columns, the right one in the brand's green.
  [0, 1].forEach((side) => {
    const x = box.x + side * (colW + gap);
    const p = stagger(local, 0.25 + side * 0.15, 0.5);
    ctx.save();
    ctx.globalAlpha = A * p;
    ctx.translate((1 - p) * (side ? 60 : -60) * u, 0);
    if (!table) {
      roundRect(ctx, x, y0, colW, headH + bodyH + 30 * u, 28 * u);
      ctx.fillStyle = side ? `${GREEN_SOFT}0.14)` : `${NIGHT2_SOFT}0.88)`;
      ctx.fill();
      ctx.strokeStyle = side ? C.green : `${PAPER_SOFT}0.16)`;
      ctx.lineWidth = 3 * u;
      ctx.stroke();
    } else {
      ctx.fillStyle = side ? C.green : `${PAPER_SOFT}0.35)`;
      ctx.fillRect(x, y0 + headH - 8 * u, colW, 5 * u);
    }
    font(ctx, 800, 0.034 * w * k, TEXT_FONT);
    ctx.fillStyle = side ? C.green : `${PAPER_SOFT}0.7)`;
    ctx.fillText((side ? scene.heading : scene.label).toUpperCase(), x + (table ? 0 : 30 * u), y0 + headH * 0.62);
    ctx.restore();
  });
  let y = y0 + headH + (table ? 10 * u : 0);
  for (let i = 0; i < pairs; i++) {
    const p = stagger(local, 0.6 + i * step, 0.45);
    [left[i], right[i]].forEach((lines, side) => {
      if (!lines) return;
      const x = box.x + side * (colW + gap) + (table ? 0 : 30 * u);
      ctx.save();
      ctx.globalAlpha = A * p;
      ctx.translate((1 - p) * (side ? 40 : -40) * u, 0);
      font(ctx, 800, size, TEXT_FONT);
      ctx.fillStyle = side ? C.green : `${PAPER_SOFT}0.45)`;
      ctx.fillText(side ? "✓" : "–", x, y + size * 0.9);
      font(ctx, 600, size, TEXT_FONT);
      ctx.fillStyle = side ? C.paper : `${PAPER_SOFT}0.72)`;
      fillLines(ctx, lines, x + size * 1.2, y, size);
      ctx.restore();
    });
    if (table && i < pairs - 1) {
      ctx.save();
      ctx.globalAlpha = A * p * 0.5;
      ctx.fillStyle = `${PAPER_SOFT}0.12)`;
      ctx.fillRect(box.x, y + rowH(i) - 16 * u, box.w, 2 * u);
      ctx.restore();
    }
    y += rowH(i);
  }
  // « vs » between the columns.
  const vp = stagger(local, 0.45, 0.4);
  ctx.save();
  ctx.globalAlpha = A * vp;
  const cx = box.x + colW + gap / 2;
  const cy = y0 + headH * 0.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 34 * u * (0.5 + 0.5 * vp), 0, Math.PI * 2);
  ctx.fillStyle = C.night;
  ctx.fill();
  ctx.strokeStyle = C.green;
  ctx.lineWidth = 4 * u;
  ctx.stroke();
  font(ctx, 800, 26 * u, DISPLAY_FONT);
  ctx.fillStyle = C.paper;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("vs", cx, cy + 1 * u);
  ctx.restore();
}

function sceneTimeline(ctx: Ctx, scene: Extract<Scene, { type: "timeline" }>, f: Frame) {
  const { box, u, local, w, k, st } = f;
  const A = ctx.globalAlpha;
  const title = titleBlock(ctx, f, scene.title);
  const n = scene.items.length;
  const size = 0.046 * w * k;
  const markSize = 0.034 * w * k;
  const center = st.variant === 1;
  const railX = center ? box.x + box.w / 2 : box.x + 30 * u;
  const textW = center ? box.w / 2 - 70 * u : box.w - 100 * u;
  const blocks = scene.items.map((t) => paragraph(ctx, t, size, textW));
  const blockH = (i: number) => markSize * 1.9 + 14 * u + blocks[i]!.length * size * 1.2 + 40 * u;
  const bodyH = blocks.reduce((a, _, i) => a + blockH(i), 0);
  if (shrink(ctx, f, title.h + 60 * u + bodyH, (g) => sceneTimeline(ctx, scene, g))) return;
  const top = place(box, title.h + 60 * u + bodyH, st.valign);
  drawTitle(ctx, f, title, top);
  const y0 = top + title.h + 60 * u;
  const step = pace(f, n, 0.5);
  const grow = easeInOut((local - 0.4) / (step * n + 0.2));
  ctx.save();
  ctx.strokeStyle = `${GREEN_SOFT}0.3)`;
  ctx.lineWidth = 6 * u;
  ctx.beginPath();
  ctx.moveTo(railX, y0);
  ctx.lineTo(railX, y0 + bodyH - 40 * u);
  ctx.stroke();
  ctx.strokeStyle = C.green;
  ctx.beginPath();
  ctx.moveTo(railX, y0);
  ctx.lineTo(railX, y0 + (bodyH - 40 * u) * grow);
  ctx.stroke();
  let y = y0;
  scene.items.forEach((_, i) => {
    const p = stagger(local, 0.45 + i * step, 0.45);
    const right = !center || i % 2 === 0;
    const tx = center ? (right ? railX + 50 * u : railX - 50 * u) : railX + 60 * u;
    ctx.globalAlpha = A * p;
    ctx.beginPath();
    ctx.arc(railX, y + markSize * 0.95, 16 * u * (0.5 + 0.5 * p), 0, Math.PI * 2);
    ctx.fillStyle = i === n - 1 ? C.green : C.night;
    ctx.fill();
    ctx.lineWidth = 5 * u;
    ctx.strokeStyle = C.green;
    ctx.stroke();
    // The date as a green pill, then the event.
    font(ctx, 800, markSize, TEXT_FONT);
    const mw = ctx.measureText(scene.rows[i] ?? "").width + 36 * u;
    const mx = right ? tx + (1 - p) * 30 * u : tx - mw - (1 - p) * 30 * u;
    roundRect(ctx, mx, y, mw, markSize * 1.9, markSize * 0.95);
    ctx.fillStyle = `${GREEN_SOFT}0.18)`;
    ctx.fill();
    ctx.fillStyle = C.green;
    ctx.fillText(scene.rows[i] ?? "", mx + 18 * u, y + markSize * 1.3);
    font(ctx, 600, size, TEXT_FONT);
    ctx.fillStyle = C.paper;
    fillLines(ctx, blocks[i]!, right ? tx + (1 - p) * 30 * u : tx - (1 - p) * 30 * u, y + markSize * 1.9 + 14 * u, size, 1.2, right ? "left" : "left");
    if (!right) {
      // Right-aligned on the left side of a centred rail.
      ctx.save();
      ctx.restore();
    }
    y += blockH(i);
  });
  ctx.restore();
}

function sceneDecision(ctx: Ctx, scene: Extract<Scene, { type: "decision" }>, f: Frame) {
  const { box, u, local, w, k, st } = f;
  const A = ctx.globalAlpha;
  const title = titleBlock(ctx, f, scene.title, 0.062, 0.26);
  const n = scene.items.length;
  const answer = Math.min(n, scene.answer) - 1;
  const optSize = 0.044 * w * k;
  const outSize = 0.036 * w * k;
  const column = st.variant === 1 || (n === 3 && box.w < box.h * 0.75);
  const optW = column ? box.w - 110 * u : (box.w - (n - 1) * 24 * u) / n;
  const opts = scene.items.map((t) => paragraph(ctx, t, optSize, optW - 48 * u, 700));
  const outs = scene.rows.map((t) => paragraph(ctx, t, outSize, optW - 48 * u));
  const optH = (i: number) => (opts[i]?.length ?? 1) * optSize * 1.2 + 44 * u;
  const outH = (i: number) => (outs[i]?.length ?? 1) * outSize * 1.2 + 20 * u;
  const blockH = (i: number) => optH(i) + outH(i) + 24 * u;
  const branchH = 110 * u;
  const bodyH = column ? scene.items.reduce((a, _, i) => a + blockH(i) + 26 * u, 0) : branchH + Math.max(...scene.items.map((_, i) => blockH(i)));
  if (shrink(ctx, f, title.h + 50 * u + bodyH, (g) => sceneDecision(ctx, scene, g))) return;
  const top = place(box, title.h + 50 * u + bodyH, st.valign);
  drawTitle(ctx, f, title, top);
  const y0 = top + title.h + 50 * u;
  const step = pace(f, n + 1, 0.6);
  const reveal = 0.7 + n * step;
  const chosen = stagger(local, reveal, 0.5);
  const at = (i: number) => (column ? { x: box.x + 110 * u, y: y0 + scene.items.slice(0, i).reduce((a, _, j) => a + blockH(j) + 26 * u, 0) } : { x: box.x + i * (optW + 24 * u), y: y0 + branchH });
  ctx.save();
  // The branches, from the question to each option.
  ctx.lineWidth = 5 * u;
  ctx.lineCap = "round";
  const root = column ? { x: box.x + 30 * u, y: y0 } : { x: box.x + box.w / 2, y: y0 };
  ctx.globalAlpha = A * stagger(local, 0.4, 0.3);
  ctx.beginPath();
  ctx.arc(root.x, root.y, 14 * u, 0, Math.PI * 2);
  ctx.fillStyle = C.green;
  ctx.fill();
  scene.items.forEach((_, i) => {
    const p = easeInOut((local - 0.5 - i * step) / 0.5);
    if (p <= 0) return;
    const { x, y } = at(i);
    const end = column ? { x, y: y + optH(i) / 2 } : { x: x + optW / 2, y };
    ctx.globalAlpha = A;
    ctx.strokeStyle = i === answer && chosen > 0 ? C.green : `${PAPER_SOFT}0.35)`;
    ctx.beginPath();
    ctx.moveTo(root.x, root.y);
    if (column) {
      ctx.lineTo(root.x, lerp(root.y, end.y, p));
      if (p >= 1) ctx.lineTo(end.x, end.y);
    } else ctx.lineTo(lerp(root.x, end.x, p), lerp(root.y, end.y, p));
    ctx.stroke();
  });
  scene.items.forEach((_, i) => {
    const p = stagger(local, 0.8 + i * step, 0.45);
    if (p <= 0) return;
    const { x, y } = at(i);
    const good = i === answer;
    const dim = chosen > 0 && !good ? 1 - 0.55 * chosen : 1;
    ctx.globalAlpha = A * p * dim;
    roundRect(ctx, x, y, optW, optH(i), 22 * u);
    ctx.fillStyle = good && chosen > 0 ? `${GREEN_SOFT}${0.12 + 0.2 * chosen})` : `${NIGHT2_SOFT}0.92)`;
    ctx.fill();
    ctx.strokeStyle = good && chosen > 0 ? C.green : `${PAPER_SOFT}0.18)`;
    ctx.lineWidth = 3 * u;
    ctx.stroke();
    ctx.fillStyle = C.paper;
    font(ctx, 700, optSize, TEXT_FONT);
    fillLines(ctx, opts[i]!, x + 24 * u, y + 22 * u, optSize);
    if (good && chosen > 0) {
      ctx.beginPath();
      ctx.arc(x + optW - 4 * u, y + 4 * u, 26 * u * chosen, 0, Math.PI * 2);
      ctx.fillStyle = C.green;
      ctx.fill();
      font(ctx, 800, 28 * u, TEXT_FONT);
      ctx.fillStyle = C.night;
      ctx.textAlign = "center";
      ctx.fillText("✓", x + optW - 4 * u, y + 14 * u);
      ctx.textAlign = "left";
    }
    // The consequence of each option, once the choice is made.
    const q = stagger(local, reveal + 0.2 + i * 0.12, 0.4);
    ctx.globalAlpha = A * q * dim;
    font(ctx, 600, outSize, TEXT_FONT);
    ctx.fillStyle = good ? C.green : `${PAPER_SOFT}0.7)`;
    fillLines(ctx, outs[i] ?? [], x + 24 * u, y + optH(i) + 14 * u, outSize);
  });
  ctx.restore();
}

function sceneDomains(ctx: Ctx, scene: Extract<Scene, { type: "domains" }>, f: Frame) {
  const { box, u, local, w, k, st } = f;
  const A = ctx.globalAlpha;
  const title = titleBlock(ctx, f, scene.title);
  const cap = captionBlock(ctx, f, scene.caption);
  const pick = scene.answer - 1;
  const grid = st.variant === 1;
  // Square or landscape: the caption goes beside the wheel, which can then be taller.
  const side = box.w > box.h * 0.9;
  const size = side ? Math.min(box.w * 0.58, box.h - title.h - 70 * u) : Math.min(box.w, box.h - title.h - cap.h - 160 * u);
  const top = place(box, title.h + 50 * u + size + (side ? 0 : 40 * u + cap.h), st.valign);
  drawTitle(ctx, f, title, top);
  const y0 = top + title.h + 50 * u;
  const gbox = side ? { x: box.x, w: size } : { x: box.x, w: box.w };
  const light = stagger(local, 1.3, 0.5);
  ctx.save();
  if (grid) {
    // 2 columns × 4 rows of tiles; a scan runs through them and stops on the domain.
    const tw = (gbox.w - 20 * u) / 2;
    const th = (size - 60 * u) / 4;
    const scan = Math.floor(clamp01((local - 0.5) / 0.9) * 8);
    CISSP_DOMAINS.forEach((name, i) => {
      const x = gbox.x + (i % 2) * (tw + 20 * u);
      const y = y0 + Math.floor(i / 2) * (th + 20 * u);
      const p = stagger(local, 0.15 + i * 0.05, 0.35);
      const on = (light > 0 && i === pick) || (light <= 0 && i === scan && local > 0.5);
      ctx.globalAlpha = A * p * (light > 0 && i !== pick ? 0.45 : 1);
      roundRect(ctx, x, y, tw, th, 18 * u);
      ctx.fillStyle = on ? C.green : `${NIGHT2_SOFT}0.9)`;
      ctx.fill();
      font(ctx, 800, th * 0.34, DISPLAY_FONT);
      ctx.fillStyle = on ? C.night : C.green;
      ctx.fillText(String(i + 1), x + 22 * u, y + th * 0.46);
      const ns = Math.min(0.026 * w * k, th * 0.22);
      ctx.fillStyle = on ? C.night : C.paper;
      fillLines(ctx, paragraph(ctx, name, ns, tw - 44 * u).slice(0, 2), x + 22 * u, y + th * 0.52, ns, 1.1);
    });
  } else {
    // The wheel: 8 segments drawn in turn, the domain pulled out in green, its name in the middle.
    const cx = gbox.x + gbox.w / 2;
    const cy = y0 + size / 2;
    const R = size / 2 - 30 * u;
    const r = R * 0.52;
    for (let i = 0; i < 8; i++) {
      const p = stagger(local, 0.2 + i * 0.07, 0.35);
      if (p <= 0) continue;
      const a0 = -Math.PI / 2 + (i * Math.PI * 2) / 8 + 0.025;
      const a1 = a0 + ((Math.PI * 2) / 8 - 0.05) * p;
      const on = i === pick && light > 0;
      const mid = (a0 + a0 + (Math.PI * 2) / 8) / 2;
      const off = on ? 22 * u * light : 0;
      ctx.save();
      ctx.translate(Math.cos(mid) * off, Math.sin(mid) * off);
      ctx.globalAlpha = A * (light > 0 && !on ? 1 - 0.4 * light : 1);
      ctx.beginPath();
      ctx.arc(cx, cy, R, a0, a1);
      ctx.arc(cx, cy, r, a1, a0, true);
      ctx.closePath();
      ctx.fillStyle = on ? C.green : `${NIGHT2_SOFT}0.95)`;
      ctx.fill();
      ctx.strokeStyle = `${GREEN_SOFT}0.55)`;
      ctx.lineWidth = 2 * u;
      ctx.stroke();
      font(ctx, 800, R * 0.13, DISPLAY_FONT);
      ctx.fillStyle = on ? C.night : C.green;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(i + 1), cx + Math.cos(mid) * (r + R) / 2, cy + Math.sin(mid) * (r + R) / 2);
      ctx.restore();
    }
    ctx.globalAlpha = A * light;
    const ns = r * 0.2;
    ctx.fillStyle = C.paper;
    const lines = paragraph(ctx, CISSP_DOMAINS[pick]!, ns, r * 1.6, 700);
    font(ctx, 700, ns, TEXT_FONT);
    fillLines(ctx, lines, cx, cy - (lines.length * ns * 1.15) / 2 - ns * 0.15, ns, 1.15, "center");
    ctx.textBaseline = "alphabetic";
  }
  ctx.restore();
  if (side) {
    const c = fit(ctx, plain(scene.caption), 0.042 * w * k, box.w - size - 50 * u, size, 600, TEXT_FONT, 1.25);
    drawText(ctx, c.lines, c.size, box.x + size + 50 * u, y0 + size / 2 - (c.lines.length * c.size * 1.25) / 2, 1.25, local, { weight: 600, family: TEXT_FONT, align: "left", width: box.w - size - 50 * u, delay: 1.6, step: 0.03, entrance: "rise", accent: "color" });
  } else drawCaption(ctx, f, cap, y0 + size + 40 * u, 1.6);
}

function sceneFlow(ctx: Ctx, scene: Extract<Scene, { type: "flow" }>, f: Frame) {
  const { box, u, local, w, k, st } = f;
  const A = ctx.globalAlpha;
  const title = titleBlock(ctx, f, scene.title);
  const cap = captionBlock(ctx, f, scene.caption);
  const n = scene.items.length;
  const size = 0.042 * w * k;
  const loop = st.variant === 1;
  const avail = box.h - title.h - cap.h - 140 * u;
  font(ctx, 700, size, TEXT_FONT);
  const longest = Math.max(...scene.items.flatMap((t) => t.split(/\s+/)).map((wd) => ctx.measureText(wd).width));
  // Wide enough for the longest word: a single long word cannot wrap.
  const nodeW = Math.max(loop ? Math.min(340 * u, box.w * 0.4) : Math.min(box.w * 0.66, 600 * u), Math.min(longest + 56 * u, box.w * 0.48));
  const labels = scene.items.map((t) => paragraph(ctx, t, size, nodeW - 40 * u, 700));
  const nodeH = Math.max(...labels.map((l) => l.length)) * size * 1.2 + 44 * u;
  const bodyH = loop ? Math.min(box.w, avail) : Math.min(avail, n * nodeH + (n - 1) * 60 * u);
  if (!loop && shrink(ctx, f, title.h + 50 * u + n * nodeH + (n - 1) * 40 * u + 40 * u + cap.h, (g) => sceneFlow(ctx, scene, g))) return;
  const top = place(box, title.h + 50 * u + bodyH + 40 * u + cap.h, st.valign);
  drawTitle(ctx, f, title, top);
  const y0 = top + title.h + 50 * u;
  const gapY = n > 1 ? (bodyH - n * nodeH) / (n - 1) : 0;
  const centre = (i: number) => {
    if (loop) {
      const R = (bodyH - nodeH) / 2;
      const Rx = Math.max(box.w / 2 - nodeW / 2, R * 0.9);
      const a = -Math.PI / 2 + (i * Math.PI * 2) / n;
      return { x: box.x + box.w / 2 + Math.cos(a) * Rx, y: y0 + bodyH / 2 + Math.sin(a) * R };
    }
    const zig = (i % 2 ? 1 : -1) * Math.min(box.w - nodeW, 200 * u) * 0.5;
    return { x: box.x + box.w / 2 + zig, y: y0 + nodeH / 2 + i * (nodeH + gapY) };
  };
  const travel = clamp01((local - 0.6) / Math.max(1, f.duration - 2));
  const pos = travel * (loop ? n : n - 1);
  ctx.save();
  // Links between the steps.
  for (let i = 0; i < (loop ? n : n - 1); i++) {
    const a = centre(i);
    const b = centre((i + 1) % n);
    ctx.globalAlpha = A * stagger(local, 0.3 + i * 0.06, 0.4);
    ctx.strokeStyle = `${GREEN_SOFT}0.35)`;
    ctx.lineWidth = 5 * u;
    ctx.setLineDash([12 * u, 10 * u]);
    ctx.lineDashOffset = -local * 40 * u;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  // The signal travelling from step to step, under the steps' boxes.
  if (local > 0.6) {
    const i = Math.min(Math.floor(pos), loop ? n - 1 : n - 2);
    const s = pos - i;
    const a = centre(i);
    const b = centre((i + 1) % n);
    const x = lerp(a.x, b.x, easeInOut(s));
    const y = lerp(a.y, b.y, easeInOut(s));
    ctx.globalAlpha = A;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, 40 * u);
    glow.addColorStop(0, `${GREEN_SOFT}0.9)`);
    glow.addColorStop(1, `${GREEN_SOFT}0)`);
    ctx.fillStyle = glow;
    ctx.fillRect(x - 40 * u, y - 40 * u, 80 * u, 80 * u);
    ctx.beginPath();
    ctx.arc(x, y, 12 * u, 0, Math.PI * 2);
    ctx.fillStyle = C.paper;
    ctx.fill();
  }
  scene.items.forEach((_, i) => {
    const { x, y } = centre(i);
    const p = stagger(local, 0.25 + i * 0.1, 0.4);
    const lit = pos >= i - 0.05;
    ctx.globalAlpha = A * p;
    roundRect(ctx, x - nodeW / 2, y - nodeH / 2, nodeW, nodeH, 22 * u);
    ctx.fillStyle = C.night;
    ctx.fill();
    ctx.fillStyle = lit ? `${GREEN_SOFT}0.22)` : `${NIGHT2_SOFT}0.95)`;
    ctx.fill();
    ctx.strokeStyle = lit ? C.green : `${PAPER_SOFT}0.2)`;
    ctx.lineWidth = 3 * u;
    ctx.stroke();
    ctx.fillStyle = C.paper;
    font(ctx, 700, size, TEXT_FONT);
    fillLines(ctx, labels[i]!, x, y - (labels[i]!.length * size * 1.2) / 2 - size * 0.05, size, 1.2, "center");
  });
  ctx.restore();
  drawCaption(ctx, f, cap, y0 + bodyH + 40 * u, Math.min(f.duration - 1, 1.8));
}

function sceneDashboard(ctx: Ctx, scene: Extract<Scene, { type: "dashboard" }>, f: Frame) {
  const { box, u, local, w, k, st } = f;
  const A = ctx.globalAlpha;
  const light = st.variant === 1;
  const cap = captionBlock(ctx, f, scene.caption);
  const size = 0.042 * w * k;
  const pillW = 240 * u;
  const tasks = scene.items.map((t) => paragraph(ctx, t, size, box.w - pillW - 120 * u));
  const rowH = (i: number) => tasks[i]!.length * size * 1.2 + 46 * u;
  const headH = 120 * u;
  const cardH = headH + tasks.reduce((a, _, i) => a + rowH(i), 0) + 90 * u;
  if (shrink(ctx, f, cardH + 40 * u + cap.h, (g) => sceneDashboard(ctx, scene, g))) return;
  const top = place(box, cardH + 40 * u + cap.h, st.valign);
  const n = tasks.length;
  const step = pace(f, n, 0.7);
  const doneAt = (i: number) => 0.9 + i * step + step * 0.6;
  const p = easeOut(local / 0.5);
  ctx.save();
  ctx.globalAlpha = A * p;
  ctx.translate(0, (1 - p) * 50 * u);
  roundRect(ctx, box.x, top, box.w, cardH, 32 * u);
  ctx.fillStyle = light ? C.paper : `${NIGHT2_SOFT}0.95)`;
  ctx.fill();
  ctx.strokeStyle = light ? "transparent" : `${GREEN_SOFT}0.4)`;
  ctx.lineWidth = 3 * u;
  ctx.stroke();
  const ink = light ? C.night : C.paper;
  const soft = light ? `${NIGHT_SOFT}0.55)` : `${PAPER_SOFT}0.6)`;
  // Header: the tool's name and a live dot.
  font(ctx, 800, 0.04 * w * k, DISPLAY_FONT);
  ctx.fillStyle = ink;
  ctx.fillText(scene.title, box.x + 40 * u, top + 74 * u);
  const live = 0.5 + 0.5 * Math.sin(local * 5);
  font(ctx, 700, 28 * u, TEXT_FONT);
  const tag = "En marche";
  const tw = ctx.measureText(tag).width;
  ctx.beginPath();
  ctx.arc(box.x + box.w - 40 * u - tw - 24 * u, top + 66 * u, 9 * u, 0, Math.PI * 2);
  ctx.fillStyle = `${GREEN_SOFT}${0.5 + 0.5 * live})`;
  ctx.fill();
  ctx.fillStyle = light ? C.greenDeep : C.green;
  ctx.fillText(tag, box.x + box.w - 40 * u - tw, top + 74 * u);
  let y = top + headH;
  let done = 0;
  scene.items.forEach((_, i) => {
    const q = stagger(local, 0.5 + i * 0.12, 0.4);
    const state = local >= doneAt(i) ? "done" : local >= doneAt(i) - step * 0.6 ? "run" : "wait";
    if (state === "done") done++;
    ctx.globalAlpha = A * p * q;
    ctx.fillStyle = light ? `${NIGHT_SOFT}0.08)` : `${PAPER_SOFT}0.1)`;
    ctx.fillRect(box.x + 40 * u, y - 4 * u, box.w - 80 * u, 2 * u);
    font(ctx, 600, size, TEXT_FONT);
    ctx.fillStyle = ink;
    fillLines(ctx, tasks[i]!, box.x + 40 * u, y + 18 * u, size);
    const px = box.x + box.w - 40 * u - pillW;
    const py = y + rowH(i) / 2 - 30 * u;
    roundRect(ctx, px, py, pillW, 60 * u, 30 * u);
    ctx.fillStyle = state === "done" ? C.green : state === "run" ? `${GREEN_SOFT}0.18)` : light ? `${NIGHT_SOFT}0.07)` : `${PAPER_SOFT}0.08)`;
    ctx.fill();
    font(ctx, 700, 30 * u, TEXT_FONT);
    ctx.fillStyle = state === "done" ? (light ? C.paper : C.night) : state === "run" ? (light ? C.greenDeep : C.green) : soft;
    ctx.textAlign = "center";
    ctx.fillText(state === "done" ? "✓ Fait" : state === "run" ? "En cours…" : "En attente", px + pillW / 2, py + 41 * u);
    ctx.textAlign = "left";
    y += rowH(i);
  });
  // Progress of the run.
  const bx = box.x + 40 * u;
  const bw = box.w - 80 * u;
  const by = top + cardH - 50 * u;
  ctx.globalAlpha = A * p;
  roundRect(ctx, bx, by, bw, 12 * u, 6 * u);
  ctx.fillStyle = light ? `${NIGHT_SOFT}0.08)` : `${PAPER_SOFT}0.1)`;
  ctx.fill();
  const fill = clamp01((local - 0.9) / (step * n));
  if (fill > 0) {
    roundRect(ctx, bx, by, bw * fill, 12 * u, 6 * u);
    ctx.fillStyle = C.green;
    ctx.fill();
  }
  font(ctx, 700, 28 * u, TEXT_FONT);
  ctx.fillStyle = soft;
  const count = `${done} / ${n}`;
  ctx.fillText(count, bx + bw - ctx.measureText(count).width, by - 14 * u);
  ctx.restore();
  drawCaption(ctx, f, cap, top + cardH + 40 * u, Math.min(f.duration - 1, 0.9 + n * step));
}

function sceneInbox(ctx: Ctx, scene: Extract<Scene, { type: "inbox" }>, f: Frame) {
  const { box, u, local, w, k, st } = f;
  const A = ctx.globalAlpha;
  const title = titleBlock(ctx, f, scene.title, 0.06);
  const cap = captionBlock(ctx, f, scene.caption);
  const size = 0.042 * w * k;
  const n = scene.items.length;
  const subjects = scene.items.map((t) => paragraph(ctx, t, size, box.w - 190 * u).slice(0, 2));
  const rowH = (i: number) => subjects[i]!.length * size * 1.2 + 56 * u;
  const listH = subjects.reduce((a, _, i) => a + rowH(i), 0);
  const cardH = 100 * u + listH + 30 * u;
  if (shrink(ctx, f, title.h + 40 * u + cardH + 40 * u + cap.h, (g) => sceneInbox(ctx, scene, g))) return;
  const top = place(box, title.h + 40 * u + cardH + 40 * u + cap.h, st.valign);
  drawTitle(ctx, f, title, top);
  const cy = top + title.h + 40 * u;
  const step = pace(f, n, 0.9);
  // On a still carousel page the inbox stays full: the messages waiting are the story.
  const goneAt = (i: number) => (f.still ? Number.POSITIVE_INFINITY : 0.9 + i * step);
  const archive = st.variant === 1;
  ctx.save();
  const p = easeOut(local / 0.5);
  ctx.globalAlpha = A * p;
  roundRect(ctx, box.x, cy, box.w, cardH, 30 * u);
  ctx.fillStyle = `${NIGHT2_SOFT}0.95)`;
  ctx.fill();
  const left = scene.items.filter((_, i) => local < goneAt(i) + 0.45).length;
  font(ctx, 800, 36 * u, TEXT_FONT);
  ctx.fillStyle = C.paper;
  ctx.fillText("Boîte de réception", box.x + 36 * u, cy + 64 * u);
  // The unread counter, going down to zero.
  const badge = left ? String(left) : "✓";
  const bw = Math.max(56 * u, ctx.measureText(badge).width + 30 * u);
  roundRect(ctx, box.x + box.w - 36 * u - bw, cy + 30 * u, bw, 48 * u, 24 * u);
  ctx.fillStyle = C.green;
  ctx.fill();
  ctx.fillStyle = C.night;
  ctx.textAlign = "center";
  ctx.fillText(badge, box.x + box.w - 36 * u - bw / 2, cy + 64 * u);
  ctx.textAlign = "left";
  // Messages leave one by one; the ones below slide up.
  ctx.beginPath();
  ctx.rect(box.x, cy + 96 * u, box.w, cardH - 96 * u);
  ctx.clip();
  let y = cy + 100 * u;
  scene.items.forEach((_, i) => {
    const out = easeInOut((local - goneAt(i)) / 0.45);
    const h = rowH(i) * (1 - (archive ? out : clamp01(out * 1.4 - 0.4)));
    const q = stagger(local, 0.35 + i * 0.08, 0.35);
    if (h > 1 && q > 0) {
      ctx.save();
      ctx.globalAlpha = A * p * q * (archive ? 1 - out : 1);
      const shift = archive ? 0 : out * box.w;
      if (!archive && out > 0) {
        // A green band revealed behind the message as it swipes away.
        ctx.fillStyle = C.green;
        ctx.fillRect(box.x, y, Math.min(shift, box.w), h - 4 * u);
        font(ctx, 800, 30 * u, TEXT_FONT);
        ctx.fillStyle = C.night;
        ctx.fillText("✓ Traité", box.x + 36 * u, y + h / 2 + 10 * u);
      }
      ctx.translate(shift, archive ? -out * 20 * u : 0);
      ctx.beginPath();
      ctx.rect(box.x, y, box.w, h);
      ctx.clip();
      ctx.fillStyle = `${NIGHT2_SOFT}1)`;
      ctx.fillRect(box.x, y, box.w, h);
      ctx.beginPath();
      ctx.arc(box.x + 64 * u, y + 28 * u + size * 0.6, 26 * u, 0, Math.PI * 2);
      ctx.fillStyle = `${PAPER_SOFT}0.16)`;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(box.x + box.w - 50 * u, y + 28 * u + size * 0.6, 9 * u, 0, Math.PI * 2);
      ctx.fillStyle = C.green;
      ctx.fill();
      font(ctx, 600, size, TEXT_FONT);
      ctx.fillStyle = C.paper;
      fillLines(ctx, subjects[i]!, box.x + 112 * u, y + 24 * u, size);
      ctx.fillStyle = `${PAPER_SOFT}0.08)`;
      ctx.fillRect(box.x + 36 * u, y + h - 3 * u, box.w - 72 * u, 2 * u);
      ctx.restore();
    }
    y += h;
  });
  if (!left) {
    const e = stagger(local, goneAt(n - 1) + 0.45, 0.4);
    ctx.globalAlpha = A * e;
    font(ctx, 800, 0.045 * w * k, DISPLAY_FONT);
    ctx.fillStyle = C.green;
    ctx.textAlign = "center";
    ctx.fillText("Boîte vide", box.x + box.w / 2, cy + 100 * u + Math.min(listH, 220 * u) / 2 + 20 * u);
    ctx.textAlign = "left";
  }
  ctx.restore();
  drawCaption(ctx, f, cap, cy + cardH + 40 * u, f.still ? 0 : Math.min(f.duration - 1, goneAt(n - 1) + 0.4));
}

/**
 * A draft to validate (Ben, 10/12): the one thing the tool prepared, readable
 * (the reply types itself in), then its state in a separate badge, so the
 * viewer sees what was made and that nothing has gone out yet.
 */
function sceneDraft(ctx: Ctx, scene: Extract<Scene, { type: "draft" }>, f: Frame) {
  const { box, u, local, w, k, st } = f;
  const A = ctx.globalAlpha;
  const { x, w: bw, h: bh } = box;
  const title = fit(ctx, plain(scene.title), 0.068 * w * k, bw, bh * 0.2, 800, DISPLAY_FONT, 1.08);
  const titleH = title.lines.length * title.size * 1.08;
  const caption = scene.caption ? fit(ctx, plain(scene.caption), 0.042 * w * k, bw, bh * 0.14, 600, TEXT_FONT, 1.25) : null;
  const captionH = caption ? caption.lines.length * caption.size * 1.25 : 0;
  const bodySize = 0.05 * w * k;
  const lines = paragraph(ctx, scene.text, bodySize, bw - 112 * u, 600);
  const badgeSize = 0.04 * w * k;
  const cardH = 110 * u + lines.length * bodySize * 1.32 + 40 * u + badgeSize * 2.1 + 44 * u;
  let top = place(box, titleH + 50 * u + cardH + (caption ? 50 * u + captionH : 0), st.valign);
  drawText(ctx, title.lines, title.size, x, top, 1.08, local, { weight: 800, family: DISPLAY_FONT, align: "left", width: bw, entrance: st.entrance, accent: "color" });
  top += titleH + 50 * u;
  const p = stagger(local, 0.25, 0.55);
  ctx.save();
  ctx.globalAlpha = A * p;
  ctx.translate(0, (1 - p) * 90 * u);
  ctx.shadowColor = "rgba(0,0,0,0.35)";
  ctx.shadowBlur = 40 * u;
  ctx.shadowOffsetY = 18 * u;
  roundRect(ctx, x, top, bw, cardH, 36 * u);
  ctx.fillStyle = C.paper;
  ctx.fill();
  ctx.shadowColor = "transparent";
  const inner = x + 56 * u;
  font(ctx, 700, 0.03 * w * k, TEXT_FONT);
  ctx.fillStyle = `${NIGHT2_SOFT}0.55)`;
  ctx.fillText("Brouillon de réponse", inner, top + 64 * u);
  ctx.fillStyle = `${NIGHT2_SOFT}0.12)`;
  ctx.fillRect(inner, top + 84 * u, bw - 112 * u, 2 * u);
  // The reply types itself in.
  const timing = draftTiming(scene.text.length, f.duration);
  const total = scene.text.length;
  const shown = f.still ? total : Math.floor(total * clamp01((local - timing.typeFrom) / (timing.typeTo - timing.typeFrom)));
  font(ctx, 600, bodySize, TEXT_FONT);
  ctx.fillStyle = C.night;
  let left = shown;
  let ly = top + 110 * u;
  for (const line of lines) {
    const part = line.slice(0, Math.max(0, left));
    if (part) ctx.fillText(part, inner, ly + bodySize);
    left -= line.length + 1;
    ly += bodySize * 1.32;
  }
  // The state, apart from the text: nothing has gone out yet.
  const b = f.still ? 1 : stagger(local, timing.badgeAt, 0.35);
  if (b > 0) {
    font(ctx, 800, badgeSize, TEXT_FONT);
    const bw2 = ctx.measureText(scene.label).width + 96 * u;
    const by = ly + 40 * u;
    ctx.save();
    ctx.globalAlpha = A * p * b;
    ctx.translate(inner + bw2 / 2, by + badgeSize);
    ctx.scale(0.7 + 0.3 * b, 0.7 + 0.3 * b);
    ctx.translate(-(inner + bw2 / 2), -(by + badgeSize));
    roundRect(ctx, inner, by, bw2, badgeSize * 2.1, badgeSize * 1.05);
    ctx.fillStyle = C.night;
    ctx.fill();
    const pulse = f.still ? 1 : 0.6 + 0.4 * Math.abs(Math.sin((local - timing.badgeAt) * 3));
    ctx.beginPath();
    ctx.arc(inner + 38 * u, by + badgeSize * 1.05, 9 * u * pulse, 0, Math.PI * 2);
    ctx.fillStyle = C.green;
    ctx.fill();
    ctx.fillStyle = C.paper;
    ctx.fillText(scene.label, inner + 64 * u, by + badgeSize * 1.42);
    ctx.restore();
  }
  ctx.restore();
  if (caption) {
    top += cardH + 50 * u;
    ctx.save();
    ctx.globalAlpha = A * 0.85;
    drawText(ctx, caption.lines, caption.size, x, top, 1.25, local, { weight: 600, family: TEXT_FONT, align: "left", width: bw, delay: f.still ? 0 : timing.badgeAt + 0.2, step: 0.03, entrance: "rise", accent: "color" });
    ctx.restore();
  }
}

/**
 * A filmed plan in the foreground (Ben, 10/12): the MiniMax clip fills the
 * frame, lit as shot, with at most one short line as a subtitle. Without its
 * clip yet (not generated, or a draft), a clearly marked placeholder says
 * what the plan must show, so the cut can be judged before paying for it.
 */
function sceneShot(ctx: Ctx, scene: Extract<Scene, { type: "shot" }>, f: Frame) {
  const { u, local, h, k } = f;
  // The filmed plan fills the whole frame (fw); its caption is sized on the frame's unit.
  const w = f.fw ?? f.w;
  const tw = f.w;
  if (f.clip) {
    const scale = Math.max(w / f.clip.width, h / f.clip.height) * (1 + 0.04 * clamp01(local / Math.max(1, f.duration)));
    const dw = f.clip.width * scale;
    const dh = f.clip.height * scale;
    ctx.drawImage(f.clip.source, (w - dw) / 2, (h - dh) / 2, dw, dh);
  } else {
    ctx.save();
    ctx.fillStyle = NIGHT_MID;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = PAPER_SOFT + "0.35)";
    ctx.lineWidth = 3 * u;
    ctx.setLineDash([18 * u, 14 * u]);
    ctx.strokeRect(60 * u, 160 * u, w - 120 * u, h - 420 * u);
    ctx.setLineDash([]);
    font(ctx, 800, 30 * u, TEXT_FONT);
    ctx.fillStyle = C.green;
    ctx.fillText("PLAN FILMÉ À GÉNÉRER", 100 * u, 230 * u);
    ctx.fillStyle = PAPER_SOFT + "0.85)";
    const lines = paragraph(ctx, scene.beat?.action || scene.shot || "Plan filmé", 40 * u, w - 200 * u, 600);
    fillLines(ctx, lines.slice(0, 8), 100 * u, 270 * u, 40 * u, 1.3);
    ctx.restore();
  }
  // A soft shade under the subtitle, so it reads on any image.
  const shade = ctx.createLinearGradient(0, h * 0.55, 0, h);
  shade.addColorStop(0, `${NIGHT_SOFT}0)`);
  shade.addColorStop(1, `${NIGHT_SOFT}0.78)`);
  ctx.fillStyle = shade;
  ctx.fillRect(0, h * 0.55, w, h * 0.45);
  if (!scene.caption) return;
  const box = { x: 70 * u, y: h * 0.66, w: w - 140 * u, h: h * 0.14 };
  const c = fit(ctx, plain(scene.caption), 0.058 * tw * k, box.w, box.h, 700, TEXT_FONT, 1.18);
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = 18 * u;
  drawText(ctx, c.lines, c.size, box.x, box.y, 1.18, local, { weight: 700, family: TEXT_FONT, align: "center", width: box.w, delay: 0.15, step: 0.05, entrance: "rise", accent: "color" });
  ctx.restore();
}

function drawScene(ctx: Ctx, scene: Scene, f: Frame) {
  switch (scene.type) {
    case "shot":
      return sceneShot(ctx, scene, f);
    case "draft":
      return sceneDraft(ctx, scene, f);
    case "hook":
    case "statement":
      return sceneHeadline(ctx, scene, f);
    case "figure":
      return sceneFigure(ctx, scene, f);
    case "list":
      return sceneList(ctx, scene, f);
    case "product":
      return sceneProduct(ctx, scene, f);
    case "steps":
      return sceneSteps(ctx, scene, f);
    case "messages":
      return sceneMessages(ctx, scene, f);
    case "beforeafter":
      return sceneBeforeAfter(ctx, scene, f);
    case "riskmatrix":
      return sceneRiskMatrix(ctx, scene, f);
    case "chart":
      return sceneChart(ctx, scene, f);
    case "compare":
      return sceneCompare(ctx, scene, f);
    case "timeline":
      return sceneTimeline(ctx, scene, f);
    case "decision":
      return sceneDecision(ctx, scene, f);
    case "domains":
      return sceneDomains(ctx, scene, f);
    case "flow":
      return sceneFlow(ctx, scene, f);
    case "dashboard":
      return sceneDashboard(ctx, scene, f);
    case "inbox":
      return sceneInbox(ctx, scene, f);
    case "cta":
      return sceneCta(ctx, scene, f);
  }
}

// --- Camera and transitions -----------------------------------------------

/** Entrances that uncover the new plan over the previous one, and how long they take to be seen. */
const MASKING = new Set<Transition>(["wipe", "iris", "slices"]);
const MASK_SECONDS = 0.8;

function applyCamera(ctx: Ctx, camera: SceneStyle["camera"], x: number, w: number, h: number, u: number) {
  const e = easeInOut(x);
  const zoom = (s: number) => {
    ctx.translate(w / 2, h * 0.45);
    ctx.scale(s, s);
    ctx.translate(-w / 2, -h * 0.45);
  };
  if (camera === "pushIn") zoom(1 + 0.05 * e);
  else if (camera === "pullOut") zoom(1.06 - 0.06 * e);
  else if (camera === "driftLeft") ctx.translate((0.5 - e) * 36 * u, 0);
  else if (camera === "driftRight") ctx.translate((e - 0.5) * 36 * u, 0);
  else if (camera === "rise") ctx.translate(0, (1 - e) * 40 * u);
}

/** How a scene comes in (p: 0 → 1). Returns an overlay to draw once the scene is drawn. */
function applyIn(ctx: Ctx, kind: Transition, p: number, w: number, h: number, u: number): (() => void) | null {
  if (p >= 1) return null;
  switch (kind) {
    case "pushLeft":
      ctx.translate((1 - p) * w * 0.4, 0);
      ctx.globalAlpha *= Math.sqrt(p);
      return null;
    case "pushUp":
      ctx.translate(0, (1 - p) * h * 0.22);
      ctx.globalAlpha *= p;
      return null;
    case "zoom":
      ctx.translate(w / 2, h / 2);
      ctx.scale(0.82 + 0.18 * p, 0.82 + 0.18 * p);
      ctx.translate(-w / 2, -h / 2);
      ctx.globalAlpha *= p;
      return null;
    case "wipe":
      ctx.beginPath();
      ctx.rect(0, 0, w * p, h);
      ctx.clip();
      return () => {
        ctx.fillStyle = C.green;
        ctx.fillRect(w * p - 7 * u, 0, 14 * u, h);
      };
    case "iris": {
      const r = Math.hypot(w, h) * 0.55 * p;
      ctx.beginPath();
      ctx.arc(w / 2, h * 0.45, r, 0, Math.PI * 2);
      ctx.clip();
      // The circle's edge, so the opening reads as one.
      return () => {
        ctx.strokeStyle = C.green;
        ctx.lineWidth = 6 * u;
        ctx.beginPath();
        ctx.arc(w / 2, h * 0.45, r, 0, Math.PI * 2);
        ctx.stroke();
      };
    }
    case "slices": {
      const bands = 6;
      ctx.beginPath();
      for (let i = 0; i < bands; i++) {
        const q = clamp01(p * 1.6 - i * 0.12);
        const bw = w * q;
        ctx.rect(i % 2 ? w - bw : 0, (h / bands) * i, bw, h / bands + 1);
      }
      ctx.clip();
      return null;
    }
    case "cut":
      return null;
    case "whip": {
      // A fast swipe: the plan arrives from the right with streaks across it.
      ctx.translate((1 - p) * w * 0.9, 0);
      return () => {
        ctx.globalAlpha = (1 - p) * 0.5;
        ctx.fillStyle = C.paper;
        for (let i = 0; i < 9; i++) ctx.fillRect(0, h * ((i * 0.113 + 0.04) % 1), w, 3 * u);
        ctx.globalAlpha = 1;
      };
    }
    case "rewind": {
      // A step back in time: the plan slides in from the left under scan lines and a « ◀◀ ».
      ctx.translate(-(1 - p) * w * 0.35, 0);
      ctx.globalAlpha *= 0.4 + 0.6 * p;
      return () => {
        ctx.globalAlpha = (1 - p) * 0.35;
        ctx.fillStyle = C.night;
        for (let y = 0; y < h; y += 9 * u) ctx.fillRect(0, y, w, 3 * u);
        ctx.globalAlpha = 1 - p;
        font(ctx, 800, 64 * u, DISPLAY_FONT);
        ctx.fillStyle = C.paper;
        ctx.fillText("◀◀", w - 200 * u, 150 * u);
        ctx.globalAlpha = 1;
      };
    }
    case "flash":
      ctx.globalAlpha *= p;
      return () => {
        ctx.globalAlpha = (1 - p) * 0.22;
        ctx.fillStyle = C.green;
        ctx.fillRect(0, 0, w, h);
        ctx.globalAlpha = 1;
      };
    default:
      ctx.translate(0, (1 - p) * 40 * u);
      ctx.globalAlpha *= p;
      return null;
  }
}

/** How a scene goes out (p: 1 → 0), in the direction the next scene comes in. */
function applyOut(ctx: Ctx, kind: Transition | undefined, p: number, w: number, h: number, u: number) {
  // A masking entrance covers this plan: it stays in place until it is covered.
  if (p >= 1 || kind === "cut" || (kind && MASKING.has(kind))) return;
  const q = 1 - p;
  if (kind === "pushLeft") ctx.translate(-q * w * 0.4, 0);
  else if (kind === "whip") ctx.translate(-q * w * 0.9, 0);
  else if (kind === "rewind") ctx.translate(q * w * 0.35, 0);
  else if (kind === "pushUp") ctx.translate(0, -q * h * 0.22);
  else if (kind === "zoom") {
    ctx.translate(w / 2, h / 2);
    ctx.scale(1 + 0.15 * q, 1 + 0.15 * q);
    ctx.translate(-w / 2, -h / 2);
  } else ctx.translate(0, -q * 30 * u);
  ctx.globalAlpha *= p;
}

/** The look of a storyboard, worked out once per storyboard object. */
const styles = new WeakMap<Storyboard, VideoStyle>();
export function videoStyle(storyboard: Storyboard): VideoStyle {
  let vs = styles.get(storyboard);
  if (!vs) {
    vs = stagedStyle(storyboard);
    styles.set(storyboard, vs);
  }
  return vs;
}

/** A frame of a background clip, ready to draw. */
export type ClipFrame = { source: CanvasImageSource; width: number; height: number };

/**
 * « Les deux » (Ben, 28/11): a MiniMax clip behind the scene, cropped to
 * fill the frame, under a night-blue veil so the text keeps the contrast of
 * the brand background; darker at the bottom for the signature line.
 */
function drawClip(ctx: Ctx, frame: ClipFrame, w: number, h: number, alpha: number) {
  const scale = Math.max(w / frame.width, h / frame.height);
  const dw = frame.width * scale;
  const dh = frame.height * scale;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.drawImage(frame.source, (w - dw) / 2, (h - dh) / 2, dw, dh);
  ctx.fillStyle = `${NIGHT_SOFT}0.58)`;
  ctx.fillRect(0, 0, w, h);
  const veil = ctx.createLinearGradient(0, 0, 0, h);
  veil.addColorStop(0, `${NIGHT_SOFT}0.35)`);
  veil.addColorStop(0.3, `${NIGHT_SOFT}0)`);
  veil.addColorStop(0.62, `${NIGHT_SOFT}0.1)`);
  veil.addColorStop(1, `${NIGHT_SOFT}0.92)`);
  ctx.fillStyle = veil;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

/**
 * One frame of the animation at time t (seconds). `clipFrame` gives the
 * frame of the scene's background clip, when it has one and it is loaded.
 */
export function drawFrame(ctx: Ctx, storyboard: Storyboard, kit: MotionKit, width: number, height: number, t: number, clipFrame?: (sceneIndex: number) => ClipFrame | null) {
  setPalette(kit);
  const { u, unit, box, k, band } = frameLayout(storyboard, width, height, false);
  const vs = videoStyle(storyboard);
  PACE = vs.pace ?? 1;
  const clock = sceneAt(storyboard.scenes.map((s) => s.seconds), t);
  ctx.save();
  ctx.textAlign = "left";
  drawBackground(ctx, width, height, t, clock.progress, vs);
  const scene = storyboard.scenes[clock.index];
  const foreground = scene?.type === "shot";
  const clip = scene?.clip ? clipFrame?.(clock.index) ?? null : null;
  const st = vs.scenes[clock.index];
  // How the plan comes in (Ben, 11/12): the first plan too when its entrance is set by hand. A masking
  // entrance (circle, shutter, slats) uncovers the new plan over the previous one, held on its last frame.
  const mask = Boolean(st && MASKING.has(st.transition));
  const inP = easeOut(clock.local / (mask ? MASK_SECONDS : 0.55));
  const entering = Boolean(scene && st) && (clock.index > 0 || Boolean(scene?.transition)) && inP < 1;
  const under = entering && mask && clock.index > 0;
  if (under) {
    const prev = storyboard.scenes[clock.index - 1]!;
    const pst = vs.scenes[clock.index - 1]!;
    const pclip = prev.clip ? clipFrame?.(clock.index - 1) ?? null : null;
    if (prev.type !== "shot" || pclip) {
      ctx.save();
      if (pclip && prev.type !== "shot") drawClip(ctx, pclip, width, height, 1);
      drawScene(ctx, prev, { box, u, local: prev.seconds, duration: prev.seconds, w: unit, fw: width, h: height, k, st: pst, t, clip: pclip });
      ctx.restore();
    }
  }
  // A background clip sits under the brand veil; a filmed plan is drawn by its scene, in the foreground.
  if (clip && !foreground && !under) drawClip(ctx, clip, width, height, Math.min(clamp01(clock.local / 0.35), easeOut(clock.exit) * 0.6 + 0.4));
  if (!foreground) drawFooter(ctx, kit, width, height, u, clock.progress);
  if (scene && st) {
    ctx.save();
    const overlay = entering ? applyIn(ctx, st.transition, inP, width, height, u) : null;
    // Inside the mask the new plan covers the old one: its own background, clip and footer.
    if (under) {
      drawBackground(ctx, width, height, t, clock.progress, vs);
      if (clip && !foreground) drawClip(ctx, clip, width, height, 1);
      if (!foreground) drawFooter(ctx, kit, width, height, u, clock.progress);
    }
    applyOut(ctx, vs.scenes[clock.index + 1]?.transition, easeOut(clock.exit), width, height, u);
    applyCamera(ctx, st.camera, clock.duration ? clock.local / clock.duration : 0, width, height, u);
    drawScene(ctx, scene, { box, u, local: clock.local, duration: clock.duration, w: unit, fw: width, h: height, k, st, t, clip });
    ctx.restore();
    if (foreground) drawFooter(ctx, kit, width, height, u, clock.progress);
    if (overlay) {
      ctx.save();
      overlay();
      ctx.restore();
    }
  }
  if (band) drawCaption2(ctx, captionAt(storyboard, t), band, u);
  ctx.restore();
}

/**
 * Where a frame's scene sits (rapport studio vidéo, piste 5): sizes follow
 * the frame's shorter side, so 16:9 reads like the others; with captions,
 * the scene leaves them a band above the footer, inside the zone the
 * platform's interface leaves free. Without captions, every format keeps
 * the layout it always had.
 */
function frameLayout(storyboard: Storyboard, width: number, height: number, still: boolean) {
  const unit = Math.min(width, height);
  const u = unit / 1080;
  const pad = 80 * u;
  const top = (still ? 150 : height > width ? 200 : 110) * u;
  const bottom = height - pad - 78 * u - 90 * u;
  const k = height >= width * 1.5 ? 1.18 : 1;
  if (!storyboard.subtitles || still) return { u, unit, k, band: null, box: { x: pad, y: top, w: width - 2 * pad, h: bottom - top } };
  const safe = FORMAT_RULES[formatOf(width, height)].safe;
  const left = Math.max(pad, safe.left * width);
  const right = Math.max(pad, safe.right * width);
  const bandH = 130 * u;
  const bandBottom = Math.min(height - pad - 78 * u - 24 * u, height * (1 - safe.bottom));
  const band = { x: left, y: bandBottom - bandH, w: width - left - right, h: bandH };
  return { u, unit, k, band, box: { x: left, y: top, w: width - left - right, h: Math.min(bottom, band.y - 20 * u) - top } };
}

/** The format a canvas size draws: the one of the nearest shape. */
function formatOf(width: number, height: number): MotionFormat {
  const ratio = width / height;
  return (Object.keys(MOTION_FORMATS) as MotionFormat[]).reduce((best, f) => (Math.abs(MOTION_FORMATS[f].width / MOTION_FORMATS[f].height - ratio) < Math.abs(MOTION_FORMATS[best].width / MOTION_FORMATS[best].height - ratio) ? f : best));
}

/** A burned-in caption: the words being heard, on a dark band in the brand's colours, at most two lines. */
function drawCaption2(ctx: Ctx, text: string | null, band: Box, u: number) {
  if (!text) return;
  let size = 42 * u;
  let lines: string[] = [];
  for (;;) {
    ctx.font = `700 ${Math.round(size)}px "${TEXT_FONT}", system-ui, sans-serif`;
    lines = wrapWords(plain(text), band.w - 60 * u, (q) => ctx.measureText(q).width, size * 0.26).map((l) => l.map((wd) => wd.text).join(" "));
    if (lines.length <= 2 || size <= 28 * u) break;
    size *= 0.9;
  }
  lines = lines.slice(0, 2);
  const lh = size * 1.22;
  const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
  const pw = Math.min(band.w, widest + 56 * u);
  const ph = lines.length * lh + 28 * u;
  const x = band.x + (band.w - pw) / 2;
  const y = band.y + band.h - ph;
  ctx.save();
  ctx.globalAlpha = 1;
  roundRect(ctx, x, y, pw, ph, 18 * u);
  ctx.fillStyle = `${NIGHT_SOFT}0.82)`;
  ctx.fill();
  ctx.fillStyle = C.paper;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  lines.forEach((l, i) => ctx.fillText(l, band.x + band.w / 2, y + 14 * u + size * 0.92 + i * lh));
  ctx.restore();
}

/**
 * One page of a LinkedIn carousel (Ben, 07/12): a scene of the storyboard,
 * drawn once everything in it has arrived, on the video's own background
 * and style, with its page number and, but on the last page, an arrow that
 * invites to swipe. The signature line fills page after page.
 */
export function drawCarouselPage(ctx: Ctx, storyboard: Storyboard, kit: MotionKit, width: number, height: number, index: number) {
  drawStill(ctx, storyboard, kit, width, height, index, true);
}

/**
 * A scene as the still visual of a post (Ben, 08/12): a diagram that
 * explains, instead of a photograph that illustrates. The same settled
 * drawing as a carousel page, at the channel's size, without page number
 * or arrow; the signature line is full.
 */
export function drawSceneStill(ctx: Ctx, storyboard: Storyboard, kit: MotionKit, width: number, height: number, index: number) {
  drawStill(ctx, storyboard, kit, width, height, index, false);
}

function drawStill(ctx: Ctx, storyboard: Storyboard, kit: MotionKit, width: number, height: number, index: number, paged: boolean) {
  setPalette(kit);
  const { u, unit, box, k } = frameLayout(storyboard, width, height, true);
  const vs = videoStyle(storyboard);
  PACE = vs.pace ?? 1;
  const scene = storyboard.scenes[index];
  const st = vs.scenes[index];
  if (!scene || !st) return;
  const n = storyboard.scenes.length;
  const progress = !paged ? 1 : n > 1 ? index / (n - 1) : 1;
  ctx.save();
  ctx.textAlign = "left";
  drawBackground(ctx, width, height, index * 3.1, progress, vs);
  drawFooter(ctx, kit, width, height, u, progress);
  const pad = 80 * u;
  // Settled: every part of the scene has arrived; no camera, no transition.
  const settled = { ...st, entrance: st.entrance === "type" ? ("rise" as const) : st.entrance };
  drawScene(ctx, scene, { box, u, local: scene.seconds + 4, duration: scene.seconds, w: unit, fw: width, h: height, k, st: settled, t: index * 3.1, still: true });
  if (!paged) {
    ctx.restore();
    return;
  }
  // Page number, top right.
  font(ctx, 800, 30 * u, TEXT_FONT);
  ctx.fillStyle = C.green;
  const label = `${String(index + 1).padStart(2, "0")} / ${String(n).padStart(2, "0")}`;
  ctx.fillText(label, width - pad - ctx.measureText(label).width, pad + 10 * u);
  if (index < n - 1) {
    // The swipe invitation, bottom right, between the scene and the signature line.
    const label2 = index === 0 ? "Faites glisser" : "";
    font(ctx, 700, 26 * u, TEXT_FONT);
    const tw = label2 ? ctx.measureText(label2).width + 24 * u : 0;
    const r = 26 * u;
    const cy = height - pad - 78 * u - 52 * u;
    const cx = width - pad - r;
    if (label2) {
      ctx.globalAlpha = 0.8;
      ctx.fillStyle = C.paper;
      ctx.fillText(label2, cx - r - tw, cy + 9 * u);
      ctx.globalAlpha = 1;
    }
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = C.green;
    ctx.fill();
    ctx.strokeStyle = C.night;
    ctx.lineWidth = 5 * u;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(cx - 10 * u, cy);
    ctx.lineTo(cx + 10 * u, cy);
    ctx.moveTo(cx + 2 * u, cy - 8 * u);
    ctx.lineTo(cx + 10 * u, cy);
    ctx.lineTo(cx + 2 * u, cy + 8 * u);
    ctx.stroke();
  }
  ctx.restore();
}
