import type { Publisher } from "./publisher";
import type { SpgFormat } from "./spg";

/**
 * What EBOS says of one post handed to it, account by account, or why the
 * post still waits here (marketing_posts.spg_state). Pure: written by
 * lib/marketing/schedule.ts, shown by the library, the calendar and the
 * agents' tools.
 */
export type SpgTargetState = { id: string; account: string; label: string; state: "waiting" | "published" | "failed"; url?: string };
export type SpgPostState = {
  /** Not handed over yet, and why; tried again at each pass. */
  waiting?: string;
  triedAt?: string;
  /** « Publier maintenant »: no hour is asked of EBOS. */
  immediate?: boolean;
  /** When it was sent to EBOS. */
  at?: string;
  /** Sent without an answer yet: EBOS may hold it or not. */
  unanswered?: boolean;
  /** The mission's status at EBOS. */
  status?: string;
  format?: SpgFormat;
  targets?: SpgTargetState[];
  /** EBOS accounts of this network that do not take this post, and why. */
  left?: { label: string; why: string }[];
  /** Published somewhere, other accounts still to come. */
  open?: boolean;
};

export const readSpgState = (value: unknown): SpgPostState => (value && typeof value === "object" && !Array.isArray(value) ? (value as SpgPostState) : {});

/** Starts the note of a post too old to go out: nothing failed, it waits for a new day. */
export const RESCHEDULE_PREFIX = "À reprogrammer";

/** The mission is over: no account will change any more. */
export const MISSION_OVER = ["published", "partially_published", "failed", "rejected", "cancelled", "expired"];

type Result = { target_id?: string; outcome: string; public_url: string | null; provider_post_ref: string | null };

/** The last word of EBOS on each account: it keeps one result per attempt, the latest counts, and a publication is final. Pure. */
export function latestResults<R extends Result>(results: readonly R[]): R[] {
  const last = new Map<string, R>();
  for (const r of results) {
    const before = last.get(r.target_id ?? "");
    if (before && isPublished(before)) continue;
    last.set(r.target_id ?? "", r);
  }
  return [...last.values()];
}

export const isPublished = (r: { outcome: string }) => r.outcome === "published" || r.outcome === "skipped_duplicate";

/** Each account's state, from the results so far. An account that never answered fails with its mission. Pure. */
export function targetStates(targets: readonly SpgTargetState[], results: readonly Result[], missionStatus: string): SpgTargetState[] {
  const last = latestResults(results);
  return targets.map((t) => {
    const r = last.find((x) => x.target_id === t.id);
    const base = { id: t.id, account: t.account, label: t.label };
    if (r && isPublished(r)) return { ...base, state: "published", ...(r.public_url ? { url: r.public_url } : {}) };
    if (MISSION_OVER.includes(missionStatus) || r?.outcome === "failed_permanent" || r?.outcome === "cancelled") return { ...base, state: "failed" };
    return { ...base, state: "waiting" };
  });
}

const STATUS: Record<string, string> = {
  draft: "reçu, en brouillon",
  awaiting_review: "reçu, à relire",
  awaiting_authorization: "attend votre autorisation",
  authorized: "autorisé, part à l'heure prévue",
  queued: "autorisé, part à l'heure prévue",
  dispatching: "envoi en cours",
  reconciling: "envoi en cours de vérification",
};

/** « Publié : page A, page B · pas publié : profil C ». Pure. */
function accountsLine(targets: readonly SpgTargetState[]): string {
  const names = (state: SpgTargetState["state"]) => targets.filter((t) => t.state === state).map((t) => t.label).join(", ");
  return [
    [names("published"), "publié sur"],
    [names("waiting"), "à venir sur"],
    [names("failed"), "pas publié sur"],
  ].flatMap(([list, word]) => (list ? [`${word} ${list}`] : [])).join(" ; ");
}

export type SpgLinePost = { scheduledFor: Date | null; publishedAt: Date | null; publishError: string | null; spgMissionId?: string | null; spgState?: unknown };

/** One line on where a post is with EBOS, for the library, the calendar and the agents; null when EBOS has nothing to do with it. Pure. */
export function spgLine(post: SpgLinePost, publisher: Publisher): string | null {
  const s = readSpgState(post.spgState);
  const targets = s.targets ?? [];
  const left = s.left?.length ? ` · ${s.left.map((l) => `${l.label} : ${l.why}`).join(" ; ")}` : "";
  if (post.spgMissionId) {
    if (post.publishedAt || post.publishError) return targets.length ? `EBOS : ${accountsLine(targets)}` : null;
    if (s.unanswered) return "EBOS : envoyé, confirmation au prochain passage";
    const where = targets.length ? ` (${targets.map((t) => t.label).join(", ")})` : "";
    return `EBOS : ${STATUS[s.status ?? ""] ?? "reçu"}${where}${left}`;
  }
  if (publisher !== "ebos" || !post.scheduledFor || post.publishedAt || post.publishError) return null;
  return s.waiting ? `EBOS : en attente. ${s.waiting}` : "EBOS : remis au prochain passage";
}
