"use client";

import { type Ga4Event, ga4Event } from "@/lib/analytics/ga4";
import type { EventName } from "@/lib/tracking/events";

/**
 * Browser side of the funnel measurement: one POST per event to our own API,
 * fire-and-forget. First-touch UTM parameters are kept in localStorage so a
 * visitor who comes back direct is still attributed to the campaign.
 */
const UTM_KEY = "cb_utm";

type Utm = { source?: string; medium?: string; campaign?: string; content?: string };

export function rememberUtm(): Utm {
  try {
    const params = new URLSearchParams(window.location.search);
    const fresh: Utm = {};
    const source = params.get("utm_source");
    const medium = params.get("utm_medium");
    const campaign = params.get("utm_campaign");
    const content = params.get("utm_content");
    if (source) fresh.source = source;
    if (medium) fresh.medium = medium;
    if (campaign) fresh.campaign = campaign;
    if (content) fresh.content = content;
    const stored = JSON.parse(localStorage.getItem(UTM_KEY) ?? "null") as Utm | null;
    if (stored && Object.keys(stored).length > 0) return stored;
    if (Object.keys(fresh).length > 0) localStorage.setItem(UTM_KEY, JSON.stringify(fresh));
    return fresh;
  } catch {
    return {};
  }
}

export function track(name: EventName, props: { step?: number; label?: string } = {}): void {
  try {
    const body = JSON.stringify({ name, ...props, utm: rememberUtm(), path: window.location.pathname });
    if (navigator.sendBeacon) {
      navigator.sendBeacon("/api/track", new Blob([body], { type: "application/json" }));
    } else {
      void fetch("/api/track", { method: "POST", body, headers: { "content-type": "application/json" }, keepalive: true });
    }
    // The same event to GA4, only when the visitor accepted it (components/analytics/Ga4.tsx).
    const ga = ga4Event(name, props);
    if (ga) (window as Window & { __cbGa4?: (e: Ga4Event) => void }).__cbGa4?.(ga);
  } catch {
    /* measurement never breaks the page */
  }
}

/** An event our server already recorded (a form sent): to GA4 only, when the visitor accepted it. */
export function ga4Only(name: EventName, props: { label?: string; step?: number } = {}): void {
  try {
    const ga = ga4Event(name, props);
    if (ga) (window as Window & { __cbGa4?: (e: Ga4Event) => void }).__cbGa4?.(ga);
  } catch {
    /* measurement never breaks the page */
  }
}
