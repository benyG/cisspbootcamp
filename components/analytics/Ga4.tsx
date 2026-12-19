"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { CONSENT_MODE, type Ga4Event, brandOfPage, consentCookie, measuredPath, readConsent } from "@/lib/analytics/ga4";

type GtagWindow = Window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
  __cbGa4?: (e: Ga4Event) => void;
  __cbGa4Queue?: Ga4Event[];
};

/** The page address sent to GA4: no query string but the UTM parameters (a private link never leaves). */
function pageLocation(): string {
  const url = new URL(window.location.href);
  const kept = new URLSearchParams();
  for (const [k, v] of url.searchParams) if (k.startsWith("utm_")) kept.set(k, v.slice(0, 100));
  const q = kept.toString();
  return `${url.origin}${url.pathname}${q ? `?${q}` : ""}`;
}

/**
 * GA4 with consent (direction, 19/12/2026). Nothing is loaded before the
 * visitor accepts; a refusal is kept 6 months. Measurement only: advertising
 * signals stay denied. One property per brand.
 */
export function Ga4({ ids, iaDomain }: { ids: { cissp: string | null; ia: string | null }; iaDomain: string | null }) {
  const pathname = usePathname();
  const [ask, setAsk] = useState(false);
  const loaded = useRef<string | null>(null);

  const brand = typeof window === "undefined" ? "cissp" : brandOfPage(window.location.host, pathname, iaDomain);
  const id = ids[brand];
  const measured = Boolean(id) && measuredPath(pathname);

  function load(measurement: string) {
    const w = window as GtagWindow;
    if (loaded.current === measurement) return;
    loaded.current = measurement;
    w.dataLayer = w.dataLayer ?? [];
    w.gtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params
      w.dataLayer!.push(arguments);
    };
    w.gtag("consent", "default", CONSENT_MODE);
    w.gtag("js", new Date());
    w.gtag("config", measurement, { send_page_view: false });
    const s = document.createElement("script");
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurement)}`;
    document.head.appendChild(s);
    w.__cbGa4 = (e) => w.gtag?.("event", e.name, { ...e.params, send_to: measurement });
    for (const e of w.__cbGa4Queue?.splice(0) ?? []) w.__cbGa4(e);
  }

  useEffect(() => {
    if (!measured || !id) return;
    const consent = readConsent(document.cookie);
    if (consent === "granted") load(id);
    else if (consent === null) setAsk(true);
    else (window as GtagWindow).__cbGa4Queue = [];
    const reopen = () => setAsk(true);
    window.addEventListener("cb:consent", reopen);
    return () => window.removeEventListener("cb:consent", reopen);
  }, [measured, id]);

  useEffect(() => {
    if (!measured || !id || loaded.current !== id) return;
    (window as GtagWindow).gtag?.("event", "page_view", { page_location: pageLocation(), page_title: document.title, send_to: id });
  }, [pathname, measured, id]);

  if (!measured || !ask) return null;
  const decide = (value: "granted" | "denied") => {
    document.cookie = consentCookie(value, window.location.protocol === "https:");
    setAsk(false);
    if (value === "granted" && id) {
      load(id);
      (window as GtagWindow).gtag?.("event", "page_view", { page_location: pageLocation(), page_title: document.title, send_to: id });
    } else (window as GtagWindow).__cbGa4Queue = [];
  };
  return (
    <div role="dialog" aria-live="polite" aria-label="Mesure d’audience" className="fixed inset-x-0 bottom-0 z-50 border-t border-line bg-white px-4 py-3 text-sm shadow-lg">
      <div className="mx-auto flex max-w-3xl flex-col gap-2 sm:flex-row sm:items-center">
        <p className="flex-1 text-ink-2">
          Nous aimerions mesurer l’audience de ce site avec Google Analytics (cookies de mesure, aucune publicité). Vous pouvez refuser : le site fonctionne de la même façon.{" "}
          <a href="/confidentialite" className="underline">En savoir plus</a>
        </p>
        <div className="flex gap-2">
          <button type="button" onClick={() => decide("denied")} className="rounded-lg border border-line px-3 py-2 font-semibold">Refuser</button>
          <button type="button" onClick={() => decide("granted")} className="rounded-lg border border-line px-3 py-2 font-semibold">Accepter</button>
        </div>
      </div>
    </div>
  );
}

/** Sends one GA4 event once per page load (a confirmation page): queued until consent, dropped on refusal. */
export function Ga4Fire({ event, onceKey }: { event: Ga4Event; onceKey: string }) {
  useEffect(() => {
    try {
      const key = `cb_ga4:${onceKey}`;
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      /* private mode: GA4 dedupes purchases by transaction_id */
    }
    const w = window as GtagWindow;
    if (w.__cbGa4) w.__cbGa4(event);
    else (w.__cbGa4Queue = w.__cbGa4Queue ?? []).push(event);
  }, [event, onceKey]);
  return null;
}

/** « Gérer mes cookies » (privacy page): opens the choice again. */
export function ConsentLink() {
  return (
    <button type="button" className="underline" onClick={() => window.dispatchEvent(new Event("cb:consent"))}>
      Modifier mon choix sur la mesure d’audience
    </button>
  );
}
