import { createHash, timingSafeEqual } from "node:crypto";

import { z } from "zod";

import { type MissionDraft, type PublicationMission, type PublishingContext, type SpgAccount, type SpgClient, SpgError, type SpgFormat, type SpgNetwork, buildPublicationMission } from "./spg";

/**
 * A scheduled post whose account the SPG serves (delegated or hybrid route,
 * lib/publishing/port.ts) is handed to it as a publication-mission.v1
 * instead of going out through a local connector (direction 16/12, wired
 * 18/12). The mission cites the policy and campaign the SPG gives
 * (GET /v1/publishing-context, read before each one) and is submitted: since
 * revision 12 the direction decides in EBOS, nothing is validated here.
 * The SPG fetches the media from this site (app/api/spg/media), never a
 * signed link. Pure helpers here; the server side is in lib/marketing/schedule.ts.
 */

/** Optional since revision 5: only for an SPG that does not serve its publishing context, and to choose among several open campaigns. */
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

/** The settings once given by the direction in the environment, or why they are missing. Pure. */
export function spgPostConfig(env: Record<string, string | undefined>): { ok: true; config: SpgPostConfig } | { ok: false; error: string } {
  const parsed = configSchema.safeParse(env);
  if (!parsed.success) return { ok: false, error: "SPG non configurée pour les posts : SPG_POLICY_ID, SPG_POLICY_VERSION et SPG_CAMPAIGNS (données par la direction) manquent ou sont invalides." };
  return { ok: true, config: { policy: { id: parsed.data.SPG_POLICY_ID, version: parsed.data.SPG_POLICY_VERSION }, campaigns: parsed.data.SPG_CAMPAIGNS } };
}

/**
 * The policy and campaign a post of this brand cites, from the SPG's context:
 * the one campaign of the brand open on that day. Several open: the one
 * SPG_CAMPAIGNS names, otherwise none is guessed. Pure.
 */
export function postConfig(context: PublishingContext, brandId: string, now: Date, env: Record<string, string | undefined> = {}): { ok: true; config: SpgPostConfig } | { ok: false; error: string } {
  const day = now.toISOString().slice(0, 10);
  const open = context.campaigns.filter((c) => c.issuing_brand === brandId && c.starts_on <= day && (c.ends_on === null || c.ends_on >= day));
  const named = spgPostConfig(env);
  const pick = open.length === 1 ? open[0] : open.find((c) => named.ok && named.config.campaigns[brandId] === c.campaign_id);
  if (!pick) {
    return { ok: false, error: open.length ? `Plusieurs campagnes ${brandId} ouvertes dans EBOS : la direction en garde une, ou la nomme dans SPG_CAMPAIGNS.` : `Aucune campagne ${brandId} ouverte dans EBOS aujourd'hui : la direction en ouvre une dans la console.` };
  }
  return { ok: true, config: { policy: { id: context.policy.policy_id, version: context.policy.version }, campaigns: { [brandId]: pick.campaign_id } } };
}

/** The context from the SPG; the environment's settings only if this SPG does not serve the route (before revision 5). */
async function readConfig(client: SpgClient, brandId: string, now: Date): Promise<{ ok: true; config: SpgPostConfig } | { ok: false; error: string }> {
  try {
    return postConfig(await client.publishingContext(), brandId, now, process.env);
  } catch (e) {
    if (e instanceof SpgError && e.status === 404) return spgPostConfig(process.env);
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

export type HandOver = { ok: true; missionId: string } | { ok: false; error: string; uncertain: false } | { ok: false; error: string; uncertain: true; missionId: string };

/**
 * Hands one post to the SPG: reads the context, picks the account, submits.
 * Before the submission, any failure is certain: nothing was handed over.
 * When the submission itself gets no answer (network, timeout, 5xx), the SPG
 * may hold the mission: the result is uncertain and carries its id, so the
 * post follows that mission and is never sent anywhere else. The same id and
 * content submitted again are accepted once (idempotent).
 */
export async function handPostToSpg(client: SpgClient, input: Omit<Parameters<typeof postMission>[0], "accountId" | "config">): Promise<HandOver> {
  const certain = (error: string): HandOver => ({ ok: false, error, uncertain: false });
  let mission: PublicationMission;
  try {
    const config = await readConfig(client, input.brandId, input.now);
    if (!config.ok) return certain(config.error);
    const account = pickSpgAccount(await client.accounts(), input.network, input.brandId, spgFormat(input.media));
    if (!account.ok) return certain(account.error);
    mission = postMission({ ...input, accountId: account.account.account_id, config: config.config });
  } catch (e) {
    return certain(e instanceof Error ? e.message : "SPG illisible.");
  }
  try {
    return { ok: true, missionId: (await client.submit(mission)).mission_id };
  } catch (e) {
    const message = e instanceof Error ? e.message : "SPG injoignable.";
    if (e instanceof SpgError && (e.status === 0 || e.status >= 500)) return { ok: false, error: message, uncertain: true, missionId: mission.mission_id };
    return certain(message);
  }
}

/** What a SPG result means for the post: published (with its address), failed for good, or still on its way. Pure. */
export function postOutcome(results: Array<{ outcome: string; public_url: string | null; provider_post_ref: string | null }>, missionStatus: string): { state: "published"; ref: string | null } | { state: "failed"; why: string } | { state: "pending" } {
  const published = results.find((r) => r.outcome === "published" || r.outcome === "skipped_duplicate");
  if (published) return { state: "published", ref: published.public_url ?? published.provider_post_ref };
  if (["rejected", "cancelled", "expired", "failed"].includes(missionStatus)) return { state: "failed", why: `Mission SPG ${missionStatus} : rien n'a été publié.` };
  if (results.some((r) => r.outcome === "failed_permanent")) return { state: "failed", why: "La SPG n'a pas pu publier (échec définitif)." };
  return { state: "pending" };
}

/** The SPG's read token for the media endpoint, checked against its sha256 kept in the environment (never the token itself). */
export function mediaTokenOk(header: string | null, expectedSha256: string | undefined): boolean {
  if (!expectedSha256 || !/^[0-9a-f]{64}$/.test(expectedSha256) || !header?.startsWith("Bearer ")) return false;
  const got = createHash("sha256").update(header.slice(7).trim(), "utf8").digest();
  return timingSafeEqual(got, Buffer.from(expectedSha256, "hex"));
}

/** A media reference this site serves to the SPG: formations:animation/<id>[/carousel] or formations:image/<id>. Pure. */
export function parseMediaRef(ref: string): { kind: "animation" | "carousel" | "image"; id: number } | null {
  const m = /^formations:(animation|image)\/(\d{1,9})(\/carousel)?$/.exec(ref);
  if (!m) return null;
  if (m[1] === "image" && m[3]) return null;
  return { kind: m[1] === "image" ? "image" : m[3] ? "carousel" : "animation", id: Number(m[2]) };
}
