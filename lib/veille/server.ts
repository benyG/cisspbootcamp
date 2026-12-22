import type { Prisma } from "@prisma/client";

import type { BlogSite } from "@/lib/blog";
import { prisma } from "@/lib/db";
import { boundedText, ebosSeoTarget } from "@/lib/seo-ebos-server";
import { titleKey } from "@/lib/topics/topics";

import { campaignKey, servedFor, usagesOf } from "./usage";
import { READ_FAILURE, REUSE_RULE, type TopicBank, type VeilleFormat, type VeilleTopic, bankStatus, offered, readTopicBank } from "./topics";

/**
 * Reads the topics Ben keeps in EBOS's Veille (veille_topics, on the shared
 * SEO MCP server, same address and same per-brand tokens as
 * lib/seo-ebos-server.ts) and copies the ones offered into this product's
 * topic bank. Server only, read only toward EBOS: Ben marks a topic « C'est
 * traité » in the Veille himself.
 *
 * Identifiers (the simplest way): every EBOS topic gets a local copy in the
 * `topics` table, keyed by its EBOS id (`ebos_id`). Its local number is the
 * topicId the studio, the blog and the posts already take, so nothing else
 * changes type. An EBOS topic carrying a legacy_id is the local topic of that
 * number (same brand): it is linked, not copied twice. One already in the
 * bank under the same title is linked too.
 *
 * Usage (EBOS decision T2): a local topic used for a post, a video or an
 * article (markTopicUsed, status « used ») is no longer offered. The local
 * collection (lib/topics/server.ts) is frozen and left untouched.
 */

type Env = Record<string, string | undefined>;
const DEADLINE_MS = 8000;

export type OfferedTopic = {
  topicId: number;
  ebosId: string;
  title: string;
  angle: string;
  formats: VeilleTopic["formats"];
  sources: VeilleTopic["sources"];
  score: number;
  orientation: VeilleTopic["orientation"];
};

export type VeilleRead =
  | { ok: true; state: "ok" | "stale" | "missing"; message: string; rule: string; topics: OfferedTopic[]; truncated: boolean }
  | { ok: false; state: "not_configured" | "unavailable"; message: string };

/** One call to veille_topics, its answer checked: contract and brand. Never throws. */
export async function fetchTopicBank(site: BlogSite, args: { format?: VeilleFormat; limit?: number }, options: { env?: Env; fetchImpl?: typeof fetch; timeoutMs?: number } = {}): Promise<{ ok: true; bank: TopicBank } | { ok: false; state: "not_configured" | "unavailable"; message: string }> {
  const target = ebosSeoTarget(site, options.env ?? process.env);
  if (!target.ok) return { ok: false, state: "not_configured", message: target.status };
  try {
    const res = await (options.fetchImpl ?? fetch)(target.url, {
      method: "POST",
      headers: { authorization: `Bearer ${target.token}`, "content-type": "application/json", accept: "application/json, text/event-stream", "user-agent": "CISSPBootcamp-Veille" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "veille_topics", arguments: { brand_id: site, ...(args.format ? { format: args.format } : {}), limit: Math.min(80, Math.max(1, args.limit ?? 20)) } } }),
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(options.timeoutMs ?? DEADLINE_MS),
    });
    if (res.status !== 200) {
      await res.body?.cancel().catch(() => undefined);
      if (res.status === 401) return { ok: false, state: "unavailable", message: `Le service d’EBOS ne reconnaît pas encore cette marque. Vérifier dans Vercel que ${target.variable} contient bien son jeton.` };
      return { ok: false, state: "unavailable", message: `Le service d’EBOS ne répond pas pour le moment (réponse ${res.status}).` };
    }
    const text = await boundedText(res);
    let payload: unknown = null;
    try {
      payload = text === null ? null : JSON.parse(text);
    } catch {
      payload = null;
    }
    const read = readTopicBank(payload, site);
    return read.ok ? read : { ok: false, state: "unavailable", message: READ_FAILURE[read.why] };
  } catch {
    // The cause is dropped on purpose: a runtime may quote a header in it.
    return { ok: false, state: "unavailable", message: "Le service d’EBOS ne répond pas pour le moment." };
  }
}

/** The local copy of one EBOS topic (created or linked): its local topicId. */
async function localCopy(site: BlogSite, t: VeilleTopic): Promise<number> {
  const key = titleKey(t.title);
  const linked =
    (await prisma.topic.findUnique({ where: { ebosId: t.id } })) ??
    (t.legacy_id ? await prisma.topic.findFirst({ where: { id: t.legacy_id, brandId: site } }) : null) ??
    (await prisma.topic.findFirst({ where: { brandId: site, titleKey: key } }));
  if (linked) {
    if (!linked.ebosId) await prisma.topic.update({ where: { id: linked.id }, data: { ebosId: t.id } }).catch(() => undefined);
    return linked.id;
  }
  const row = await prisma.topic.create({
    data: {
      brandId: site,
      title: t.title,
      angle: t.angle,
      source: t.source,
      sources: t.sources as unknown as Prisma.InputJsonValue,
      score: t.score,
      orientation: t.orientation,
      status: "kept",
      pinned: t.pinned,
      titleKey: key,
      ebosId: t.id,
      createdBy: "ebos:veille",
    },
  });
  return row.id;
}

/**
 * The Veille topics for one brand and format, each with its local topicId,
 * with the rule against copying and the bank's state. A topic used here is
 * left out. Never throws: when EBOS cannot be read, it says so.
 */
export async function veilleTopics(site: BlogSite, args: { format?: VeilleFormat; limit?: number; campaign?: string | null }, options: { env?: Env; fetchImpl?: typeof fetch; timeoutMs?: number } = {}): Promise<VeilleRead> {
  const got = await fetchTopicBank(site, { format: args.format, limit: args.limit }, options);
  if (!got.ok) return got;
  const status = bankStatus(got.bank);
  const campaign = campaignKey(args.campaign);
  const candidates = offered(got.bank, args.format, new Set());
  const linked: Array<{ t: VeilleTopic; topicId: number }> = [];
  for (const t of candidates) {
    const topicId = await localCopy(site, t).catch(() => null);
    if (topicId !== null) linked.push({ t, topicId });
  }
  // Usage per format and campaign (19/12): left out only where it already served.
  const used = await usagesOf(linked.map((l) => l.topicId));
  const topics: OfferedTopic[] = [];
  for (const { t, topicId } of linked) {
    const open = (args.format ? [args.format] : t.formats).filter((f) => !servedFor(used.get(topicId), f, campaign));
    if (!open.length) continue;
    topics.push({ topicId, ebosId: t.id, title: t.title, angle: t.angle, formats: open, sources: t.sources, score: t.score, orientation: t.orientation });
  }
  const seen = `EBOS a envoyé ${got.bank.topics.length} sujet(s) gardé(s), dont ${candidates.length} avec ce format.`;
  const empty = status.state !== "missing" && !topics.length ? ` ${seen} Aucun n’attend encore pour ce format${campaign ? " et cette campagne" : ""} : rien à produire.` : "";
  return { ok: true, state: status.state, message: `${status.message}${empty}`, rule: REUSE_RULE, topics, truncated: got.bank.truncated };
}
