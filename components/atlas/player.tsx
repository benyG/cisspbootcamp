"use client";

import { Pause, Play } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

/** Reading time: longer texts stay longer. */
const readingTime = (text: string) => 1500 + text.length * 45;

export type Playing = { step: number; count: number; playing: boolean; go: (n: number) => void; play: () => void };

/** Moments that can be played, or walked one by one. `least`: the time a moment needs, whatever its text. */
export function usePlayer(texts: string[], startsPlaying = false, least: number[] = [], from = 0): Playing {
  const count = texts.length, last = count - 1;
  const [step, setStep] = useState(from);
  const [playing, setPlaying] = useState(startsPlaying);
  const wait = Math.max(readingTime(texts[step]), least[step] ?? 0);
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => (step >= last ? setPlaying(false) : setStep(step + 1)), wait);
    return () => clearTimeout(timer);
  }, [playing, step, last, wait]);
  return {
    step, count, playing,
    go: (n) => { setPlaying(false); setStep(Math.max(0, Math.min(last, n))); },
    play: () => { if (playing) return setPlaying(false); if (step >= last) setStep(0); setPlaying(true); },
  };
}

/** Calls once, the first time the element is well in view; never when the visitor asked for less motion. */
export function useFirstSight<T extends HTMLElement>(seen: () => void) {
  const box = useRef<T>(null), call = useRef(seen);
  useEffect(() => { call.current = seen; });
  const once = useCallback(() => call.current(), []);
  useEffect(() => {
    if (!box.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const watch = new IntersectionObserver(([e]) => { if (e.isIntersecting) { watch.disconnect(); once(); } }, { threshold: 0.5 });
    watch.observe(box.current);
    return () => watch.disconnect();
  }, [once]);
  return box;
}

export function Player({ step, count, playing, go, play }: Playing) {
  return (
    <div className="at-player">
      <button type="button" onClick={() => go(step - 1)} disabled={step === 0}>Précédent</button>
      <button type="button" className="at-play" onClick={play}>{playing ? <Pause aria-hidden className="size-4" /> : <Play aria-hidden className="size-4" />}{playing ? "Pause" : step === count - 1 ? "Revoir" : "Dérouler"}</button>
      <button type="button" onClick={() => go(step + 1)} disabled={step === count - 1}>Suivant</button>
      <span>{step + 1} sur {count}</span>
    </div>
  );
}
