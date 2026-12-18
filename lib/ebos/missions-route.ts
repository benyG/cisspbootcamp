import { prisma } from "@/lib/db";
import { json } from "@/lib/mcp/http";
import { verifyAccessToken } from "@/lib/mcp/oauth-server";

import { MAX_BODY_BYTES } from "./missions";

/**
 * What the three EBOS routes (app/api/ebos/v1) share: the identity (scope
 * ebos_missions only: neither an agent's, nor the aggregate one), a rate
 * limit and the audit row. The journal keeps ids and counts, never a text
 * of the plan.
 */

export const CALLS_PER_MINUTE = 60;
const CALL_TYPE = "ebos_missions_call";

/** A prepared answer: its status, its body, and what the journal says of it. */
export type Answer = { status: number; body: unknown; trace?: Record<string, string | number> };
export const refusal = (status: number, error: string, message: string): Answer => ({ status, body: { error, message } });

/** Prisma's messages quote the values sent: only the kind of error goes to the server log. */
const errorKind = (e: unknown) => (e instanceof Error ? `${e.name}${"code" in e ? ` ${String(e.code)}` : ""}` : "unknown");

export async function ebosCall(request: Request, route: string, answer: () => Promise<Answer>, now = new Date()): Promise<Response> {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  const unavailable = () => json({ error: "unavailable", message: "Service momentanément indisponible : réessayez." }, 503, { "Retry-After": "30" });
  let client: Awaited<ReturnType<typeof verifyAccessToken>>;
  try {
    client = token ? await verifyAccessToken(token, now) : null;
  } catch (error) {
    console.error("[ebos] identity", errorKind(error));
    return unavailable();
  }
  if (!client) return json({ error: "invalid_token", message: "Connexion requise." }, 401, { "WWW-Authenticate": "Bearer" });
  const who = client;
  const trace = (status: number, extra: Answer["trace"] = {}) =>
    prisma.actionLog.create({ data: { type: CALL_TYPE, payload: { route, status, client: who.name, clientId: who.clientId, ...extra } } }).then(() => undefined, () => undefined);

  if (!who.missions || who.aggregate) {
    await trace(403);
    return json({ error: "insufficient_scope", message: "Cette identité n’ouvre pas les missions EBOS." }, 403);
  }
  try {
    const recent = await prisma.actionLog.count({ where: { leadId: null, type: CALL_TYPE, createdAt: { gte: new Date(now.getTime() - 60_000) } } });
    if (recent >= CALLS_PER_MINUTE) return json({ error: "rate_limited", message: "Trop d’appels : réessayez dans une minute." }, 429, { "Retry-After": "60" });
    const out = await answer();
    await trace(out.status, out.trace);
    return json(out.body, out.status);
  } catch (error) {
    console.error("[ebos]", route, errorKind(error));
    await trace(503);
    return unavailable();
  }
}

/** The JSON body, bounded; undefined when it is too large or not JSON. */
export async function readBody(request: Request): Promise<unknown> {
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) return undefined;
  const raw = await request.text();
  if (Buffer.byteLength(raw, "utf8") > MAX_BODY_BYTES) return undefined;
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}
