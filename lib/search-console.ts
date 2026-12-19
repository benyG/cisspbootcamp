import { accessToken } from "@/lib/calendar/google";

/**
 * Google Search Console, read only (Ben, 11/12/2026): impressions, clicks,
 * click rate and position per page and per query, for the blog agents.
 * Needs the webmasters.readonly scope, added from Admin › Connexions › Agenda Google. When
 * it is missing, or when the site is not a property of the connected
 * account, every call answers an explicit « indisponible » with the reason:
 * never zeros that would look like real figures.
 */

const API = "https://www.googleapis.com/webmasters/v3";

export type SearchRow = { key: string; clicks: number; impressions: number; ctr: number; position: number };
export type SearchData =
  | { available: true; property: string; from: string; to: string; totals: { clicks: number; impressions: number; ctr: number; position: number | null }; pages: SearchRow[]; queries: SearchRow[] }
  | { available: false; reason: string };

/** Pure: the property of the account that covers a host (domain property first, then the URL prefixes). */
export function propertyFor(host: string, properties: readonly string[]): string | null {
  const bare = host.replace(/^www\./, "");
  const domain = properties.find((p) => p === `sc-domain:${bare}`);
  if (domain) return domain;
  return properties.find((p) => /^https?:\/\//.test(p) && new URL(p).hostname.replace(/^www\./, "") === bare) ?? null;
}

const CONNECT = "Admin › Réglages et automatisation › Connexions › Agenda Google › « Ajouter l’accès Search Console et Google Analytics »";

/**
 * Pure: why Google refused, from its error body. A disabled API and a
 * missing permission both answer 403 but need different fixes.
 */
export function accessProblem(status: number, body: string): string {
  if (/SERVICE_DISABLED|accessNotConfigured|has not been used in project|is disabled/i.test(body)) {
    return "L’API Search Console n’est pas activée dans le projet Google Cloud de l’application : console.cloud.google.com › API et services › Bibliothèque › « Google Search Console API » › Activer, puis réessayez quelques minutes plus tard.";
  }
  if (status === 401) return `La connexion Google a expiré ou été révoquée : reconnectez-la (${CONNECT}).`;
  return `La connexion Google n’inclut pas la lecture de la Search Console : ${CONNECT}, avec le compte qui gère les deux domaines.`;
}

const day = (d: Date) => d.toISOString().slice(0, 10);

type ApiRow = { keys?: string[]; clicks: number; impressions: number; ctr: number; position: number };

const rowsOf = (rows: ApiRow[] | undefined): SearchRow[] =>
  (rows ?? []).map((r) => ({ key: r.keys?.[0] ?? "", clicks: r.clicks, impressions: r.impressions, ctr: Math.round(r.ctr * 1000) / 10, position: Math.round(r.position * 10) / 10 }));

/**
 * The last `days` days (Google's data stops about two days back) for one
 * host; `page` narrows to one address.
 */
export async function searchData(host: string, options: { days?: number; page?: string; rows?: number; fetchImpl?: typeof fetch; now?: Date } = {}): Promise<SearchData> {
  const fetchImpl = options.fetchImpl ?? fetch;
  let token: string;
  try {
    token = (await accessToken()).token;
  } catch {
    return { available: false, reason: `Google n’est pas connecté : ${CONNECT}.` };
  }
  const headers = { authorization: `Bearer ${token}`, "content-type": "application/json" };
  const sites = await fetchImpl(`${API}/sites`, { headers, signal: AbortSignal.timeout(8000) }).catch(() => null);
  if (!sites) return { available: false, reason: "La Search Console ne répond pas pour le moment." };
  if (sites.status === 401 || sites.status === 403) return { available: false, reason: accessProblem(sites.status, await sites.text().catch(() => "")) };
  if (!sites.ok) return { available: false, reason: `La Search Console a répondu ${sites.status}.` };
  const list = ((await sites.json()) as { siteEntry?: Array<{ siteUrl: string; permissionLevel: string }> }).siteEntry ?? [];
  const property = propertyFor(host, list.filter((s) => s.permissionLevel !== "siteUnverifiedUser").map((s) => s.siteUrl));
  if (!property) return { available: false, reason: `${host} n’est pas une propriété vérifiée du compte Google connecté : ajoutez-la dans search.google.com/search-console (« Ajouter une propriété » › Domaine ${host.replace(/^www\./, "")}) avec ce même compte.` };

  const now = options.now ?? new Date();
  const to = new Date(now.getTime() - 2 * 86_400_000);
  const from = new Date(to.getTime() - ((options.days ?? 28) - 1) * 86_400_000);
  const filters = options.page ? [{ filters: [{ dimension: "page", operator: "equals", expression: options.page }] }] : undefined;
  const query = async (dimensions: string[]) => {
    const res = await fetchImpl(`${API}/sites/${encodeURIComponent(property)}/searchAnalytics/query`, {
      method: "POST",
      headers,
      body: JSON.stringify({ startDate: day(from), endDate: day(to), dimensions, rowLimit: options.rows ?? 25, dimensionFilterGroups: filters }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`La Search Console a répondu ${res.status}.`);
    return ((await res.json()) as { rows?: ApiRow[] }).rows;
  };
  try {
    const [total, pages, queries] = await Promise.all([query([]), query(["page"]), query(["query"])]);
    const t = total?.[0];
    return {
      available: true,
      property,
      from: day(from),
      to: day(to),
      totals: t ? { clicks: t.clicks, impressions: t.impressions, ctr: Math.round(t.ctr * 1000) / 10, position: Math.round(t.position * 10) / 10 } : { clicks: 0, impressions: 0, ctr: 0, position: null },
      pages: rowsOf(pages),
      queries: rowsOf(queries),
    };
  } catch (e) {
    return { available: false, reason: e instanceof Error ? e.message : "La Search Console ne répond pas." };
  }
}
