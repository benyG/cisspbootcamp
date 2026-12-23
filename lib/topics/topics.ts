import { createHash } from "node:crypto";

import { z } from "zod/v4";

// FROZEN (direction 18/12): this engine moves to EBOS (docs/MIGRATION-RSS-EBOS.md). Keep it working, add nothing,
// and keep tests/topics-parity.test.ts green until the validated switch-over.
/**
 * A brand's topic bank (mission 2, piste 1): every good idea the weekly
 * collection finds is kept, with its sources, whatever is made of it. Pure:
 * feed reading, the trend and news addresses, the model's answer checked
 * against what was actually read, the score. Tested.
 */
export const TOPIC_SOURCES = ["seo", "trends", "rss", "news", "watch", "copywriter", "manual"] as const;
export type TopicSource = (typeof TOPIC_SOURCES)[number];
export const TOPIC_SOURCE_LABEL: Record<TopicSource, string> = { seo: "Recherches Google", trends: "Tendances Google", rss: "Flux RSS", news: "Actualité", watch: "Veille du marché", copywriter: "Copywriter", manual: "Ajout manuel" };

export const TOPIC_STATUSES = ["new", "kept", "used", "dropped", "archived"] as const;
export type TopicStatus = (typeof TOPIC_STATUSES)[number];
export const TOPIC_STATUS_LABEL: Record<TopicStatus, string> = { new: "Nouveau", kept: "Retenu", used: "Utilisé", dropped: "Écarté", archived: "Archivé" };

/** How much the product is pushed in what is made of the topic (Ben, 16/12): none, a bridge at the end, or the product carries it. */
export const ORIENTATIONS = ["none", "light", "strong"] as const;
export type Orientation = (typeof ORIENTATIONS)[number];
export const ORIENTATION_LABEL: Record<Orientation, string> = { none: "Aucune", light: "Légère", strong: "Appuyée" };

/** A topic untouched this long leaves the working list (kept, never deleted). */
export const ARCHIVE_AFTER_DAYS = 90;
/** Ideas the collection keeps per brand and per week at most. */
export const IDEAS_PER_RUN = 12;
/** Headlines read per source, so one busy feed does not drown the others. */
export const ITEMS_PER_SOURCE = 15;

export type FeedItem = { title: string; url: string; published: string | null };

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
function decode(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n: string) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n: string) => ENTITIES[n.toLowerCase()] ?? m)
    // Markup escaped in a title (type="html") is markup too: removed once decoded.
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
const tag = (block: string, name: string) => block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i"))?.[1];

/** The items of an RSS 2.0 or Atom feed: title, https link, date. Anything else is skipped. Pure. */
export function parseFeed(xml: string, max = ITEMS_PER_SOURCE): FeedItem[] {
  const blocks = [...xml.matchAll(/<item[\s>][\s\S]*?<\/item>/gi), ...xml.matchAll(/<entry[\s>][\s\S]*?<\/entry>/gi)].map((m) => m[0]);
  const out: FeedItem[] = [];
  for (const b of blocks) {
    const title = decode(tag(b, "title") ?? "");
    const link = decode(tag(b, "link") ?? "") || (b.match(/<link[^>]*href="([^"]+)"/i)?.[1] ?? "");
    const date = decode(tag(b, "pubDate") ?? tag(b, "published") ?? tag(b, "updated") ?? "");
    const url = link.replace(/&amp;/g, "&").trim();
    if (!title || !/^https:\/\//.test(url)) continue;
    const t = Date.parse(date);
    out.push({ title: title.slice(0, 200), url: url.slice(0, 500), published: Number.isNaN(t) ? null : new Date(t).toISOString().slice(0, 10) });
    if (out.length >= max) break;
  }
  return out;
}

/** Google Trends' daily trending searches of a country, as RSS. */
export const trendsFeedUrl = (geo: string) => `https://trends.google.com/trending/rss?geo=${encodeURIComponent(geo)}`;

/** Google News' search results as RSS, in the brand's language. */
export function newsFeedUrl(query: string, language: string, geo: string): string {
  const hl = language === "fr" ? "fr" : "en";
  return `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=${hl}&gl=${geo}&ceid=${geo}:${hl}`;
}

/** What a brand's collection looks for: its themes and the countries it speaks to. */
export type TopicSettings = { keywords: string[]; geos: string[]; language: string };

/** This platform's two brands, until their charter's profile says otherwise. */
export const BUILTIN_TOPIC_SETTINGS: Record<string, TopicSettings> = {
  cissp: { keywords: ["cybersécurité", "CISSP", "RSSI", "gouvernance sécurité", "cyberattaque Afrique"], geos: ["FR", "CI", "SN", "CM"], language: "fr" },
  ia: { keywords: ["intelligence artificielle entreprise", "agents IA", "automatisation PME", "IA Afrique"], geos: ["FR", "CI", "SN", "CM"], language: "fr" },
};

/** A brand's settings: its profile's, else this platform's defaults, else its charter's language with neutral countries. Pure. */
export function topicSettingsFor(brandId: string, profile: { topics?: { keywords?: string[]; geos?: string[] } } | null | undefined, language: string): TopicSettings {
  const base = BUILTIN_TOPIC_SETTINGS[brandId] ?? { keywords: [], geos: language === "fr" ? ["FR"] : ["US", "GB"], language };
  return { keywords: profile?.topics?.keywords?.length ? profile.topics.keywords : base.keywords, geos: profile?.topics?.geos?.length ? profile.topics.geos : base.geos, language };
}

/** The same idea, whatever its case, accents or punctuation. Pure. */
export function normalizeTitle(title: string): string {
  return title.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}
export const titleKey = (title: string) => createHash("sha256").update(normalizeTitle(title)).digest("hex");

/** Relevance and demand 0 to 5, freshness in days: one score 0 to 100. Pure. */
export function topicScore(input: { relevance: number; demand: number; ageDays: number | null }): number {
  const clamp = (n: number) => Math.max(0, Math.min(5, Math.round(n)));
  const fresh = input.ageDays === null ? 0.5 : input.ageDays <= 7 ? 1 : input.ageDays <= 30 ? 0.6 : 0.3;
  return Math.round(clamp(input.relevance) * 9 + clamp(input.demand) * 7 + fresh * 20);
}

/** One candidate the model reads: where it comes from, its headline or query, its address. */
export type Candidate = { source: TopicSource; title: string; url: string | null; published: string | null; signal?: string };

const ideaSchema = z.object({
  title: z.string().trim().min(8).max(200),
  angle: z.string().trim().min(20).max(1200),
  source: z.enum(TOPIC_SOURCES),
  urls: z.array(z.string()).max(5),
  relevance: z.number(),
  demand: z.number(),
  orientation: z.enum(ORIENTATIONS),
});
export type TopicIdea = { title: string; angle: string; source: TopicSource; sources: FeedItem[]; score: number; orientation: Orientation };

export const IDEAS_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["ideas"],
  properties: {
    ideas: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["title", "angle", "source", "urls", "relevance", "demand", "orientation"],
        properties: {
          title: { type: "string" },
          angle: { type: "string" },
          source: { type: "string", enum: [...TOPIC_SOURCES] },
          urls: { type: "array", items: { type: "string" } },
          relevance: { type: "integer" },
          demand: { type: "integer" },
          orientation: { type: "string", enum: [...ORIENTATIONS] },
        },
      },
    },
  },
} as const;

/**
 * The model's ideas, kept only when they hold: every address must be one
 * the collection read (never an invented link), at most IDEAS_PER_RUN, the
 * score computed here from its marks and the freshness of its sources. Pure.
 */
export function checkIdeas(raw: unknown, candidates: Candidate[], now: Date): TopicIdea[] {
  const list = (raw as { ideas?: unknown[] } | null)?.ideas;
  if (!Array.isArray(list)) return [];
  const read = new Map(candidates.filter((c) => c.url).map((c) => [c.url!, c]));
  const seen = new Set<string>();
  const out: TopicIdea[] = [];
  for (const item of list) {
    const idea = ideaSchema.safeParse(item);
    if (!idea.success) continue;
    const key = normalizeTitle(idea.data.title);
    if (!key || seen.has(key)) continue;
    const sources = idea.data.urls.filter((u) => read.has(u)).map((u) => ({ title: read.get(u)!.title, url: u, published: read.get(u)!.published }));
    // A trend, a news item or a feed item stands on what was read; a search query or the watch may have no address.
    if (!sources.length && ["trends", "rss", "news"].includes(idea.data.source)) continue;
    const dates = sources.map((s) => (s.published ? Date.parse(s.published) : NaN)).filter((t) => !Number.isNaN(t));
    const ageDays = dates.length ? Math.floor((now.getTime() - Math.max(...dates)) / 86_400_000) : null;
    seen.add(key);
    out.push({ title: idea.data.title, angle: idea.data.angle, source: idea.data.source, sources, score: topicScore({ relevance: idea.data.relevance, demand: idea.data.demand, ageDays }), orientation: idea.data.orientation });
    if (out.length >= IDEAS_PER_RUN) break;
  }
  return out;
}

/** What the model is told: the brand, what it may not say, and the candidates read this week. Pure. */
export function ideasPrompt(input: { brand: { signature: string; tone: string; audience: string; forbidden: string[] }; candidates: Candidate[]; existing: string[]; now: Date }): string {
  const lines = input.candidates.map((c, i) => `${i + 1}. [${c.source}] ${c.title}${c.signal ? ` (${c.signal})` : ""}${c.url ? ` — ${c.url}` : ""}${c.published ? ` — ${c.published}` : ""}`);
  return [
    `Nous sommes le ${input.now.toISOString().slice(0, 10)}. Marque : ${input.brand.signature}.`,
    `Son public et son ton : ${input.brand.audience} ${input.brand.tone}`.trim(),
    input.brand.forbidden.length ? `Elle ne dit jamais : ${input.brand.forbidden.join(" ; ")}.` : "",
    "",
    "CE QUE LA COLLECTE A LU CETTE SEMAINE (seules adresses permises) :",
    ...lines,
    "",
    input.existing.length ? `Déjà dans la banque (ne pas reproposer) : ${input.existing.slice(0, 60).join(" ; ")}.` : "",
  ]
    .filter((l) => l !== "")
    .join("\n");
}

export const IDEAS_SYSTEM = [
  "Tu es le stratège éditorial d'une marque. À partir de ce que la collecte a lu cette semaine (recherches, tendances, flux, actualité), tu proposes des sujets de vidéos et de posts pour les réseaux sociaux (YouTube, TikTok, Instagram) qui intéresseront vraiment son public.",
  "Pars d’un intérêt éditorial réel pour le public. Varie les connaissances, usages, métiers, innovations, débats et perspectives lorsque les sources le permettent. Évite les sujets qui ne diffèrent que par le décor. Une scène, une décision et un rapprochement avec le produit sont facultatifs ; l’orientation produit doit refléter le lien réellement pertinent avec la marque.",
  `Au plus ${IDEAS_PER_RUN} sujets, les meilleurs d'abord. Pour chacun : un titre de sujet clair (pas un titre racoleur), l'angle (pourquoi ce public s'y intéresse maintenant, et le pont vers la marque quand il existe), la source principale, les adresses lues qui le fondent (urls, copiées telles quelles de la liste, jamais inventées), la pertinence pour le public (relevance 0 à 5), la demande visible (demand 0 à 5 : tendance, volume de recherche, reprise dans l'actualité), et l'orientation produit : none (sujet d'actualité ou de fond sans parler du produit), light (le sujet d'abord, une phrase-pont vers la marque à la fin), strong (le produit porte la démonstration).`,
  "Pas de sujet hors du domaine de la marque, pas de fait que les sources ne disent pas, pas de chiffre inventé, rien de ce que la marque ne dit jamais. Une tendance sans lien crédible avec le public est écartée.",
].join("\n");
