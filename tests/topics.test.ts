import { beforeEach, describe, expect, it, vi } from "vitest";

import { BUILTIN_TOPIC_SETTINGS, IDEAS_PER_RUN, checkIdeas, ideasPrompt, newsFeedUrl, normalizeTitle, parseFeed, titleKey, topicScore, topicSettingsFor, trendsFeedUrl } from "@/lib/topics/topics";

/**
 * The topic bank (mission 2, piste 1): the weekly collection reads feeds,
 * trends, news and search data; the model's ideas are kept only on the
 * addresses actually read; every idea is kept once per brand.
 */
const RSS = `<?xml version="1.0"?><rss><channel><title>Feed</title>
<item><title><![CDATA[Rançongiciel : un hôpital paralysé]]></title><link>https://news.example.test/a?x=1&amp;y=2</link><pubDate>Mon, 14 Dec 2026 08:00:00 GMT</pubDate></item>
<item><title>Sans lien sûr</title><link>http://insecure.example.test/b</link></item>
<item><title>L&#39;IA au bureau &amp; la loi</title><link>https://news.example.test/c</link></item>
</channel></rss>`;
const ATOM = `<feed xmlns="http://www.w3.org/2005/Atom"><entry><title type="html">Nouvelle norme &lt;b&gt;ISO&lt;/b&gt;</title><link href="https://blog.example.test/iso"/><updated>2026-12-10T00:00:00Z</updated></entry></feed>`;
const now = new Date("2026-12-16T10:00:00Z");

describe("reading a feed", () => {
  it("reads RSS items (CDATA, entities, https links only) and Atom entries", () => {
    expect(parseFeed(RSS)).toEqual([
      { title: "Rançongiciel : un hôpital paralysé", url: "https://news.example.test/a?x=1&y=2", published: "2026-12-14" },
      { title: "L'IA au bureau & la loi", url: "https://news.example.test/c", published: null },
    ]);
    expect(parseFeed(ATOM)).toEqual([{ title: "Nouvelle norme ISO", url: "https://blog.example.test/iso", published: "2026-12-10" }]);
    expect(parseFeed("not xml")).toEqual([]);
    expect(parseFeed(RSS, 1)).toHaveLength(1);
  });

  it("builds the trends and news addresses for the brand's countries and language", () => {
    expect(trendsFeedUrl("CI")).toBe("https://trends.google.com/trending/rss?geo=CI");
    expect(newsFeedUrl("cyberattaque Afrique", "fr", "SN")).toBe("https://news.google.com/rss/search?q=cyberattaque%20Afrique&hl=fr&gl=SN&ceid=SN:fr");
  });

  it("takes a brand's themes from its profile, else this platform's defaults, else its language", () => {
    expect(topicSettingsFor("cissp", null, "fr")).toEqual(BUILTIN_TOPIC_SETTINGS.cissp);
    expect(topicSettingsFor("ctffactory", { topics: { keywords: ["CTF"], geos: ["US"] } }, "en")).toEqual({ keywords: ["CTF"], geos: ["US"], language: "en" });
    expect(topicSettingsFor("newbrand", null, "en")).toEqual({ keywords: [], geos: ["US", "GB"], language: "en" });
  });
});

describe("an idea", () => {
  it("is the same whatever its case, accents or punctuation", () => {
    expect(normalizeTitle("  L'IA, à l'ÉCOLE !")).toBe("l ia a l ecole");
    expect(titleKey("L'IA à l'école")).toBe(titleKey("l ia, a l ECOLE"));
  });

  it("scores relevance, demand and freshness on 100", () => {
    expect(topicScore({ relevance: 5, demand: 5, ageDays: 2 })).toBe(100);
    expect(topicScore({ relevance: 0, demand: 0, ageDays: null })).toBe(10);
    expect(topicScore({ relevance: 9, demand: -3, ageDays: 60 })).toBe(51);
  });

  const candidates = [
    { source: "news" as const, title: "Rançongiciel : un hôpital paralysé", url: "https://news.example.test/a", published: "2026-12-14" },
    { source: "seo" as const, title: "cissp salaire", url: null, published: null, signal: "900 impressions" },
  ];
  const idea = (over: Record<string, unknown>) => ({ title: "Ce qu'un hôpital paralysé apprend aux RSSI", angle: "Un incident réel et récent montre la décision de continuité que le public devra prendre.", source: "news", urls: ["https://news.example.test/a"], relevance: 5, demand: 4, orientation: "light", ...over });

  it("is kept on the addresses actually read, never an invented one", () => {
    const ideas = checkIdeas({ ideas: [idea({}), idea({ title: "Un sujet sur une source inventée", urls: ["https://invented.example.test/x"] })] }, candidates, now);
    expect(ideas).toHaveLength(1);
    expect(ideas[0]).toMatchObject({ sources: [{ url: "https://news.example.test/a", published: "2026-12-14" }], score: 93, orientation: "light" });
  });

  it("from search data may stand without an address; duplicates and broken ones are dropped; at most a dozen", () => {
    const seo = idea({ title: "Le salaire d'un CISSP en Afrique de l'Ouest", source: "seo", urls: [], relevance: 4, demand: 5 });
    expect(checkIdeas({ ideas: [seo, { ...seo, title: "le salaire d’un CISSP en Afrique de l’Ouest !" }, { title: "x" }] }, candidates, now)).toHaveLength(1);
    const many = Array.from({ length: 20 }, (_, i) => idea({ title: `Un sujet numéro ${i} pour le public` }));
    expect(checkIdeas({ ideas: many }, candidates, now)).toHaveLength(IDEAS_PER_RUN);
    expect(checkIdeas("nope", candidates, now)).toEqual([]);
  });

  it("is asked of the model with the brand, what it never says, the candidates and the bank", () => {
    const p = ideasPrompt({ brand: { signature: "CTF Factory", tone: "Direct.", audience: "Équipes sécurité.", forbidden: ["garantie de réussite"] }, candidates, existing: ["Déjà là"], now });
    expect(p).toContain("Marque : CTF Factory.");
    expect(p).toContain("garantie de réussite");
    expect(p).toContain("1. [news] Rançongiciel : un hôpital paralysé — https://news.example.test/a — 2026-12-14");
    expect(p).toContain("2. [seo] cissp salaire (900 impressions)");
    expect(p).toContain("Déjà là");
  });
});

/* The bank and the collection, over an in-memory database and mocked sources. */
type T = Record<string, unknown> & { id: number; brandId: string; titleKey: string; status: string; uses: unknown };
const mem = vi.hoisted(() => ({ topics: [] as T[], logs: [] as unknown[] }));
const db = vi.hoisted(() => ({
  topic: {
    findUnique: vi.fn(async ({ where }: { where: { id?: number; brandId_titleKey?: { brandId: string; titleKey: string } } }) => (where.id ? mem.topics.find((t) => t.id === where.id) : mem.topics.find((t) => t.brandId === where.brandId_titleKey!.brandId && t.titleKey === where.brandId_titleKey!.titleKey)) ?? null),
    findMany: vi.fn(async () => mem.topics),
    create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
      const t = { id: mem.topics.length + 1, status: "new", pinned: false, uses: null, createdAt: now, updatedAt: now, ...data } as unknown as T;
      mem.topics.push(t);
      return t;
    }),
    update: vi.fn(async ({ where, data }: { where: { id: number }; data: Record<string, unknown> }) => Object.assign(mem.topics.find((t) => t.id === where.id)!, data)),
  },
  topicFeed: { findMany: vi.fn(async () => [{ id: 1, url: "https://feeds.example.test/rss", label: "Flux test" }]), update: vi.fn(async () => ({})) },
  actionLog: { create: vi.fn(async ({ data }: { data: unknown }) => { mem.logs.push(data); return data; }), findFirst: vi.fn(async () => null) },
}));
vi.mock("@/lib/db", () => ({ prisma: db }));
const fetched = vi.hoisted(() => ({ fetchPublic: vi.fn(), isPublicAssetUrl: () => true }));
vi.mock("@/lib/production/safe-fetch", () => fetched);
vi.mock("@/lib/search-console", () => ({ searchData: vi.fn(async () => ({ available: false, reason: "non connecté" })) }));
vi.mock("@/lib/blog-site-server", () => ({ siteInfo: vi.fn(async () => ({ origin: "https://cisspbootcamp.test" })) }));
vi.mock("@/lib/ai-usage-server", () => ({ aiBudgetGate: vi.fn(async () => ({ ok: true })), recordAiUsage: vi.fn() }));
vi.mock("@/lib/integration-alerts-server", () => ({ reportIntegrationError: vi.fn() }));
const brands = vi.hoisted(() => ({ activeCharter: vi.fn(), listBrands: vi.fn(async () => []) }));
vi.mock("@/lib/brands/server", () => brands);
const anthropic = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock("@anthropic-ai/sdk", () => ({ default: class { beta = { messages: { create: anthropic.create } }; } }));

import { addTopic, collectTopics, markTopicUsed } from "@/lib/topics/server";

beforeEach(() => {
  vi.clearAllMocks();
  mem.topics = [];
  mem.logs = [];
  brands.activeCharter.mockResolvedValue({ kit: { signature: "CTF Factory", voice: { tone: "Direct.", register: "tutoiement", languages: ["en"] }, forbidden: { claims: [], expressions: [], representations: [] } }, profile: { brand_id: "ctffactory", topics: { keywords: ["CTF training"], geos: ["US"] } } });
  fetched.fetchPublic.mockResolvedValue({ ok: true, bytes: new TextEncoder().encode(RSS), type: "application/rss+xml", sha256: "x" });
});

describe("the bank", () => {
  it("keeps an idea once per brand, and records what was made of it", async () => {
    const a = await addTopic({ brandId: "ctffactory", title: "Why teams fail their first CTF", angle: "Most teams never practise under time pressure.", source: "manual", by: "admin" });
    const b = await addTopic({ brandId: "ctffactory", title: "why teams fail their first CTF!", angle: "Same idea again, other words.", source: "manual", by: "mcp:x" });
    expect(a).toMatchObject({ ok: true, duplicate: false });
    expect(b).toMatchObject({ ok: true, duplicate: true });
    expect(mem.topics).toHaveLength(1);
    const used = await markTopicUsed(1, { kind: "video", id: 80 }, now);
    expect(used).toMatchObject({ ok: true, topic: { status: "used", uses: [{ kind: "video", id: 80 }] } });
  });

  it("refuses an idea without a title or an angle", async () => {
    expect(await addTopic({ brandId: "cissp", title: "court", angle: "", source: "manual", by: "admin" })).toMatchObject({ ok: false });
  });
});

describe("a collection", () => {
  it("reads the brand's feed, trends and news, asks Claude once, keeps the ideas on what was read", async () => {
    anthropic.create.mockResolvedValue({ stop_reason: "end_turn", model: "m", usage: {}, content: [{ type: "text", text: JSON.stringify({ ideas: [{ title: "What a paralysed hospital teaches security teams", angle: "A recent incident shows why drills under pressure matter for teams.", source: "news", urls: ["https://news.example.test/a?x=1&y=2"], relevance: 5, demand: 3, orientation: "none" }] }) }] });
    const r = await collectTopics("ctffactory", "cron", now);
    expect(r).toMatchObject({ ok: true, added: 1 });
    const urls = fetched.fetchPublic.mock.calls.map((c) => c[0]);
    expect(urls).toEqual(["https://feeds.example.test/rss", "https://trends.google.com/trending/rss?geo=US", "https://news.google.com/rss/search?q=CTF%20training&hl=en&gl=US&ceid=US:en"]);
    expect(anthropic.create).toHaveBeenCalledTimes(1);
    expect(mem.topics[0]).toMatchObject({ brandId: "ctffactory", source: "news", orientation: "none", createdBy: "cron" });
    expect(mem.logs[0]).toMatchObject({ type: "topic_collection", payload: { brand: "ctffactory", added: 1 } });
  });

  it("needs the brand's charter, and something read", async () => {
    brands.activeCharter.mockResolvedValueOnce(null);
    expect(await collectTopics("nobody", "admin", now)).toMatchObject({ ok: false, error: expect.stringContaining("Admin › Marques") });
    fetched.fetchPublic.mockResolvedValue({ ok: false, error: "injoignable" });
    expect(await collectTopics("ctffactory", "admin", now)).toMatchObject({ ok: false, error: expect.stringContaining("Rien à lire") });
    expect(anthropic.create).not.toHaveBeenCalled();
  });
});
