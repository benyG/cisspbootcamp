import type { EventName } from "@/lib/tracking/events";

/**
 * Google Analytics 4 (direction, 19/12/2026): one property per brand
 * (CISSP Bootcamp, Bâtisseur IA), loaded only after the visitor accepts the
 * measurement cookies. It is not a second collection: the events are the
 * ones our own tracker already sends (lib/tracking/client.ts), forwarded to
 * GA4 too when consent was given. Pure: tested.
 */

export type Ga4Brand = "cissp" | "ia";

const MEASUREMENT_ID = /^G-[A-Z0-9]{4,16}$/;

/** A measurement ID from the environment, or null when absent or malformed. */
export function measurementId(value: string | null | undefined): string | null {
  const v = (value ?? "").trim().toUpperCase();
  return MEASUREMENT_ID.test(v) ? v : null;
}

/** The brand of a page: the IA domain, or a path under /ia, is Bâtisseur IA. */
export function brandOfPage(host: string, pathname: string, iaDomain: string | null): Ga4Brand {
  const h = host.toLowerCase().replace(/^www\./, "").replace(/:\d+$/, "");
  if (iaDomain && h === iaDomain) return "ia";
  return pathname === "/ia" || pathname.startsWith("/ia/") ? "ia" : "cissp";
}

/** Pages never measured by GA4: admin, API, private links. */
export function measuredPath(pathname: string): boolean {
  return !/^\/(admin|api|documents|rendu|desinscription|replays|test-cissp)(\/|$)/.test(pathname);
}

/* Consent: a first-party cookie, refused by default (nothing loads before a click). */
export const CONSENT_COOKIE = "cb_consent";
export const CONSENT_MAX_AGE = 180 * 86_400;
export type Consent = "granted" | "denied" | null;

export function readConsent(cookieHeader: string): Consent {
  const m = cookieHeader.match(/(?:^|;\s*)cb_consent=(granted|denied)(?:;|$)/);
  return (m?.[1] as Consent) ?? null;
}

export const consentCookie = (value: "granted" | "denied", secure: boolean) => `${CONSENT_COOKIE}=${value}; Max-Age=${CONSENT_MAX_AGE}; Path=/; SameSite=Lax${secure ? "; Secure" : ""}`;

/** Google's consent mode: measurement only, never advertising. */
export const CONSENT_MODE = { analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" } as const;

/**
 * Our funnel events as GA4 events. Page views are GA4's own (page_view);
 * conversions use GA4's recommended names. Labels are our own short codes,
 * never personal data. An event without a GA4 name stays first-party only.
 */
export type Ga4Event = { name: string; params: Record<string, string | number> };

const MAP: Partial<Record<EventName, string>> = {
  cta_click: "cta_click",
  book_click: "book_click",
  booking_done: "book_appointment",
  scanner_start: "diagnostic_start",
  scanner_submit: "generate_lead",
  ia_diagnostic_start: "diagnostic_start",
  ia_diagnostic_submit: "generate_lead",
  quote_requested: "generate_lead",
  enterprise_request: "generate_lead",
  faq_open: "faq_open",
  pay_click: "begin_checkout",
};

const LEAD_TYPE: Partial<Record<EventName, string>> = {
  scanner_submit: "diagnostic",
  ia_diagnostic_submit: "diagnostic",
  quote_requested: "quote",
  enterprise_request: "enterprise",
};

const LABEL = /^[a-z0-9][a-z0-9:_.-]{0,59}$/i;

export function ga4Event(name: EventName, props: { label?: string; step?: number } = {}): Ga4Event | null {
  const ga = MAP[name];
  if (!ga) return null;
  const params: Record<string, string | number> = {};
  if (props.label && LABEL.test(props.label)) params.label = props.label;
  if (typeof props.step === "number" && Number.isInteger(props.step)) params.step = props.step;
  if (LEAD_TYPE[name]) params.lead_type = LEAD_TYPE[name]!;
  return { name: ga, params };
}

/** The purchase, sent only from a page that read « paid » from our database (webhook). */
export function purchaseEvent(input: { reference: string; amountUsdCents: number; item: string; brand: Ga4Brand }): Ga4Event {
  return {
    name: "purchase",
    params: { transaction_id: input.reference.slice(0, 40), value: Math.round(input.amountUsdCents) / 100, currency: "USD", item_name: input.item.slice(0, 80), item_brand: input.brand },
  };
}

/** The key events to mark in each GA4 property (docs/GA4.md). */
export const KEY_EVENTS = ["generate_lead", "book_appointment", "purchase"] as const;
