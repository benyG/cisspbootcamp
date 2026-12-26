"use client";

import { useEffect, useRef, useState } from "react";

import { ClipLibrary, clipUrl, imageUrl } from "@/lib/marketing/motion/clips";
import { voiceUrl } from "@/lib/marketing/motion/voice";
import type { MotionKit } from "@/lib/marketing/motion/draw";
import { exportCarousel } from "@/lib/marketing/motion/carousel";
import { isFilm } from "@/lib/marketing/motion/film";
import { exportMp4, filmStills, reportFailure, uploadCarousel, uploadMp4 } from "@/lib/marketing/motion/export";
import { type MotionFormat, type Storyboard, clipIds, imageIds } from "@/lib/marketing/motion/storyboard";

async function toBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

function fromBase64(b64: string): Blob {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: "video/mp4" });
}

/** Longest the look at the pictures may hold the mounting back. */
const LOOK_MS = 280_000;

/**
 * The real pictures of a film, looked at by Claude before the mounting: the
 * plans it finds faulty come back drawn again. A look that fails holds
 * nothing back; a drawing that stops and is not made again stops the video,
 * rather than leave its plan to a template (Ben, 26/12).
 */
async function lookedAt(id: number, token: string, storyboard: Storyboard, kit: MotionKit, format: MotionFormat, clips?: ClipLibrary): Promise<Storyboard> {
  if (!isFilm(storyboard)) return storyboard;
  let stops: number[] = [];
  try {
    const { stills, broken } = await filmStills(storyboard, kit, format, clips);
    stops = broken.map((b) => b.plan);
    const res = await fetch(`/api/marketing/animations/${id}/regard`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ t: token, stills, broken }), signal: AbortSignal.timeout(LOOK_MS) });
    const { codes } = res.ok ? ((await res.json()) as { codes: Array<{ index: number; code: string }> }) : { codes: [] };
    const byIndex = new Map(codes.map((c) => [c.index, c.code]));
    stops = stops.filter((i) => !byIndex.has(i));
    if (stops.length) throw new Error("dessin arrêté");
    return byIndex.size ? { ...storyboard, scenes: storyboard.scenes.map((s, i) => (byIndex.has(i) ? ({ ...s, code: byIndex.get(i)! } as Storyboard["scenes"][number]) : s)) } : storyboard;
  } catch (e) {
    console.warn("[render] regard", e);
    if (stops.length) throw new Error(`Le dessin du plan ${stops.map((i) => i + 1).join(", ")} s'arrête en cours et n'a pas pu être refait. Relancez la production : seul ce dessin est redemandé.`);
    return storyboard;
  }
}

/** Renders and uploads on load; the workflow waits for data-state="done" or "failed". */
export function AutoRender({ id, token, storyboard: initial, kit, format }: { id: number; token: string; storyboard: Storyboard; kit: MotionKit; format: MotionFormat }) {
  const [state, setState] = useState<{ phase: "running" | "done" | "failed"; detail: string }>({ phase: "running", detail: "Encodage…" });

  const started = useRef(false);

  useEffect(() => {
    // Once per page load (React may run effects twice in development).
    if (started.current) return;
    started.current = true;
    (async () => {
      try {
        const clips = clipIds(initial).length || imageIds(initial).length ? new ClipLibrary(clipUrl(id, token), imageUrl(id, token)) : undefined;
        setState({ phase: "running", detail: "Regard sur les images…" });
        const storyboard = await lookedAt(id, token, initial, kit, format, clips);
        // The LinkedIn carousel first (lot 6): the MP4 marks the animation ready, and the carousel must be there by then.
        // A carousel that fails does not stop the video.
        setState({ phase: "running", detail: "Carrousel…" });
        await exportCarousel(storyboard, kit).then((pdf) => uploadCarousel(id, pdf, token)).catch((e: unknown) => console.warn("[render] carrousel", e));
        const out = await exportMp4(storyboard, kit, format, (p) => setState({ phase: "running", detail: `Encodage ${Math.round(p * 100)} %` }), clips, storyboard.voice ? voiceUrl(id, token) : undefined);
        let file = out.file;
        // The render workflow's Chrome (Linux) has no AAC encoder: its script turns the Opus sound into AAC with ffmpeg.
        const transcode = (window as unknown as { transcodeAudio?: (b64: string) => Promise<string> }).transcodeAudio;
        if (out.audio === "opus" && transcode) {
          setState({ phase: "running", detail: "Son en AAC…" });
          file = fromBase64(await transcode(await toBase64(file)));
        }
        setState({ phase: "running", detail: "Envoi…" });
        await uploadMp4(id, file, token);
        setState({ phase: "done", detail: `MP4 enregistré (${Math.round(file.size / 1024)} Ko).` });
      } catch (error) {
        const detail = error instanceof Error ? error.message : "erreur inconnue";
        await reportFailure(id, `Rendu automatique : ${detail}`, token);
        setState({ phase: "failed", detail });
      }
    })();
  }, [id, token, initial, kit, format]);

  return (
    <main data-state={state.phase} className="mx-auto max-w-md p-8 text-sm">
      <p id="render-state">{state.phase === "done" ? "Terminé" : state.phase === "failed" ? "Échec" : "En cours"} · {state.detail}</p>
    </main>
  );
}
