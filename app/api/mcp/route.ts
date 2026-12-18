import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { CORS_HEADERS, json, preflight } from "@/lib/mcp/http";
import { endpoints, requestBase } from "@/lib/mcp/oauth";
import { verifyAccessToken } from "@/lib/mcp/oauth-server";
import { handleMessage } from "@/lib/mcp/protocol";
import { toolsFor } from "@/lib/mcp/catalog";

export const dynamic = "force-dynamic";
// Reading answers in a second or two; writing posts or re-running the analyst calls the AI (about a minute).
export const maxDuration = 300;

/** Without a valid token: where to get one (RFC 9728), so Claude starts the OAuth dance. */
function unauthorized(request: Request, expired: boolean): Response {
  const metadata = endpoints(requestBase(request.headers, env.NEXT_PUBLIC_APP_URL)).resourceMetadata;
  // Header text stays ASCII; the body carries the French.
  const header = expired ? `Bearer resource_metadata="${metadata}", error="invalid_token", error_description="Token invalid or expired"` : `Bearer resource_metadata="${metadata}"`;
  return json({ error: "invalid_token", error_description: expired ? "Jeton invalide ou expiré" : "Connexion requise" }, 401, { "WWW-Authenticate": header });
}

/** The MCP plug (docs/MCP.md): Streamable HTTP, stateless, JSON answers. */
export async function POST(request: Request) {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  let client: Awaited<ReturnType<typeof verifyAccessToken>>;
  try {
    client = token ? await verifyAccessToken(token) : null;
  } catch (error) {
    // Who the client is could not be established (EBOS 2D): no tool rather than the wrong ones.
    console.error("[mcp] identity", error instanceof Error ? error.message : error);
    return json({ jsonrpc: "2.0", id: null, error: { code: -32603, message: "Service momentanément indisponible : réessayez." } }, 503, { "Retry-After": "30" });
  }
  if (!client) return unauthorized(request, !!token);
  // « Missions EBOS seulement » opens app/api/ebos/v1 and nothing here.
  if (client.missions) return json({ error: "insufficient_scope", error_description: "Cette identité n’ouvre pas la prise MCP." }, 403);

  const message = await request.json().catch(() => undefined);
  if (message === undefined) return json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, 400);

  // An aggregate identity (EBOS 2D) sees the ebos_* tools only; a read-only client (lot D) the read tools only.
  const tools = toolsFor(client);
  const response = await handleMessage(message, { clientId: client.clientId, clientName: client.name, now: new Date() }, tools, (tool, ok) =>
    prisma.actionLog.create({ data: { type: "mcp_call", payload: { tool, ok, client: client.name, clientId: client.clientId } } }).then(() => undefined, () => undefined),
  );
  if (!response) return new Response(null, { status: 202, headers: CORS_HEADERS });
  return json(response);
}

/** No server-to-client stream: everything is answered in the POST. */
export function GET() {
  return new Response(null, { status: 405, headers: { Allow: "POST, OPTIONS", ...CORS_HEADERS } });
}

export const DELETE = GET;
export const OPTIONS = preflight;
