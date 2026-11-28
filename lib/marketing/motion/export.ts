"use client";

import type { ClipLibrary } from "./clips";
import { type MotionKit, DISPLAY_FONT, TEXT_FONT, drawFrame } from "./draw";
import { FPS, MOTION_FORMATS, type MotionFormat, type Storyboard, clipIds, totalSeconds } from "./storyboard";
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

export const CODEC = "avc1.640028";

export async function canExportMp4(format: MotionFormat): Promise<boolean> {
  if (typeof VideoEncoder === "undefined") return false;
  const { width, height } = MOTION_FORMATS[format];
  const support = await VideoEncoder.isConfigSupported({ codec: CODEC, width, height, bitrate: 6_000_000, framerate: FPS }).catch(() => null);
  return Boolean(support?.supported);
}

/** `clips`: the background clips (« Les deux »); every clip the storyboard plays must load. */
export async function exportMp4(storyboard: Storyboard, kit: MotionKit, format: MotionFormat, onProgress?: (share: number) => void, clips?: ClipLibrary): Promise<Blob> {
  await loadMotionFonts();
  const ids = clipIds(storyboard);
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

  const muxer = new Muxer({ target: new ArrayBufferTarget(), video: { codec: "avc", width, height, frameRate: FPS }, fastStart: "in-memory" });
  let failure: unknown = null;
  const encoder = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: (e) => { failure = e; } });
  // Flat colours compress well: 6 Mb/s keeps text sharp at 1080 px wide.
  encoder.configure({ codec: CODEC, width, height, bitrate: 6_000_000, framerate: FPS, avc: { format: "avc" } });

  const frames = frameCount(totalSeconds(storyboard), FPS);
  for (let i = 0; i < frames; i++) {
    if (failure) throw failure;
    const t = i / FPS;
    if (clips) {
      const clock = sceneAt(durations, t);
      const clip = storyboard.scenes[clock.index]?.clip;
      if (clip) await clips.seek(clip, clock.local);
    }
    drawFrame(ctx, storyboard, kit, width, height, t, clips ? (index) => clips.frame(storyboard.scenes[index]?.clip) : undefined);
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
  muxer.finalize();
  onProgress?.(1);
  return new Blob([muxer.target.buffer], { type: "video/mp4" });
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

/** Tells the server the render failed (headless render), so the agent sees it. */
export async function reportFailure(id: number, error: string, token?: string): Promise<void> {
  await fetch(`/api/marketing/animations/${id}/rendu`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ error, t: token ?? null }) }).catch(() => undefined);
}
