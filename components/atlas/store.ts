"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * What the visitor keeps on this device: the revision mode, and
 * what they know. Nothing is sent anywhere, no account needed.
 */
export type Mark = "known" | "again";
type State = { hide: boolean; marks: Record<string, Mark> };

const KEY = "programme-cissp";
const START: State = { hide: false, marks: {} };

let state: State | null = null;
const listeners = new Set<() => void>();

function read(): State {
  if (state) return state;
  try {
    const saved = JSON.parse(window.localStorage.getItem(KEY) ?? "{}") as Partial<State>;
    const marks = Object.fromEntries(Object.entries(saved.marks ?? {}).filter(([, v]) => v === "known" || v === "again"));
    state = { hide: saved.hide === true, marks };
  } catch {
    state = START; // private window or full storage: the page works, it just forgets
  }
  return state;
}

function write(next: State) {
  state = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* kept for this visit only */
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function useAtlas() {
  const value = useSyncExternalStore(subscribe, read, () => START);
  const setHide = useCallback((hide: boolean) => write({ ...read(), hide }), []);
  const mark = useCallback((key: string, value: Mark | null) => {
    const marks = { ...read().marks };
    if (value) marks[key] = value;
    else delete marks[key];
    write({ ...read(), marks });
  }, []);
  return { ...value, setHide, mark };
}
