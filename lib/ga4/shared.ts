import { iaRoute, normalizeDomain } from "@/lib/ia-domain";

/**
 * Google Analytics 4, one property per brand (docs/GOOGLE-ANALYTICS.md).
 * Asked for by the direction on 19/12/2026. Pure rules shared by the browser
 * and the server: which property, which pages, and what an address may say
 * once it leaves the site. Nothing here loads or sends anything.
 *
 * Event names and parameters are common to the four brands:
 * benyG/ctffactory, docs/enterprise-integration/ga4.md.
 */

export type GaBrand = "cissp" | "ia";
export type GaIds = Partial<Record<GaBrand, string>>;

export const CONSENT_COOKIE = "cb_consent";
export const GRANTED = "granted";
export const DENIED = "denied";
export const CONSENT_DAYS = 180;

type Env = Record<string, string | undefined>;

/** Empty unless this is the production site and the id is a real one: no id, no script, no question. */
export function measurementIds(env: Env = process.env): GaIds {
  if (env.VERCEL_ENV !== "production") return {};
  const read = (value: string | undefined) => {
    const id = (value ?? "").trim().toUpperCase();
    return /^G-[A-Z0-9]{6,14}$/.test(id) ? id : undefined;
  };
  const cissp = read(env.NEXT_PUBLIC_GA4_ID_CISSP);
  const ia = read(env.NEXT_PUBLIC_GA4_ID_IA);
  return { ...(cissp ? { cissp } : {}), ...(ia ? { ia } : {}) };
}

/**
 * Must a visitor say yes before being measured? Yes, unless GA4_ASK_CONSENT is
 * "0": decided by the direction on 23/12/2026, until the question is put up.
 * A refusal, or a browser sending Global Privacy Control, always counts.
 */
export const asksFirst = (env: Env = process.env): boolean => env.GA4_ASK_CONSENT?.trim() !== "0";

/** What the browser needs to know about the site, given by the public layout. `ask`: nothing before a yes. */
export type GaSite = { ids: GaIds; ask: boolean; appUrl: string; iaDomain: string | null };

/**
 * The public pages measured, by their path in app/(public), and their GA4
 * content group. Everything else is left out: the admin, the render pages,
 * any address holding a token or a reference, the participants' sheets, and
 * /rdv/confirme, which shows a personal video link.
 */
const PAGES: ReadonlyArray<[RegExp, string]> = [
  [/^\/(ia)?$/, "home"],
  [/^\/scanner(\/merci)?$|^\/ia\/diagnostic$|^\/test$/, "diagnostic"],
  [/^\/demarrer$|^\/ia\/guide$/, "training"],
  [/^\/conseil(\/(?!rdv$)[a-z0-9-]{1,32})?$/, "consulting"],
  [/^(\/ia)?\/entreprises$/, "enterprise"],
  [/^(\/ia)?\/rdv$|^\/rdv\/conseil$/, "booking"],
  [/^(\/ia|\/demarrer)?\/inscription$|^\/inscription\/merci$/, "checkout"],
  [/^(\/ia)?\/blog(\/[a-z0-9-]{1,200})?$/, "blog"],
  [/^\/programme-cissp(\/(gouvernance|actifs|architecture|reseau|acces|evaluation|operations|logiciel|parcours)(\/[a-z-]{1,40})?)?$/, "programme"],
  [/^\/confidentialite$/, "legal"],
];

export function pageGroup(path: string): string | null {
  return PAGES.find(([pattern]) => pattern.test(path))?.[1] ?? null;
}

export type GaPage = { brand: GaBrand; id: string; group: string };

/** The property and group of an address, or null when it must not be measured. */
export function measuredPage(url: URL, site: GaSite): GaPage | null {
  const host = normalizeDomain(url.hostname) ?? url.hostname;
  const main = new URL(site.appUrl).hostname.replace(/^www\./, "");
  if (host !== main && host !== site.iaDomain) return null;
  const pathname = url.pathname.length > 1 ? url.pathname.replace(/\/$/, "") : url.pathname;
  const route = iaRoute({ host: url.hostname, pathname, search: "" }, site);
  if (route.kind === "redirect") return null;
  const path = route.kind === "rewrite" ? route.path : pathname;
  const group = pageGroup(path);
  const brand: GaBrand = host === site.iaDomain || /^\/ia(?=$|\/)/.test(path) ? "ia" : "cissp";
  const id = site.ids[brand];
  return group && id ? { brand, id, group } : null;
}

const UTM = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"];
/** Choices written in our own links: they say nothing about a person. */
const HARMLESS = new Set([...UTM, "type", "format", "motif", "pays", "suite", "entree", "annule", "mobile"]);

/** Origin, path and campaign: all that Google is ever told of an address. */
export function cleanUrl(url: URL): string {
  const keep = new URLSearchParams();
  for (const key of UTM) {
    const value = url.searchParams.get(key);
    // A campaign name never holds an e-mail address; a mistyped link might.
    if (value && !value.includes("@")) keep.set(key, value.slice(0, 100));
  }
  const query = keep.toString();
  return url.origin + url.pathname + (query ? `?${query}` : "");
}

/** True when the query may carry a token, a reference or a typed text (/rdv?t=, /ia/rdv?d=, ?ref=, ?erreur=…). */
export function hasPrivateQuery(url: URL): boolean {
  return [...url.searchParams.keys()].some((key) => !HARMLESS.has(key));
}

/**
 * Where the visit came from: the site, never its page. The payment page is
 * not a source: without this, every purchase would be credited to Stripe.
 */
export function cleanReferrer(referrer: string): string {
  try {
    const url = new URL(referrer);
    return url.hostname.endsWith(".stripe.com") ? "" : `${url.origin}/`;
  } catch {
    return "";
  }
}

/**
 * The visitor's two random GA ids, "client|session", from their cookies.
 * Null after a refusal, without a yes when one is asked for, and when the
 * browser sends Global Privacy Control.
 */
export function visitFrom(cookie: (name: string) => string | undefined, gpc: string | null, id: string, ask = true): string | null {
  const answer = cookie(CONSENT_COOKIE) || (ask ? DENIED : GRANTED);
  if (answer !== GRANTED || gpc === "1") return null;
  const client = /^GA\d\.[\d-]+\.(\d{1,20}\.\d{1,20})$/.exec(cookie("_ga") ?? "")?.[1];
  if (!client) return null;
  // GS1.1.<session>.<n>… or GS2.1.s<session>$o<n>…
  const session = /^GS\d\.[\d-]+\.s?(\d{6,20})(?!\d)/.exec(cookie(`_ga_${id.slice(2)}`) ?? "")?.[1];
  return session ? `${client}|${session}` : client;
}
