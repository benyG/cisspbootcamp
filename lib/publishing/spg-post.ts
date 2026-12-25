import { createHash, timingSafeEqual } from "node:crypto";

import { z } from "zod";

import { type MissionDraft, type PublicationMission, type SpgAccount, type PublishingContext, type SpgClient, SpgError, type SpgFormat, type SpgNetwork, buildPublicationMission, maybeHeld } from "./spg";

/**
 * A scheduled post whose account the SPG serves (delegated or hybrid route,
 * lib/publishing/port.ts) is handed to it as a publication-mission.v1
 * instead of going out through a local connector (direction 16/12, wired
 * 18/12). The post was scheduled by Formations' editorial circuit, as for a
 * local publication: the mission is submitted, validated with that decision's
 * reference, and then waits for the direction's authorisation in the SPG.
 * The SPG fetches the media from this site (app/api/spg/media), never a
 * signed link. Pure helpers here; the server side is in lib/marketing/schedule.ts.
 */

/** Optional: used with an SPG that does not serve its publishing context, and to choose among several open campaigns of a brand. */
const configSchema = z.object({
  SPG_POLICY_ID: z.string().regex(/^pol-[a-z0-9][a-z0-9-]{1,60}$/),
  SPG_POLICY_VERSION: z.string().regex(/^\d+\.\d+\.\d+$/),
  /** {"cissp":"cmp-…","ia":"cmp-…"}: the SPG campaign each brand's posts belong to. */
  SPG_CAMPAIGNS: z.string().transform((s, ctx) => {
    try {
      return z.record(z.string(), z.string().regex(/^cmp-[a-z0-9][a-z0-9-]{1,60}$/)).parse(JSON.parse(s));
    } catch {
      ctx.addIssue({ code: "custom", message: "SPG_CAMPAIGNS : JSON {marque: cmp-…} attendu" });
      return z.NEVER;
    }
  }),
});
export type SpgPostConfig = { policy: { id: string; version: string }; campaigns: Record<string, string> };

/** These settings, or why they are missing. Pure. */
export function spgPostConfig(env: Record<string, string | undefined>): { ok: true; config: SpgPostConfig } | { ok: false; error: string } {
  const parsed = configSchema.safeParse(env);
  if (!parsed.success) return { ok: false, error: "SPG non configurée pour les posts : SPG_POLICY_ID, SPG_POLICY_VERSION et SPG_CAMPAIGNS (données par la direction) manquent ou sont invalides." };
  return { ok: true, config: { policy: { id: parsed.data.SPG_POLICY_ID, version: parsed.data.SPG_POLICY_VERSION }, campaigns: parsed.data.SPG_CAMPAIGNS } };
}

type ConfigResult = { ok: true; config: SpgPostConfig } | { ok: false; error: string };

/**
 * The policy and the campaign a brand's mission cites, from what the SPG
 * says: its one campaign open that day. Several open: the one SPG_CAMPAIGNS
 * names, otherwise none is guessed. Pure.
 */
export function configFromContext(context: PublishingContext, brandId: string, now: Date, env: Record<string, string | undefined>): ConfigResult {
  const day = now.toISOString().slice(0, 10);
  const open = context.campaigns.filter((c) => c.issuing_brand === brandId && c.starts_on <= day && (c.ends_on === null || c.ends_on >= day));
  const named = spgPostConfig(env);
  const pick = open.length === 1 ? open[0] : open.find((c) => named.ok && named.config.campaigns[brandId] === c.campaign_id);
  if (!pick) return { ok: false, error: open.length ? `Plusieurs campagnes ${brandId} sont ouvertes dans EBOS : gardez-en une seule, ou nommez-la dans SPG_CAMPAIGNS.` : `Aucune campagne ${brandId} n'est ouverte dans EBOS aujourd'hui : ouvrez-en une dans la console.` };
  return { ok: true, config: { policy: { id: context.policy.policy_id, version: context.policy.version }, campaigns: { [brandId]: pick.campaign_id } } };
}

/** What a brand's mission cites, read from the SPG before each one; the environment only for an SPG without that route. */
export async function readSpgConfig(client: SpgClient, brandId: string, now: Date, env: Record<string, string | undefined> = process.env): Promise<ConfigResult> {
  try {
    return configFromContext(await client.publishingContext(), brandId, now, env);
  } catch (e) {
    if (e instanceof SpgError && e.status === 404) return spgPostConfig(env);
    throw e;
  }
}

export const spgPostMissionId = (postId: number) => `pub-formations-post-${postId}`;

export type PostMedia = { kind: "image" | "video" | "document"; ref: string; sha256: string; mediaType: string; alt: string | null } | null;

export function spgFormat(media: PostMedia): SpgFormat {
  if (!media) return "text";
  return media.kind === "image" ? "image" : media.kind === "document" ? "document" : "short_video";
}

/** The SPG account for this network, brand and format: one the SPG lists and authorises, or why none. Pure. */
export function pickSpgAccount(accounts: SpgAccount[], network: SpgNetwork, brandId: string, format: SpgFormat): { ok: true; account: SpgAccount } | { ok: false; error: string } {
  const fit = accounts.filter((a) => a.network === network && a.mode !== "disabled" && a.brands.some((b) => b.brand_id === brandId && b.formats.includes(format)));
  if (fit.length === 1) return { ok: true, account: fit[0]! };
  if (!fit.length) return { ok: false, error: `Aucun compte ${network} de la SPG n'autorise ${brandId} en ${format}.` };
  return { ok: false, error: `Plusieurs comptes ${network} de la SPG autorisent ${brandId} : la direction doit n'en garder qu'un.` };
}

/** The mission for one scheduled post. Pure: throws when the post does not fit the contract. */
export function postMission(input: {
  post: { id: number; text: string; scheduledFor: Date | null };
  brandId: string;
  accountId: string;
  network: SpgNetwork;
  media: PostMedia;
  config: SpgPostConfig;
  now: Date;
}): PublicationMission {
  const campaignId = input.config.campaigns[input.brandId];
  if (!campaignId) throw new Error(`Pas de campagne SPG pour ${input.brandId} (SPG_CAMPAIGNS).`);
  const draft: MissionDraft = {
    missionId: spgPostMissionId(input.post.id),
    createdOn: input.now,
    issuingBrand: input.brandId,
    campaignId,
    policy: input.config.policy,
    source: input.media
      ? { production_mission_id: null, asset_ref: input.media.ref, asset_sha256: input.media.sha256, media_type: input.media.mediaType, brand_kit_version: null, brand_kit_sha256: null }
      : { production_mission_id: null, asset_ref: null, asset_sha256: null, media_type: null, brand_kit_version: null, brand_kit_sha256: null },
    content: { language: "fr", text: input.post.text.slice(0, 5000), title: null, link_url: null, hashtags: [], alt_text: input.media?.kind === "image" ? (input.media.alt || null) : null },
    targets: [{ targetId: "tgt-1", accountId: input.accountId, network: input.network, format: spgFormat(input.media), scheduledFor: input.post.scheduledFor && input.post.scheduledFor > input.now ? input.post.scheduledFor : null }],
    reviewMode: "human_review",
  };
  return buildPublicationMission(draft);
}

/** The decision a submitted post is validated with: Formations' scheduling of that exact post. */
export const scheduleDecisionRef = (postId: number) => `formations:post/${postId}/scheduled`;

/** unanswered: the SPG may hold the mission; the post follows it and is never sent another way. */
export type HandOver = { ok: true; missionId: string; unanswered?: string } | { ok: false; error: string };

/**
 * Hands one post to the SPG: picks the account, submits, validates the exact
 * content. Returns the mission id, or why nothing was handed over. When the
 * submission gets no answer, the SPG may hold the mission all the same: its
 * id is returned, so that the post follows it.
 */
export async function handPostToSpg(client: SpgClient, input: Omit<Parameters<typeof postMission>[0], "accountId">): Promise<HandOver> {
  const account = pickSpgAccount(await client.accounts(), input.network, input.brandId, spgFormat(input.media));
  if (!account.ok) return account;
  const mission = postMission({ ...input, accountId: account.account.account_id });
  try {
    const held = await client.submit(mission);
    if (held.status === "awaiting_review" || held.status === "draft") await client.validate(held.mission_id, held.content_sha256, scheduleDecisionRef(input.post.id));
    return { ok: true, missionId: held.mission_id };
  } catch (e) {
    if (maybeHeld(e)) return { ok: true, missionId: mission.mission_id, unanswered: (e as Error).message };
    throw e;
  }
}

/** How long a mission the SPG failed is still read: the direction may relaunch it in EBOS meanwhile. */
export const SPG_RELAUNCH_DAYS = 7;

/** The mission is being sent, for the first time or relaunched: a refusal among its results is then an earlier attempt's. */
const SENDING = ["queued", "dispatching", "reconciling"];

/** What a SPG result means for the post: published (with its address), failed, or still on its way. The SPG keeps one result per attempt. Pure. */
export function postOutcome(results: Array<{ outcome: string; public_url: string | null; provider_post_ref: string | null }>, missionStatus: string): { state: "published"; ref: string | null } | { state: "failed"; why: string } | { state: "pending" } {
  const published = results.find((r) => r.outcome === "published" || r.outcome === "skipped_duplicate");
  if (published) return { state: "published", ref: published.public_url ?? published.provider_post_ref };
  if (["rejected", "cancelled", "expired", "failed"].includes(missionStatus)) return { state: "failed", why: `Mission SPG ${missionStatus} : rien n'a été publié.` };
  if (!SENDING.includes(missionStatus) && results.some((r) => r.outcome === "failed_permanent")) return { state: "failed", why: "La SPG n'a pas pu publier (échec définitif)." };
  return { state: "pending" };
}

/** The SPG's read token for the media endpoint, checked against its sha256 kept in the environment (never the token itself). */
export function mediaTokenOk(header: string | null, expectedSha256: string | undefined): boolean {
  if (!expectedSha256 || !/^[0-9a-f]{64}$/.test(expectedSha256) || !header?.startsWith("Bearer ")) return false;
  const got = createHash("sha256").update(header.slice(7).trim(), "utf8").digest();
  return timingSafeEqual(got, Buffer.from(expectedSha256, "hex"));
}

/** A media reference this site serves to the SPG: formations:animation/<id>[/carousel], formations:long/<id> or formations:image/<id>. Pure. */
export function parseMediaRef(ref: string): { kind: "animation" | "carousel" | "image" | "long"; id: number } | null {
  const m = /^formations:(animation|image|long)\/(\d{1,9})(\/carousel)?$/.exec(ref);
  if (!m) return null;
  if (m[1] !== "animation" && m[3]) return null;
  return { kind: m[1] === "image" ? "image" : m[1] === "long" ? "long" : m[3] ? "carousel" : "animation", id: Number(m[2]) };
}
