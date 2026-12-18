import { beforeEach, describe, expect, it, vi } from "vitest";

// A fake EBOS (EBOS docs/seo/26): synthetic topics only, no real data.
const db = vi.hoisted(() => ({
  topic: { findUnique: vi.fn(), findFirst: vi.fn(), create: vi.fn(), update: vi.fn() },
}));
vi.mock("@/lib/db", () => ({ prisma: db }));

import { veilleTopics } from "@/lib/veille/server";
import { REUSE_RULE, offered, readTopicBank, researchSource } from "@/lib/veille/topics";

const ENV = { EBOS_SEO_MCP_TOKEN_CISSP: "test-token-cissp" } as unknown as NodeJS.ProcessEnv;

const topic = (over: Record<string, unknown> = {}) => ({
  id: "tpc_cissp_0001",
  legacy_id: null,
  title: "Nouvelle version du référentiel",
  angle: "Ce que le changement implique pour un candidat.",
  source: "rss",
  sources: [{ title: "Blog exemple", url: "https://example.org/article", published: "2026-12-10" }],
  score: 70,
  orientation: "light",
  formats: ["article", "video"],
  status: "kept",
  pinned: false,
  uses: [],
  created_at: "2026-12-10T08:00:00Z",
  updated_at: "2026-12-10T08:00:00Z",
  used_at: null,
  ...over,
});

const bank = (over: Record<string, unknown> = {}) => ({
  contract: "topic-bank.v1",
  source: "ebos_seo",
  access: "read_only",
  brand_id: "cissp",
  generated_at: "2026-12-18T07:00:00Z",
  freshness: { status: "ok", collected_at: "2026-12-18T06:00:00Z", expires_at: "2026-12-19T06:00:00Z" },
  content_trust: "external_untrusted",
  reuse: { mode: "inspire_only", max_quotes_per_source: 1, max_quote_words: 25, credit: "name_and_link", figures: "check_primary_source" },
  truncated: false,
  topics: [topic()],
  ...over,
});

const rpc = (structuredContent: unknown) => ({ jsonrpc: "2.0", id: 1, result: { structuredContent, content: [{ type: "text", text: JSON.stringify(structuredContent) }] } });
const fake = (body: unknown, status = 200) => vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } })) as unknown as typeof fetch;

describe("Veille d'EBOS : lecture des sujets", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    db.topic.findUnique.mockResolvedValue(null);
    db.topic.findFirst.mockResolvedValue(null);
    db.topic.create.mockImplementation(async ({ data }) => ({ id: 41, ...data }));
  });

  it("bonne marque : propose le sujet avec son topicId local, la règle et l'appel au bon outil", async () => {
    const fetchImpl = fake(rpc(bank()));
    const r = await veilleTopics("cissp", { format: "article", limit: 10 }, { env: ENV, fetchImpl });
    expect(r).toMatchObject({ ok: true, state: "ok", rule: REUSE_RULE, topics: [{ topicId: 41, ebosId: "tpc_cissp_0001" }] });
    const sent = JSON.parse((fetchImpl as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls[0][1].body as string);
    expect(sent.params).toEqual({ name: "veille_topics", arguments: { brand_id: "cissp", format: "article", limit: 10 } });
    expect(db.topic.create).toHaveBeenCalledWith({ data: expect.objectContaining({ ebosId: "tpc_cissp_0001", brandId: "cissp", status: "kept" }) });
  });

  it("autre marque : la réponse est écartée", async () => {
    const r = await veilleTopics("cissp", { format: "article" }, { env: ENV, fetchImpl: fake(rpc(bank({ brand_id: "ia" }))) });
    expect(r).toMatchObject({ ok: false, message: expect.stringMatching(/autre marque/) });
    expect(db.topic.create).not.toHaveBeenCalled();
  });

  it("périmé : les sujets restent utilisables, et c'est dit", async () => {
    const stale = bank({ freshness: { status: "stale", collected_at: "2026-12-01T06:00:00Z", expires_at: "2026-12-02T06:00:00Z" } });
    const r = await veilleTopics("cissp", { format: "article" }, { env: ENV, fetchImpl: fake(rpc(stale)) });
    expect(r).toMatchObject({ ok: true, state: "stale", message: expect.stringMatching(/01\/12\/2026/) });
    expect(r.ok && r.topics).toHaveLength(1);
  });

  it("vide : banque absente, ou sujet sans format, rien à produire", async () => {
    const missing = bank({ freshness: { status: "missing", collected_at: null, expires_at: null }, topics: [] });
    const a = await veilleTopics("cissp", {}, { env: ENV, fetchImpl: fake(rpc(missing)) });
    expect(a).toMatchObject({ ok: true, state: "missing", topics: [], message: expect.stringMatching(/n’inventez pas/) });
    const b = await veilleTopics("cissp", { format: "article" }, { env: ENV, fetchImpl: fake(rpc(bank({ topics: [topic({ formats: [] })] }))) });
    expect(b).toMatchObject({ ok: true, topics: [], message: expect.stringMatching(/rien à produire/) });
  });

  it("outil inconnu (EBOS pas encore à jour) : dit simplement, rien inventé", async () => {
    const r = await veilleTopics("cissp", {}, { env: ENV, fetchImpl: fake({ jsonrpc: "2.0", id: 1, error: { code: -32602, message: "Unknown tool: veille_topics" } }) });
    expect(r).toMatchObject({ ok: false, state: "unavailable", message: expect.stringMatching(/pas encore les sujets/) });
  });

  it("jeton absent : pas d'appel, message simple", async () => {
    const fetchImpl = fake(rpc(bank()));
    const r = await veilleTopics("cissp", {}, { env: {} as NodeJS.ProcessEnv, fetchImpl });
    expect(r).toMatchObject({ ok: false, state: "not_configured" });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("service en panne : jamais d'exception", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new Error("boom Authorization: Bearer x");
    }) as unknown as typeof fetch;
    const r = await veilleTopics("cissp", {}, { env: ENV, fetchImpl });
    expect(r).toMatchObject({ ok: false, message: "Le service d’EBOS ne répond pas pour le moment." });
  });

  it("un sujet déjà utilisé ici n'est plus proposé ; un ancien sujet se retrouve par legacy_id", async () => {
    db.topic.findFirst.mockImplementation(async ({ where }) => (where.id === 7 ? { id: 7, ebosId: null, status: "used", uses: [{ kind: "article", id: 3 }] } : null));
    const r = await veilleTopics("cissp", {}, { env: ENV, fetchImpl: fake(rpc(bank({ topics: [topic({ legacy_id: 7 })] }))) });
    expect(r).toMatchObject({ ok: true, topics: [] });
    expect(db.topic.update).toHaveBeenCalledWith({ where: { id: 7 }, data: { ebosId: "tpc_cissp_0001" } });
    expect(db.topic.create).not.toHaveBeenCalled();
  });

  it("texte externe piégé (balise, adresse e-mail) : la réponse n'est pas reprise", () => {
    expect(readTopicBank(rpc(bank({ topics: [topic({ title: "<script>x</script>" })] })), "cissp")).toEqual({ ok: false, why: "unreadable" });
    expect(readTopicBank(rpc(bank({ topics: [topic({ angle: "écrire à a@b.example" })] })), "cissp")).toEqual({ ok: false, why: "unreadable" });
  });

  it("filtre par format", () => {
    const parsed = readTopicBank(rpc(bank({ topics: [topic(), topic({ id: "tpc_cissp_0002", formats: ["post"] })] })), "cissp");
    expect(parsed.ok && offered(parsed.bank, "post", new Set()).map((t) => t.id)).toEqual(["tpc_cissp_0002"]);
  });
});

describe("Veille d'EBOS : source d'une vidéo", () => {
  it("adresse simple : passée à la recherche", () => {
    expect(researchSource([{ title: "Blog exemple", url: "https://example.org/article" }])).toEqual({ link: "https://example.org/article", mention: null, note: null });
  });

  it("adresse avec paramètres : la recherche continue depuis le sujet, et c'est dit", () => {
    const r = researchSource([{ title: "Blog exemple", url: "https://example.org/article?utm_source=x" }]);
    expect(r.link).toBeNull();
    expect(r.mention).toMatch(/example\.org/);
    expect(r.note).toMatch(/paramètres/);
  });

  it("aucune source : rien", () => {
    expect(researchSource([])).toEqual({ link: null, mention: null, note: null });
  });
});
