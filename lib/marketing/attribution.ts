/**
 * What brings prospects (Ben, 07/12): every post carries its own tracked
 * link (utm_content = its code), so the visits, the profile analyses or
 * contacts, the calls and the paid seats it brought are known. Grouped here
 * by what the post was: the support it went out with (text, photo,
 * animation, carousel, clip), its format, its channel, its pillar. Pure,
 * tested; data.ts loads the numbers. Real counts only, never an estimate.
 */

/** What a post went out with (« scheme »: a scene of an animation as a still, 08/12). Set by Ben (« Publié avec »), or by the app when it published the post itself. */
export const MEDIA = {
  text: "Texte seul",
  photo: "Photo",
  scheme: "Visuel schéma",
  animation: "Vidéo animée",
  carousel: "Carrousel",
  video: "Clip vidéo",
} as const;
export type Media = keyof typeof MEDIA;
export const MEDIA_KEYS = Object.keys(MEDIA) as [Media, ...Media[]];

/** Below this many posts in a group, its rate is shown but not trusted. */
export const MIN_POSTS = 3;

export type PostResult = {
  /** The post's id (lot 5b: the week's media test reads its own posts). */
  id?: number;
  channel: string;
  format: string | null;
  pillar: string | null;
  media: string | null;
  published: boolean;
  visitors: number;
  leads: number;
  calls: number;
  paid: number;
};

export type Dimension = "media" | "format" | "channel" | "pillar";

export type ResultRow = {
  key: string;
  posts: number;
  visitors: number;
  leads: number;
  calls: number;
  paid: number;
  /** Prospects (analyses or contacts) per post, one decimal. */
  perPost: number;
  /** Enough posts to read the rate. */
  solid: boolean;
};

/** A post counts once it went out: marked published, or its link already brought someone. */
export const counted = (p: PostResult) => p.published || p.visitors > 0 || p.leads > 0;

const round1 = (n: number) => Math.round(n * 10) / 10;

export function resultsBy(posts: readonly PostResult[], dimension: Dimension): ResultRow[] {
  const groups = new Map<string, ResultRow>();
  for (const p of posts.filter(counted)) {
    const key = (dimension === "media" ? p.media : dimension === "format" ? (p.format ?? "standard") : dimension === "pillar" ? p.pillar : p.channel) ?? "unknown";
    const row = groups.get(key) ?? { key, posts: 0, visitors: 0, leads: 0, calls: 0, paid: 0, perPost: 0, solid: false };
    row.posts++;
    row.visitors += p.visitors;
    row.leads += p.leads;
    row.calls += p.calls;
    row.paid += p.paid;
    groups.set(key, row);
  }
  return [...groups.values()]
    .map((r) => ({ ...r, perPost: round1(r.leads / r.posts), solid: r.posts >= MIN_POSTS }))
    .sort((a, b) => Number(b.solid) - Number(a.solid) || b.perPost - a.perPost || b.leads - a.leads || b.posts - a.posts);
}

/**
 * One sentence for Ben, only when the numbers allow it: the best known group
 * against the average of all posts. Null when there is not enough to say.
 */
export function verdict(posts: readonly PostResult[], dimension: Dimension, label: (key: string) => string, noun: string): string | null {
  const rows = resultsBy(posts, dimension).filter((r) => r.key !== "unknown" && r.solid);
  const all = posts.filter(counted);
  if (rows.length < 2 || all.length < MIN_POSTS * 2) return null;
  const average = round1(all.reduce((n, p) => n + p.leads, 0) / all.length);
  const best = rows[0]!;
  if (best.perPost <= average) return null;
  const fmt = (n: number) => n.toLocaleString("fr-FR", { maximumFractionDigits: 1 });
  return `${label(best.key)} : ${fmt(best.perPost)} ${noun} par post, contre ${fmt(average)} en moyenne sur ${all.length} posts.`;
}
