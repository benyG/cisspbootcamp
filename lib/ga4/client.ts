import { CONSENT_COOKIE, CONSENT_DAYS, DENIED, GRANTED, type GaPage, type GaSite, cleanReferrer, cleanUrl, hasPrivateQuery, measuredPage } from "@/lib/ga4/shared";

/**
 * Google Analytics 4 in the browser (docs/GOOGLE-ANALYTICS.md). Google's
 * script is requested only after a yes, when one is asked for (`ask`), and
 * never after a refusal. The site changes page without
 * reloading, and Google's script can watch those changes by itself and read
 * the full address: so as soon as the visit touches an address it must not
 * see, measuring stops until the next page load (Google's own switch,
 * `ga-disable-…`, read before each event is sent).
 */

type Gtag = (...args: unknown[]) => void;
type GaWindow = Window & { dataLayer?: unknown[] } & Record<`ga-disable-${string}`, boolean | undefined>;

let site: GaSite | null = null;
let page: GaPage | null = null;
let lastUrl = "";
let stopped = false;
let lastCounted = "";

const win = () => window as unknown as GaWindow;
const gtag: Gtag = function () {
  // gtag.js reads the `arguments` object itself, not an array.
  // eslint-disable-next-line prefer-rest-params
  (win().dataLayer ??= []).push(arguments);
};

export const refusedByBrowser = () => (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true;

const cookieValue = (name: string) => document.cookie.split("; ").find((c) => c.startsWith(`${name}=`))?.slice(name.length + 1);

export function choice(ask: boolean): "granted" | "denied" | null {
  if (refusedByBrowser()) return DENIED;
  const value = cookieValue(CONSENT_COOKIE);
  if (value === GRANTED || value === DENIED) return value;
  return ask ? null : GRANTED;
}

function writeCookie(name: string, value: string, seconds: number, domain = "") {
  document.cookie = `${name}=${value}; path=/; max-age=${seconds}; samesite=lax${domain ? `; domain=${domain}` : ""}${location.protocol === "https:" ? "; secure" : ""}`;
}

function stop() {
  stopped = true;
  if (page) win()[`ga-disable-${page.id}`] = true;
}

/** Before any change of address: stop if it, or the one being left, must stay private. */
function guard(next: string) {
  const to = new URL(next, location.href);
  if (hasPrivateQuery(new URL(lastUrl)) || hasPrivateQuery(to) || !site || measuredPage(to, site)?.id !== page?.id) stop();
  lastUrl = to.href;
}

function watchAddress() {
  for (const method of ["pushState", "replaceState"] as const) {
    const original = history[method].bind(history);
    history[method] = (state: unknown, unused: string, url?: string | URL | null) => {
      guard(String(url ?? location.href));
      original(state, unused, url);
    };
  }
  window.addEventListener("popstate", () => guard(location.href), true);
}

/** Counts the current page. The caller has checked the choice and the page. */
export function countPage(current: GaPage, from: GaSite) {
  if (stopped) return;
  const first = page === null;
  if (page && page.id !== current.id) return stop(); // One page load, one property.
  const here = new URL(location.href);
  const referrer = first ? cleanReferrer(document.referrer) : cleanUrl(new URL(lastCounted));
  page = current;
  site = from;
  lastCounted = here.href;
  if (first) {
    lastUrl = here.href;
    watchAddress();
    gtag("consent", "default", { ad_storage: DENIED, ad_user_data: DENIED, ad_personalization: DENIED, analytics_storage: GRANTED });
  }
  const seen = {
    page_location: cleanUrl(here),
    page_referrer: referrer,
    content_group: current.group,
    brand: current.brand,
    page_lang: "fr",
  };
  // Google's tag starts by itself and ignores what `config` says: it would then send the full address, and
  // never count a second page. `set` is read before it starts, and each page is an event of its own.
  gtag("set", {
    ...seen,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    cookie_expires: 13 * 30 * 24 * 3600,
    send_page_view: false,
  });
  if (first) {
    gtag("js", new Date());
    gtag("config", current.id, { send_page_view: false });
  }
  gtag("event", "page_view", { send_to: current.id, ...seen });
  if (first) {
    const script = document.createElement("script");
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(current.id)}`;
    document.head.appendChild(script);
  }
}

/** A click toward something we offer: where it leads, never what was typed. */
export function countClick(target?: string) {
  if (stopped || !page || !site) return;
  const url = new URL(target ?? location.href, location.href);
  gtag("event", "cta_click", {
    send_to: page.id,
    cta_target: measuredPage(url, site) ? url.pathname : "other",
    content_group: page.group,
    brand: page.brand,
    page_lang: "fr",
  });
}

/** Records the answer. After a refusal, Google's cookies go and a script already loaded is unloaded with the page. */
export function decide(accepted: boolean) {
  writeCookie(CONSENT_COOKIE, accepted ? GRANTED : DENIED, CONSENT_DAYS * 86400);
  if (accepted) return;
  const running = page !== null;
  if (running) stop();
  const labels = location.hostname.split(".");
  const domains = ["", ...labels.slice(0, -1).map((_, i) => labels.slice(i).join("."))];
  for (const name of document.cookie.split("; ").map((c) => c.split("=")[0])) {
    if (name === "_ga" || name.startsWith("_ga_")) for (const domain of domains) writeCookie(name, "", 0, domain);
  }
  if (running) location.reload();
}
