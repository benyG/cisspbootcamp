"use client";

import { useEffect, useRef, useState } from "react";

import { ClipLibrary, clipUrl, imageUrl } from "@/lib/marketing/motion/clips";
import { voiceUrl } from "@/lib/marketing/motion/voice";
import type { MotionKit } from "@/lib/marketing/motion/draw";
import { exportCarousel } from "@/lib/marketing/motion/carousel";
import { exportMp4, reportFailure, uploadCarousel, uploadMp4 } from "@/lib/marketing/motion/export";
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

/** Renders and uploads on load; the workflow waits for data-state="done" or "failed". */
export function AutoRender({ id, token, storyboard, kit, format }: { id: number; token: string; storyboard: Storyboard; kit: MotionKit; format: MotionFormat }) {
  const [state, setState] = useState<{ phase: "running" | "done" | "failed"; detail: string }>({ phase: "running", detail: "Encodage…" });

  const started = useRef(false);

  useEffect(() => {
    // Once per page load (React may run effects twice in development).
    if (started.current) return;
    started.current = true;
    (async () => {
      try {
        // The LinkedIn carousel first (lot 6): the MP4 marks the animation ready, and the carousel must be there by then.
        // A carousel that fails does not stop the video.
        setState({ phase: "running", detail: "Carrousel…" });
        await exportCarousel(storyboard, kit).then((pdf) => uploadCarousel(id, pdf, token)).catch((e: unknown) => console.warn("[render] carrousel", e));
        const out = await exportMp4(storyboard, kit, format, (p) => setState({ phase: "running", detail: `Encodage ${Math.round(p * 100)} %` }), clipIds(storyboard).length || imageIds(storyboard).length ? new ClipLibrary(clipUrl(id, token), imageUrl(id, token)) : undefined, storyboard.voice ? voiceUrl(id, token) : undefined);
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
  }, [id, token, storyboard, kit, format]);

  return (
    <main data-state={state.phase} className="mx-auto max-w-md p-8 text-sm">
      <p id="render-state">{state.phase === "done" ? "Terminé" : state.phase === "failed" ? "Échec" : "En cours"} · {state.detail}</p>
    </main>
  );
}
