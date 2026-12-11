import { MEDIA, type ResultRow } from "@/lib/marketing/attribution";

/**
 * Choosing the visual (Ben, 08/12, lot 5b): every post the system
 * publishes on its own goes out illustrated, never as text alone (Ben:
 * « il ne produit pas un post partiel, mais complet »). Among the visuals
 * the system can make and publish by itself, it picks the one that brings
 * more prospects; when the figures do not settle it yet, the week's posts
 * take turns (a test the report reads). No visual possible: the post waits
 * for Ben. Pure. Tested.
 */

/** Visuals the system can make and publish on its own, in order of preference when nothing settles it. */
export const AUTO_MEDIA = ["photo", "animation", "carousel"] as const;
export type AutoMedia = (typeof AUTO_MEDIA)[number];
export type MediaPick = { media: AutoMedia; why: string; test: boolean };
/** One word per visual, for Ben's notes and e-mails. */
export const MEDIA_WORD: Record<AutoMedia, string> = { photo: "photo", animation: "vidéo", carousel: "carrousel" };

/** Two rates closer than this (prospects per post) do not settle anything. */
export const MIN_GAP = 0.5;

const fmt = (n: number) => n.toLocaleString("fr-FR", { maximumFractionDigits: 1 });

/**
 * The visual for the `index`-th post the system schedules this week,
 * among those it can make now (`available`), from the 90-day results by
 * medium of its audience. Null when it can make none: the post then waits
 * for Ben, it never goes out as text alone.
 */
export function chooseMedia(rows: readonly ResultRow[], index: number, available: readonly AutoMedia[], wanted?: string): MediaPick | null {
  const options = AUTO_MEDIA.filter((m) => available.includes(m));
  if (!options.length) return null;
  // The strategist's editorial choice in the week's plan (lot 6) comes first, when it can be made.
  if (wanted && (options as readonly string[]).includes(wanted)) return { media: wanted as AutoMedia, why: `Choix éditorial du plan de la semaine : ${MEDIA[wanted as AutoMedia].toLowerCase()}.`, test: false };
  if (options.length === 1) return { media: options[0]!, why: `${MEDIA[options[0]!]} : le seul visuel que le système peut produire et publier seul ici.`, test: false };
  const solid = options.map((m) => rows.find((r) => r.key === m)).filter((r): r is ResultRow => Boolean(r?.solid)).sort((a, b) => b.perPost - a.perPost);
  if (solid.length === options.length && solid[0]!.perPost - solid[1]!.perPost >= MIN_GAP) {
    const [best, next] = [solid[0]!, solid[1]!];
    return { media: best.key as AutoMedia, why: `${MEDIA[best.key as AutoMedia]} : ${fmt(best.perPost)} prospect(s) par post sur ${best.posts} posts, contre ${fmt(next.perPost)} pour ${MEDIA[next.key as AutoMedia].toLowerCase()} sur ${next.posts}.`, test: false };
  }
  const media = options[index % options.length]!;
  const seen = options.map((m) => `${MEDIA[m].toLowerCase()} : ${rows.find((r) => r.key === m)?.posts ?? 0} post(s)`).join(", ");
  return { media, why: `Test de la semaine entre ${options.map((m) => MEDIA[m].toLowerCase()).join(" et ")} : les chiffres ne tranchent pas encore (${seen}).`, test: true };
}

/** A media test's outcome, for the end-of-week report: posts, visitors and prospects per arm. */
export type TestArm = { media: AutoMedia; posts: number; published: number; visitors: number; leads: number };

export function testArms(posts: ReadonlyArray<{ media: AutoMedia; published: boolean; visitors: number; leads: number }>): TestArm[] {
  return AUTO_MEDIA.map((media) => {
    const mine = posts.filter((p) => p.media === media);
    return { media, posts: mine.length, published: mine.filter((p) => p.published).length, visitors: mine.reduce((s, p) => s + p.visitors, 0), leads: mine.reduce((s, p) => s + p.leads, 0) };
  }).filter((a) => a.posts > 0);
}

/**
 * The effect of an applied adjustment on an objective: the gap to the
 * expected curve on the day it was applied, against the gap at the end.
 * Positive means the objective caught up after it.
 */
export function gapChange(target: number, actualThen: number, dayThen: number, actualEnd: number, dayEnd: number): number {
  const expected = (day: number) => ((Math.min(6, Math.max(0, day)) + 1) / 7) * target;
  const gapThen = actualThen - expected(dayThen);
  const gapEnd = actualEnd - expected(dayEnd);
  return Math.round((gapEnd - gapThen) * 10) / 10;
}
