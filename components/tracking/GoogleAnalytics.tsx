"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { choice, countPage, decide, refusedByBrowser } from "@/lib/ga4/client";
import { type GaSite, measuredPage } from "@/lib/ga4/shared";

const REOPEN = "cb:consent";

/**
 * The consent question and the page count of the public pages
 * (docs/GOOGLE-ANALYTICS.md). With `site.ask`, nothing is asked of Google
 * before a yes. Without it, pages are counted at once and the question only
 * opens from the privacy page. Both answers weigh the same.
 */
export function GoogleAnalytics({ site }: { site: GaSite }) {
  const pathname = usePathname();
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    const page = measuredPage(new URL(location.href), site);
    const answer = choice(site.ask);
    setAsking(Boolean(page) && answer === null);
    if (page && answer === "granted") countPage(page, site);
  }, [pathname, site]);

  useEffect(() => {
    const open = () => setAsking(true);
    window.addEventListener(REOPEN, open);
    return () => window.removeEventListener(REOPEN, open);
  }, []);

  if (!asking) return null;

  const answer = (accepted: boolean) => {
    decide(accepted);
    setAsking(false);
    const page = measuredPage(new URL(location.href), site);
    if (accepted && page) countPage(page, site);
  };

  return (
    <section aria-label="Mesure d’audience" className="fixed bottom-4 left-4 z-[90] w-[min(420px,calc(100vw-32px))] rounded-2xl border border-line bg-white p-4 text-[.9rem] text-ink shadow-[var(--shadow-panel)] print:hidden">
      <p>
        Nous aimerions mesurer les visites de nos pages publiques avec Google Analytics, pour les améliorer. Aucune publicité.{" "}
        <Link href="/confidentialite" className="underline underline-offset-4">En savoir plus</Link>
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2.5">
        <button type="button" onClick={() => answer(false)} className={button}>Refuser</button>
        <button type="button" onClick={() => answer(true)} className={button}>Accepter</button>
      </div>
    </section>
  );
}

const button = "rounded-xl border border-line bg-paper px-3 py-2.5 font-bold text-ink";

/** On the privacy page: the current answer, and the way to change it. */
export function ConsentChoice({ site }: { site: GaSite }) {
  const [state, setState] = useState<"none" | "browser" | "open">("none");
  useEffect(() => {
    if (measuredPage(new URL(location.href), site)) setState(refusedByBrowser() ? "browser" : "open");
  }, [site]);
  if (state === "none") return null;
  if (state === "browser") return <> Votre navigateur envoie ce signal : rien n’est mesuré.</>;
  return <> <button type="button" onClick={() => window.dispatchEvent(new Event(REOPEN))} className="font-semibold underline underline-offset-4">{site.ask ? "Changer mon choix" : "Refuser cette mesure ou changer mon choix"}</button></>;
}
