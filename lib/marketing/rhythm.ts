import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { examBootEnabled } from "@/lib/examboot/client";
import { generateVariants, suggestTopics, type TopicIdea } from "@/lib/marketing/ai";
import { cohortFacts, factsForModel, recentPosts, recentTestStats } from "@/lib/marketing/data";
import { type BalancePost, type Channel, type MarketingKind, type Pillar, editorialBalance, marketingKind, newPostCode, trackedLink, withLink } from "@/lib/marketing/plan";
import { DEFAULT_EDITORIAL, type EditorialLine, activePillars, editorialForModel, loadEditorial } from "@/lib/marketing/editorial";
import { loadMarketingSettings } from "@/lib/marketing/settings";

/**
 * Content rhythm (lot 7 of docs/PILOTAGE.md): each week, for a cohort in
 * campaign on LinkedIn, the Studio writes three variants on the pillar the
 * last 30 days used least. They land in the library as drafts "proposé
 * automatiquement"; nothing is published until Ben gives one a day.
 */

/** Posts per cohort per week below which drafts are proposed. */
export const RHYTHM_POSTS_PER_WEEK = 3;
/** Drafts are proposed at most once in this many days per cohort. */
export const RHYTHM_EVERY_DAYS = 6;

/**
 * The subject of the week: the pillar furthest behind its share in Ben's
 * editorial line (the offer pillar last on a tie), one of its example subjects.
 */
export function chooseSubject(kind: MarketingKind, recent: Array<BalancePost & { topic?: string | null }>, week: number, line: EditorialLine = DEFAULT_EDITORIAL[kind]): { pillar: Pillar; topic: string; destination: string; needsFreshTopic: boolean } {
  const { byPillar } = editorialBalance(recent, kind);
  const n = recent.length;
  const gap = (p: { key: string; share: number }) => (byPillar[p.key as Pillar] ?? 0) - (p.share / 100) * (n + 1);
  const ranked = activePillars(line).sort((a, b) => gap(a) - gap(b) || Number(a.key === "offre") - Number(b.key === "offre") || a.key.localeCompare(b.key));
  const chosen = ranked[0]!;
  const pillar = chosen.key;
  const examples = chosen.examples.length ? chosen.examples : [chosen.label];
  const used = new Set(recent.map((p) => p.topic?.trim().toLocaleLowerCase("fr")));
  const fresh = examples.filter((example) => !used.has(example.trim().toLocaleLowerCase("fr")));
  let destination = chosen.destination;
  if (destination === "test" && !examBootEnabled()) destination = "scanner";
  return { pillar: pillar as Pillar, topic: fresh.length ? fresh[week % fresh.length]! : chosen.label, destination, needsFreshTopic: !chosen.examples.length || !fresh.length };
}

/** Writes and keeps the week's drafts for a cohort. Returns how many were kept, or an error. */
export async function generateRhythmDrafts(cohortId: number, now = new Date()): Promise<{ ok: true; count: number; topic: string } | { ok: false; error: string }> {
  const [facts, settings] = await Promise.all([cohortFacts(cohortId, now), loadMarketingSettings()]);
  if (!facts) return { ok: false, error: "Cohorte introuvable." };
  const kind = marketingKind(facts.program);
  const [tests, recent] = await Promise.all([recentTestStats(settings.testThreshold, now), recentPosts(now, kind)]);
  const line = await loadEditorial(kind);
  const subject = chooseSubject(kind, recent, Math.floor(now.getTime() / (7 * 86_400_000)), line);
  const offerFacts = factsForModel(facts, kind === "ia" ? null : tests.stats);
  let sheet: TopicIdea | undefined;
  if (subject.needsFreshTopic) {
    const onePillar = { ...line, pillars: Object.fromEntries(Object.entries(line.pillars).map(([key, p]) => [key, { ...p, weight: key === subject.pillar ? 100 : 0 }])) };
    const ideas = await suggestTopics({ kind, program: facts.program, facts: offerFacts, insights: "", recent: recent.map((p) => p.topic ?? p.text.split("\n")[0]).join("\n"), news: "", editorial: editorialForModel(onePillar), pillarKeys: [subject.pillar] });
    if (!ideas.ok) return ideas;
    const used = new Set(recent.map((p) => p.topic?.trim().toLocaleLowerCase("fr")));
    const fresh = ideas.ideas.find((idea) => !used.has(idea.title.trim().toLocaleLowerCase("fr")));
    if (!fresh) return { ok: false, error: "Aucun nouveau sujet éditorial disponible." };
    subject.topic = fresh.title;
    sheet = fresh;
  }
  const result = await generateVariants({ kind, program: facts.program, editorial: editorialForModel(line), pillarLine: line.pillars[subject.pillar], facts: offerFacts, channel: "linkedin", pillar: subject.pillar, format: "standard", topic: subject.topic, sheet, destination: subject.destination as never, brief: "" });
  if (!result.ok) return result;
  for (const v of result.variants) {
    const code = newPostCode("linkedin");
    const link = trackedLink(env.NEXT_PUBLIC_APP_URL, "linkedin", facts.id, code, subject.destination as never);
    await prisma.marketingPost.create({
      data: { cohortId: facts.id, channel: "linkedin", angle: subject.pillar, pillar: subject.pillar, format: "standard", topic: subject.topic, destination: subject.destination, code, text: withLink(v.text, link), visualBrief: JSON.stringify(v.visual), autoDraft: true },
    });
  }
  return { ok: true, count: result.variants.length, topic: subject.topic };
}

/**
 * A post of the week's plan (Ben, 08/12, lot 4): written with ChatGPT (the
 * writer) on the subject the cycle chose, on the pillar the editorial line
 * needs most, and kept as a draft « proposé automatiquement » for Ben. One
 * variant: the plan already chose the subject; Ben keeps, edits or deletes.
 */
export async function draftPlannedPost(input: { cohortId: number; channel: Channel; topic: string; brief: string; now?: Date }): Promise<{ ok: true; postId: number } | { ok: false; error: string }> {
  const now = input.now ?? new Date();
  const [facts, settings] = await Promise.all([cohortFacts(input.cohortId, now), loadMarketingSettings()]);
  if (!facts) return { ok: false, error: "Cohorte introuvable." };
  const kind = marketingKind(facts.program);
  const [tests, recent] = await Promise.all([recentTestStats(settings.testThreshold, now), recentPosts(now, kind)]);
  const line = await loadEditorial(kind);
  const subject = chooseSubject(kind, recent, Math.floor(now.getTime() / (7 * 86_400_000)), line);
  const result = await generateVariants({ kind, program: facts.program, editorial: editorialForModel(line), pillarLine: line.pillars[subject.pillar], facts: factsForModel(facts, kind === "ia" ? null : tests.stats), channel: input.channel, pillar: subject.pillar, format: "standard", topic: input.topic, destination: subject.destination as never, brief: input.brief });
  if (!result.ok) return result;
  const v = result.variants[0];
  if (!v) return { ok: false, error: "Aucune variante écrite." };
  const code = newPostCode(input.channel);
  const link = trackedLink(env.NEXT_PUBLIC_APP_URL, input.channel, facts.id, code, subject.destination as never);
  const post = await prisma.marketingPost.create({
    data: { cohortId: facts.id, channel: input.channel, angle: subject.pillar, pillar: subject.pillar, format: "standard", topic: input.topic.slice(0, 240), destination: subject.destination, code, text: withLink(v.text, link), visualBrief: JSON.stringify(v.visual), autoDraft: true },
  });
  return { ok: true, postId: post.id };
}
