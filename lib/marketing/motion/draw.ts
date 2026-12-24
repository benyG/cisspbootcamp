import { type BrandWorld, DEFAULT_MOTION_FONTS, DEFAULT_MOTION_PALETTE, type MotionFonts, type MotionPalette, isLight, mixHex, rgbaPrefix } from "./kit";
import { type Ground, PRODUCT_SCENE_TYPES } from "./product-scenes";
import { type AnySceneType, CISSP_DOMAINS, type CameraMove, MOTION_FORMATS, type MotionFormat, type Risk, type Scene, type Storyboard, type Trend, ownsFrame } from "./storyboard";
import { FORMAT_RULES } from "./formats";
import { captionAt } from "./voice";
import { type WordTime, clampTo, easeOutCubic, runFree, wordTimes, whenSaid } from "./free-scene";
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

/**
 * What changes from one brand to the other (brand-kit.v1, lib/marketing/motion/kit.ts):
 * the signature line, the colours and the faces. Without palette or fonts, a
 * video keeps the colours and faces it always had.
 */
export type MotionKit = {
  signature: string;
  domain: string;
  /** One dot per day of a programme on the signature line; 0 for a brand without programme days. */
  dots: number;
  /** The brand id of an external brand's kit (absent for this platform's own brands). */
  brandId?: string;
  palette?: MotionPalette;
  fonts?: MotionFonts;
  /** The language of the words the templates add themselves (« Avant », « Faites glisser »…): the kit's first language. */
  language?: "fr" | "en";
  /** The brand's logo file (public https URL from its kit); prepareKit (export.ts) loads it into `logo`. */
  logoUrl?: string;
  /** The loaded logo, drawn before the signature. */
  logo?: { source: CanvasImageSource; width: number; height: number } | null;
  /** A brand with extensions (grounds, mascot, product scenes): what its kit adds (kit.ts brandWorld). */
  world?: BrandWorld;
  /** The world's files, loaded by prepareKit: the logo for each ground and the mascot. */
  logos?: Partial<Record<"dark" | "light", Img>>;
  mascot?: Img | null;
};

type Img = { source: CanvasImageSource; width: number; height: number };

export const DISPLAY_FONT = DEFAULT_MOTION_FONTS.display;
export const TEXT_FONT = DEFAULT_MOTION_FONTS.text;

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
type Word = { text: string; green: boolean };
type Box = { x: number; y: number; w: number; h: number };
/** What every scene template receives. */
/** w is the frame's size unit (its shorter side: the width but in 16:9), fw its full width. */
type Frame = { box: Box; u: number; local: number; duration: number; w: number; fw?: number; h: number; k: number; st: SceneStyle; t: number; fitted?: boolean; still?: boolean; clip?: ClipFrame | null; words?: WordTime[] };

// The brand of the frame being drawn (applyKit): drawing is synchronous, one frame at a time.
let C: MotionPalette = DEFAULT_MOTION_PALETTE;
let F: MotionFonts = DEFAULT_MOTION_FONTS;
let GREEN_SOFT = rgbaPrefix(C.green);
let PAPER_SOFT = rgbaPrefix(C.paper);
let NIGHT_SOFT = rgbaPrefix(C.night);
let NIGHT2_SOFT = rgbaPrefix(C.night2);

/** The few words the templates write themselves, in the brand's language. */
const UI = {
  fr: { before: "Avant", after: "Après", running: "En marche", shot: "Plan filmé", swipe: "Faites glisser", likelihood: "Probabilité →", impact: "Impact →", go: "C'est parti →", live: "Topologie en direct", zones: ["PUBLIC", "DMZ", "INTERNE"], accepted: "Drapeau validé", cast: "Rôles", path: "Chemin d'attaque", verified: "Badge vérifié" },
  en: { before: "Before", after: "After", running: "Running", shot: "Filmed shot", swipe: "Swipe", likelihood: "Likelihood →", impact: "Impact →", go: "Let's go →", live: "Live topology", zones: ["PUBLIC", "DMZ / VPN", "INTERNAL"], accepted: "Flag accepted", cast: "Cast", path: "Attack path", verified: "Valid credential" },
} as const;
let T: (typeof UI)[keyof typeof UI] = UI.fr;

// The kit and world of the frame being drawn (another brand's world: grounds, logos, mascot).
let K: MotionKit | null = null;
let W: BrandWorld | null = null;

function setPalette(p: MotionPalette) {
  C = p;
  GREEN_SOFT = rgbaPrefix(C.green);
  PAPER_SOFT = rgbaPrefix(C.paper);
  NIGHT_SOFT = rgbaPrefix(C.night);
  NIGHT2_SOFT = rgbaPrefix(C.night2);
}

function applyKit(kit: MotionKit) {
  T = UI[kit.language ?? "fr"];
  F = kit.fonts ?? DEFAULT_MOTION_FONTS;
  K = kit;
  W = kit.world ?? null;
  setPalette(kit.palette ?? DEFAULT_MOTION_PALETTE);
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
  if (kit.world && !kit.world.signature) return drawWorldFooter(ctx, kit, w, h, u, progress);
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
  // The brand's logo before the signature, when its kit has one (loaded by the drawing page).
  let signX = pad;
  const logo = kit.world ? groundLogo() : kit.logo;
  if (logo && logo.width > 0 && logo.height > 0) {
    const lh = 44 * u;
    const lw = Math.min((logo.width / logo.height) * lh, 220 * u);
    ctx.drawImage(logo.source, pad, h - pad - lh * 0.82, lw, lh);
    signX = pad + lw + 18 * u;
  }
  font(ctx, 600, 36 * u, F.text);
  // A long signature (another brand's) gets smaller rather than run into the address, and the address
  // gives way before they overlap. The address's width at its size: text widths scale with the size.
  const room = w - pad - (ctx.measureText(kit.domain).width * 26) / 36 - 24 * u - signX;
  const sw = ctx.measureText(kit.signature).width;
  let showDomain = true;
  if (sw > room) {
    font(ctx, 600, Math.max(24 * u, (36 * u * room) / sw), F.text);
    showDomain = ctx.measureText(kit.signature).width <= room;
  }
  ctx.fillStyle = C.paper;
  ctx.fillText(kit.signature, signX, h - pad);
  if (showDomain) {
    font(ctx, 600, 26 * u, F.text);
    ctx.globalAlpha = 0.7;
    const dw = ctx.measureText(kit.domain).width;
    ctx.fillText(kit.domain, w - pad - dw, h - pad);
    ctx.globalAlpha = 1;
  }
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
  const { size, lines } = fit(ctx, words, start, box.w - inset * (panel ? 2 : 1), box.h * 0.75, 800, F.display, lh);
  const height = lines.length * size * lh;
  const top = place(box, height + (panel ? 112 * u : 0), st.valign) + (panel ? 56 * u : 0);
  const left = box.x + (panel ? inset : 0);
  if (hook && st.variant === 1 && scene.keyword.trim()) {
    // The keyword, huge and faint, drifting behind the line.
    const key = scene.keyword.trim();
    ctx.save();
    font(ctx, 800, w * 0.34, F.display);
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
    font(ctx, 800, size * 2.2, F.display);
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
  drawText(ctx, lines, size, left + (panel ? 0 : inset), top, lh, local, { weight: 800, family: F.display, align: panel || quote || !hook ? "left" : st.align, width: box.w - inset * (panel ? 2 : 1), entrance: st.entrance, accent: st.accent });
}

function sceneFigure(ctx: Ctx, scene: Extract<Scene, { type: "figure" }>, f: Frame) {
  const { box, u, local, w, k, st } = f;
  const ring = st.variant === 1;
  const center = ring || st.align === "center";
  const shown = countUp(scene.value, clamp01(local / 1.1));
  let size = (ring ? 0.17 : 0.3) * w;
  font(ctx, 800, size, F.display);
  const full = ctx.measureText(scene.value).width;
  const room = ring ? box.w * 0.5 : box.w;
  if (full > room) size *= room / full;
  const label = fit(ctx, plain(scene.label), 0.058 * w * k, box.w, box.h * 0.3, 600, F.text, 1.2);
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
    font(ctx, 800, size, F.display);
    ctx.globalAlpha *= p;
    ctx.fillStyle = C.paper;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(shown, rx, ry + (1 - p) * 30 * u);
  } else {
    font(ctx, 800, size, F.display);
    ctx.globalAlpha *= p;
    ctx.fillStyle = C.green;
    ctx.textAlign = center ? "center" : "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillText(shown, center ? box.x + box.w / 2 : box.x, top + size * 0.86 + (1 - p) * 40 * u);
  }
  ctx.restore();
  drawText(ctx, label.lines, label.size, box.x, top + (ring ? disc : size) + 40 * u, 1.2, local, { weight: 600, family: F.text, align: center ? "center" : "left", width: box.w, delay: 0.5, step: 0.04, entrance: st.entrance === "type" ? "rise" : st.entrance, accent: "color" });
}

function sceneList(ctx: Ctx, scene: Extract<Scene, { type: "list" }>, f: Frame) {
  const { box, u, local, w, k, st } = f;
  const A = ctx.globalAlpha;
  const title = fit(ctx, plain(scene.title), 0.075 * w * k, box.w, box.h * 0.28, 800, F.display, 1.08);
  const itemSize = 0.05 * w * k;
  const cards = st.variant === 2;
  font(ctx, 600, itemSize, F.text);
  const indent = cards ? 60 * u : 92 * u;
  const itemLines = scene.items.map((item) => wrapWords(plain(item), box.w - indent - (cards ? 40 * u : 0), (s) => ctx.measureText(s).width, itemSize * 0.26));
  const rowGap = cards ? 30 * u : 44 * u;
  const itemsHeight = itemLines.reduce((sum, l) => sum + l.length * itemSize * 1.2 + rowGap + (cards ? 44 * u : 0), 0);
  const titleH = title.lines.length * title.size * 1.08;
  const height = titleH + 60 * u + itemsHeight;
  let top = place(box, height, st.valign);
  drawText(ctx, title.lines, title.size, box.x, top, 1.08, local, { weight: 800, family: F.display, align: st.align, width: box.w, entrance: st.entrance, accent: "color" });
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
      font(ctx, 800, itemSize * 1.25, F.display);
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
    font(ctx, 600, itemSize, F.text);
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
  const title = fit(ctx, plain(scene.title), 0.068 * w * k, bw, bh * 0.2, 800, F.display, 1.08);
  const titleH = title.lines.length * title.size * 1.08;
  const caption = fit(ctx, plain(scene.caption), 0.042 * w * k, bw, bh * 0.16, 600, F.text, 1.25);
  const captionH = caption.lines.length * caption.size * 1.25;
  const want = (r: number) => 120 * u + r * 1.37 + scene.rows.length * r * 2.1 + 30 * u + r * 2 + 48 * u;
  const room = bh - titleH - captionH - 180 * u;
  const s = Math.min(k, room / want(0.038 * w));
  const rowSize = 0.038 * w * s;
  const cardH = want(rowSize);
  let top = place(box, titleH + 50 * u + cardH + 50 * u + captionH, st.valign);
  drawText(ctx, title.lines, title.size, x, top, 1.08, local, { weight: 800, family: F.display, align: "left", width: bw, entrance: st.entrance, accent: "color" });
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
  font(ctx, 800, headSize, F.display);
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
    font(ctx, 600, rowSize, F.text);
    ctx.fillStyle = C.night2;
    ctx.fillText(row, inner + 40 * u, ry + rowSize * 1.22);
    ry += rowSize * 2.1;
  });
  ctx.globalAlpha = A * p * stagger(local, 0.85 + scene.rows.length * 0.25, 0.4);
  const bSize = rowSize * 1.05;
  font(ctx, 800, bSize, F.text);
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
  drawText(ctx, caption.lines, caption.size, x, top, 1.25, local, { weight: 600, family: F.text, align: "left", width: bw, delay: 1.0, step: 0.03, entrance: "rise", accent: "color" });
  ctx.restore();
}

/** A path of steps: a line that draws itself from node to node, each label arriving with its node. */
function sceneSteps(ctx: Ctx, scene: Extract<Scene, { type: "steps" }>, f: Frame) {
  const { box, u, local, w, k, st } = f;
  const A = ctx.globalAlpha;
  const title = fit(ctx, plain(scene.title), 0.07 * w * k, box.w, box.h * 0.24, 800, F.display, 1.08);
  const titleH = title.lines.length * title.size * 1.08;
  const n = scene.items.length;
  const labelSize = 0.046 * w * k;
  const rowH = Math.min(150 * u * k, (box.h - titleH - 80 * u) / n);
  const height = titleH + 70 * u + rowH * n;
  const top = place(box, height, st.valign);
  drawText(ctx, title.lines, title.size, box.x, top, 1.08, local, { weight: 800, family: F.display, align: st.align, width: box.w, entrance: st.entrance, accent: "color" });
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
      font(ctx, 800, (rowH - 16 * u) * 0.5, F.display);
      ctx.fillStyle = i === n - 1 ? C.night : C.green;
      ctx.textBaseline = "middle";
      ctx.fillText(String(i + 1).padStart(2, "0"), cx + 28 * u, cy + (rowH - 16 * u) / 2);
      font(ctx, 700, labelSize, F.text);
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
    font(ctx, 800, 30 * u, F.display);
    ctx.fillStyle = C.green;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(i + 1), nodeX(i), nodeY(i) + 1 * u);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    font(ctx, 600, labelSize, F.text);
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
  font(ctx, 600, size, F.text);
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
    font(ctx, 800, 34 * u, F.text);
    ctx.fillStyle = C.paper;
    ctx.fillText(scene.title, fx + 104 * u, top + 68 * u);
    ctx.restore();
  } else {
    ctx.save();
    ctx.globalAlpha = A * stagger(local, 0, 0.4);
    font(ctx, 800, 30 * u, F.text);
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
        font(ctx, 600, 28 * u, F.text);
        ctx.fillStyle = C.night2;
        ctx.fillText(scene.title, fx + 90 * u, y + 58 * u);
        const tw = ctx.measureText("maintenant").width;
        ctx.globalAlpha = A * p * 0.6;
        ctx.fillText("maintenant", fx + frameW - 28 * u - tw, y + 56 * u);
        ctx.globalAlpha = A * p;
        font(ctx, 600, size, F.text);
        ctx.fillStyle = C.night;
        lines.forEach((line, li) => ctx.fillText(line.map((wd) => wd.text).join(" "), fx + 28 * u, y + 96 * u + size * 0.9 + li * size * 1.25));
      } else {
        const widest = Math.max(...lines.map((line) => ctx.measureText(line.map((wd) => wd.text).join(" ")).width));
        ctx.translate(fx + 36 * u, y + bh);
        ctx.scale(0.7 + 0.3 * p, 0.7 + 0.3 * p);
        roundRect(ctx, 0, -bh, widest + 48 * u, bh, 30 * u);
        ctx.fillStyle = i % 2 === 0 ? C.paper : C.green;
        ctx.fill();
        font(ctx, 600, size, F.text);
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
  const title = fit(ctx, plain(scene.title), 0.068 * w * k, box.w, box.h * 0.22, 800, F.display, 1.08);
  const titleH = title.lines.length * title.size * 1.08;
  const size = 0.04 * w * k;
  const colW = st.variant === 0 ? (box.w - 30 * u) / 2 : box.w;
  font(ctx, 600, size, F.text);
  const wrapAll = (items: string[]) => items.map((t) => wrapWords(plain(t), colW - 90 * u, (s) => ctx.measureText(s).width, size * 0.26));
  const before = wrapAll(scene.items);
  const after = wrapAll(scene.rows);
  const listH = (ls: Word[][][]) => ls.reduce((a, l) => a + l.length * size * 1.25 + 34 * u, 0);
  const cardH = 120 * u + Math.max(listH(before), listH(after)) + 30 * u;
  const top = place(box, titleH + 60 * u + cardH, st.valign);
  drawText(ctx, title.lines, title.size, box.x, top, 1.08, local, { weight: 800, family: F.display, align: st.align, width: box.w, entrance: st.entrance, accent: "color" });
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
    font(ctx, 800, 30 * u, F.text);
    ctx.fillStyle = good ? C.green : `${PAPER_SOFT}0.6)`;
    ctx.fillText(label.toUpperCase(), x + 36 * u, cy + 66 * u);
    let ly = cy + 120 * u;
    font(ctx, 600, size, F.text);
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
    card(box.x, T.before, before, false, stagger(local, 0.25, 0.5));
    const wipe = easeInOut((local - turn) / 0.8);
    if (wipe > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(box.x + colW + 30 * u, cy - 10 * u, colW * wipe + 10 * u, cardH + 20 * u);
      ctx.clip();
      card(box.x + colW + 30 * u, T.after, after, true, 1);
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
    card(box.x, showAfter ? T.after : T.before, showAfter ? after : before, showAfter, stagger(local, 0.25, 0.5));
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
  const title = fit(ctx, plain(scene.title), 0.064 * w * k, box.w, box.h * 0.18, 800, F.display, 1.08);
  const titleH = title.lines.length * title.size * 1.08;
  const caption = fit(ctx, plain(scene.caption), 0.04 * w * k, box.w, box.h * 0.14, 600, F.text, 1.25);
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
  drawText(ctx, title.lines, title.size, box.x, top, 1.08, local, { weight: 800, family: F.display, align: st.align, width: box.w, entrance: st.entrance, accent: "color" });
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
  font(ctx, 600, 30 * u, F.text);
  ctx.fillStyle = `${PAPER_SOFT}0.75)`;
  ctx.fillText(T.likelihood, gx, gy + grid + 44 * u);
  ctx.save();
  ctx.translate(gx - 22 * u, gy + grid);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText(T.impact, 0, 0);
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
    font(ctx, 800, 30 * u, F.display);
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
    font(ctx, 800, legendSize, F.text);
    ctx.fillStyle = i === worst ? C.green : C.paper;
    ctx.fillText(`${i + 1}.`, lx + (1 - p) * 20 * u, ly + legendSize);
    font(ctx, 600, legendSize, F.text);
    ctx.fillStyle = C.paper;
    ctx.fillText(r.label, lx + legendSize * 1.8 + (1 - p) * 20 * u, ly + legendSize);
    ly += legendSize * 1.5;
  });
  ctx.restore();
  drawText(ctx, caption.lines, caption.size, box.x, side ? gy + grid + axis + 20 * u : ly + 30 * u, 1.25, local, { weight: 600, family: F.text, align: "left", width: box.w, delay: 1.5 + scene.cells.length * 0.35, step: 0.03, entrance: "rise", accent: "color" });
}

function sceneCta(ctx: Ctx, scene: Extract<Scene, { type: "cta" }>, f: Frame) {
  const { box, u, local, w, k, st } = f;
  const A = ctx.globalAlpha;
  const { x, w: bw } = box;
  const center = st.align === "center";
  const head = fit(ctx, plain(scene.text), 0.085 * w * k, bw, box.h * 0.4, 800, F.display, 1.08);
  const headH = head.lines.length * head.size * 1.08;
  const bSize = 0.052 * w * k;
  const pillH = bSize * 2.1;
  const height = headH + 70 * u + pillH + 60 * u + 0.045 * w * k;
  let top = place(box, height, st.valign);
  drawText(ctx, head.lines, head.size, x, top, 1.08, local, { weight: 800, family: F.display, align: center ? "center" : "left", width: bw, entrance: st.entrance, accent: "color" });
  top += headH + 70 * u;
  const p = stagger(local, 0.45, 0.5);
  font(ctx, 800, bSize, F.text);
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
  font(ctx, 600, 0.045 * w * k, F.text);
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
  const t = fit(ctx, plain(title), scale * f.w * f.k, f.box.w, f.box.h * share, 800, F.display, 1.08);
  return { ...t, h: t.lines.length * t.size * 1.08 };
}
function drawTitle(ctx: Ctx, f: Frame, t: { lines: Word[][]; size: number }, top: number) {
  drawText(ctx, t.lines, t.size, f.box.x, top, 1.08, f.local, { weight: 800, family: F.display, align: f.st.align, width: f.box.w, entrance: f.st.entrance, accent: "color" });
}
/** A caption under a scene, arriving once the drawing is done. */
function captionBlock(ctx: Ctx, f: Frame, text: string) {
  const c = fit(ctx, plain(text), 0.04 * f.w * f.k, f.box.w, f.box.h * 0.14, 600, F.text, 1.25);
  return { ...c, h: c.lines.length * c.size * 1.25 };
}
function drawCaption(ctx: Ctx, f: Frame, c: { lines: Word[][]; size: number }, top: number, delay: number) {
  drawText(ctx, c.lines, c.size, f.box.x, top, 1.25, f.local, { weight: 600, family: F.text, align: f.st.align, width: f.box.w, delay, step: 0.03, entrance: "rise", accent: "color" });
}
/** Wrapped lines of plain text at a size and width, drawn from a top-left or a centre. */
function paragraph(ctx: Ctx, text: string, size: number, width: number, weight = 600) {
  font(ctx, weight, size, F.text);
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
  font(ctx, 600, labelSize, F.text);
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
    font(ctx, 800, 0.034 * w * k, F.text);
    ctx.fillStyle = side ? C.green : `${PAPER_SOFT}0.7)`;
    ctx.fillText((side ? scene.heading : scene.label).toUpperCase(), x + (table ? (side && W ? 30 * u : 0) : 30 * u), y0 + headH * 0.62);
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
      font(ctx, 800, size, F.text);
      ctx.fillStyle = side ? C.green : `${PAPER_SOFT}0.45)`;
      ctx.fillText(side ? "✓" : "–", x, y + size * 0.9);
      font(ctx, 600, size, F.text);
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
  font(ctx, 800, 26 * u, F.display);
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
    font(ctx, 800, markSize, F.text);
    const mw = ctx.measureText(scene.rows[i] ?? "").width + 36 * u;
    const mx = right ? tx + (1 - p) * 30 * u : tx - mw - (1 - p) * 30 * u;
    roundRect(ctx, mx, y, mw, markSize * 1.9, markSize * 0.95);
    ctx.fillStyle = `${GREEN_SOFT}0.18)`;
    ctx.fill();
    ctx.fillStyle = C.green;
    ctx.fillText(scene.rows[i] ?? "", mx + 18 * u, y + markSize * 1.3);
    font(ctx, 600, size, F.text);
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
    font(ctx, 700, optSize, F.text);
    fillLines(ctx, opts[i]!, x + 24 * u, y + 22 * u, optSize);
    if (good && chosen > 0) {
      ctx.beginPath();
      ctx.arc(x + optW - 4 * u, y + 4 * u, 26 * u * chosen, 0, Math.PI * 2);
      ctx.fillStyle = C.green;
      ctx.fill();
      font(ctx, 800, 28 * u, F.text);
      ctx.fillStyle = C.night;
      ctx.textAlign = "center";
      ctx.fillText("✓", x + optW - 4 * u, y + 14 * u);
      ctx.textAlign = "left";
    }
    // The consequence of each option, once the choice is made.
    const q = stagger(local, reveal + 0.2 + i * 0.12, 0.4);
    ctx.globalAlpha = A * q * dim;
    font(ctx, 600, outSize, F.text);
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
      font(ctx, 800, th * 0.34, F.display);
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
      font(ctx, 800, R * 0.13, F.display);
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
    font(ctx, 700, ns, F.text);
    fillLines(ctx, lines, cx, cy - (lines.length * ns * 1.15) / 2 - ns * 0.15, ns, 1.15, "center");
    ctx.textBaseline = "alphabetic";
  }
  ctx.restore();
  if (side) {
    const c = fit(ctx, plain(scene.caption), 0.042 * w * k, box.w - size - 50 * u, size, 600, F.text, 1.25);
    drawText(ctx, c.lines, c.size, box.x + size + 50 * u, y0 + size / 2 - (c.lines.length * c.size * 1.25) / 2, 1.25, local, { weight: 600, family: F.text, align: "left", width: box.w - size - 50 * u, delay: 1.6, step: 0.03, entrance: "rise", accent: "color" });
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
  font(ctx, 700, size, F.text);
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
    font(ctx, 700, size, F.text);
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
  font(ctx, 800, 0.04 * w * k, F.display);
  ctx.fillStyle = ink;
  ctx.fillText(scene.title, box.x + 40 * u, top + 74 * u);
  const live = 0.5 + 0.5 * Math.sin(local * 5);
  font(ctx, 700, 28 * u, F.text);
  const tag = T.running;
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
    font(ctx, 600, size, F.text);
    ctx.fillStyle = ink;
    fillLines(ctx, tasks[i]!, box.x + 40 * u, y + 18 * u, size);
    const px = box.x + box.w - 40 * u - pillW;
    const py = y + rowH(i) / 2 - 30 * u;
    roundRect(ctx, px, py, pillW, 60 * u, 30 * u);
    ctx.fillStyle = state === "done" ? C.green : state === "run" ? `${GREEN_SOFT}0.18)` : light ? `${NIGHT_SOFT}0.07)` : `${PAPER_SOFT}0.08)`;
    ctx.fill();
    font(ctx, 700, 30 * u, F.text);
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
  font(ctx, 700, 28 * u, F.text);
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
  font(ctx, 800, 36 * u, F.text);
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
        font(ctx, 800, 30 * u, F.text);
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
      font(ctx, 600, size, F.text);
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
    font(ctx, 800, 0.045 * w * k, F.display);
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
  const title = fit(ctx, plain(scene.title), 0.068 * w * k, bw, bh * 0.2, 800, F.display, 1.08);
  const titleH = title.lines.length * title.size * 1.08;
  const caption = scene.caption ? fit(ctx, plain(scene.caption), 0.042 * w * k, bw, bh * 0.14, 600, F.text, 1.25) : null;
  const captionH = caption ? caption.lines.length * caption.size * 1.25 : 0;
  const bodySize = 0.05 * w * k;
  const lines = paragraph(ctx, scene.text, bodySize, bw - 112 * u, 600);
  const badgeSize = 0.04 * w * k;
  const cardH = 110 * u + lines.length * bodySize * 1.32 + 40 * u + badgeSize * 2.1 + 44 * u;
  let top = place(box, titleH + 50 * u + cardH + (caption ? 50 * u + captionH : 0), st.valign);
  drawText(ctx, title.lines, title.size, x, top, 1.08, local, { weight: 800, family: F.display, align: "left", width: bw, entrance: st.entrance, accent: "color" });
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
  font(ctx, 700, 0.03 * w * k, F.text);
  ctx.fillStyle = `${NIGHT2_SOFT}0.55)`;
  ctx.fillText("Brouillon de réponse", inner, top + 64 * u);
  ctx.fillStyle = `${NIGHT2_SOFT}0.12)`;
  ctx.fillRect(inner, top + 84 * u, bw - 112 * u, 2 * u);
  // The reply types itself in.
  const timing = draftTiming(scene.text.length, f.duration);
  const total = scene.text.length;
  const shown = f.still ? total : Math.floor(total * clamp01((local - timing.typeFrom) / (timing.typeTo - timing.typeFrom)));
  font(ctx, 600, bodySize, F.text);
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
    font(ctx, 800, badgeSize, F.text);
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
    drawText(ctx, caption.lines, caption.size, x, top, 1.25, local, { weight: 600, family: F.text, align: "left", width: bw, delay: f.still ? 0 : timing.badgeAt + 0.2, step: 0.03, entrance: "rise", accent: "color" });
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
    const r = framePlacement(f.clip, w, h, clamp01(local / Math.max(1, f.duration)), 0.04);
    ctx.drawImage(f.clip.source, r.x, r.y, r.w, r.h);
  } else {
    ctx.save();
    ctx.fillStyle = C.placeholder;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = PAPER_SOFT + "0.35)";
    ctx.lineWidth = 3 * u;
    ctx.setLineDash([18 * u, 14 * u]);
    ctx.strokeRect(60 * u, 160 * u, w - 120 * u, h - 420 * u);
    ctx.setLineDash([]);
    font(ctx, 800, 30 * u, F.text);
    ctx.fillStyle = C.green;
    ctx.fillText("PLAN FILMÉ À GÉNÉRER", 100 * u, 230 * u);
    ctx.fillStyle = PAPER_SOFT + "0.85)";
    const lines = paragraph(ctx, scene.beat?.action || scene.shot || T.shot, 40 * u, w - 200 * u, 600);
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
  const c = fit(ctx, plain(scene.caption), 0.058 * tw * k, box.w, box.h, 700, F.text, 1.18);
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = 18 * u;
  drawText(ctx, c.lines, c.size, box.x, box.y, 1.18, local, { weight: 700, family: F.text, align: "center", width: box.w, delay: 0.15, step: 0.05, entrance: "rise", accent: "color" });
  ctx.restore();
}

/**
 * A plan whose drawing Claude coded (mission 2, piste 12): its code draws
 * the whole frame with the brand's colours and faces, each element when the
 * voice names it. Without code, or when it fails or is too slow, the plan is
 * drawn as a statement, so the video never breaks.
 */
function sceneFree(ctx: Ctx, scene: Extract<Scene, { type: "free" }>, f: Frame) {
  if (!drawCoded(ctx, scene, f)) sceneHeadline(ctx, { type: "statement", seconds: scene.seconds, text: scene.text, keyword: scene.keyword }, f);
}

/** Runs a plan's own code; false when its template must draw it. */
function drawCoded(ctx: Ctx, scene: Extract<Scene, { type: "free" | "cta" }>, f: Frame): boolean {
  const w = f.fw ?? f.w;
  const words = f.words ?? [];
  return scene.code
    ? runFree(scene.code, {
        ctx: ctx as CanvasRenderingContext2D,
        w,
        h: f.h,
        u: f.u,
        t: f.local,
        duration: f.duration,
        p: clamp01(f.local / Math.max(0.5, f.duration)),
        palette: { background: C.night, surface: C.night2, text: C.paper, muted: `${PAPER_SOFT}0.7)`, accent: C.green, accentAlt: C.greenDeep },
        fonts: { display: F.display, text: F.text, mono: MONO() },
        footage: (x, y, bw, bh, o) => coverFootage(ctx, f.clip ?? null, { x, y, w: bw, h: bh }, clamp01(f.local / Math.max(0.5, f.duration)), o),
        logo: (x, y, h, light) => {
          const logo = (light ? K?.logos?.light : K?.logos?.dark) ?? K?.logo;
          if (!logo || !(logo.width > 0 && logo.height > 0)) return 0;
          const lw = (logo.width / logo.height) * h;
          ctx.drawImage(logo.source, x, y, lw, h);
          return lw;
        },
        text: scene.text,
        keyword: scene.type === "free" ? scene.keyword : scene.button,
        words,
        at: (word, fallback = 0) => whenSaid(words, word, fallback),
        ease: easeOutCubic,
        clamp: clampTo,
      })
    : false;
}

/** The plan's clip or still, covering a box of a coded plan. */
function coverFootage(ctx: Ctx, clip: ClipFrame | null, box: Box, p: number, o: { radius?: number; zoom?: number; alpha?: number } = {}): boolean {
  if (!clip || !(clip.width > 0 && clip.height > 0) || !(box.w > 0 && box.h > 0)) return false;
  const r = framePlacement(clip, box.w, box.h, p);
  const zoom = Math.max(1, o.zoom ?? 1);
  ctx.save();
  ctx.globalAlpha *= clamp01(o.alpha ?? 1);
  ctx.beginPath();
  ctx.roundRect(box.x, box.y, box.w, box.h, Math.max(0, o.radius ?? 0));
  ctx.clip();
  ctx.translate(box.x + box.w / 2, box.y + box.h / 2);
  ctx.scale(zoom, zoom);
  ctx.drawImage(clip.source, r.x - box.w / 2, r.y - box.h / 2, r.w, r.h);
  ctx.restore();
  return true;
}

function drawScene(ctx: Ctx, scene: Scene, f: Frame) {
  if (scene.type === "cta" && drawCoded(ctx, scene, f)) return;
  if (W && productScene(ctx, scene, f)) return;
  switch (scene.type) {
    case "shot":
      return sceneShot(ctx, scene, f);
    case "free":
      return sceneFree(ctx, scene, f);
    case "draft":
      return sceneDraft(ctx, scene, f);
    case "hook":
    case "statement":
      return W && K?.mascot && scene.type === "hook" ? sceneHookWorld(ctx, scene, f) : sceneHeadline(ctx, scene, f);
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
      return W ? sceneCtaWorld(ctx, scene, f) : sceneCta(ctx, scene, f);
  }
}

// --- Another brand's world (CTFFactory pilot, validated by Ben on 15/12) ----
//
// A kit with extensions (kit.ts brandWorld) gives its videos several grounds
// (its dark product stage, its light shell, its night, its story stage), a
// logo per ground, a mascot drawn as it is (never redrawn, never flipped) and
// the product scenes below. Nothing here runs for a kit without a world, so
// CISSP Bootcamp and Bâtisseur IA draw exactly what they always drew.

/** The grounds a scene type prefers, in order; the others rotate through the brand's order. */
const PREFERRED_GROUNDS: Partial<Record<AnySceneType, Ground[]>> = {
  hook: ["light", "dark", "night"],
  cta: ["dark", "night"],
  figure: ["dark", "night", "light"],
  fan: ["dark", "night", "light"],
  graph: ["night", "dark"],
  topology: ["light", "dark", "night"],
  terminal: ["night", "dark", "light"],
  scoreboard: ["dark", "night", "light"],
  story: ["story"],
  lesson: ["light"],
  badge: ["light", "dark", "night"],
  levels: ["dark", "night", "light"],
  categories: ["light", "dark", "night"],
  split: ["light"],
  outro: ["light", "dark", "night"],
};

const groundCache = new WeakMap<Storyboard, { world: BrandWorld; grounds: Ground[] }>();

/**
 * The ground of every scene of a video for a brand with a world: the scene's
 * preferred ground when the brand allows it, never twice the same in a row
 * when there is a choice, drawn from the video's seed (another seed, another
 * alternation). Pure.
 */
export function sceneGrounds(storyboard: Storyboard, world: BrandWorld): Ground[] {
  const hit = groundCache.get(storyboard);
  if (hit && hit.world === world) return hit.grounds;
  const allowed = world.order.filter((g) => world.grounds[g]);
  const r = rng((videoStyle(storyboard).seed ^ 0x2545f491) >>> 0);
  const grounds: Ground[] = [];
  storyboard.scenes.forEach((s, i) => {
    // A plan that draws the whole frame brings its own ground: the brand's stage under its captions and its footer.
    if (ownsFrame(s) && allowed.includes("dark")) return void grounds.push("dark");
    const preferred = (PREFERRED_GROUNDS[s.type] ?? []).filter((g) => allowed.includes(g));
    // The story stage is kept for the story layer; the other scenes rotate through the rest.
    const rest = allowed.filter((g) => g !== "story");
    let pool = preferred.length ? preferred : rest.length ? rest : allowed;
    if (pool.length > 1 && i > 0) pool = pool.filter((g) => g !== grounds[i - 1]);
    grounds.push(pool[Math.floor(r() * pool.length)] ?? allowed[0] ?? "dark");
  });
  groundCache.set(storyboard, { world, grounds });
  return grounds;
}

function applyGround(g: Ground | undefined) {
  const p = g && W?.grounds[g];
  if (!p) return;
  setPalette(p);
}

const MONO = () => F.mono ?? F.text;
const onLight = () => isLight(C.night);
/** Secondary text on the current ground. */
const muted = () => mixHex(C.paper, C.night, 0.42);
/** The ink of a white card, whatever the ground. */
const ink = () => W?.grounds.light?.paper ?? "#14251B";
const deepGreen = () => W?.grounds.light?.greenDeep ?? C.greenDeep;
const soft = (hex: string, a: number) => `${rgbaPrefix(hex)}${a})`;

/** The logo made for the current ground: the dark-text one on a light ground. */
function groundLogo(): Img | null {
  const pick = onLight() ? K?.logos?.light : K?.logos?.dark;
  const logo = pick ?? K?.logo ?? null;
  return logo && logo.width > 0 && logo.height > 0 ? logo : null;
}

/** The footer of a brand without signature text (Ben, 15/12): the progress line, its logo on the left, its site on the right. */
function drawWorldFooter(ctx: Ctx, kit: MotionKit, w: number, h: number, u: number, progress: number) {
  const pad = 80 * u;
  const y = h - pad - 78 * u;
  const span = w - 2 * pad;
  ctx.globalAlpha = 0.3;
  ctx.fillStyle = C.green;
  ctx.fillRect(pad, y - 1 * u, span, 2 * u);
  ctx.globalAlpha = 1;
  ctx.fillRect(pad, y - 1 * u, span * progress, 2 * u);
  const logo = groundLogo();
  if (logo) {
    const lh = 50 * u;
    const lw = Math.min((logo.width / logo.height) * lh, 300 * u);
    ctx.drawImage(logo.source, pad, h - pad - lh * 0.8, lw, lh);
  }
  ctx.textBaseline = "alphabetic";
  font(ctx, 700, 30 * u, MONO());
  ctx.fillStyle = C.green;
  ctx.fillText(kit.domain, w - pad - ctx.measureText(kit.domain).width, h - pad);
}

/** The words of a title in the product's two tones: after its first comma or full stop, the accent. */
function twoTone(title: string): Word[] {
  const words = plain(title);
  const at = words.findIndex((wd, i) => i < words.length - 1 && /[,.:;]$/.test(wd.text));
  return at < 0 ? words : words.map((wd, i) => ({ ...wd, green: i > at }));
}

/** A two-tone title, its accent part starting on its own line. */
function fitTitle(ctx: Ctx, title: string, start: number, maxWidth: number, maxHeight: number) {
  const words = twoTone(title);
  const head = words.filter((wd) => !wd.green);
  const tail = words.filter((wd) => wd.green);
  let size = start;
  for (;;) {
    font(ctx, 800, size, F.display);
    const m = (s: string) => ctx.measureText(s).width;
    const lines = [...wrapWords(head, maxWidth, m, size * 0.26), ...(tail.length ? wrapWords(tail, maxWidth, m, size * 0.26) : [])];
    if (lines.length * size * 1.04 <= maxHeight || size <= start * 0.45) return { size, lines, h: lines.length * size * 1.04 };
    size *= 0.92;
  }
}
function drawWTitle(ctx: Ctx, f: Frame, t: { lines: Word[][]; size: number }, top: number, align: "left" | "center" = "left", x = f.box.x, width = f.box.w) {
  return drawText(ctx, t.lines, t.size, x, top, 1.04, f.local, { weight: 800, family: F.display, align, width, entrance: f.st.entrance, accent: "color" });
}

/** Lines of a text in a card, cut to `max` lines (the last one ends with an ellipsis). */
function cardLines(ctx: Ctx, text: string, size: number, width: number, max: number, weight = 700, family = F.text) {
  font(ctx, weight, size, family);
  const lines = wrapWords(plain(text), width, (s) => ctx.measureText(s).width, size * 0.26).map((l) => l.map((wd) => wd.text).join(" "));
  if (lines.length <= max) return lines;
  const kept = lines.slice(0, max);
  kept[max - 1] = `${kept[max - 1]!.replace(/[\s.,;:]+$/, "")}…`;
  return kept;
}

/** One line of text cut to a width, with an ellipsis. */
function clip1(ctx: Ctx, text: string, width: number) {
  if (ctx.measureText(text).width <= width) return text;
  let s = text;
  while (s.length > 1 && ctx.measureText(`${s}…`).width > width) s = s.slice(0, -1);
  return `${s.trimEnd()}…`;
}

/** A pill: a tinted capsule with a short mono label. */
function pill(ctx: Ctx, text: string, x: number, y: number, size: number, colour: string, align: "left" | "center" = "left") {
  font(ctx, 700, size, MONO());
  const label = text.toLocaleUpperCase(T === UI.en ? "en" : "fr");
  const tw = ctx.measureText(label).width;
  const pw = tw + size * 1.6;
  const ph = size * 1.9;
  const px = align === "center" ? x - pw / 2 : x;
  roundRect(ctx, px, y, pw, ph, ph / 2);
  ctx.fillStyle = soft(colour, 0.12);
  ctx.fill();
  ctx.lineWidth = Math.max(1, size * 0.07);
  ctx.strokeStyle = soft(colour, 0.4);
  ctx.stroke();
  ctx.fillStyle = colour;
  ctx.textBaseline = "middle";
  ctx.fillText(label, px + size * 0.8, y + ph / 2 + size * 0.05);
  ctx.textBaseline = "alphabetic";
  return { w: pw, h: ph };
}

/** A card: white on a light ground (or when asked), the deep surface on a dark one. */
function card(ctx: Ctx, x: number, y: number, w: number, h: number, r: number, white = onLight()) {
  ctx.save();
  if (white) {
    ctx.shadowColor = "rgba(8,32,20,0.16)";
    ctx.shadowBlur = r * 1.2;
    ctx.shadowOffsetY = r * 0.35;
  }
  roundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = white ? "#FFFFFF" : `${NIGHT2_SOFT}0.92)`;
  ctx.fill();
  ctx.restore();
  roundRect(ctx, x, y, w, h, r);
  ctx.lineWidth = Math.max(1, r * 0.06);
  ctx.strokeStyle = white ? mixHex(ink(), "#FFFFFF", 0.86) : `${GREEN_SOFT}0.28)`;
  ctx.stroke();
}

/** The mascot, as its file is (never redrawn, never flipped), with a neon halo behind it. Returns its width. */
function drawMascot(ctx: Ctx, x: number, y: number, h: number, alpha: number, halo = true) {
  const m = K?.mascot;
  if (!m || m.width <= 0 || m.height <= 0 || alpha <= 0) return 0;
  const mw = (m.width / m.height) * h;
  const A = ctx.globalAlpha;
  if (halo && W) {
    const g = ctx.createRadialGradient(x + mw / 2, y + h * 0.5, 0, x + mw / 2, y + h * 0.5, mw * 0.8);
    g.addColorStop(0, soft(W.roles.neon, 0.26 * alpha));
    g.addColorStop(1, soft(W.roles.neon, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - mw * 0.4, y - h * 0.2, mw * 1.8, h * 1.4);
  }
  ctx.globalAlpha = A * alpha;
  ctx.drawImage(m.source, x, y, mw, h);
  ctx.globalAlpha = A;
  return mw;
}

/** The mascot rising in a corner of a scene, stopped by the footer line. */
function mascotCameo(ctx: Ctx, f: Frame, share: number, side: "right" | "left" = "right", delay = 0.7) {
  const m = K?.mascot;
  if (!m) return;
  const { box, u, local, w, h } = f;
  const mh = box.h * share;
  const mw = (m.width / m.height) * mh;
  const p = stagger(local, delay, 0.8);
  const x = side === "right" ? box.x + box.w - mw + 30 * u : box.x - 30 * u;
  const y = box.y + box.h - mh + 70 * u + (1 - p) * mh * 0.35;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, w, h - 80 * u - 78 * u - 6 * u);
  ctx.clip();
  drawMascot(ctx, x, y, mh, p);
  ctx.restore();
}

/** The dark product stage on any ground: the brand's stage gradient and its grid. */
function stagePanel(ctx: Ctx, x: number, y: number, w: number, h: number, r: number, u: number, t: number) {
  const dark = W?.grounds.dark ?? C;
  ctx.save();
  roundRect(ctx, x, y, w, h, r);
  const g = ctx.createLinearGradient(x, y, x + w * 0.4, y + h);
  g.addColorStop(0, mixHex(dark.night, "#ffffff", 0.04));
  g.addColorStop(0.5, dark.night);
  g.addColorStop(1, dark.night2);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.clip();
  const cell = 64 * u;
  const off = (t * 10 * u) % cell;
  ctx.strokeStyle = soft(dark.green, 0.08);
  ctx.lineWidth = Math.max(1, u);
  ctx.beginPath();
  for (let gx = x - cell + off; gx < x + w; gx += cell) { ctx.moveTo(gx, y); ctx.lineTo(gx, y + h); }
  for (let gy = y - cell + off; gy < y + h; gy += cell) { ctx.moveTo(x, gy); ctx.lineTo(x + w, gy); }
  ctx.stroke();
  ctx.restore();
  roundRect(ctx, x, y, w, h, r);
  ctx.lineWidth = 2 * u;
  ctx.strokeStyle = soft(dark.green, 0.3);
  ctx.stroke();
}

/** T01: the promise on the brand's shell, its product stage below and the mascot rising out of it. */
function sceneHookWorld(ctx: Ctx, scene: Extract<Scene, { type: "hook" }>, f: Frame) {
  const { box, u, local, st, t } = f;
  const stageTop = box.y + box.h * 0.6;
  const stageH = box.h * 0.4;
  // The stage rises into place, revealed at full strength (a fading dark panel would look grey on the light shell).
  const p = easeInOut((local - 0.15) / 0.7);
  if (p > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(box.x - 60 * u, stageTop - 10 * u, box.w + 120 * u, stageH + 20 * u);
    ctx.clip();
    stagePanel(ctx, box.x - 36 * u, stageTop + (1 - p) * (stageH + 20 * u), box.w + 72 * u, stageH, 36 * u, u, t);
    ctx.restore();
  }
  const mh = box.h * 0.52;
  const m = K?.mascot;
  const mw = m ? (m.width / m.height) * mh : 0;
  const left = st.variant === 1;
  const mx = left ? box.x + 10 * u : box.x + box.w - mw - 10 * u;
  const q = stagger(local, 0.55, 0.9);
  drawMascot(ctx, mx, stageTop + stageH - mh + 10 * u + (1 - q) * mh * 0.4, mh, q);
  sceneHeadline(ctx, { ...scene, type: "hook" }, { ...f, box: { ...box, h: box.h * 0.56 }, st: { ...st, valign: "top", align: "left", variant: 0, accent: "color" } });
}

/** T15: the mascot asks its question in a bubble, the button pulses under it. */
function sceneCtaWorld(ctx: Ctx, scene: Extract<Scene, { type: "cta" }>, f: Frame) {
  const { box, u, local, w, k } = f;
  const A = ctx.globalAlpha;
  const m = K?.mascot;
  const mh = box.h * 0.66;
  const mw = m ? (m.width / m.height) * mh : 0;
  const q = stagger(local, 0.1, 0.9);
  if (m) drawMascot(ctx, box.x + box.w - mw + 40 * u, box.y + box.h - mh + 60 * u + (1 - q) * mh * 0.5, mh, q);
  // The bubble.
  const bw = Math.min(box.w * 0.62, box.w - (m ? mw * 0.45 : 0));
  const size = 0.05 * w * k;
  const lines = cardLines(ctx, scene.text, size, bw - 64 * u, 4, 750);
  const bh = 48 * u + lines.length * size * 1.18 + 26 * u + 30 * u * k + 36 * u;
  const by = box.y + box.h * 0.16;
  const b = stagger(local, 0.55, 0.5);
  ctx.save();
  ctx.globalAlpha = A * b;
  ctx.translate(box.x + bw, by + bh);
  ctx.scale(0.85 + 0.15 * b, 0.85 + 0.15 * b);
  ctx.translate(-(box.x + bw), -(by + bh));
  card(ctx, box.x, by, bw, bh, 30 * u, true);
  ctx.beginPath();
  ctx.moveTo(box.x + bw - 4 * u, by + bh * 0.45);
  ctx.lineTo(box.x + bw + 34 * u, by + bh * 0.62);
  ctx.lineTo(box.x + bw - 4 * u, by + bh * 0.72);
  ctx.closePath();
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  font(ctx, 750, size, F.text);
  ctx.fillStyle = ink();
  fillLines(ctx, lines, box.x + 32 * u, by + 40 * u, size, 1.18);
  font(ctx, 700, 30 * u * k, F.text);
  ctx.fillStyle = deepGreen();
  ctx.fillText(T.go, box.x + 32 * u, by + bh - 36 * u);
  ctx.restore();
  // The button.
  const label = `${scene.button}  →`;
  let bSize = 0.046 * w * k;
  font(ctx, 800, bSize, F.text);
  while (ctx.measureText(label).width + 90 * u > box.w * 0.82 && bSize > 0.03 * w * k) {
    bSize *= 0.94;
    font(ctx, 800, bSize, F.text);
  }
  const pw = Math.min(box.w * 0.82, ctx.measureText(label).width + 90 * u);
  const ph = bSize * 2.1;
  const py = box.y + box.h * 0.74;
  const p = stagger(local, 1.0, 0.5);
  const pulse = 1 + 0.03 * Math.sin(Math.max(0, local - 1.5) * Math.PI * 1.6) * clamp01(local - 1.5);
  ctx.save();
  ctx.globalAlpha = A * p;
  ctx.translate(box.x + pw / 2, py + ph / 2);
  ctx.scale(pulse, pulse);
  ctx.shadowColor = soft(C.green, 0.55);
  ctx.shadowBlur = 40 * u;
  roundRect(ctx, -pw / 2, -ph / 2, pw, ph, 18 * u);
  ctx.fillStyle = C.green;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = isLight(C.green) ? mixHex(C.night, "#000000", 0.5) : "#FFFFFF";
  ctx.textBaseline = "middle";
  font(ctx, 800, bSize, F.text);
  ctx.fillText(clip1(ctx, label, pw - 60 * u), -pw / 2 + 45 * u, 2 * u);
  ctx.restore();
  const url = scene.url.replace(/^https?:\/\//, "").replace(/^www\./, "");
  // A long signature leaves no room for the address in the footer: it is written here.
  if (url && (url !== K?.domain || W?.signature)) {
    ctx.save();
    ctx.globalAlpha = A * stagger(local, 1.3, 0.5);
    font(ctx, 700, 32 * u, MONO());
    ctx.fillStyle = C.paper;
    ctx.fillText(clip1(ctx, url, box.w * 0.6), box.x, py + ph + 50 * u);
    ctx.restore();
  }
}

/** T02: a fan of exercise cards, each rising and tilting into place. */
function sceneFan(ctx: Ctx, scene: Extract<Scene, { type: "fan" }>, f: Frame) {
  const { box, u, local, w, st } = f;
  const A = ctx.globalAlpha;
  const t = fitTitle(ctx, scene.title, 0.074 * w * f.k, box.w, box.h * 0.26);
  drawWTitle(ctx, f, t, box.y);
  const n = scene.items.length;
  const areaTop = box.y + t.h + 70 * u;
  const areaH = box.h - (areaTop - box.y);
  // The cards grow with the room below the title (Ben, 24/12: too small on a phone), never below their base size.
  const k = f.k * Math.max(1, Math.min(1.45, (areaH * 0.94) / (480 * u * f.k)));
  const grown = k > f.k;
  const backW = box.w * (n === 3 ? 0.47 : 0.56);
  const backH = 200 * u * k;
  const frontW = box.w * 0.72;
  const captionLines = scene.caption ? cardLines(ctx, scene.caption, 26 * u * k, frontW - 60 * u, 2, 600) : [];
  const frontH = 200 * u * k + (captionLines.length ? (10 + 34 * captionLines.length) * u * k : 0);
  const mirror = st.variant === 1 ? -1 : 1;
  const colours = n === 3 ? [W!.roles.info, W!.roles.danger, deepGreen()] : [W!.roles.danger, deepGreen()];
  const slots = n === 3
    ? [{ x: 0, y: 0.06, a: -7 }, { x: 0.53, y: 0, a: 6 }, { x: 0.14, y: 0.3, a: 0 }]
    : [{ x: 0.02, y: 0.04, a: -6 }, { x: 0.26, y: 0.3, a: 0 }];
  scene.items.forEach((title, i) => {
    const front = i === n - 1;
    const cw = front ? frontW : backW;
    const ch = front ? frontH : backH;
    const s = slots[i]!;
    const x0 = box.x + box.w * s.x;
    const cx = mirror === 1 ? x0 + cw / 2 : box.x + box.w - (x0 - box.x) - cw / 2;
    // Grown, the front card starts below the ones behind it.
    const top = front && grown ? Math.max(areaH * s.y, areaH * 0.06 + backH - 20 * u) : areaH * s.y;
    const cy = areaTop + top + ch / 2;
    const p = stagger(local, 0.4 + i * 0.32, 0.6);
    if (p <= 0) return;
    ctx.save();
    ctx.globalAlpha = A * p * (front ? 1 : 0.94);
    ctx.translate(cx, cy + (1 - p) * 260 * u);
    ctx.rotate(((s.a * mirror * p) * Math.PI) / 180);
    card(ctx, -cw / 2, -ch / 2, cw, ch, 26 * u, true);
    const pad = 30 * u;
    // Its genre, in the bar.
    font(ctx, 800, 22 * u * k, MONO());
    ctx.fillStyle = colours[i]!;
    ctx.fillText(`◆ ${scene.rows[i]!.toLocaleUpperCase(T === UI.en ? "en" : "fr")}`, -cw / 2 + pad, -ch / 2 + 46 * u * k);
    ctx.fillStyle = mixHex(ink(), "#FFFFFF", 0.88);
    ctx.fillRect(-cw / 2, -ch / 2 + 70 * u * k, cw, 2 * u);
    if (front && scene.label) {
      font(ctx, 800, 20 * u * k, MONO());
      ctx.fillStyle = deepGreen();
      const lw = ctx.measureText(`● ${scene.label}`).width;
      ctx.fillText(`● ${scene.label}`, cw / 2 - pad - lw, -ch / 2 + 46 * u * k);
    }
    const tsize = (front ? 40 : 34) * u * k;
    const lines = cardLines(ctx, title, tsize, cw - 2 * pad, 2, 800, F.display);
    font(ctx, 800, tsize, F.display);
    ctx.fillStyle = ink();
    fillLines(ctx, lines, -cw / 2 + pad, -ch / 2 + 96 * u * k, tsize, 1.1);
    if (front && captionLines.length) {
      font(ctx, 600, 26 * u * k, F.text);
      ctx.fillStyle = mixHex(ink(), "#FFFFFF", 0.4);
      captionLines.forEach((l, j) => ctx.fillText(l, -cw / 2 + pad, -ch / 2 + 110 * u * k + lines.length * tsize * 1.1 + 22 * u + j * 34 * u * k));
    }
    ctx.restore();
  });
}

/** T03: the scenario graph: the AI composer pulses, the edges draw themselves, the nodes light up. */
function sceneGraph(ctx: Ctx, scene: Extract<Scene, { type: "graph" }>, f: Frame) {
  const { box, u, local, w, k, st, t: time } = f;
  const A = ctx.globalAlpha;
  const tt = fitTitle(ctx, scene.title, 0.074 * w * k, box.w, box.h * 0.24);
  drawWTitle(ctx, f, tt, box.y);
  const R = W!.roles;
  const n = scene.items.length;
  const colours = n === 3 ? [R.service, R.artifact, R.neon] : [R.service, R.ai, R.artifact, R.neon];
  const capH = scene.caption ? 90 * u : 0;
  const top = box.y + tt.h + 80 * u;
  const bottom = box.y + box.h - capH;
  const midY = (top + bottom) / 2;
  const col = st.variant === 1;
  const rr = Math.min(110 * u * k, (bottom - top) * 0.16);
  const cx = col ? box.x + box.w / 2 : box.x + rr + 30 * u;
  const cy = col ? top + rr + 20 * u : midY;
  const nodeW = col ? box.w * 0.46 : box.w * 0.56;
  const nodeH = 104 * u * k;
  const nodes = scene.items.map((_, i) => {
    if (col) {
      const row = Math.floor(i / 2);
      const rows = Math.ceil(n / 2);
      const y0 = cy + rr + 110 * u;
      const gap = Math.min(170 * u * k, (bottom - y0 - nodeH) / Math.max(rows - 1, 1));
      return { x: i % 2 === 0 ? box.x : box.x + box.w - nodeW, y: y0 + row * gap + (i % 2) * 50 * u };
    }
    const span = bottom - top - nodeH;
    return { x: box.x + box.w - nodeW - (i % 2 === 0 ? 0 : 50 * u), y: top + (span * i) / Math.max(n - 1, 1) };
  });
  // The composer.
  const p0 = stagger(local, 0.3, 0.5);
  ctx.save();
  ctx.globalAlpha = A * p0;
  const pulse = 0.5 + 0.5 * Math.sin(time * 3);
  ctx.strokeStyle = soft(R.ai, 0.25 + 0.2 * pulse);
  ctx.lineWidth = 3 * u;
  ctx.setLineDash([6 * u, 8 * u]);
  ctx.beginPath();
  ctx.arc(cx, cy, rr * (1.28 + 0.06 * pulse), 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(cx, cy, rr, 0, Math.PI * 2);
  ctx.fillStyle = soft(R.ai, 0.12);
  ctx.fill();
  ctx.lineWidth = 5 * u;
  ctx.strokeStyle = R.ai;
  ctx.stroke();
  ctx.strokeStyle = C.paper;
  ctx.lineWidth = 4 * u;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (let j = 0; j < 4; j++) {
    const a = (j * Math.PI) / 4 + time * 0.6;
    ctx.moveTo(cx + Math.cos(a) * rr * 0.32, cy + Math.sin(a) * rr * 0.32);
    ctx.lineTo(cx - Math.cos(a) * rr * 0.32, cy - Math.sin(a) * rr * 0.32);
  }
  ctx.stroke();
  font(ctx, 800, 24 * u * k, MONO());
  ctx.fillStyle = R.ai;
  ctx.textAlign = "center";
  ctx.fillText(scene.label.toLocaleUpperCase(T === UI.en ? "en" : "fr"), cx, cy + rr * 1.28 + 46 * u * k);
  ctx.textAlign = "left";
  ctx.restore();
  // Edges, then nodes.
  const step = pace(f, n, 0.7);
  nodes.forEach((nd, i) => {
    const e = clamp01((local - 0.7 - i * step) / 0.5);
    if (e <= 0) return;
    const tx = col ? nd.x + nodeW / 2 : nd.x;
    const ty = col ? nd.y : nd.y + nodeH / 2;
    const sx = col ? cx : cx + rr;
    const sy = col ? cy + rr : cy;
    const mx = col ? sx : (sx + tx) / 2;
    const my = col ? (sy + ty) / 2 : ty;
    ctx.save();
    ctx.globalAlpha = A;
    ctx.strokeStyle = soft(colours[i]!, 0.75);
    ctx.lineWidth = 3 * u;
    ctx.setLineDash([9 * u, 9 * u]);
    ctx.lineDashOffset = -time * 30 * u;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    for (let s = 1; s <= 24 * e; s++) {
      const q = s / 24;
      ctx.lineTo((1 - q) * (1 - q) * sx + 2 * (1 - q) * q * mx + q * q * tx, (1 - q) * (1 - q) * sy + 2 * (1 - q) * q * my + q * q * ty);
    }
    ctx.stroke();
    ctx.restore();
    const p = stagger(local, 0.7 + i * step + 0.4, 0.45);
    if (p <= 0) return;
    ctx.save();
    ctx.globalAlpha = A * p;
    ctx.shadowColor = soft(colours[i]!, 0.6);
    ctx.shadowBlur = 30 * u * p;
    roundRect(ctx, nd.x, nd.y, nodeW, nodeH, 18 * u);
    ctx.fillStyle = `${NIGHT_SOFT}0.9)`;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 3 * u;
    ctx.strokeStyle = colours[i]!;
    ctx.stroke();
    ctx.fillStyle = colours[i]!;
    ctx.fillRect(nd.x + 26 * u, nd.y + nodeH / 2 - 11 * u, 22 * u, 22 * u);
    const size = 30 * u * k;
    const lines = cardLines(ctx, scene.items[i]!, size, nodeW - 90 * u, 2, 750);
    ctx.fillStyle = C.paper;
    fillLines(ctx, lines, nd.x + 66 * u, nd.y + nodeH / 2 - (lines.length * size * 1.1) / 2, size, 1.1);
    ctx.restore();
  });
  if (scene.caption) {
    const c = captionBlock(ctx, f, scene.caption);
    ctx.save();
    ctx.globalAlpha = A * 0.85;
    drawCaption(ctx, f, c, bottom + 20 * u, 0.9 + n * step);
    ctx.restore();
  }
}

/** T04: a live network: the attack path runs from the attacker, machine after machine, to the flag. */
function sceneTopology(ctx: Ctx, scene: Extract<Scene, { type: "topology" }>, f: Frame) {
  const { box, u, local, w, k, st, t: time } = f;
  const A = ctx.globalAlpha;
  const tt = fitTitle(ctx, scene.title, 0.074 * w * k, box.w, box.h * 0.22);
  drawWTitle(ctx, f, tt, box.y);
  const R = W!.roles;
  const px = box.x - 20 * u;
  const pw = box.w + 40 * u;
  const py = box.y + tt.h + 70 * u;
  const ph = Math.min(box.y + box.h - py, 900 * u * k);
  const p0 = stagger(local, 0.3, 0.5);
  ctx.save();
  ctx.globalAlpha = A * p0;
  card(ctx, px, py, pw, ph, 28 * u);
  font(ctx, 800, 22 * u * k, MONO());
  ctx.fillStyle = C.green;
  ctx.fillText(`● ${T.live.toLocaleUpperCase(T === UI.en ? "en" : "fr")}`, px + 34 * u, py + 54 * u * k);
  const zx = (i: number) => px + 26 * u + i * ((pw - 52 * u) / 3);
  const zw = (pw - 52 * u) / 3 - 16 * u;
  const zy = py + 90 * u * k;
  const zh = ph - 90 * u * k - 30 * u;
  ctx.setLineDash([8 * u, 8 * u]);
  ctx.lineWidth = 2 * u;
  ctx.strokeStyle = onLight() ? mixHex(C.paper, "#FFFFFF", 0.78) : `${GREEN_SOFT}0.25)`;
  for (let i = 0; i < 3; i++) {
    roundRect(ctx, zx(i), zy, zw, zh, 14 * u);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  font(ctx, 700, 18 * u * k, MONO());
  ctx.fillStyle = muted();
  T.zones.forEach((z, i) => ctx.fillText(z, zx(i) + 16 * u, zy + 34 * u));
  ctx.restore();
  // The machines: the attacker in the public zone, the gateway in the middle one, the rest inside, the flag last.
  const n = scene.items.length;
  const nodeW = zw - 24 * u;
  const nodeH = 92 * u * k;
  const inner = scene.items.slice(2);
  const fracs = st.variant === 1 ? inner.map((_, i) => 0.62 - i * 0.2) : inner.map((_, i) => 0.22 + i * 0.2);
  const flagF = st.variant === 1 ? 0.12 : 0.82;
  const pts = [
    { x: zx(0) + 12 * u, y: zy + zh * 0.45 },
    { x: zx(1) + 12 * u, y: zy + zh * 0.45 },
    ...fracs.map((fy) => ({ x: zx(2) + 12 * u, y: zy + zh * fy })),
  ];
  const flag = { x: zx(2) + zw / 2, y: zy + zh * flagF + nodeH / 2 };
  const path = [...pts.map((q) => ({ x: q.x + nodeW / 2, y: q.y + nodeH / 2 })), flag];
  const reach = clamp01((local - 0.9) / Math.max(0.8, f.duration - 2)) * (path.length - 1);
  // The attack path, dashed red, advancing.
  ctx.save();
  ctx.globalAlpha = A;
  ctx.strokeStyle = R.danger;
  ctx.lineWidth = 4 * u;
  ctx.setLineDash([12 * u, 10 * u]);
  ctx.lineDashOffset = -time * 40 * u;
  ctx.beginPath();
  ctx.moveTo(path[0]!.x, path[0]!.y);
  for (let i = 1; i < path.length; i++) {
    const seg = clamp01(reach - (i - 1));
    if (seg <= 0) break;
    ctx.lineTo(lerp(path[i - 1]!.x, path[i]!.x, seg), lerp(path[i - 1]!.y, path[i]!.y, seg));
  }
  ctx.stroke();
  ctx.setLineDash([]);
  const head = Math.min(path.length - 1, Math.floor(reach));
  const hs = reach - head;
  const hx = head < path.length - 1 ? lerp(path[head]!.x, path[head + 1]!.x, hs) : path[head]!.x;
  const hy = head < path.length - 1 ? lerp(path[head]!.y, path[head + 1]!.y, hs) : path[head]!.y;
  if (local > 0.9) {
    ctx.fillStyle = R.danger;
    ctx.beginPath();
    ctx.arc(hx, hy, 10 * u, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  pts.forEach((q, i) => {
    const p = stagger(local, 0.45 + i * 0.12, 0.45);
    if (p <= 0 || i >= n) return;
    const attacker = i === 0;
    const lit = reach >= i - 0.02;
    ctx.save();
    ctx.globalAlpha = A * p;
    roundRect(ctx, q.x, q.y, nodeW, nodeH, 14 * u);
    ctx.fillStyle = onLight() ? "#FFFFFF" : `${NIGHT_SOFT}0.9)`;
    ctx.fill();
    ctx.lineWidth = 3 * u;
    if (!attacker) ctx.setLineDash(lit ? [] : [7 * u, 6 * u]);
    ctx.strokeStyle = attacker || (lit && i > 0 && reach > 0.02) ? (attacker ? R.danger : C.green) : `${GREEN_SOFT}0.6)`;
    ctx.stroke();
    ctx.setLineDash([]);
    const size = 24 * u * k;
    font(ctx, 750, size, F.text);
    ctx.fillStyle = attacker ? R.danger : C.paper;
    const lines = cardLines(ctx, scene.items[i]!, size, nodeW - 28 * u, 2, 750);
    fillLines(ctx, lines, q.x + 14 * u, q.y + nodeH / 2 - (lines.length * size * 1.08) / 2, size, 1.08);
    ctx.restore();
  });
  // The flag.
  const fp = stagger(local, 0.6 + n * 0.12, 0.45);
  const got = reach >= path.length - 1.02;
  ctx.save();
  ctx.globalAlpha = A * fp;
  const d = 46 * u * k;
  if (got) {
    ctx.shadowColor = soft(R.service, 0.8);
    ctx.shadowBlur = 40 * u * (0.6 + 0.4 * Math.sin(time * 5));
  }
  ctx.beginPath();
  ctx.moveTo(flag.x, flag.y - d);
  ctx.lineTo(flag.x + d, flag.y);
  ctx.lineTo(flag.x, flag.y + d);
  ctx.lineTo(flag.x - d, flag.y);
  ctx.closePath();
  ctx.fillStyle = got ? R.service : soft(R.service, 0.18);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 3 * u;
  ctx.strokeStyle = R.service;
  ctx.stroke();
  font(ctx, 800, 20 * u * k, MONO());
  ctx.fillStyle = R.service;
  ctx.textAlign = "center";
  ctx.fillText(clip1(ctx, scene.label.toLocaleUpperCase(T === UI.en ? "en" : "fr"), zw), flag.x, flag.y + d + 34 * u * k);
  ctx.textAlign = "left";
  ctx.restore();
}

/** T05: a terminal: the commands type themselves, the answers fall, the flag is accepted. */
function sceneTerminal(ctx: Ctx, scene: Extract<Scene, { type: "terminal" }>, f: Frame) {
  const { box, u, local, w, k, still } = f;
  const A = ctx.globalAlpha;
  const tt = fitTitle(ctx, scene.title, 0.074 * w * k, box.w, box.h * 0.24);
  drawWTitle(ctx, f, tt, box.y);
  const R = W!.roles;
  const x = box.x - 10 * u;
  const tw = box.w + 20 * u;
  const y = box.y + tt.h + 80 * u;
  const size = 30 * u * k;
  const lh = size * 1.55;
  const lines: Array<{ kind: "cmd" | "out" | "flag" | "ok"; text: string }> = [];
  scene.items.forEach((cmd, i) => {
    lines.push({ kind: "cmd", text: cmd });
    if (scene.rows[i]) lines.push({ kind: "out", text: scene.rows[i]! });
  });
  lines.push({ kind: "flag", text: scene.label }, { kind: "ok", text: T.accepted });
  const th = Math.min(box.y + box.h - y, 110 * u + lines.length * lh + 50 * u);
  const p0 = stagger(local, 0.25, 0.45);
  ctx.save();
  ctx.globalAlpha = A * p0;
  roundRect(ctx, x, y, tw, th, 22 * u);
  ctx.fillStyle = mixHex(C.night, "#000000", 0.6);
  ctx.fill();
  ctx.lineWidth = 2 * u;
  ctx.strokeStyle = `${GREEN_SOFT}0.3)`;
  ctx.stroke();
  ["#FF5F57", "#FEBC2E", C.green].forEach((c, i) => {
    ctx.beginPath();
    ctx.arc(x + 36 * u + i * 30 * u, y + 38 * u, 9 * u, 0, Math.PI * 2);
    ctx.fillStyle = c;
    ctx.fill();
  });
  ctx.fillStyle = `${GREEN_SOFT}0.18)`;
  ctx.fillRect(x, y + 74 * u, tw, 2 * u);
  ctx.restore();
  // Typed character by character, at a pace that ends a second before the plan.
  const chars = lines.reduce((s, l) => s + (l.kind === "cmd" || l.kind === "flag" ? l.text.length + 2 : 6), 0);
  const cps = still ? 1e6 : Math.max(24, chars / Math.max(1, f.duration - 1.6));
  let clock = (local - 0.6) * cps;
  ctx.save();
  ctx.globalAlpha = A;
  ctx.beginPath();
  ctx.rect(x, y + 76 * u, tw, th - 76 * u);
  ctx.clip();
  font(ctx, 600, size, MONO());
  const maxW = tw - 90 * u;
  let cursor: { x: number; y: number } | null = null;
  for (let i = 0; i < lines.length && clock > 0; i++) {
    const l = lines[i]!;
    const by = y + 110 * u + i * lh + size * 0.4;
    const lx = x + 36 * u;
    if (l.kind === "cmd" || l.kind === "flag") {
      const full = l.kind === "flag" ? `submit ${l.text}` : l.text;
      const shown = clip1(ctx, full, maxW).slice(0, Math.max(0, Math.floor(clock)));
      ctx.fillStyle = C.green;
      ctx.fillText("$", lx, by);
      const sx = lx + size * 1.1;
      if (l.kind === "flag" && shown.length > 7) {
        ctx.fillStyle = C.paper;
        ctx.fillText("submit", sx, by);
        const fx = sx + ctx.measureText("submit ").width;
        const ft = shown.slice(7);
        const fw = ctx.measureText(ft).width;
        ctx.fillStyle = `${GREEN_SOFT}0.16)`;
        ctx.fillRect(fx - 6 * u, by - size * 0.95, fw + 12 * u, size * 1.3);
        ctx.fillStyle = C.green;
        ctx.fillText(ft, fx, by);
        cursor = { x: fx + fw + 4 * u, y: by };
      } else {
        ctx.fillStyle = C.paper;
        ctx.fillText(shown, sx, by);
        cursor = { x: sx + ctx.measureText(shown).width + 4 * u, y: by };
      }
      clock -= full.length + 2;
    } else {
      ctx.fillStyle = l.kind === "ok" ? R.neon : muted();
      const text = l.kind === "ok" ? `✓ ${l.text}` : l.text;
      ctx.fillText(clip1(ctx, text, maxW), lx, by);
      cursor = l.kind === "ok" ? { x: lx + ctx.measureText(text).width + 10 * u, y: by } : null;
      clock -= 6;
    }
  }
  if (cursor && (still || Math.floor(local * 2.4) % 2 === 0)) {
    const cur = cursor as { x: number; y: number };
    ctx.fillStyle = C.green;
    ctx.fillRect(cur.x, cur.y - size * 0.85, size * 0.55, size);
  }
  ctx.restore();
}

/** T06: a live board of fictitious teams reordering; the leader pulses. Ranks only, never scores. */
function sceneScoreboard(ctx: Ctx, scene: Extract<Scene, { type: "scoreboard" }>, f: Frame) {
  const { box, u, local, w, k, st, t: time } = f;
  const A = ctx.globalAlpha;
  const tt = fitTitle(ctx, scene.title, 0.074 * w * k, box.w, box.h * 0.26);
  drawWTitle(ctx, f, tt, box.y);
  const R = W!.roles;
  const n = scene.items.length;
  const top = box.y + tt.h + 90 * u;
  const rowH = Math.min(140 * u * k, (box.y + box.h - top) / n - 22 * u);
  const gap = 22 * u;
  // Where each team starts (rotated) and ends (the given order): the board reorders mid-plan.
  const start = (i: number) => (i + 1) % n;
  const move = easeInOut((local - Math.max(1.1, f.duration * 0.4)) / 0.8);
  scene.items.forEach((team, i) => {
    const slot = lerp(start(i), i, move);
    const y = top + slot * (rowH + gap);
    const p = stagger(local, 0.35 + start(i) * 0.12, 0.45);
    if (p <= 0) return;
    const lead = i === 0 && move >= 1;
    ctx.save();
    ctx.globalAlpha = A * p;
    ctx.translate((1 - p) * 60 * u, 0);
    if (lead) {
      ctx.shadowColor = soft(C.green, 0.5);
      ctx.shadowBlur = 24 * u * (0.6 + 0.4 * Math.sin(time * 5));
    }
    roundRect(ctx, box.x, y, box.w, rowH, 18 * u);
    ctx.fillStyle = lead ? `${GREEN_SOFT}0.14)` : `${NIGHT2_SOFT}0.75)`;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = (lead ? 3 : 2) * u;
    ctx.strokeStyle = lead ? C.green : `${GREEN_SOFT}0.2)`;
    ctx.stroke();
    const rank = Math.round(slot) + 1;
    const mid = y + rowH / 2;
    font(ctx, 800, 38 * u * k, MONO());
    ctx.fillStyle = C.green;
    ctx.textBaseline = "middle";
    ctx.fillText(String(rank).padStart(2, "0"), box.x + 30 * u, mid);
    font(ctx, 750, 36 * u * k, F.text);
    ctx.fillStyle = C.paper;
    const barW = st.variant === 1 ? 0 : box.w * 0.24;
    ctx.fillText(clip1(ctx, team, box.w - 200 * u - barW), box.x + 120 * u * k, mid);
    // The trend since the start of the plan.
    const delta = start(i) - i;
    const ax = box.x + box.w - 44 * u;
    ctx.fillStyle = move < 1 ? muted() : delta > 0 ? C.green : delta < 0 ? R.danger : muted();
    ctx.beginPath();
    if (move >= 1 && delta !== 0) {
      const s = delta > 0 ? -1 : 1;
      ctx.moveTo(ax - 12 * u, mid - 7 * u * s);
      ctx.lineTo(ax + 12 * u, mid - 7 * u * s);
      ctx.lineTo(ax, mid + 9 * u * s);
    } else {
      ctx.rect(ax - 11 * u, mid - 2 * u, 22 * u, 4 * u);
    }
    ctx.fill();
    if (barW) {
      const bx = ax - 40 * u - barW;
      roundRect(ctx, bx, mid - 6 * u, barW, 12 * u, 6 * u);
      ctx.fillStyle = `${GREEN_SOFT}0.15)`;
      ctx.fill();
      roundRect(ctx, bx, mid - 6 * u, barW * (1 - 0.2 * slot) * stagger(local, 0.6, 0.8), 12 * u, 6 * u);
      ctx.fillStyle = C.green;
      ctx.fill();
    }
    ctx.textBaseline = "alphabetic";
    ctx.restore();
  });
}

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((s) => s[0]!.toLocaleUpperCase("fr")).join("");

/** T07: the story layer: the narrative, the cast, the attack path. */
function sceneStory(ctx: Ctx, scene: Extract<Scene, { type: "story" }>, f: Frame) {
  const { box, u, local, w } = f;
  const A = ctx.globalAlpha;
  const tt = fitTitle(ctx, scene.title, 0.074 * w * f.k, box.w, box.h * 0.22);
  drawWTitle(ctx, f, tt, box.y);
  const R = W!.roles;
  const x = box.x;
  const y = box.y + tt.h + 70 * u;
  const pad = 34 * u;
  // The card grows with the room below the title (Ben, 24/12: too small on a phone), as long as every line stays whole.
  const height = (scale: number) => {
    const s = 28 * u * scale;
    return 2 * pad + cardLines(ctx, scene.text, s, box.w - 2 * pad - 30 * u, 4, 600).length * s * 1.35 + 150 * u + scene.items.length * (78 * u * scale + 12 * u) + scene.rows.length * 54 * u * scale;
  };
  const whole = (scale: number) => {
    font(ctx, 600, 24 * u * scale, F.text);
    return scene.rows.every((r) => ctx.measureText(r).width <= box.w - 2 * pad - 60 * u);
  };
  let k = f.k;
  while (k < f.k * 1.45 && height(k + 0.05 * f.k) <= box.y + box.h - y && whole(k + 0.05 * f.k)) k += 0.05 * f.k;
  const size = 28 * u * k;
  const narrative = cardLines(ctx, scene.text, size, box.w - 2 * pad - 30 * u, 4, 600);
  const roleH = 78 * u * k;
  const stepH = 54 * u * k;
  const ch = height(k);
  const p0 = stagger(local, 0.3, 0.5);
  ctx.save();
  ctx.globalAlpha = A * p0;
  roundRect(ctx, x, y, box.w, ch, 26 * u);
  ctx.fillStyle = `${NIGHT2_SOFT}0.8)`;
  ctx.fill();
  ctx.lineWidth = 2 * u;
  ctx.strokeStyle = `${GREEN_SOFT}0.3)`;
  ctx.stroke();
  ctx.fillStyle = C.green;
  ctx.fillRect(x + pad, y + pad, 5 * u, narrative.length * size * 1.35 * easeOut((local - 0.4) / 0.6));
  font(ctx, 600, size, F.text);
  ctx.fillStyle = C.paper;
  ctx.globalAlpha = A * stagger(local, 0.5, 0.6);
  fillLines(ctx, narrative, x + pad + 26 * u, y + pad, size, 1.35);
  ctx.restore();
  let cy = y + pad + narrative.length * size * 1.35 + 60 * u;
  const header = (label: string, at: number, delay: number) => {
    ctx.save();
    ctx.globalAlpha = A * stagger(local, delay, 0.4);
    font(ctx, 700, 20 * u * k, MONO());
    ctx.fillStyle = muted();
    ctx.fillText(label.toLocaleUpperCase(T === UI.en ? "en" : "fr"), x + pad, at);
    ctx.restore();
  };
  header(`${T.cast} · ${scene.items.length}`, cy, 0.8);
  cy += 22 * u;
  const tints = [R.ai, R.info, R.service];
  scene.items.forEach((role, i) => {
    const p = stagger(local, 0.95 + i * 0.22, 0.45);
    const last = i === scene.items.length - 1;
    const ry = cy + i * (roleH + 12 * u);
    ctx.save();
    ctx.globalAlpha = A * p;
    ctx.translate((1 - p) * 40 * u, 0);
    if (last) {
      roundRect(ctx, x + pad - 12 * u, ry, box.w - 2 * pad + 24 * u, roleH, 16 * u);
      ctx.fillStyle = soft(R.service, 0.12);
      ctx.fill();
      ctx.lineWidth = 2 * u;
      ctx.strokeStyle = soft(R.service, 0.6);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(x + pad + 24 * u, ry + roleH / 2, 24 * u * k, 0, Math.PI * 2);
    ctx.fillStyle = tints[i % tints.length]!;
    ctx.fill();
    font(ctx, 800, 18 * u * k, F.text);
    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(initials(role), x + pad + 24 * u, ry + roleH / 2 + 1 * u);
    ctx.textAlign = "left";
    font(ctx, 750, 28 * u * k, F.text);
    ctx.fillStyle = C.paper;
    ctx.fillText(clip1(ctx, role, box.w - 2 * pad - 90 * u), x + pad + 70 * u * k, ry + roleH / 2 + 1 * u);
    ctx.textBaseline = "alphabetic";
    ctx.restore();
  });
  cy += scene.items.length * (roleH + 12 * u) + 40 * u;
  const d0 = 1.1 + scene.items.length * 0.22;
  header(T.path, cy, d0);
  cy += 18 * u;
  scene.rows.forEach((step, i) => {
    const p = stagger(local, d0 + 0.2 + i * 0.25, 0.4);
    const last = i === scene.rows.length - 1;
    const sy = cy + i * stepH + stepH / 2;
    ctx.save();
    ctx.globalAlpha = A * p;
    ctx.beginPath();
    ctx.arc(x + pad + 14 * u, sy, 14 * u * k, 0, Math.PI * 2);
    ctx.lineWidth = 2 * u;
    ctx.strokeStyle = last ? R.neon : muted();
    ctx.stroke();
    font(ctx, 700, 17 * u * k, F.text);
    ctx.fillStyle = last ? R.neon : muted();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(last ? "✓" : String(i + 1), x + pad + 14 * u, sy + 1 * u);
    ctx.textAlign = "left";
    font(ctx, 600, 24 * u * k, F.text);
    ctx.fillStyle = last ? R.neon : C.paper;
    ctx.fillText(clip1(ctx, step, box.w - 2 * pad - 60 * u), x + pad + 44 * u * k, sy + 1 * u);
    ctx.textBaseline = "alphabetic";
    ctx.restore();
  });
}

/** T08: a learning card: the course, its tag, objectives ticking one after another; the last one still to win. */
function sceneLesson(ctx: Ctx, scene: Extract<Scene, { type: "lesson" }>, f: Frame) {
  const { box, u, local, w, k, t: time } = f;
  const A = ctx.globalAlpha;
  const tt = fitTitle(ctx, scene.title, 0.08 * w * k, box.w, box.h * 0.26);
  drawWTitle(ctx, f, tt, box.y);
  const R = W!.roles;
  const pad = 40 * u;
  const hs = 42 * u * k;
  const head = cardLines(ctx, scene.heading, hs, box.w - 2 * pad, 2, 800, F.display);
  const rowH = 70 * u * k;
  const ch = pad + head.length * hs * 1.1 + 30 * u + 50 * u * k + 30 * u + scene.items.length * rowH + pad;
  const y = Math.max(box.y + tt.h + 90 * u, place(box, ch, "center") + tt.h * 0.4);
  const p0 = stagger(local, 0.35, 0.55);
  const white = onLight();
  const text = white ? ink() : C.paper;
  ctx.save();
  ctx.globalAlpha = A * p0;
  ctx.translate(0, (1 - p0) * 60 * u);
  card(ctx, box.x, y, box.w, ch, 28 * u);
  font(ctx, 800, hs, F.display);
  ctx.fillStyle = text;
  fillLines(ctx, head, box.x + pad, y + pad, hs, 1.1);
  const cy = y + pad + head.length * hs * 1.1 + 30 * u;
  const tag = scene.label;
  font(ctx, 700, 22 * u * k, F.text);
  const tw = ctx.measureText(tag).width + 36 * u;
  roundRect(ctx, box.x + pad, cy, tw, 46 * u * k, 23 * u * k);
  ctx.fillStyle = soft(R.ai, white ? 0.16 : 0.22);
  ctx.fill();
  ctx.fillStyle = white ? mixHex(R.ai, "#000000", 0.4) : R.ai;
  ctx.textBaseline = "middle";
  ctx.fillText(tag, box.x + pad + 18 * u, cy + 24 * u * k);
  ctx.textBaseline = "alphabetic";
  ctx.restore();
  const y0 = cy + 50 * u * k + 30 * u;
  const step = pace(f, scene.items.length, 0.8);
  scene.items.forEach((item, i) => {
    const last = i === scene.items.length - 1;
    const p = stagger(local, 0.7 + i * step, 0.4);
    const done = !last && local > 0.9 + i * step;
    const ry = y0 + i * rowH + rowH / 2;
    const cx = box.x + pad + 18 * u * k;
    ctx.save();
    ctx.globalAlpha = A * p;
    ctx.beginPath();
    ctx.arc(cx, ry, 18 * u * k, 0, Math.PI * 2);
    if (done) {
      ctx.fillStyle = soft(R.neon, 0.25);
      ctx.fill();
      ctx.strokeStyle = deepGreen();
      ctx.lineWidth = 4 * u;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(cx - 8 * u, ry);
      ctx.lineTo(cx - 2 * u, ry + 7 * u);
      ctx.lineTo(cx + 9 * u, ry - 7 * u);
      ctx.stroke();
    } else {
      ctx.setLineDash([5 * u, 5 * u]);
      ctx.lineWidth = 2 * u;
      ctx.strokeStyle = last ? soft(C.green, 0.4 + 0.4 * Math.sin(time * 4) ** 2) : muted();
      ctx.stroke();
      ctx.setLineDash([]);
    }
    font(ctx, 650, 30 * u * k, F.text);
    ctx.fillStyle = last ? mixHex(text, white ? "#FFFFFF" : C.night, 0.45) : text;
    ctx.textBaseline = "middle";
    ctx.fillText(clip1(ctx, item, box.w - 2 * pad - 70 * u), cx + 36 * u * k, ry + 1 * u);
    ctx.textBaseline = "alphabetic";
    ctx.restore();
  });
}

/** T09: a verified badge: the ring draws itself, the medallion lands with a neon flash. */
function sceneBadge(ctx: Ctx, scene: Extract<Scene, { type: "badge" }>, f: Frame) {
  const { box, u, local, w, k } = f;
  const A = ctx.globalAlpha;
  const R = W!.roles;
  const cx = box.x + box.w / 2;
  const r = Math.min(box.w * 0.22, box.h * 0.18);
  const ts = 0.07 * w * k;
  const title = cardLines(ctx, scene.title, ts, box.w, 2, 800, F.display);
  const capLines = scene.caption ? cardLines(ctx, scene.caption, 28 * u * k, box.w * 0.9, 2, 500) : [];
  const height = 70 * u + 40 * u + 2 * r + 60 * u + title.length * ts * 1.05 + 30 * u + 50 * u * k + (capLines.length ? 40 * u + capLines.length * 36 * u * k : 0);
  let y = place(box, height, "center");
  ctx.save();
  ctx.globalAlpha = A * stagger(local, 0.2, 0.4);
  pill(ctx, `✓ ${T.verified}`, cx, y, 22 * u * k, onLight() ? deepGreen() : C.green, "center");
  ctx.restore();
  y += 70 * u + 40 * u;
  const cy = y + r;
  const ring = easeInOut((local - 0.35) / 0.9);
  const land = stagger(local, 1.15, 0.45);
  ctx.save();
  ctx.globalAlpha = A;
  if (land > 0) {
    const g = ctx.createRadialGradient(cx, cy, r * 0.8, cx, cy, r * 1.6);
    const flash = Math.max(0, 1 - Math.abs(local - 1.3) / 0.5);
    g.addColorStop(0, soft(R.neon, 0.25 + 0.35 * flash));
    g.addColorStop(1, soft(R.neon, 0));
    ctx.fillStyle = g;
    ctx.fillRect(cx - r * 1.7, cy - r * 1.7, r * 3.4, r * 3.4);
  }
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = onLight() ? "#FFFFFF" : `${NIGHT2_SOFT}0.9)`;
  ctx.fill();
  ctx.lineWidth = 9 * u;
  ctx.strokeStyle = C.green;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ring);
  ctx.stroke();
  if (land > 0) {
    ctx.translate(cx, cy);
    ctx.scale(0.5 + 0.5 * land, 0.5 + 0.5 * land);
    ctx.globalAlpha = A * land;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2);
    ctx.fillStyle = deepGreen();
    ctx.fill();
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 === 0 ? r * 0.24 : r * 0.1;
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
  }
  ctx.restore();
  y += 2 * r + 60 * u;
  const q = stagger(local, 1.3, 0.5);
  ctx.save();
  ctx.globalAlpha = A * q;
  font(ctx, 800, ts, F.display);
  ctx.fillStyle = C.paper;
  fillLines(ctx, title, cx, y + (1 - q) * 20 * u, ts, 1.05, "center");
  y += title.length * ts * 1.05 + 30 * u;
  pill(ctx, scene.label, cx, y, 22 * u * k, R.ai, "center");
  y += 50 * u * k + 40 * u;
  font(ctx, 500, 28 * u * k, F.text);
  ctx.fillStyle = muted();
  fillLines(ctx, capLines, cx, y, 28 * u * k, 1.3, "center");
  ctx.restore();
}

/** T10: the difficulty levels: the choice runs along them and lands; the gauge fills; the mascot rises. */
function sceneLevels(ctx: Ctx, scene: Extract<Scene, { type: "levels" }>, f: Frame) {
  const { box, u, local, w, k, t: time } = f;
  const A = ctx.globalAlpha;
  const tt = fitTitle(ctx, scene.title, 0.08 * w * k, box.w, box.h * 0.26);
  drawWTitle(ctx, f, tt, box.y);
  const R = W!.roles;
  const n = scene.items.length;
  const colours = n === 4 ? [C.green, C.green, R.service, R.danger] : [C.green, R.service, R.danger];
  const gap = 18 * u;
  const bw = (box.w - gap * (n - 1)) / n;
  const bh = 104 * u * k;
  const y = box.y + tt.h + 110 * u;
  const pick = scene.answer - 1;
  const run = clamp01((local - 0.8) / 0.9) * pick;
  const landed = local > 1.75;
  scene.items.forEach((lvl, i) => {
    const p = stagger(local, 0.35 + i * 0.1, 0.4);
    const x = box.x + i * (bw + gap);
    const on = landed && i === pick;
    const hover = !landed && Math.abs(run - i) < 0.5 && local > 0.8;
    ctx.save();
    ctx.globalAlpha = A * p;
    if (on) {
      ctx.shadowColor = soft(colours[i]!, 0.7);
      ctx.shadowBlur = 36 * u * (0.7 + 0.3 * Math.sin(time * 5));
    }
    roundRect(ctx, x, y, bw, bh, 16 * u);
    ctx.fillStyle = on ? colours[i]! : hover ? soft(colours[i]!, 0.2) : `${NIGHT2_SOFT}0.7)`;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 3 * u;
    ctx.strokeStyle = soft(colours[i]!, on ? 1 : 0.55);
    ctx.stroke();
    font(ctx, 800, Math.min(30 * u * k, bw * 0.16), MONO());
    ctx.fillStyle = on ? "#FFFFFF" : colours[i]!;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(clip1(ctx, lvl.toLocaleUpperCase(T === UI.en ? "en" : "fr"), bw - 16 * u), x + bw / 2, y + bh / 2 + 2 * u);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.restore();
  });
  // The gauge: how far up the levels the choice is.
  const gy = y + bh + 70 * u;
  const fill = easeOut((local - 1.8) / 0.8) * (scene.answer / n);
  ctx.save();
  ctx.globalAlpha = A * stagger(local, 0.6, 0.4);
  roundRect(ctx, box.x, gy, box.w, 14 * u, 7 * u);
  ctx.fillStyle = `${GREEN_SOFT}0.15)`;
  ctx.fill();
  if (fill > 0) {
    const g = ctx.createLinearGradient(box.x, 0, box.x + box.w, 0);
    g.addColorStop(0, C.green);
    g.addColorStop(1, colours[pick]!);
    roundRect(ctx, box.x, gy, box.w * fill, 14 * u, 7 * u);
    ctx.fillStyle = g;
    ctx.fill();
  }
  ctx.restore();
  mascotCameo(ctx, f, 0.46, "right", 1.2);
}

/** T12: the catalogue: a light and dark chequerboard of categories filling in cascade; the mascot looks on. */
function sceneCategories(ctx: Ctx, scene: Extract<Scene, { type: "categories" }>, f: Frame) {
  const { box, u, local, w, k } = f;
  const A = ctx.globalAlpha;
  const tt = fitTitle(ctx, scene.title, 0.08 * w * k, box.w, box.h * 0.26);
  drawWTitle(ctx, f, tt, box.y);
  const n = scene.items.length;
  const gap = 18 * u;
  const cw = (box.w - gap) / 2;
  const rows = Math.ceil(n / 2);
  const y0 = box.y + tt.h + 90 * u;
  const chh = Math.min(100 * u * k, (box.h * 0.62 - tt.h) / rows - gap);
  const stage = W?.grounds.dark ?? C;
  scene.items.forEach((cat, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = box.x + col * (cw + gap);
    const y = y0 + row * (chh + gap);
    const p = stagger(local, 0.4 + i * 0.12, 0.4);
    if (p <= 0) return;
    const light = (row + col) % 2 === 0;
    ctx.save();
    ctx.globalAlpha = A * p;
    ctx.translate(x + cw / 2, y + chh / 2);
    ctx.scale(0.85 + 0.15 * p, 0.85 + 0.15 * p);
    if (light) card(ctx, -cw / 2, -chh / 2, cw, chh, 16 * u, true);
    else {
      roundRect(ctx, -cw / 2, -chh / 2, cw, chh, 16 * u);
      ctx.fillStyle = stage.night2;
      ctx.fill();
      ctx.lineWidth = 2 * u;
      ctx.strokeStyle = soft(stage.green, 0.3);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(-cw / 2 + 34 * u, 0, 9 * u, 0, Math.PI * 2);
    ctx.fillStyle = light ? deepGreen() : stage.green;
    ctx.fill();
    font(ctx, 750, 32 * u * k, F.text);
    ctx.fillStyle = light ? ink() : "#FFFFFF";
    ctx.textBaseline = "middle";
    ctx.fillText(clip1(ctx, cat, cw - 80 * u), -cw / 2 + 60 * u, 2 * u);
    ctx.textBaseline = "alphabetic";
    ctx.restore();
  });
  const used = y0 + rows * (chh + gap) - box.y;
  if (used < box.h * 0.66) mascotCameo(ctx, f, Math.min(0.4, 1 - used / box.h - 0.02), "right", 0.4 + n * 0.12);
}

/** T14: two views: the organizer's on the light shell, the player's on the dark stage, a neon line sweeping between. */
function sceneSplit(ctx: Ctx, scene: Extract<Scene, { type: "split" }>, f: Frame) {
  const { box, u, local, w, h, k } = f;
  const A = ctx.globalAlpha;
  const mid = w / 2;
  const sweep = easeInOut((local - 0.2) / 0.7);
  const edge = lerp(w, mid, sweep);
  const footY = h - 80 * u - 78 * u - 30 * u;
  const dark = W?.grounds.dark ?? C;
  const neon = W!.roles.neon;
  // The dark half, sliding in from the right, stopping above the footer.
  ctx.save();
  ctx.globalAlpha = A;
  const g = ctx.createLinearGradient(edge, 0, w, footY);
  g.addColorStop(0, dark.night);
  g.addColorStop(1, dark.night2);
  ctx.fillStyle = g;
  roundRect(ctx, edge, -40 * u, w - edge + 40 * u, footY + 40 * u, 28 * u);
  ctx.fill();
  ctx.shadowColor = soft(neon, 0.8);
  ctx.shadowBlur = 30 * u;
  ctx.fillStyle = neon;
  ctx.fillRect(edge - 3 * u, 0, 6 * u, footY);
  ctx.restore();
  const colW = mid - box.x - 40 * u;
  const side = (x: number, tag: string, title: string, lines: string[], delay: number, isDark: boolean) => {
    const keep = C;
    if (isDark) setPalette(dark);
    const p = stagger(local, delay, 0.5);
    ctx.save();
    ctx.globalAlpha = A * p;
    let y = box.y + 40 * u;
    pill(ctx, tag, x, y, 20 * u * k, isDark ? neon : deepGreen());
    y += 80 * u * k;
    const t = fitTitle(ctx, title, 0.06 * w * k, colW, box.h * 0.24);
    drawWTitle(ctx, { ...f, local: f.local - delay }, t, y, "left", x, colW);
    y += t.h + 50 * u;
    const size = 26 * u * k;
    const ch = 40 * u + lines.length * size * 1.7 + 30 * u;
    if (isDark) {
      roundRect(ctx, x, y, colW, ch, 18 * u);
      ctx.fillStyle = mixHex(dark.night, "#000000", 0.55);
      ctx.fill();
      ctx.lineWidth = 2 * u;
      ctx.strokeStyle = soft(neon, 0.3);
      ctx.stroke();
      font(ctx, 600, size, MONO());
      lines.forEach((l, i) => {
        ctx.fillStyle = i === 0 ? C.paper : neon;
        ctx.fillText(clip1(ctx, `${i === 0 ? "$" : "✓"} ${l}`, colW - 50 * u), x + 24 * u, y + 40 * u + size + i * size * 1.7);
      });
    } else {
      const wrapped = lines.map((l) => cardLines(ctx, l, size, colW - 50 * u, 2, 650));
      const total = wrapped.reduce((n, l) => n + l.length, 0);
      card(ctx, x, y, colW, 40 * u + total * size * 1.3 + (lines.length - 1) * size * 0.5 + 30 * u, 18 * u, true);
      font(ctx, 650, size, F.text);
      ctx.fillStyle = ink();
      let ly = y + 40 * u;
      for (const l of wrapped) {
        fillLines(ctx, l, x + 24 * u, ly - size * 0.9 + size, size, 1.3);
        ly += l.length * size * 1.3 + size * 0.5;
      }
    }
    ctx.restore();
    setPalette(keep);
  };
  side(box.x - 20 * u, scene.label, scene.title, scene.items, 0.3, false);
  if (sweep > 0.6) side(mid + 40 * u, scene.heading, scene.text, scene.rows, 0.9, true);
}

/** T16: the closing card: the mascot, the logo, the motto and the site, without footer. */
function sceneOutro(ctx: Ctx, scene: Extract<Scene, { type: "outro" }>, f: Frame) {
  const { u, local, w, h, k } = f;
  const A = ctx.globalAlpha;
  const m = K?.mascot;
  const mh = h * (h > w * 1.4 ? 0.34 : 0.4);
  const mw = m ? (m.width / m.height) * mh : 0;
  const logo = groundLogo();
  const lh = 90 * u;
  const lw = logo ? Math.min((logo.width / logo.height) * lh, w * 0.6) : 0;
  const ms = 0.064 * w * k;
  const motto = cardLines(ctx, scene.text, ms, w - 160 * u, 3, 800, F.display);
  const total = (m ? mh + 50 * u : 0) + (logo ? lh + 60 * u : 0) + motto.length * ms * 1.1 + 50 * u + 40 * u;
  let y = (h - total) / 2;
  const q = stagger(local, 0.1, 0.9);
  if (m) {
    drawMascot(ctx, (w - mw) / 2, y + (1 - q) * 80 * u, mh, q);
    y += mh + 50 * u;
  }
  if (logo) {
    ctx.save();
    ctx.globalAlpha = A * stagger(local, 0.6, 0.5);
    ctx.drawImage(logo.source, (w - lw) / 2, y, lw, lh);
    ctx.restore();
    y += lh + 60 * u;
  }
  const p = stagger(local, 0.9, 0.6);
  ctx.save();
  ctx.globalAlpha = A * p;
  font(ctx, 800, ms, F.display);
  const g = ctx.createLinearGradient(w * 0.15, 0, w * 0.85, 0);
  g.addColorStop(0, onLight() ? deepGreen() : C.greenDeep);
  g.addColorStop(1, C.green);
  ctx.fillStyle = g;
  fillLines(ctx, motto, w / 2, y + (1 - p) * 20 * u, ms, 1.1, "center");
  y += motto.length * ms * 1.1 + 50 * u;
  ctx.globalAlpha = A * stagger(local, 1.2, 0.5);
  font(ctx, 700, 34 * u, MONO());
  ctx.fillStyle = C.paper;
  ctx.textAlign = "center";
  ctx.fillText(K?.domain ?? "", w / 2, y + 34 * u);
  ctx.textAlign = "left";
  ctx.restore();
}

/** The product scenes, laid out again smaller when the frame is too short for them (a square video). */
function productScene(ctx: Ctx, scene: Scene, f: Frame): boolean {
  if (!W || !(PRODUCT_SCENE_TYPES as readonly string[]).includes(scene.type)) return false;
  const draw = (fr: Frame) => {
    switch (scene.type) {
      case "fan": return sceneFan(ctx, scene, fr);
      case "graph": return sceneGraph(ctx, scene, fr);
      case "topology": return sceneTopology(ctx, scene, fr);
      case "terminal": return sceneTerminal(ctx, scene, fr);
      case "scoreboard": return sceneScoreboard(ctx, scene, fr);
      case "story": return sceneStory(ctx, scene, fr);
      case "lesson": return sceneLesson(ctx, scene, fr);
      case "badge": return sceneBadge(ctx, scene, fr);
      case "levels": return sceneLevels(ctx, scene, fr);
      case "categories": return sceneCategories(ctx, scene, fr);
      case "split": return sceneSplit(ctx, scene, fr);
      case "outro": return sceneOutro(ctx, scene, fr);
    }
  };
  // The split and the closing card use the whole frame; the others are laid out for a tall frame.
  if (scene.type === "split" || scene.type === "outro" || !shrink(ctx, f, 1150 * f.u, draw)) draw(f);
  return true;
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
        font(ctx, 800, 64 * u, F.display);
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
export type ClipFrame = { source: CanvasImageSource; width: number; height: number; /** A still picture: how the camera moves over it (piste 6). */ move?: CameraMove };

/**
 * Where a clip or a still is drawn at progress p (0 to 1) of its plan: it
 * covers the frame; a clip drifts by `drift` (the slight push of a filmed
 * plan); a still moves as its camera says (push, pull, pan, rise), eased,
 * never frozen. Pure.
 */
export function framePlacement(frame: Pick<ClipFrame, "width" | "height" | "move">, w: number, h: number, p: number, drift = 0): { x: number; y: number; w: number; h: number } {
  const cover = Math.max(w / frame.width, h / frame.height);
  const e = easeOut(clamp01(p));
  const at = (scale: number, ox = 0, oy = 0) => {
    const dw = frame.width * scale;
    const dh = frame.height * scale;
    return { x: (w - dw) / 2 + ox * ((dw - w) / 2), y: (h - dh) / 2 + oy * ((dh - h) / 2), w: dw, h: dh };
  };
  switch (frame.move) {
    case "push":
      return at(cover * (1.04 + 0.12 * e));
    case "pull":
      return at(cover * (1.16 - 0.12 * e));
    case "pan_left":
      return at(cover * 1.15, 1 - 2 * e);
    case "pan_right":
      return at(cover * 1.15, -1 + 2 * e);
    case "rise":
      return at(cover * 1.15, 0, 1 - 2 * e);
    default:
      return at(cover * (1 + drift * clamp01(p)));
  }
}

/**
 * « Les deux » (Ben, 28/11): a MiniMax clip behind the scene, cropped to
 * fill the frame, under a night-blue veil so the text keeps the contrast of
 * the brand background; darker at the bottom for the signature line.
 */
function drawClip(ctx: Ctx, frame: ClipFrame, w: number, h: number, alpha: number, p = 0, light = false) {
  const r = framePlacement(frame, w, h, p);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.drawImage(frame.source, r.x, r.y, r.w, r.h);
  // The brand veil keeps the text readable; lighter when the picture carries the plan (piste 6).
  ctx.fillStyle = `${NIGHT_SOFT}${light ? 0.3 : 0.58})`;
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
  applyKit(kit);
  const { u, unit, box, k, band } = frameLayout(storyboard, width, height, false);
  const vs = videoStyle(storyboard);
  PACE = vs.pace ?? 1;
  const clock = sceneAt(storyboard.scenes.map((s) => s.seconds), t);
  const scene = storyboard.scenes[clock.index];
  const foreground = scene?.type === "shot";
  const clip = scene?.clip || scene?.image ? clipFrame?.(clock.index) ?? null : null;
  const pOf = (sc: Scene | undefined, local: number) => (sc ? clamp01(local / Math.max(0.5, sc.seconds)) : 0);
  const st = vs.scenes[clock.index];
  // How the plan comes in (Ben, 11/12): the first plan too when its entrance is set by hand. A masking
  // entrance (circle, shutter, slats) uncovers the new plan over the previous one, held on its last frame.
  const mask = Boolean(st && MASKING.has(st.transition));
  const inP = easeOut(clock.local / (mask ? MASK_SECONDS : 0.55));
  const entering = Boolean(scene && st) && (clock.index > 0 || Boolean(scene?.transition)) && inP < 1;
  const under = entering && mask && clock.index > 0;
  // Another brand's world: each plan on its own ground; under a mask, the previous plan keeps its own.
  const grounds = kit.world ? sceneGrounds(storyboard, kit.world) : null;
  if (grounds) applyGround(grounds[under ? clock.index - 1 : clock.index]);
  ctx.save();
  ctx.textAlign = "left";
  drawBackground(ctx, width, height, t, clock.progress, vs);
  if (grounds && entering && !under && clock.index > 0 && grounds[clock.index - 1] !== grounds[clock.index]) {
    // The ground changes with the plan: the new one sweeps in from the left behind a neon edge.
    const edge = width * inP;
    ctx.save();
    ctx.beginPath();
    ctx.rect(edge, 0, width - edge, height);
    ctx.clip();
    applyGround(grounds[clock.index - 1]);
    drawBackground(ctx, width, height, t, clock.progress, vs);
    applyGround(grounds[clock.index]);
    ctx.restore();
    ctx.save();
    ctx.shadowColor = kit.world!.roles.neon;
    ctx.shadowBlur = 24 * u;
    ctx.fillStyle = kit.world!.roles.neon;
    ctx.fillRect(edge - 3 * u, 0, 6 * u, height);
    ctx.restore();
  }
  const bare = (s: Scene | undefined) => s?.type === "shot" || s?.type === "outro";
  // A plan that draws the whole frame: no veil, no camera; its footer, drawn over it, is the logo and the address alone.
  const whole = ownsFrame(scene);
  const plainFooter = () => (scene?.type === "free" ? drawWorldFooter(ctx, { ...kit, domain: kit.domain.split("/")[0]! }, width, height, u, clock.progress) : undefined);
  if (under) {
    const prev = storyboard.scenes[clock.index - 1]!;
    const pst = vs.scenes[clock.index - 1]!;
    const pclip = prev.clip || prev.image ? clipFrame?.(clock.index - 1) ?? null : null;
    if (prev.type !== "shot" || pclip) {
      ctx.save();
      if (pclip && prev.type !== "shot" && !ownsFrame(prev)) drawClip(ctx, pclip, width, height, 1, 1, prev.veil === "light");
      drawScene(ctx, prev, { box, u, local: prev.seconds, duration: prev.seconds, w: unit, fw: width, h: height, k, st: pst, t, clip: pclip });
      ctx.restore();
    }
  }
  // A background clip sits under the brand veil; a filmed plan is drawn by its scene, in the foreground.
  if (clip && !foreground && !whole && !under) drawClip(ctx, clip, width, height, Math.min(clamp01(clock.local / 0.35), easeOut(clock.exit) * 0.6 + 0.4), pOf(scene, clock.local), scene?.veil === "light");
  if (!foreground && !whole && !(grounds && bare(under ? storyboard.scenes[clock.index - 1] : scene))) drawFooter(ctx, kit, width, height, u, clock.progress);
  if (scene && st) {
    ctx.save();
    const overlay = entering ? applyIn(ctx, st.transition, inP, width, height, u) : null;
    // Inside the mask the new plan covers the old one: its own background, clip and footer.
    if (under) {
      if (grounds) applyGround(grounds[clock.index]);
      drawBackground(ctx, width, height, t, clock.progress, vs);
      if (clip && !foreground && !whole) drawClip(ctx, clip, width, height, 1, pOf(scene, clock.local), scene?.veil === "light");
      if (!foreground && !whole && !(grounds && bare(scene))) drawFooter(ctx, kit, width, height, u, clock.progress);
    }
    applyOut(ctx, vs.scenes[clock.index + 1]?.transition, easeOut(clock.exit), width, height, u);
    if (!whole) applyCamera(ctx, st.camera, clock.duration ? clock.local / clock.duration : 0, width, height, u);
    // The voice's words of this plan and when each is said (piste 12): a free plan shows each element when it is named.
    const said = storyboard.voice?.lines?.[clock.index]?.seconds;
    const words = (scene.type === "free" || whole) && said && scene.audio?.line ? wordTimes(scene.audio.line, said) : undefined;
    drawScene(ctx, scene, { box, u, local: clock.local, duration: clock.duration, w: unit, fw: width, h: height, k, st, t, clip, words });
    ctx.restore();
    if (foreground) drawFooter(ctx, kit, width, height, u, clock.progress);
    if (whole) plainFooter();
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
    ctx.font = `700 ${Math.round(size)}px "${F.text}", system-ui, sans-serif`;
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
  applyKit(kit);
  const { u, unit, box, k } = frameLayout(storyboard, width, height, true);
  const vs = videoStyle(storyboard);
  PACE = vs.pace ?? 1;
  const scene = storyboard.scenes[index];
  const st = vs.scenes[index];
  if (!scene || !st) return;
  const n = storyboard.scenes.length;
  const progress = !paged ? 1 : n > 1 ? index / (n - 1) : 1;
  if (kit.world) applyGround(sceneGrounds(storyboard, kit.world)[index]);
  ctx.save();
  ctx.textAlign = "left";
  drawBackground(ctx, width, height, index * 3.1, progress, vs);
  if (!(kit.world && scene.type === "outro")) drawFooter(ctx, kit, width, height, u, progress);
  const pad = 80 * u;
  // Settled: every part of the scene has arrived; no camera, no transition.
  const settled = { ...st, entrance: st.entrance === "type" ? ("rise" as const) : st.entrance };
  drawScene(ctx, scene, { box, u, local: scene.seconds + 4, duration: scene.seconds, w: unit, fw: width, h: height, k, st: settled, t: index * 3.1, still: true });
  if (!paged) {
    ctx.restore();
    return;
  }
  // Page number, top right.
  font(ctx, 800, 30 * u, F.text);
  ctx.fillStyle = C.green;
  const label = `${String(index + 1).padStart(2, "0")} / ${String(n).padStart(2, "0")}`;
  ctx.fillText(label, width - pad - ctx.measureText(label).width, pad + 10 * u);
  if (index < n - 1) {
    // The swipe invitation, bottom right, between the scene and the signature line.
    const label2 = index === 0 ? T.swipe : "";
    font(ctx, 700, 26 * u, F.text);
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
