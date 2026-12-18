import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { checkIdeas, newsFeedUrl, normalizeTitle, parseFeed, titleKey, topicScore, topicSettingsFor, trendsFeedUrl } from "@/lib/topics/topics";

/**
 * Functional parity cases of the local topic (RSS) engine, for its transfer
 * to EBOS (direction 18/12, V1.1, docs/MIGRATION-RSS-EBOS.md). Every case is
 * an input and the output this engine gives today; EBOS replays the same
 * file against its own engine. The file is the reference: this test fails if
 * the local engine drifts from it. Regenerate only on purpose:
 * WRITE_TOPICS_PARITY=1 npx vitest run tests/topics-parity.test.ts
 */
const FILE = path.join(process.cwd(), "tests/fixtures/topics-parity/cases.v1.json");
const NOW = new Date("2026-12-18T12:00:00Z");

const rss = `<?xml version="1.0"?><rss version="2.0"><channel><title>Flux</title>
<item><title><![CDATA[ISC² change l'examen CISSP &amp; ses règles]]></title><link>https://exemple.test/a?x=1&amp;y=2</link><pubDate>Mon, 15 Dec 2026 08:00:00 GMT</pubDate></item>
<item><title>Lien non sécurisé</title><link>http://exemple.test/b</link></item>
<item><title></title><link>https://exemple.test/c</link></item>
<item><title>Sans date</title><link>https://exemple.test/d</link></item>
</channel></rss>`;
const atom = `<feed xmlns="http://www.w3.org/2005/Atom"><entry><title type="html">&lt;b&gt;Agents IA&lt;/b&gt; en PME</title><link href="https://exemple.test/e"/><updated>2026-11-01T10:00:00Z</updated></entry></feed>`;

const candidates = [
  { source: "rss" as const, title: "ISC² change l'examen", url: "https://exemple.test/a", published: "2026-12-15" },
  { source: "news" as const, title: "Cyberattaque à Abidjan", url: "https://exemple.test/n", published: "2026-11-01" },
  { source: "seo" as const, title: "prix examen cissp", url: null, published: null, signal: "120 impressions, position 18" },
];
const modelAnswer = {
  ideas: [
    { title: "Ce qui change à l'examen CISSP", angle: "Les candidats doivent savoir ce qui change avant de réserver leur date d'examen.", source: "rss", urls: ["https://exemple.test/a"], relevance: 5, demand: 4, orientation: "light" },
    { title: "Lien inventé par le modèle", angle: "Une idée appuyée sur une adresse que la collecte n'a pas lue.", source: "news", urls: ["https://invente.test/x"], relevance: 5, demand: 5, orientation: "none" },
    { title: "Ce qui change à l'examen CISSP !", angle: "Doublon du premier sujet, avec une ponctuation différente seulement.", source: "rss", urls: ["https://exemple.test/a"], relevance: 3, demand: 3, orientation: "none" },
    { title: "Combien coûte vraiment le CISSP", angle: "Une recherche fréquente sans adresse : la donnée de recherche suffit.", source: "seo", urls: [], relevance: 4, demand: 3, orientation: "strong" },
    { title: "Trop court", angle: "x", source: "manual", urls: [], relevance: 1, demand: 1, orientation: "none" },
  ],
};

function compute() {
  return {
    contract: "formations.topics-parity.v1",
    note: "Cas de parité du moteur de sujets local (RSS, tendances, actualité, données de recherche), générés par tests/topics-parity.test.ts. Entrées synthétiques, aucune donnée réelle.",
    now: NOW.toISOString(),
    parseFeed: [
      { name: "rss2", input: rss, output: parseFeed(rss) },
      { name: "atom-html-title", input: atom, output: parseFeed(atom) },
      { name: "max-items", input: rss, max: 1, output: parseFeed(rss, 1) },
    ],
    urls: {
      trends: { geo: "CI", output: trendsFeedUrl("CI") },
      newsFr: { query: "agents IA", language: "fr", geo: "SN", output: newsFeedUrl("agents IA", "fr", "SN") },
      newsOther: { query: "CISSP exam", language: "en", geo: "US", output: newsFeedUrl("CISSP exam", "en", "US") },
    },
    settings: {
      cisspDefault: topicSettingsFor("cissp", null, "fr"),
      iaDefault: topicSettingsFor("ia", null, "fr"),
      cisspProfile: topicSettingsFor("cissp", { topics: { keywords: ["CC ISC2"], geos: ["CM"] } }, "fr"),
      externalEn: topicSettingsFor("examboot", null, "en"),
    },
    dedupe: ["Ce qui change à l'examen CISSP", "CE QUI CHANGE à l’EXAMEN cissp !", "Éligibilité au CISSP"].map((t) => ({ title: t, normalized: normalizeTitle(t), key: titleKey(t) })),
    score: [
      { relevance: 5, demand: 5, ageDays: 0 },
      { relevance: 5, demand: 4, ageDays: 3 },
      { relevance: 3, demand: 2, ageDays: 20 },
      { relevance: 2, demand: 1, ageDays: 90 },
      { relevance: 4, demand: 3, ageDays: null },
      { relevance: 9, demand: -2, ageDays: 1 },
    ].map((input) => ({ input, output: topicScore(input) })),
    checkIdeas: { candidates, modelAnswer, output: checkIdeas(modelAnswer, candidates, NOW) },
  };
}

describe("topic (RSS) engine parity cases for EBOS", () => {
  it("are the outputs of the local engine today", () => {
    const cases = compute();
    if (process.env.WRITE_TOPICS_PARITY === "1") writeFileSync(FILE, `${JSON.stringify(cases, null, 2)}\n`);
    expect(JSON.parse(readFileSync(FILE, "utf8"))).toEqual(JSON.parse(JSON.stringify(cases)));
  });

  it("hold the rules EBOS must keep: https only, links read only, one idea per title, score bounds", () => {
    const cases = compute();
    expect(cases.parseFeed[0]!.output.map((i) => i.url)).toEqual(["https://exemple.test/a?x=1&y=2", "https://exemple.test/d"]);
    expect(cases.checkIdeas.output.map((i) => i.title)).toEqual(["Ce qui change à l'examen CISSP", "Combien coûte vraiment le CISSP"]);
    expect(new Set(cases.dedupe.slice(0, 2).map((d) => d.key)).size).toBe(1);
    for (const s of cases.score) {
      expect(s.output).toBeGreaterThanOrEqual(0);
      expect(s.output).toBeLessThanOrEqual(100);
    }
  });
});
