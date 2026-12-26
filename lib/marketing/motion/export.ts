"use client";

import type { ClipLibrary } from "./clips";
import { notDrawnYet } from "./film";
import { FREE_FRAME_BUDGET_MS, freeFailure, setFreeFrameBudget } from "./free-scene";
import { type MotionKit, DISPLAY_FONT, TEXT_FONT, drawFrame } from "./draw";
import { MUSIC_SAMPLE_RATE } from "./music";
import { renderSoundtrack } from "./soundtrack";
import { withVoiceRoom } from "./voice";
import { FPS, MOTION_FORMATS, type MotionFormat, type Storyboard, clipIds, imageIds, ownsFrame, totalSeconds } from "./storyboard";
import { frameCount, sceneAt } from "./timeline";

/**
 * The MP4 of an animation, made in the browser (Ben, 28/11): every frame is
 * drawn by the same templates as the preview, encoded in H.264 with
 * WebCodecs and wrapped in an MP4 by mp4-muxer (MIT, no dependency, loaded
 * only here). Faster than real time, no server cost; the headless Chrome of
 * the render workflow runs this same code.
 */

let fontsReady: Promise<void> | null = null;

/** The site's two faces, from /motion (copies of lib/marketing/fonts). */
export function loadMotionFonts(): Promise<void> {
  return (fontsReady ??= (async () => {
    const faces = [new FontFace(DISPLAY_FONT, "url(/motion/inter-tight-800-latin.woff)", { weight: "800" }), new FontFace(TEXT_FONT, "url(/motion/inter-600-latin.woff)", { weight: "600" })];
    for (const face of faces) {
      await face.load();
      document.fonts.add(face);
    }
  })());
}

const prepared = new Map<string, Promise<MotionKit>>();

/**
 * The kit with everything its brand needs loaded (brand-kit.v1): the
 * engine's own faces, the faces the kit gives by URL and its logo. A file
 * that does not load is an explicit error naming it, never a silent
 * system font or a missing logo (the brand would not be respected).
 */
export function prepareKit(kit: MotionKit): Promise<MotionKit> {
  const key = JSON.stringify([kit.fonts ?? null, kit.logoUrl ?? null, kit.world?.logoUrls ?? null, kit.world?.mascotUrl ?? null]);
  let p = prepared.get(key);
  if (!p) {
    p = (async () => {
      await loadMotionFonts();
      const fonts = kit.fonts;
      for (const [family, url] of fonts ? ([[fonts.display, fonts.displayUrl], [fonts.text, fonts.textUrl], [fonts.mono ?? "", fonts.monoUrl]] as const) : []) {
        if (!url || !family) continue;
        try {
          const face = new FontFace(family, `url("${url}")`, { weight: "100 900" });
          await face.load();
          document.fonts.add(face);
        } catch {
          throw new Error(`Police « ${family} » introuvable ou refusée : ${url}`);
        }
      }
      const out: MotionKit = { ...kit };
      if (kit.logoUrl) out.logo = await loadImage(kit.logoUrl, "Logo");
      // Another brand's world: the logo made for each ground, and its mascot.
      const world = kit.world;
      if (world) {
        out.logos = {};
        for (const on of ["dark", "light"] as const) {
          const url = world.logoUrls[on];
          if (url) out.logos[on] = await loadImage(url, "Logo");
        }
        if (world.mascotUrl) out.mascot = await loadImage(world.mascotUrl, "Mascotte");
      }
      return out;
    })();
    p.catch(() => prepared.delete(key));
    prepared.set(key, p);
  }
  return p;
}

/** A file of the brand drawn as an image; an explicit error naming it when it does not load. */
async function loadImage(url: string, what: string): Promise<{ source: CanvasImageSource; width: number; height: number }> {
  try {
    const res = await fetch(url, { mode: "cors" });
    if (!res.ok) throw new Error(String(res.status));
    const img = new Image();
    img.src = URL.createObjectURL(await res.blob());
    await img.decode();
    return { source: img, width: img.naturalWidth || 200, height: img.naturalHeight || 100 };
  } catch {
    throw new Error(`${what} introuvable ou refusé : ${url}`);
  }
}

export const CODEC = "avc1.640028";

export async function canExportMp4(format: MotionFormat): Promise<boolean> {
  if (typeof VideoEncoder === "undefined") return false;
  const { width, height } = MOTION_FORMATS[format];
  const support = await VideoEncoder.isConfigSupported({ codec: CODEC, width, height, bitrate: 6_000_000, framerate: FPS }).catch(() => null);
  return Boolean(support?.supported);
}

export type AudioCodec = "aac" | "opus";

/** AAC when the browser can encode it (Chrome on Windows and macOS), Opus otherwise (Linux). */
export async function audioCodec(): Promise<AudioCodec | null> {
  if (typeof AudioEncoder === "undefined") return null;
  for (const [codec, name] of [["mp4a.40.2", "aac"], ["opus", "opus"]] as const) {
    const s = await AudioEncoder.isConfigSupported({ codec, sampleRate: MUSIC_SAMPLE_RATE, numberOfChannels: 2, bitrate: 128_000 }).catch(() => null);
    if (s?.supported) return name;
  }
  return null;
}

export type Mp4 = { file: Blob; audio: AudioCodec | null };

/** Encodes the music into the muxer's audio track, in 1024-frame chunks. */
async function encodeMusic(buffer: AudioBuffer, codec: AudioCodec, addChunk: (chunk: EncodedAudioChunk, meta?: EncodedAudioChunkMetadata) => void): Promise<void> {
  let failure: unknown = null;
  const encoder = new AudioEncoder({ output: addChunk, error: (e) => { failure = e; } });
  encoder.configure({ codec: codec === "aac" ? "mp4a.40.2" : "opus", sampleRate: buffer.sampleRate, numberOfChannels: 2, bitrate: 128_000 });
  const left = buffer.getChannelData(0);
  const right = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : left;
  const FRAME = 1024;
  for (let start = 0; start < buffer.length; start += FRAME) {
    if (failure) throw failure;
    const n = Math.min(FRAME, buffer.length - start);
    const planar = new Float32Array(n * 2);
    planar.set(left.subarray(start, start + n), 0);
    planar.set(right.subarray(start, start + n), n);
    const data = new AudioData({ format: "f32-planar", sampleRate: buffer.sampleRate, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round((start * 1_000_000) / buffer.sampleRate), data: planar });
    encoder.encode(data);
    data.close();
  }
  await encoder.flush();
  if (failure) throw failure;
  encoder.close();
}

/**
 * Each plan of a film as the video really shows it near its end, its clip
 * included, in small: what Claude looks at before the video is mounted.
 * `broken`: the drawings whose code stops while it runs.
 */
export async function filmStills(storyboard: Storyboard, brandKit: MotionKit, format: MotionFormat, clips?: ClipLibrary, longSide = 800): Promise<{ stills: string[]; broken: Array<{ plan: number; why: string }> }> {
  const kit = await prepareKit(brandKit);
  if (clips) {
    await clips.loadImages(imageIds(storyboard), true);
    await clips.load(clipIds(storyboard), true);
  }
  const { width, height } = MOTION_FORMATS[format];
  const full = document.createElement("canvas");
  full.width = width;
  full.height = height;
  const small = document.createElement("canvas");
  const scale = longSide / Math.max(width, height);
  small.width = Math.round(width * scale);
  small.height = Math.round(height * scale);
  const ctx = full.getContext("2d", { alpha: false });
  const out = small.getContext("2d", { alpha: false });
  if (!ctx || !out) throw new Error("Canvas indisponible.");
  setFreeFrameBudget(2000);
  const stills: string[] = [];
  let start = 0;
  for (const scene of storyboard.scenes) {
    const local = scene.seconds * 0.86;
    if (clips && scene.clip) await clips.seek(scene.clip, local);
    drawFrame(ctx, storyboard, kit, width, height, start + local, clips ? (index) => clips.sceneFrame(storyboard.scenes[index]) : undefined);
    out.drawImage(full, 0, 0, small.width, small.height);
    stills.push(small.toDataURL("image/jpeg", 0.78));
    start += scene.seconds;
  }
  setFreeFrameBudget(FREE_FRAME_BUDGET_MS);
  const broken = storyboard.scenes.flatMap((s, plan) => {
    const why = "code" in s && s.code ? freeFailure(s.code) : null;
    return why ? [{ plan, why }] : [];
  });
  return { stills, broken };
}

/** `clips`: the background clips (« Les deux »); every clip the storyboard plays must load. */
export async function exportMp4(board: Storyboard, brandKit: MotionKit, format: MotionFormat, onProgress?: (share: number) => void, clips?: ClipLibrary, voiceUrl?: string): Promise<Mp4> {
  // The video lasts until its voice has finished (Ben, 11/12): never a sentence cut at the end.
  const storyboard = voiceUrl ? withVoiceRoom(board) : board;
  const blank = notDrawnYet(storyboard);
  if (blank) throw new Error(blank);
  const kit = await prepareKit(brandKit);
  const ids = clipIds(storyboard);
  if (clips) await clips.loadImages(imageIds(storyboard), true);
  if (ids.length && !clips) throw new Error("Plans vidéo indisponibles.");
  if (clips) await clips.load(ids, true);
  const durations = storyboard.scenes.map((s) => s.seconds);
  const { Muxer, ArrayBufferTarget } = await import("mp4-muxer");
  const { width, height } = MOTION_FORMATS[format];
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) throw new Error("Canvas indisponible.");

  // The music, the sound cues, the voice-over (soundtrack.ts).
  const music = await renderSoundtrack(storyboard, undefined, voiceUrl);
  const codec = music ? await audioCodec() : null;
  if (music && !codec) throw new Error("Ce navigateur ne sait pas encoder le son : choisissez « Sans musique » et sans bruitages, ou utilisez Chrome.");
  const muxer = new Muxer({
    target: new ArrayBufferTarget(),
    video: { codec: "avc", width, height, frameRate: FPS },
    ...(music && codec ? { audio: { codec, numberOfChannels: 2, sampleRate: music.sampleRate } } : {}),
    fastStart: "in-memory",
  });
  let failure: unknown = null;
  const encoder = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: (e) => { failure = e; } });
  // Flat colours compress well: 6 Mb/s keeps text sharp at 1080 px wide.
  encoder.configure({ codec: CODEC, width, height, bitrate: 6_000_000, framerate: FPS, avc: { format: "avc" } });

  const frames = frameCount(totalSeconds(storyboard), FPS);
  setFreeFrameBudget(2000);
  for (let i = 0; i < frames; i++) {
    if (failure) throw failure;
    const t = i / FPS;
    if (clips) {
      const clock = sceneAt(durations, t);
      const clip = storyboard.scenes[clock.index]?.clip;
      if (clip) await clips.seek(clip, clock.local);
    }
    drawFrame(ctx, storyboard, kit, width, height, t, clips ? (index) => clips.sceneFrame(storyboard.scenes[index]) : undefined);
    const frame = new VideoFrame(canvas, { timestamp: Math.round((i * 1_000_000) / FPS), duration: Math.round(1_000_000 / FPS) });
    encoder.encode(frame, { keyFrame: i % (FPS * 2) === 0 });
    frame.close();
    // Let the encoder drain so memory stays flat.
    while (encoder.encodeQueueSize > 8) await new Promise((r) => setTimeout(r, 1));
    if (i % 15 === 0) onProgress?.(i / frames);
  }
  await encoder.flush();
  if (failure) throw failure;
  encoder.close();
  setFreeFrameBudget(FREE_FRAME_BUDGET_MS);
  // A plan that draws its whole frame has no silent stand-in: the render says which one failed, and why.
  for (const [i, sc] of storyboard.scenes.entries()) {
    const why = ownsFrame(sc) && "code" in sc && sc.code ? freeFailure(sc.code) : null;
    if (why) throw new Error(`Le dessin du plan ${i + 1} a échoué : ${why}`);
  }
  if (music && codec) await encodeMusic(music, codec, (chunk, meta) => muxer.addAudioChunk(chunk, meta));
  muxer.finalize();
  onProgress?.(1);
  return { file: new Blob([muxer.target.buffer], { type: "video/mp4" }), audio: codec };
}

/**
 * Sends the MP4 to private storage, straight from the browser (Vercel
 * functions take 4.5 MB at most), then records it on the animation.
 * `token`: the render token of the headless render; the admin needs none.
 */
export async function uploadMp4(id: number, file: Blob, token?: string): Promise<void> {
  const { upload } = await import("@vercel/blob/client");
  const blob = await upload(`marketing/animations/${id}-${Date.now()}.mp4`, file, {
    access: "private",
    contentType: "video/mp4",
    handleUploadUrl: "/api/marketing/animations/upload",
    clientPayload: JSON.stringify({ id, t: token ?? null }),
    multipart: file.size > 8_000_000,
  });
  const response = await fetch(`/api/marketing/animations/${id}/rendu`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pathname: blob.pathname, t: token ?? null }) });
  if (!response.ok) throw new Error((await response.json().catch(() => null))?.error ?? `Enregistrement refusé (${response.status}).`);
}

/** Uploads the carousel PDF the render made (lot 6) and records it on the animation. */
export async function uploadCarousel(id: number, file: Blob, token?: string): Promise<void> {
  const { upload } = await import("@vercel/blob/client");
  const blob = await upload(`marketing/animations/${id}-${Date.now()}.pdf`, file, {
    access: "private",
    contentType: "application/pdf",
    handleUploadUrl: "/api/marketing/animations/upload",
    clientPayload: JSON.stringify({ id, t: token ?? null }),
  });
  const response = await fetch(`/api/marketing/animations/${id}/rendu`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ carousel: blob.pathname, t: token ?? null }) });
  if (!response.ok) throw new Error((await response.json().catch(() => null))?.error ?? `Enregistrement refusé (${response.status}).`);
}

/** Tells the server the render failed (headless render), so the agent sees it. */
export async function reportFailure(id: number, error: string, token?: string): Promise<void> {
  await fetch(`/api/marketing/animations/${id}/rendu`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ error, t: token ?? null }) }).catch(() => undefined);
}
