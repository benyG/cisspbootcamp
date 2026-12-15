"use client";

import { Pause, Play, Volume2, VolumeX } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import type { ClipLibrary } from "@/lib/marketing/motion/clips";
import { type MotionKit, drawFrame } from "@/lib/marketing/motion/draw";
import { prepareKit } from "@/lib/marketing/motion/export";
import { renderSoundtrack, soundtrackKey } from "@/lib/marketing/motion/soundtrack";
import { withVoiceRoom } from "@/lib/marketing/motion/voice";
import { MOTION_FORMATS, type MotionFormat, type Storyboard, totalSeconds } from "@/lib/marketing/motion/storyboard";
import { sceneAt } from "@/lib/marketing/motion/timeline";

/**
 * The animation as it will be exported (Ben, 28/11): the same drawing code,
 * at a lower resolution for the screen, with play, pause and a time bar.
 * With « Les deux », the scene's MiniMax clip plays behind the text.
 */
export function AnimationPlayer({ storyboard: board, kit: brandKit, format, clips, voice }: { storyboard: Storyboard; kit: MotionKit; format: MotionFormat; clips?: ClipLibrary; voice?: string }) {
  // The brand's faces and logo, loaded before the first frame (brand-kit.v1); a missing file is shown, not hidden.
  const [kit, setKit] = useState<MotionKit>(brandKit);
  const [kitError, setKitError] = useState<string | null>(null);
  // The preview lasts until its voice has finished, as the MP4 will (Ben, 11/12).
  const storyboard = useMemo(() => (voice ? withVoiceRoom(board) : board), [board, voice]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [playing, setPlaying] = useState(true);
  const [time, setTime] = useState(0);
  const [ready, setReady] = useState(false);
  const state = useRef({ time: 0, playing: true, storyboard, kit, clips });
  state.current = { ...state.current, playing, storyboard, kit, clips };
  const total = totalSeconds(storyboard);
  // Music, sound cues (08/12), or both: one rendered track, the same as in the MP4.
  const audible = (storyboard.music ?? "none") !== "none" || Boolean(storyboard.sfx);
  const trackKey = soundtrackKey(storyboard);
  // Sound only after a click (browsers block autoplaying audio): the music loops with the picture.
  const [sound, setSound] = useState(false);
  const audio = useRef<{ ctx: AudioContext | null; source: AudioBufferSourceNode | null; buffers: Map<string, AudioBuffer> }>({ ctx: null, source: null, buffers: new Map() });

  useEffect(() => {
    const a = audio.current;
    const stop = () => { try { a.source?.stop(); } catch { /* already stopped */ } a.source = null; };
    if (!sound || !playing || !audible) { stop(); return; }
    let cancelled = false;
    (async () => {
      const key = trackKey;
      let buffer = a.buffers.get(key);
      if (!buffer) {
        const rendered = await renderSoundtrack(state.current.storyboard, undefined, voice);
        if (!rendered) return;
        buffer = rendered as AudioBuffer;
        a.buffers.set(key, buffer);
      }
      if (cancelled) return;
      a.ctx ??= new AudioContext();
      await a.ctx.resume();
      stop();
      const source = a.ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.connect(a.ctx.destination);
      source.start(0, Math.min(state.current.time, total - 0.01));
      a.source = source;
    })();
    return () => { cancelled = true; stop(); };
  }, [sound, playing, audible, trackKey, total, voice]);
  const { width, height } = MOTION_FORMATS[format];
  const scale = 0.5;

  useEffect(() => {
    let cancelled = false;
    prepareKit(brandKit)
      .then((k) => { if (!cancelled) { setKit(k); setKitError(null); } })
      .catch((e: unknown) => { if (!cancelled) setKitError(e instanceof Error ? e.message : "Charte de marque incomplète."); })
      .finally(() => { if (!cancelled) setReady(true); });
    return () => { cancelled = true; };
  }, [brandKit]);

  // One loop draws every frame (clips keep moving); time advances only while playing.
  useEffect(() => {
    if (!ready) return;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const s = state.current;
      const length = totalSeconds(s.storyboard);
      if (s.playing) {
        s.time = s.time + (now - last) / 1000;
        if (s.time >= length) s.time = 0;
        setTime(s.time);
      }
      last = now;
      const ctx = canvas.current?.getContext("2d");
      if (ctx) {
        const clock = sceneAt(s.storyboard.scenes.map((x) => x.seconds), s.time);
        s.clips?.follow(s.storyboard.scenes[clock.index]?.clip, clock.local, s.playing);
        ctx.setTransform(scale, 0, 0, scale, 0, 0);
        drawFrame(ctx, s.storyboard, s.kit, width, height, Math.min(s.time, length), s.clips ? (i) => s.clips!.frame(s.storyboard.scenes[i]?.clip) : undefined);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [ready, width, height]);

  return (
    <div className="flex w-full max-w-xs flex-col gap-2">
      <canvas ref={canvas} width={width * scale} height={height * scale} className="w-full rounded-lg shadow" style={{ background: kit.palette?.night ?? "#071A33" }} aria-label="Aperçu de l'animation" />
      {kitError && <p role="alert" className="text-xs text-red-700">{kitError}</p>}
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => setPlaying((p) => !p)} className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-white" aria-label={playing ? "Pause" : "Lecture"}>
          {playing ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
        </button>
        <input type="range" min={0} max={total} step={0.05} value={Math.min(time, total)} onChange={(e) => { setPlaying(false); state.current.time = Number(e.target.value); setTime(state.current.time); }} className="w-full accent-[#17B890]" aria-label="Position dans la vidéo" />
        <span className="w-14 shrink-0 text-right text-xs tabular-nums text-muted">{time.toFixed(1)} / {total} s</span>
        {audible && (
          <button type="button" onClick={() => { setSound((v) => !v); setPlaying(true); }} className="inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-line bg-white" aria-label={sound ? "Couper le son" : "Écouter le son"}>
            {sound ? <Volume2 className="size-4" aria-hidden /> : <VolumeX className="size-4" aria-hidden />}
          </button>
        )}
      </div>
    </div>
  );
}
