import { accessToken } from "@/lib/calendar/google";

import type { Ga4Brand } from "./ga4";

/**
 * GA4 aggregated reports for the agents (direction, 19/12/2026), through the
 * Google Analytics Data API (free), with the Google account already connected
 * (scope analytics.readonly). One property per brand: GA4_PROPERTY_CISSP and
 * GA4_PROPERTY_IA (numeric ids, not secrets). Only aggregates are read, never
 * a visitor. When something is missing, the answer says so: never zeros that
 * would look like real figures.
 */

const API = "https://analyticsdata.googleapis.com/v1beta";
const CONNECT = "Admin › Réglages et automatisation › Connexions › Agenda Google › « Ajouter l’accès Search Console et Google Analytics »";

export const GA4_VIEWS = ["sources", "campaigns", "landing_pages", "events", "days"] as const;
export type Ga4View = (typeof GA4_VIEWS)[number];

const VIEW: Record<Ga4View, { dimensions: string[]; metrics: string[]; order: string }> = {
  sources: { dimensions: ["sessionSource", "sessionMedium"], metrics: ["sessions", "totalUsers", "engagedSessions", "keyEvents"], order: "sessions" },
  campaigns: { dimensions: ["sessionCampaignName", "sessionSource", "sessionMedium"], metrics: ["sessions", "totalUsers", "keyEvents", "purchaseRevenue"], order: "sessions" },
  landing_pages: { dimensions: ["landingPage"], metrics: ["sessions", "engagedSessions", "keyEvents"], order: "sessions" },
  events: { dimensions: ["eventName"], metrics: ["eventCount", "totalUsers"], order: "eventCount" },
  days: { dimensions: ["date"], metrics: ["sessions", "totalUsers", "keyEvents", "purchaseRevenue"], order: "date" },
};

export type Ga4Report =
  | { available: true; brand: Ga4Brand; property: string; from: string; to: string; view: Ga4View; columns: string[]; rows: Array<Record<string, string | number>>; totals: Record<string, number>; sampled: boolean; note: string }
  | { available: false; brand: Ga4Brand; reason: string };

/** The property of a brand, from the environment (digits only). */
export function propertyOf(brand: Ga4Brand, env: Record<string, string | undefined> = process.env): string | null {
  const v = (brand === "ia" ? env.GA4_PROPERTY_IA : env.GA4_PROPERTY_CISSP)?.trim().replace(/^properties\//, "");
  return v && /^\d{5,15}$/.test(v) ? v : null;
}

/** Pure: why Google refused. */
export function ga4Problem(status: number, body: string): string {
  if (/SERVICE_DISABLED|accessNotConfigured|has not been used in project|is disabled/i.test(body)) {
    return "L’API Google Analytics Data n’est pas activée dans le projet Google Cloud de l’application : console.cloud.google.com › API et services › Bibliothèque › « Google Analytics Data API » › Activer.";
  }
  if (status === 401) return `La connexion Google a expiré ou été révoquée : reconnectez-la (${CONNECT}).`;
  if (status === 403 && /insufficient|scope/i.test(body)) return `La connexion Google n’inclut pas la lecture de Google Analytics : ${CONNECT}.`;
  if (status === 403) return "Le compte Google connecté n’a pas accès à cette propriété GA4 : dans Google Analytics, Admin › Gestion des accès à la propriété, donnez-lui le rôle Lecteur.";
  if (status === 404) return "Propriété GA4 introuvable : vérifiez son numéro (Admin › Détails de la propriété) dans Vercel.";
  return `Google Analytics a répondu ${status}.`;
}

type ApiValue = { value?: string };
type ApiResponse = {
  dimensionHeaders?: Array<{ name: string }>;
  metricHeaders?: Array<{ name: string }>;
  rows?: Array<{ dimensionValues?: ApiValue[]; metricValues?: ApiValue[] }>;
  totals?: Array<{ metricValues?: ApiValue[] }>;
  metadata?: { samplingMetadatas?: unknown[] };
};

/** Pure: Google's answer as plain rows. */
export function rowsOf(data: ApiResponse): { columns: string[]; rows: Array<Record<string, string | number>>; totals: Record<string, number>; sampled: boolean } {
  const dims = (data.dimensionHeaders ?? []).map((h) => h.name);
  const mets = (data.metricHeaders ?? []).map((h) => h.name);
  const num = (v: ApiValue | undefined) => {
    const n = Number(v?.value ?? 0);
    return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
  };
  const rows = (data.rows ?? []).map((r) => {
    const out: Record<string, string | number> = {};
    dims.forEach((d, i) => (out[d] = r.dimensionValues?.[i]?.value ?? ""));
    mets.forEach((m, i) => (out[m] = num(r.metricValues?.[i])));
    return out;
  });
  const totals: Record<string, number> = {};
  mets.forEach((m, i) => (totals[m] = num(data.totals?.[0]?.metricValues?.[i])));
  return { columns: [...dims, ...mets], rows, totals, sampled: Boolean(data.metadata?.samplingMetadatas?.length) };
}

const day = (d: Date) => d.toISOString().slice(0, 10);

/** One report of one brand over the last `days` complete days. */
export async function ga4Report(brand: Ga4Brand, options: { view?: Ga4View; days?: number; rows?: number; fetchImpl?: typeof fetch; now?: Date; env?: Record<string, string | undefined> } = {}): Promise<Ga4Report> {
  const property = propertyOf(brand, options.env);
  if (!property) return { available: false, brand, reason: `Aucune propriété GA4 n’est configurée pour ${brand === "ia" ? "Bâtisseur IA (GA4_PROPERTY_IA)" : "CISSP Bootcamp (GA4_PROPERTY_CISSP)"} : voir docs/GA4.md.` };
  const view = options.view ?? "sources";
  const days = Math.min(90, Math.max(1, options.days ?? 28));
  const now = options.now ?? new Date();
  const to = new Date(now.getTime() - 86_400_000);
  const from = new Date(to.getTime() - (days - 1) * 86_400_000);
  let token: string;
  try {
    token = (await accessToken()).token;
  } catch {
    return { available: false, brand, reason: `Aucune connexion Google utilisable : ${CONNECT}.` };
  }
  const spec = VIEW[view];
  const body = {
    dateRanges: [{ startDate: day(from), endDate: day(to) }],
    dimensions: spec.dimensions.map((name) => ({ name })),
    metrics: spec.metrics.map((name) => ({ name })),
    orderBys: [view === "days" ? { dimension: { dimensionName: "date" } } : { metric: { metricName: spec.order }, desc: true }],
    metricAggregations: ["TOTAL"],
    limit: Math.min(100, Math.max(1, options.rows ?? 25)),
  };
  try {
    const res = await (options.fetchImpl ?? fetch)(`${API}/properties/${property}:runReport`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) return { available: false, brand, reason: ga4Problem(res.status, await res.text().catch(() => "")) };
    const parsed = rowsOf((await res.json()) as ApiResponse);
    return {
      available: true,
      brand,
      property,
      from: day(from),
      to: day(to),
      view,
      ...parsed,
      note: "Mesure GA4, seulement pour les visiteurs qui ont accepté les cookies de mesure : à lire en tendance, pas en total. Les ventes et prospects réels restent ceux de l’application (funnel_report).",
    };
  } catch {
    return { available: false, brand, reason: "Google Analytics ne répond pas pour le moment." };
  }
}
