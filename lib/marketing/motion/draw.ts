import { BRAND_COLORS as C } from "../brand";
import type { Scene, Storyboard } from "./storyboard";
import { clamp01, countUp, easeOut, sceneAt, stagger, wrapWords } from "./timeline";

/**
 * The scene templates (Ben, 28/11), drawn on a 2D canvas: the same code
 * draws the preview in the admin and every frame of the MP4. Colours and
 * fonts are the site's (app/globals.css, lib/marketing/fonts); the layout,
 * the motion and the signature line are fixed here, per brand, so a video
 * cannot leave the charter whatever the model wrote.
 */

/** What changes from one brand to the other. */
export type MotionKit = { signature: string; domain: string; dots: number };

export const DISPLAY_FONT = "Inter Tight";
export const TEXT_FONT = "Inter";

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
type Word = { text: string; green: boolean };

const font = (ctx: Ctx, weight: number, size: number, family: string) => {
  ctx.font = `${weight} ${Math.round(size)}px "${family}", system-ui, sans-serif`;
};

const coreWord = (w: string) => w.toLocaleLowerCase("fr").replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");

/** The words of a line, the keyword's words in green (first match only). */
export function keywordWords(text: string, keyword: string): Word[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const key = keyword.trim().split(/\s+/).map(coreWord).filter(Boolean);
  const at = key.length ? words.findIndex((_, i) => key.every((k, j) => coreWord(words[i + j] ?? "") === k)) : -1;
  return words.map((t, i) => ({ text: t, green: at >= 0 && i >= at && i < at + key.length }));
}

/** The largest size (down to 45 % of the start) at which the words fit the box. */
function fit(ctx: Ctx, words: Word[], start: number, maxWidth: number, maxHeight: number, weight: number, family: string, lineHeight: number) {
  let size = start;
  for (;;) {
    font(ctx, weight, size, family);
    const lines = wrapWords(words, maxWidth, (s) => ctx.measureText(s).width, size * 0.26);
    const fits = lines.length * size * lineHeight <= maxHeight && lines.every((l) => l.length > 1 || ctx.measureText(l[0]!.text).width <= maxWidth);
    if (fits || size <= start * 0.45) return { size, lines };
    size *= 0.92;
  }
}

/** Draws words line by line, each word rising into place one after the other. */
function drawWords(ctx: Ctx, lines: Word[][], size: number, x: number, top: number, lineHeight: number, local: number, opts: { weight: number; family: string; align: "left" | "center"; width: number; delay?: number; step?: number }) {
  font(ctx, opts.weight, size, opts.family);
  const gap = size * 0.26;
  const base = ctx.globalAlpha;
  ctx.textBaseline = "alphabetic";
  let n = 0;
  lines.forEach((line, li) => {
    const lineWidth = line.reduce((w, word, i) => w + ctx.measureText(word.text).width + (i ? gap : 0), 0);
    let cx = opts.align === "center" ? x + (opts.width - lineWidth) / 2 : x;
    const baseline = top + size * lineHeight * li + size * 0.9;
    for (const word of line) {
      const p = stagger(local, (opts.delay ?? 0.05) + n * (opts.step ?? 0.07), 0.5);
      ctx.globalAlpha = base * p;
      ctx.fillStyle = word.green ? C.green : C.paper;
      ctx.fillText(word.text, cx, baseline + (1 - p) * size * 0.45);
      cx += ctx.measureText(word.text).width + gap;
      n++;
    }
  });
  ctx.globalAlpha = base;
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBackground(ctx: Ctx, w: number, h: number, progress: number) {
  const bg = ctx.createLinearGradient(0, 0, w * 0.4, h);
  bg.addColorStop(0, C.night2);
  bg.addColorStop(0.55, C.night);
  bg.addColorStop(1, C.night);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  // A slow emerald glow drifting across the frame: the only touch of colour in the background.
  const gx = w * (0.85 - 0.5 * progress);
  const gy = h * (0.18 + 0.12 * Math.sin(progress * Math.PI));
  const glow = ctx.createRadialGradient(gx, gy, 0, gx, gy, w * 0.75);
  glow.addColorStop(0, "rgba(23,184,144,0.16)");
  glow.addColorStop(1, "rgba(23,184,144,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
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
      ctx.strokeStyle = "rgba(23,184,144,0.55)";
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

type Box = { x: number; y: number; w: number; h: number };

function drawScene(ctx: Ctx, scene: Scene, box: Box, u: number, local: number, w: number, k: number) {
  const { x, y, w: bw, h: bh } = box;
  const A = ctx.globalAlpha;
  switch (scene.type) {
    case "hook":
    case "statement": {
      const hook = scene.type === "hook";
      const words = keywordWords(scene.text, scene.keyword);
      const start = hook ? (scene.text.length <= 24 ? 0.125 : scene.text.length <= 45 ? 0.098 : 0.08) * w * k : (scene.text.length <= 60 ? 0.07 : 0.06) * w * k;
      const lh = hook ? 1.06 : 1.16;
      const { size, lines } = fit(ctx, words, start, bw - (hook ? 0 : 40 * u), bh * 0.8, 800, DISPLAY_FONT, lh);
      const height = lines.length * size * lh;
      const top = y + (bh - height) / 2;
      ctx.fillStyle = C.green;
      if (hook) ctx.fillRect(x, top - 56 * u, 140 * u * easeOut(local / 0.5), 10 * u);
      else ctx.fillRect(x, top, 10 * u, height * easeOut(local / 0.6));
      drawWords(ctx, lines, size, x + (hook ? 0 : 40 * u), top, lh, local, { weight: 800, family: DISPLAY_FONT, align: "left", width: bw });
      return;
    }
    case "figure": {
      const shown = countUp(scene.value, clamp01(local / 1.1));
      let size = 0.3 * w;
      font(ctx, 800, size, DISPLAY_FONT);
      const full = ctx.measureText(scene.value).width;
      if (full > bw) size *= bw / full;
      font(ctx, 800, size, DISPLAY_FONT);
      const labelWords = scene.label.split(/\s+/).map((t) => ({ text: t, green: false }));
      const label = fit(ctx, labelWords, 0.058 * w * k, bw, bh * 0.35, 600, TEXT_FONT, 1.2);
      const height = size + 30 * u + label.lines.length * label.size * 1.2;
      const top = y + (bh - height) / 2;
      font(ctx, 800, size, DISPLAY_FONT);
      const p = stagger(local, 0, 0.5);
      ctx.globalAlpha = A * (p);
      ctx.fillStyle = C.green;
      ctx.textBaseline = "alphabetic";
      ctx.fillText(shown, x, top + size * 0.86 + (1 - p) * 40 * u);
      ctx.globalAlpha = A * (1);
      drawWords(ctx, label.lines, label.size, x, top + size + 30 * u, 1.2, local, { weight: 600, family: TEXT_FONT, align: "left", width: bw, delay: 0.5, step: 0.04 });
      return;
    }
    case "list": {
      const titleWords = scene.title.split(/\s+/).map((t) => ({ text: t, green: false }));
      const title = fit(ctx, titleWords, 0.075 * w * k, bw, bh * 0.3, 800, DISPLAY_FONT, 1.08);
      const itemSize = 0.05 * w * k;
      font(ctx, 600, itemSize, TEXT_FONT);
      const itemLines = scene.items.map((item) => wrapWords(item.split(/\s+/).map((t) => ({ text: t, green: false })), bw - 90 * u, (s) => ctx.measureText(s).width, itemSize * 0.26));
      const itemsHeight = itemLines.reduce((sum, l) => sum + l.length * itemSize * 1.2 + 44 * u, 0);
      const height = title.lines.length * title.size * 1.08 + 60 * u + itemsHeight;
      let top = y + Math.max(0, (bh - height) / 2);
      drawWords(ctx, title.lines, title.size, x, top, 1.08, local, { weight: 800, family: DISPLAY_FONT, align: "left", width: bw });
      top += title.lines.length * title.size * 1.08 + 60 * u;
      itemLines.forEach((lines, i) => {
        const p = stagger(local, 0.45 + i * 0.35, 0.45);
        ctx.globalAlpha = A * (p);
        const shift = (1 - p) * -30 * u;
        ctx.beginPath();
        ctx.arc(x + 24 * u + shift, top + itemSize * 0.55, 22 * u, 0, Math.PI * 2);
        ctx.fillStyle = C.green;
        ctx.fill();
        ctx.strokeStyle = C.night;
        ctx.lineWidth = 6 * u;
        ctx.beginPath();
        ctx.moveTo(x + 13 * u + shift, top + itemSize * 0.56);
        ctx.lineTo(x + 21 * u + shift, top + itemSize * 0.56 + 9 * u);
        ctx.lineTo(x + 36 * u + shift, top + itemSize * 0.56 - 9 * u);
        ctx.stroke();
        font(ctx, 600, itemSize, TEXT_FONT);
        ctx.fillStyle = C.paper;
        lines.forEach((line, li) => ctx.fillText(line.map((wd) => wd.text).join(" "), x + 80 * u + shift, top + itemSize * 0.92 + li * itemSize * 1.2));
        ctx.globalAlpha = A * (1);
        top += lines.length * itemSize * 1.2 + 44 * u;
      });
      return;
    }
    case "product": {
      const titleWords = scene.title.split(/\s+/).map((t) => ({ text: t, green: false }));
      const title = fit(ctx, titleWords, 0.068 * w * k, bw, bh * 0.2, 800, DISPLAY_FONT, 1.08);
      const titleH = title.lines.length * title.size * 1.08;
      const captionWords = scene.caption.split(/\s+/).map((t) => ({ text: t, green: false }));
      const caption = fit(ctx, captionWords, 0.042 * w * k, bw, bh * 0.16, 600, TEXT_FONT, 1.25);
      const captionH = caption.lines.length * caption.size * 1.25;
      // The card's inside, at scale 1: top bar, heading, rows, button. Shrunk as a whole when space is short.
      const want = (r: number) => 120 * u + r * 1.37 + scene.rows.length * r * 2.1 + 30 * u + r * 2 + 48 * u;
      const room = bh - titleH - captionH - 180 * u;
      const s = Math.min(k, room / want(0.038 * w));
      const rowSize = 0.038 * w * s;
      const cardH = want(rowSize);
      let top = y + Math.max(0, (bh - (titleH + 50 * u + cardH + 50 * u + captionH)) / 2);
      drawWords(ctx, title.lines, title.size, x, top, 1.08, local, { weight: 800, family: DISPLAY_FONT, align: "left", width: bw });
      top += titleH + 50 * u;
      // The card: a stylised screen of the product, coming forward.
      const p = stagger(local, 0.3, 0.6);
      const scale = 0.92 + 0.08 * p;
      ctx.save();
      ctx.globalAlpha = A * p;
      ctx.translate(x + bw / 2, top + cardH / 2);
      ctx.scale(scale, scale);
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
        ctx.fillStyle = i === 0 ? C.green : "rgba(20,50,79,0.25)";
        ctx.fill();
      }
      const inner = x + 48 * u;
      const headSize = rowSize * 1.37;
      font(ctx, 800, headSize, DISPLAY_FONT);
      ctx.fillStyle = C.night;
      ctx.fillText(scene.heading, inner, top + 80 * u + headSize);
      let ry = top + 120 * u + headSize;
      scene.rows.forEach((row, i) => {
        const rp = stagger(local, 0.7 + i * 0.25, 0.4);
        ctx.globalAlpha = A * p * rp;
        roundRect(ctx, inner - 12 * u, ry, bw - 72 * u, rowSize * 1.75, 16 * u);
        ctx.fillStyle = "rgba(20,50,79,0.06)";
        ctx.fill();
        ctx.beginPath();
        ctx.arc(inner + 12 * u, ry + rowSize * 0.875, 9 * u * s, 0, Math.PI * 2);
        ctx.fillStyle = C.green;
        ctx.fill();
        font(ctx, 600, rowSize, TEXT_FONT);
        ctx.fillStyle = C.night2;
        ctx.fillText(row, inner + 40 * u, ry + rowSize * 1.22);
        ry += rowSize * 2.1;
      });
      ctx.globalAlpha = A * p * stagger(local, 0.8 + scene.rows.length * 0.25, 0.4);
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
      drawWords(ctx, caption.lines, caption.size, x, top, 1.25, local, { weight: 600, family: TEXT_FONT, align: "left", width: bw, delay: 0.9, step: 0.03 });
      ctx.restore();
      return;
    }
    case "cta": {
      const words = scene.text.split(/\s+/).map((t) => ({ text: t, green: false }));
      const head = fit(ctx, words, 0.085 * w * k, bw, bh * 0.4, 800, DISPLAY_FONT, 1.08);
      const headH = head.lines.length * head.size * 1.08;
      const bSize = 0.052 * w * k;
      const pillH = bSize * 2.1;
      const height = headH + 70 * u + pillH + 60 * u + 0.045 * w * k;
      let top = y + (bh - height) / 2;
      drawWords(ctx, head.lines, head.size, x, top, 1.08, local, { weight: 800, family: DISPLAY_FONT, align: "center", width: bw });
      top += headH + 70 * u;
      const p = stagger(local, 0.45, 0.5);
      const pulse = 1 + 0.035 * Math.sin(Math.max(0, local - 1) * Math.PI * 1.6) * clamp01(local - 1);
      font(ctx, 800, bSize, TEXT_FONT);
      const pw = Math.min(bw, ctx.measureText(scene.button).width + 120 * u);
      ctx.save();
      ctx.globalAlpha = A * (p);
      ctx.translate(x + bw / 2, top + pillH / 2);
      ctx.scale(pulse * (0.9 + 0.1 * p), pulse * (0.9 + 0.1 * p));
      roundRect(ctx, -pw / 2, -pillH / 2, pw, pillH, pillH / 2);
      ctx.fillStyle = C.green;
      ctx.fill();
      ctx.fillStyle = C.paper;
      ctx.textAlign = "center";
      ctx.fillText(scene.button, 0, bSize * 0.36);
      ctx.restore();
      top += pillH + 60 * u;
      const q = stagger(local, 0.8, 0.5);
      ctx.save();
      ctx.globalAlpha = A * (q);
      font(ctx, 600, 0.045 * w * k, TEXT_FONT);
      ctx.fillStyle = C.paper;
      ctx.textAlign = "center";
      ctx.fillText(scene.url, x + bw / 2, top + 0.045 * w * k);
      ctx.restore();
      return;
    }
  }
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
  ctx.fillStyle = "rgba(7,26,51,0.58)";
  ctx.fillRect(0, 0, w, h);
  const veil = ctx.createLinearGradient(0, 0, 0, h);
  veil.addColorStop(0, "rgba(7,26,51,0.35)");
  veil.addColorStop(0.3, "rgba(7,26,51,0)");
  veil.addColorStop(0.62, "rgba(7,26,51,0.1)");
  veil.addColorStop(1, "rgba(7,26,51,0.92)");
  ctx.fillStyle = veil;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

/**
 * One frame of the animation at time t (seconds). `clipFrame` gives the
 * frame of the scene's background clip, when it has one and it is loaded.
 */
export function drawFrame(ctx: Ctx, storyboard: Storyboard, kit: MotionKit, width: number, height: number, t: number, clipFrame?: (sceneIndex: number) => ClipFrame | null) {
  const u = width / 1080;
  const clock = sceneAt(storyboard.scenes.map((s) => s.seconds), t);
  ctx.save();
  ctx.textAlign = "left";
  drawBackground(ctx, width, height, clock.progress);
  const clip = storyboard.scenes[clock.index]?.clip ? clipFrame?.(clock.index) : null;
  if (clip) drawClip(ctx, clip, width, height, Math.min(clamp01(clock.local / 0.35), easeOut(clock.exit) * 0.6 + 0.4));
  drawFooter(ctx, kit, width, height, u, clock.progress);
  const scene = storyboard.scenes[clock.index];
  if (scene) {
    const pad = 80 * u;
    const top = (height > width ? 200 : 110) * u;
    const bottom = height - pad - 78 * u - 90 * u;
    ctx.save();
    const out = easeOut(clock.exit);
    ctx.globalAlpha = out;
    ctx.translate(0, (1 - out) * -40 * u);
    drawScene(ctx, scene, { x: pad, y: top, w: width - 2 * pad, h: bottom - top }, u, clock.local, width, height >= width * 1.5 ? 1.18 : 1);
    ctx.restore();
  }
  ctx.restore();
}
