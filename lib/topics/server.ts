import Anthropic from "@anthropic-ai/sdk";
import { Prisma } from "@prisma/client";

import { aiBudgetGate, recordAiUsage } from "@/lib/ai-usage-server";
import { analystWeekKey } from "@/lib/analyst/rules";
import { siteInfo } from "@/lib/blog-site-server";
import { activeCharter, listBrands } from "@/lib/brands/server";
import { prisma } from "@/lib/db";
import { reportIntegrationError } from "@/lib/integration-alerts-server";
import { MARKETING_MODEL } from "@/lib/marketing/ai";
import { fetchPublic, isPublicAssetUrl } from "@/lib/production/safe-fetch";
import { searchData } from "@/lib/search-console";
import type { WatchItem } from "@/lib/watch";

import {
  ARCHIVE_AFTER_DAYS,
  type Candidate,
  type FeedItem,
  IDEAS_JSON_SCHEMA,
  IDEAS_SYSTEM,
  ITEMS_PER_SOURCE,
  type Orientation,
  type TopicSource,
  type TopicStatus,
  checkIdeas,
  ideasPrompt,
  newsFeedUrl,
  parseFeed,
  titleKey,
  topicSettingsFor,
  trendsFeedUrl,
} from "./topics";

// FROZEN (direction 18/12): this engine moves to EBOS (docs/MIGRATION-RSS-EBOS.md). Keep it working, add nothing,
// and keep tests/topics-parity.test.ts green until the validated switch-over.
/**
 * The topic bank of each brand (mission 2, piste 1): a weekly collection
 * (Monday) reads the brand's search data, Google Trends, its RSS feeds and
 * the news, and Claude (strategic analysis, Ben's rule) turns what was read
 * into scored topic ideas, each with the addresses it stands on. Every
 * idea is kept; agents draw from the best ones; Ben may pin or drop.
 */

type Result<T> = ({ ok: true } & T) | { ok: false; error: string };

export type TopicView = {
  id: number;
  brandId: string;
  title: string;
  angle: string;
  source: TopicSource;
  sources: FeedItem[];
  score: number;
  orientation: Orientation;
  status: TopicStatus;
  pinned: boolean;
  uses: Array<{ kind: string; id: number }>;
  createdAt: string;
};

type Row = Awaited<ReturnType<typeof prisma.topic.findFirstOrThrow>>;
const toView = (r: Row): TopicView => ({
  id: r.id,
  brandId: r.brandId,
  title: r.title,
  angle: r.angle,
  source: r.source as TopicSource,
  sources: Array.isArray(r.sources) ? (r.sources as FeedItem[]) : [],
  score: r.score,
  orientation: r.orientation as Orientation,
  status: r.status as TopicStatus,
  pinned: r.pinned,
  uses: Array.isArray(r.uses) ? (r.uses as Array<{ kind: string; id: number }>) : [],
  createdAt: r.createdAt.toISOString(),
});

/** The bank of a brand (or all), pinned first, then the best. Archived and dropped topics only when asked. */
export async function listTopics(filter: { brandId?: string; status?: TopicStatus; take?: number } = {}): Promise<TopicView[]> {
  const rows = await prisma.topic.findMany({
    where: { ...(filter.brandId ? { brandId: filter.brandId } : {}), ...(filter.status ? { status: filter.status } : { status: { in: ["new", "kept"] } }) },
    orderBy: [{ pinned: "desc" }, { score: "desc" }, { createdAt: "desc" }],
    take: filter.take ?? 50,
  });
  return rows.map(toView);
}

export async function getTopic(id: number): Promise<TopicView | null> {
  const r = await prisma.topic.findUnique({ where: { id } });
  return r ? toView(r) : null;
}

/** Keeps one idea; the same idea (normalised title) is kept once per brand. */
export async function addTopic(input: { brandId: string; title: string; angle: string; source: TopicSource; sources?: FeedItem[]; score?: number; orientation?: Orientation; by: string }): Promise<Result<{ topic: TopicView; duplicate: boolean }>> {
  const title = input.title.trim().slice(0, 200);
  if (title.length < 8 || input.angle.trim().length < 10) return { ok: false, error: "Un titre (8 caractères au moins) et un angle sont nécessaires." };
  const key = titleKey(title);
  const existing = await prisma.topic.findUnique({ where: { brandId_titleKey: { brandId: input.brandId, titleKey: key } } });
  if (existing) return { ok: true, topic: toView(existing), duplicate: true };
  try {
    const row = await prisma.topic.create({
      data: { brandId: input.brandId, title, angle: input.angle.trim().slice(0, 1200), source: input.source, sources: (input.sources ?? []).slice(0, 5) as unknown as Prisma.InputJsonValue, score: Math.max(0, Math.min(100, Math.round(input.score ?? 50))), orientation: input.orientation ?? "light", titleKey: key, createdBy: input.by.slice(0, 80) },
    });
    return { ok: true, topic: toView(row), duplicate: false };
  } catch (e) {
    // The same idea saved at the same time by another call.
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      const again = await prisma.topic.findUnique({ where: { brandId_titleKey: { brandId: input.brandId, titleKey: key } } });
      if (again) return { ok: true, topic: toView(again), duplicate: true };
    }
    throw e;
  }
}

/** Ben (or an agent) keeps, drops, pins or re-orients a topic. */
export async function updateTopic(id: number, patch: { status?: TopicStatus; pinned?: boolean; orientation?: Orientation }): Promise<Result<{ topic: TopicView }>> {
  const r = await prisma.topic.findUnique({ where: { id } });
  if (!r) return { ok: false, error: `Aucun sujet n°${id}.` };
  const row = await prisma.topic.update({ where: { id }, data: { ...(patch.status ? { status: patch.status } : {}), ...(patch.pinned !== undefined ? { pinned: patch.pinned } : {}), ...(patch.orientation ? { orientation: patch.orientation } : {}) } });
  return { ok: true, topic: toView(row) };
}

/** What was made of a topic (a post, a video, an article): it is then « used », and stays in the bank. */
export async function markTopicUsed(id: number, use: { kind: "post" | "video" | "article"; id: number }, now = new Date()): Promise<Result<{ topic: TopicView }>> {
  const r = await prisma.topic.findUnique({ where: { id } });
  if (!r) return { ok: false, error: `Aucun sujet n°${id}.` };
  const uses = [...(Array.isArray(r.uses) ? (r.uses as Array<{ kind: string; id: number }>) : []).filter((u) => !(u.kind === use.kind && u.id === use.id)), use].slice(-20);
  const row = await prisma.topic.update({ where: { id }, data: { uses: uses as unknown as Prisma.InputJsonValue, status: "used", usedAt: now } });
  return { ok: true, topic: toView(row) };
}

/* Feeds. */

export type FeedView = { id: number; brandId: string; url: string; label: string; active: boolean; lastFetchedAt: string | null; lastError: string | null };
const feedView = (f: Awaited<ReturnType<typeof prisma.topicFeed.findFirstOrThrow>>): FeedView => ({ id: f.id, brandId: f.brandId, url: f.url, label: f.label, active: f.active, lastFetchedAt: f.lastFetchedAt?.toISOString() ?? null, lastError: f.lastError });

export async function listFeeds(brandId?: string): Promise<FeedView[]> {
  return (await prisma.topicFeed.findMany({ where: brandId ? { brandId } : {}, orderBy: [{ brandId: "asc" }, { label: "asc" }] })).map(feedView);
}

/** A public https feed address (no private address, no query secret): checked before it is kept. */
export async function addFeed(input: { brandId: string; url: string; label: string }): Promise<Result<{ feed: FeedView }>> {
  const url = input.url.trim();
  if (!/^https:\/\/[^\s]+$/.test(url) || url.length > 500 || !isPublicAssetUrl(url.split("?")[0]!)) return { ok: false, error: "Adresse de flux https publique attendue." };
  const got = await fetchPublic(url, { maxBytes: 1_000_000, timeoutMs: 8000, deadlineMs: 12_000 });
  if (!got.ok) return { ok: false, error: `Flux injoignable : ${got.error}` };
  const items = parseFeed(new TextDecoder().decode(got.bytes));
  if (!items.length) return { ok: false, error: "Aucun article lisible dans ce flux (RSS ou Atom attendu)." };
  const feed = await prisma.topicFeed.upsert({ where: { brandId_url: { brandId: input.brandId, url } }, create: { brandId: input.brandId, url, label: input.label.trim().slice(0, 120) || new URL(url).hostname, lastFetchedAt: new Date() }, update: { active: true, label: input.label.trim().slice(0, 120) || undefined } });
  return { ok: true, feed: feedView(feed) };
}

export async function setFeedActive(id: number, active: boolean): Promise<void> {
  await prisma.topicFeed.update({ where: { id }, data: { active } });
}

export async function removeFeed(id: number): Promise<void> {
  await prisma.topicFeed.delete({ where: { id } }).catch(() => undefined);
}

/* The collection. */

async function readFeed(url: string): Promise<{ ok: true; items: FeedItem[] } | { ok: false; error: string }> {
  const got = await fetchPublic(url, { maxBytes: 1_000_000, timeoutMs: 8000, deadlineMs: 12_000 });
  if (!got.ok) return got;
  return { ok: true, items: parseFeed(new TextDecoder().decode(got.bytes)) };
}

/** Everything a brand's collection reads this week, each source capped. Sources that fail are skipped and said. */
export async function gatherCandidates(brandId: string, settings: { keywords: string[]; geos: string[]; language: string }, now = new Date()): Promise<{ candidates: Candidate[]; skipped: string[] }> {
  const candidates: Candidate[] = [];
  const skipped: string[] = [];
  const push = (source: TopicSource, items: FeedItem[]) => candidates.push(...items.slice(0, ITEMS_PER_SOURCE).map((i) => ({ source, title: i.title, url: i.url, published: i.published })));

  const feeds = await prisma.topicFeed.findMany({ where: { brandId, active: true }, take: 12 });
  for (const f of feeds) {
    const r = await readFeed(f.url);
    await prisma.topicFeed.update({ where: { id: f.id }, data: r.ok ? { lastFetchedAt: now, lastError: null } : { lastError: r.error.slice(0, 300) } }).catch(() => undefined);
    if (r.ok) push("rss", r.items.slice(0, 6));
    else skipped.push(`flux ${f.label} : ${r.error}`);
  }
  for (const geo of settings.geos.slice(0, 3)) {
    const r = await readFeed(trendsFeedUrl(geo));
    if (r.ok) push("trends", r.items.slice(0, 8));
    else skipped.push(`tendances ${geo} : ${r.error}`);
  }
  for (const keyword of settings.keywords.slice(0, 4)) {
    const r = await readFeed(newsFeedUrl(keyword, settings.language, settings.geos[0] ?? "FR"));
    if (r.ok) push("news", r.items.slice(0, 5));
    else skipped.push(`actualité « ${keyword} » : ${r.error}`);
  }
  if (brandId === "cissp" || brandId === "ia") {
    const host = new URL((await siteInfo(brandId === "ia" ? "ia" : "cissp")).origin).hostname;
    const search = await searchData(host, { days: 28, rows: 15, now }).catch(() => null);
    if (search?.available) for (const q of search.queries) candidates.push({ source: "seo", title: q.key, url: null, published: null, signal: `${q.impressions} impressions, position ${q.position}` });
    else skipped.push(`Search Console : ${search && !search.available ? search.reason : "indisponible"}`);
    const watch = await prisma.actionLog.findFirst({ where: { type: "market_watch" }, orderBy: { createdAt: "desc" }, select: { payload: true, createdAt: true } }).catch(() => null);
    const items = ((watch?.payload as { items?: WatchItem[] } | null)?.items ?? []).slice(0, 8);
    candidates.push(...items.map((i) => ({ source: "watch" as const, title: i.title, url: i.url, published: watch!.createdAt.toISOString().slice(0, 10), signal: i.why })));
  }
  // The same address read twice (a feed and the news) counts once.
  const seen = new Set<string>();
  return { candidates: candidates.filter((c) => (c.url ? (seen.has(c.url) ? false : (seen.add(c.url), true)) : true)), skipped };
}

/**
 * One brand's collection: what was read, turned into scored ideas by
 * Claude, each kept once. Costs one model call (a few cents); refused when
 * the month's AI budget is spent.
 */
export async function collectTopics(brandId: string, by: string, now = new Date()): Promise<Result<{ added: number; read: number; skipped: string[] }>> {
  const charter = await activeCharter(brandId);
  if (!charter) return { ok: false, error: `Pas de charte pour « ${brandId} » : importez-la dans Admin › Marques.` };
  const gate = await aiBudgetGate("topics", now);
  if (!gate.ok) return gate;
  const settings = topicSettingsFor(brandId, charter.profile, charter.kit.voice.languages[0] ?? "fr");
  const { candidates, skipped } = await gatherCandidates(brandId, settings, now);
  if (!candidates.length) return { ok: false, error: `Rien à lire cette semaine. ${skipped.join(" ; ")}`.trim() };
  const existing = (await prisma.topic.findMany({ where: { brandId }, orderBy: { createdAt: "desc" }, take: 60, select: { title: true } })).map((t) => t.title);
  const prompt = ideasPrompt({
    brand: { signature: charter.kit.signature, tone: charter.kit.voice.tone, audience: charter.kit.voice.register, forbidden: [...charter.kit.forbidden.claims, ...charter.kit.forbidden.expressions].slice(0, 20) },
    candidates,
    existing,
    now,
  });
  let ideas;
  try {
    const client = new Anthropic();
    const response = await client.beta.messages.create({
      model: MARKETING_MODEL,
      max_tokens: 6000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: [{ type: "text", text: IDEAS_SYSTEM, cache_control: { type: "ephemeral" } }],
      output_config: { effort: "low", format: { type: "json_schema", schema: IDEAS_JSON_SCHEMA as unknown as Record<string, unknown> } },
      messages: [{ role: "user", content: prompt }],
    });
    await recordAiUsage("topics", response, now, { brand: brandId, mission: `topics-${brandId}` });
    if (response.stop_reason === "refusal" || response.stop_reason === "max_tokens") return { ok: false, error: "Réponse du modèle inexploitable : relancez la collecte." };
    const text = response.content.filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text").map((b) => b.text).join("");
    ideas = checkIdeas(JSON.parse(text), candidates, now);
  } catch (error) {
    await reportIntegrationError("anthropic", error);
    return { ok: false, error: "La collecte n'a pas abouti (modèle indisponible) : relancez-la plus tard." };
  }
  let added = 0;
  for (const idea of ideas) {
    const r = await addTopic({ brandId, title: idea.title, angle: idea.angle, source: idea.source, sources: idea.sources, score: idea.score, orientation: idea.orientation, by });
    if (r.ok && !r.duplicate) added++;
  }
  await prisma.actionLog.create({ data: { type: "topic_collection", payload: { brand: brandId, week: analystWeekKey(now), added, read: candidates.length, skipped: skipped.slice(0, 8), by: by.slice(0, 80) } } }).catch(() => undefined);
  return { ok: true, added, read: candidates.length, skipped };
}

/** Topics untouched for ARCHIVE_AFTER_DAYS leave the working list (pinned ones stay). Never deleted. */
export async function archiveStaleTopics(now = new Date()): Promise<number> {
  const before = new Date(now.getTime() - ARCHIVE_AFTER_DAYS * 86_400_000);
  const r = await prisma.topic.updateMany({ where: { status: { in: ["new", "kept"] }, pinned: false, updatedAt: { lt: before } }, data: { status: "archived" } });
  return r.count;
}

/** The weekly collection, on Mondays: every brand with a charter, once per week each. Never throws. */
export async function runTopicCollection(now = new Date()): Promise<Record<string, string>> {
  if (now.getUTCDay() !== 1) return { all: "not_today" };
  const week = analystWeekKey(now);
  const out: Record<string, string> = {};
  for (const b of (await listBrands()).filter((x) => x.active)) {
    const done = await prisma.actionLog.findFirst({ where: { type: "topic_collection", AND: [{ payload: { path: "$.brand", equals: b.brandId } }, { payload: { path: "$.week", equals: week } }] }, select: { id: true } }).catch(() => null);
    if (done) {
      out[b.brandId] = "already";
      continue;
    }
    const r = await collectTopics(b.brandId, "cron", now).catch((e: unknown) => ({ ok: false as const, error: e instanceof Error ? e.message : "échec" }));
    out[b.brandId] = r.ok ? `+${r.added}` : r.error.slice(0, 120);
  }
  out.archived = String(await archiveStaleTopics(now).catch(() => 0));
  return out;
}
