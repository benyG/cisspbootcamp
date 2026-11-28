"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { type MotionKit, drawFrame } from "@/lib/marketing/motion/draw";
import { loadMotionFonts } from "@/lib/marketing/motion/export";
import { MOTION_FORMATS, type MotionFormat, type Storyboard, totalSeconds } from "@/lib/marketing/motion/storyboard";

/**
 * The animation as it will be exported (Ben, 28/11): the same drawing code,
 * at a lower resolution for the screen, with play, pause and a time bar.
 */
export function AnimationPlayer({ storyboard, kit, format }: { storyboard: Storyboard; kit: MotionKit; format: MotionFormat }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [playing, setPlaying] = useState(true);
  const [time, setTime] = useState(0);
  const [ready, setReady] = useState(false);
  const total = totalSeconds(storyboard);
  const { width, height } = MOTION_FORMATS[format];
  const scale = 0.5;

  useEffect(() => {
    loadMotionFonts().catch(() => undefined).finally(() => setReady(true));
  }, []);

  // Advance the clock while playing; loop at the end.
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      setTime((t) => {
        const next = t + (now - last) / 1000;
        return next >= total ? 0 : next;
      });
      last = now;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, total]);

  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx || !ready) return;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    drawFrame(ctx, storyboard, kit, width, height, Math.min(time, total));
  }, [time, storyboard, kit, width, height, total, ready]);

  return (
    <div className="flex w-full max-w-xs flex-col gap-2">
      <canvas ref={canvas} width={width * scale} height={height * scale} className="w-full rounded-lg bg-[#071A33] shadow" aria-label="Aperçu de l'animation" />
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => setPlaying((p) => !p)} className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-white" aria-label={playing ? "Pause" : "Lecture"}>
          {playing ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
        </button>
        <input type="range" min={0} max={total} step={0.05} value={Math.min(time, total)} onChange={(e) => { setPlaying(false); setTime(Number(e.target.value)); }} className="w-full accent-[#17B890]" aria-label="Position dans la vidéo" />
        <span className="w-14 shrink-0 text-right text-xs tabular-nums text-muted">{time.toFixed(1)} / {total} s</span>
      </div>
    </div>
  );
}
