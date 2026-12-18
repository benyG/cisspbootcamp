import type { BlogSite } from "@/lib/blog";
import {
  EBOS_SEO_TOKEN_VARS,
  type EbosSeo,
  type EbosSeoEnvelope,
  type EbosSeoTool,
  marketsOf,
  noData,
  notConfigured,
  readEnvelope,
  readRankings,
  readReport,
  summarise,
  unavailable,
  waitingState,
} from "@/lib/seo-ebos";

/**
 * Reads EBOS's shared SEO service for one blog (docs/SEO-MUTUALISE-CISSP-IA.md).
 * Server only. Read only: no tool of the service writes or triggers a paid
 * collection. One identity per brand: the token is chosen from the brand
 * asked and nothing else, so the CISSP token never serves Bâtisseur IA, nor
 * the reverse. The token travels in the Authorization header only: it is
 * never logged and never part of an answer. ebosSeo() never throws: the SEO
 * overview must answer even when EBOS does not.
 */

const DEFAULT_URL = "https://seo.examboot.net/mcp";
/** For the whole reading (freshness, report, positions), not per call. */
const DEADLINE_MS = 8000;
const MAX_BYTES = 1_000_000;

type Env = Record<string, string | undefined>;

function endpoint(env: Env): string | null {
  const raw = env.EBOS_SEO_MCP_URL?.trim() || DEFAULT_URL;
  if (!URL.canParse(raw)) return null;
  const url = new URL(raw);
  return url.protocol === "https:" && !url.username && !url.password ? url.toString() : null;
}

/** The body as text, given up as soon as it passes the limit. */
async function boundedText(res: Response): Promise<string | null> {
  if (!res.body) return "";
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return Buffer.concat(chunks).toString("utf8");
    size += value.byteLength;
    if (size > MAX_BYTES) {
      await reader.cancel().catch(() => undefined);
      return null;
    }
    chunks.push(value);
  }
}

type Answer = { ok: true; envelope: EbosSeoEnvelope } | { ok: false; status: string };

/** The service's address and this blog's own token, or why it is not wired yet. Shared with the Veille reader (lib/veille/server.ts). */
export function ebosSeoTarget(site: BlogSite, env: Env): { ok: true; url: string; token: string; variable: string } | { ok: false; status: string } {
  const variable = EBOS_SEO_TOKEN_VARS[site];
  const token = env[variable]?.trim();
  if (!token) return { ok: false, status: `Pas encore branché : la variable ${variable} n’est pas renseignée dans Vercel.` };
  const other = env[EBOS_SEO_TOKEN_VARS[site === "cissp" ? "ia" : "cissp"]]?.trim();
  if (token === other) return { ok: false, status: "Pas encore branché : les deux variables EBOS_SEO_MCP_TOKEN_CISSP et EBOS_SEO_MCP_TOKEN_IA contiennent le même jeton, alors que chaque blog a le sien." };
  const url = endpoint(env);
  if (!url) return { ok: false, status: "Pas encore branché : EBOS_SEO_MCP_URL doit être une adresse https complète (ou rester vide)." };
  return { ok: true, url, token, variable };
}

export { boundedText };

export async function ebosSeo(site: BlogSite, options: { env?: Env; fetchImpl?: typeof fetch; timeoutMs?: number } = {}): Promise<EbosSeo> {
  const env = options.env ?? process.env;
  const fetchImpl = options.fetchImpl ?? fetch;
  const target = ebosSeoTarget(site, env);
  if (!target.ok) return notConfigured(target.status);
  const { url, token, variable } = target;

  const signal = AbortSignal.timeout(options.timeoutMs ?? DEADLINE_MS);
  const silent = "Le service SEO d’EBOS ne répond pas pour le moment. Le reste de cet état SEO est complet.";
  const checkToken = `Vérifier dans Vercel que ${variable} contient bien le jeton de ce blog.`;

  const call = async (tool: EbosSeoTool, market?: string): Promise<Answer> => {
    try {
      const res = await fetchImpl(url, {
        method: "POST",
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json", accept: "application/json, text/event-stream", "user-agent": "CISSPBootcamp-SEO" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: tool, arguments: { brand_id: site, ...(market ? { market_id: market } : {}) } } }),
        redirect: "manual",
        cache: "no-store",
        signal,
      });
      if (res.status !== 200) {
        await res.body?.cancel().catch(() => undefined);
        if (res.status === 401) return { ok: false, status: `Le service SEO d’EBOS ne reconnaît pas encore ce blog. ${checkToken}` };
        if (res.status === 429) return { ok: false, status: "Le service SEO d’EBOS est très sollicité : réessayer dans une minute." };
        return { ok: false, status: `${silent} (Réponse ${res.status}.)` };
      }
      const text = await boundedText(res);
      const read = text === null ? ({ ok: false, why: "unreadable" } as const) : readEnvelope(JSON.parse(text), { tool, site, market });
      if (read.ok) return read;
      if (read.why === "denied") return { ok: false, status: `Le service SEO d’EBOS n’a pas de mesure à donner à ce blog avec ce jeton. ${checkToken}` };
      if (read.why === "foreign") return { ok: false, status: "La réponse du service SEO d’EBOS ne concernait pas ce blog : elle a été ignorée." };
      return { ok: false, status: "Le service SEO d’EBOS a répondu dans un format que l’application ne connaît pas encore." };
    } catch {
      // The cause is dropped on purpose: a runtime may quote a header in it.
      return { ok: false, status: silent };
    }
  };

  const freshness = await call("seo_freshness");
  if (!freshness.ok) return unavailable(freshness.status);
  const waiting = waitingState(freshness.envelope);
  if (waiting) return waiting;

  const latest = await call("seo_latest_report");
  if (!latest.ok) return unavailable(latest.status);
  const report = readReport(latest.envelope, site);
  if (report === null) return noData("Pas encore de rapport pour ce blog : il suivra le prochain relevé hebdomadaire d’EBOS.", freshness.envelope.freshness.observed_on);
  if (report === undefined) return unavailable("Le rapport reçu du service SEO d’EBOS n’est pas utilisable pour ce blog : il a été ignoré.");

  const rankings = await Promise.all(
    marketsOf(report).map(async (market) => {
      const answer = await call("seo_rankings", market);
      return [market, answer.ok ? readRankings(answer.envelope) : undefined] as const;
    }),
  );
  return summarise({ freshness: freshness.envelope, report, rankings: Object.fromEntries(rankings) });
}
