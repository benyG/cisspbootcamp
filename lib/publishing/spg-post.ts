import { createHash, timingSafeEqual } from "node:crypto";

import { z } from "zod";

import { NETWORK_NAME, spgAccountActive } from "./registry";
import { isPublished, latestResults } from "./spg-post-state";
import { type MissionDraft, type PublicationMission, type SpgAccount, type PublishingContext, type SpgClient, SpgError, type SpgFormat, type SpgNetwork, buildPublicationMission, maybeHeld } from "./spg";

/**
 * While EBOS publishes (lib/publishing/publisher.ts), a scheduled post is
 * handed to its gateway as a publication-mission.v1 as soon as it has a day,
 * for every account EBOS holds for that brand on that network (Ben,
 * 26/12/2026). The post was scheduled by Formations' editorial circuit, as
 * for a local publication: the mission is submitted, validated with that
 * decision's reference, and then waits for the direction's authorisation.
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

/** The mission of a post. EBOS never takes a changed content under the same id, nor an id it cancelled: each change of the post is a new revision. Pure. */
export const spgPostMissionId = (postId: number, revision = 0) => `pub-formations-post-${postId}${revision ? `-r${revision}` : ""}`;

export type PostMedia = { kind: "image" | "video" | "document"; ref: string; sha256: string; mediaType: string; alt: string | null } | null;

export function spgFormat(media: PostMedia): SpgFormat {
  if (!media) return "text";
  return media.kind === "image" ? "image" : media.kind === "document" ? "document" : "short_video";
}

/** A mission carries 12 targets at most (publication-mission.v1). */
const MAX_TARGETS = 12;
const FORMAT_NAME: Record<SpgFormat, string> = { text: "un texte seul", link: "un lien", image: "une image", carousel: "un carrousel", document: "un document PDF", short_video: "une vidéo courte", long_video: "une vidéo longue" };
const networkName = (n: SpgNetwork) => (n === "x" ? "X" : NETWORK_NAME[n]);

export type SpgPick = { ok: true; format: SpgFormat; accounts: SpgAccount[]; left: { label: string; why: string }[] } | { ok: false; error: string };

/**
 * Every account EBOS holds for this brand on this network that takes the
 * post, in the first of these formats one of them accepts: the owner chose
 * the accounts in EBOS (a page, another page, a profile), all of them
 * publish. A mission has one media, so one format. Pure.
 */
export function pickSpgAccounts(accounts: readonly SpgAccount[], network: SpgNetwork, brandId: string, formats: readonly SpgFormat[]): SpgPick {
  const listed = accounts.filter((a) => a.network === network && a.brands.some((b) => b.brand_id === brandId));
  if (!listed.length) return { ok: false, error: `EBOS n'a pas de compte ${networkName(network)} pour ${brandId} : reliez-en un dans EBOS.` };
  const active = listed.filter(spgAccountActive);
  if (!active.length) return { ok: false, error: `Compte ${networkName(network)} de ${brandId} en pause ou à reconnecter dans EBOS (${listed.map((a) => a.label).join(", ")}).` };
  const takes = (a: SpgAccount, f: SpgFormat) => a.brands.some((b) => b.brand_id === brandId && b.formats.includes(f));
  const format = formats.find((f) => active.some((a) => takes(a, f)));
  if (!format) return { ok: false, error: `Aucun compte ${networkName(network)} de ${brandId} ne prend ${formats.map((f) => FORMAT_NAME[f]).join(" ou ")} dans EBOS : ajoutez un autre visuel au post, ou ouvrez ce format dans EBOS.` };
  const chosen = active.filter((a) => takes(a, format)).slice(0, MAX_TARGETS);
  const left = listed.filter((a) => !chosen.includes(a)).map((a) => ({ label: a.label, why: !spgAccountActive(a) ? "en pause ou à reconnecter dans EBOS" : takes(a, format) ? `au-delà de ${MAX_TARGETS} comptes` : `ne prend pas ${FORMAT_NAME[format]}` }));
  return { ok: true, format, accounts: chosen, left };
}

/** tgt-1, tgt-2…: one target per account, in EBOS's order. Pure. */
export const missionTargets = (accountIds: readonly string[], network: SpgNetwork, format: SpgFormat, scheduledFor: Date | null): MissionDraft["targets"] =>
  accountIds.map((accountId, i) => ({ targetId: `tgt-${i + 1}`, accountId, network, format, scheduledFor }));

/** The mission for one scheduled post. Pure: throws when the post does not fit the contract. */
export function postMission(input: {
  missionId: string;
  /** scheduledFor: the instant it is asked for; past or null: as soon as it is authorised. */
  post: { id: number; text: string; scheduledFor: Date | null };
  brandId: string;
  accountIds: string[];
  network: SpgNetwork;
  media: PostMedia;
  config: SpgPostConfig;
  now: Date;
}): PublicationMission {
  const campaignId = input.config.campaigns[input.brandId];
  if (!campaignId) throw new Error(`Pas de campagne SPG pour ${input.brandId} (SPG_CAMPAIGNS).`);
  const draft: MissionDraft = {
    missionId: input.missionId,
    createdOn: input.now,
    issuingBrand: input.brandId,
    campaignId,
    policy: input.config.policy,
    source: input.media
      ? { production_mission_id: null, asset_ref: input.media.ref, asset_sha256: input.media.sha256, media_type: input.media.mediaType, brand_kit_version: null, brand_kit_sha256: null }
      : { production_mission_id: null, asset_ref: null, asset_sha256: null, media_type: null, brand_kit_version: null, brand_kit_sha256: null },
    content: { language: "fr", text: input.post.text.slice(0, 5000), title: null, link_url: null, hashtags: [], alt_text: input.media?.kind === "image" ? (input.media.alt || null) : null },
    targets: missionTargets(input.accountIds, input.network, spgFormat(input.media), input.post.scheduledFor && input.post.scheduledFor > input.now ? input.post.scheduledFor : null),
    reviewMode: "human_review",
  };
  return buildPublicationMission(draft);
}

/** The decision a submitted post is validated with: Formations' scheduling of that exact post. */
export const scheduleDecisionRef = (postId: number) => `formations:post/${postId}/scheduled`;

/** unanswered: the SPG may hold the mission; the post follows it and is never sent another way. */
export type HandOver = { missionId: string; status: string; unanswered?: string };

/**
 * Hands one post to the SPG: submits, validates the exact content. Throws
 * when the SPG refuses it: nothing was handed over. When the submission gets
 * no answer, the SPG may hold the mission all the same: it is said
 * unanswered, so that the post follows it.
 */
export async function handPostToSpg(client: SpgClient, input: Parameters<typeof postMission>[0]): Promise<HandOver> {
  const mission = postMission(input);
  try {
    let held = await client.submit(mission);
    if (held.status === "awaiting_review" || held.status === "draft") held = await client.validate(held.mission_id, held.content_sha256, scheduleDecisionRef(input.post.id));
    return { missionId: held.mission_id, status: held.status };
  } catch (e) {
    if (maybeHeld(e)) return { missionId: mission.mission_id, status: mission.status, unanswered: (e as Error).message };
    throw e;
  }
}

/** EBOS does not answer, or does not let this site in: nothing about the publication itself, it waits and is tried again. Pure. */
export const spgUnreachable = (e: unknown) => e instanceof SpgError && (e.status === 0 || e.status === 401 || e.status >= 500);

/** A mission that published nothing and will not any more. */
const WITHDRAWN = ["cancelled", "rejected", "expired", "failed"];
const IN_QUEUE = "EBOS a déjà pris cette publication en charge : retirez-la d'abord dans EBOS (Publications), puis recommencez ici. Rien n'a changé.";

/**
 * Withdraws a post's mission before the post changes. ok only when EBOS will
 * not publish it: cancelled, already over, or never received. Otherwise the
 * post stays as it is, so that two versions never go out.
 */
export async function cancelSpgMission(client: SpgClient, missionId: string, decisionRef: string): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    await client.cancel(missionId, decisionRef);
    return { ok: true };
  } catch (e) {
    if (!(e instanceof SpgError)) throw e;
    if (e.status === 404) return { ok: true };
    if (e.status !== 409) return { ok: false, error: `EBOS ne répond pas, et il tient déjà cette publication : rien n'a changé, réessayez dans quelques minutes. (${e.message.slice(0, 120)})` };
  }
  const held = await client.mission(missionId).catch(() => null);
  return held && WITHDRAWN.includes(held.status) ? { ok: true } : { ok: false, error: IN_QUEUE };
}

/** How long a mission the SPG failed is still read: the direction may relaunch it in EBOS meanwhile. */
export const SPG_RELAUNCH_DAYS = 7;

/** The mission is being sent, for the first time or relaunched: a refusal among its results is then an earlier attempt's. */
const SENDING = ["queued", "dispatching", "reconciling"];

/** What the SPG's results mean for the post: published as soon as one account is (with its address), failed, or still on its way. Pure. */
export function postOutcome(results: Array<{ target_id?: string; outcome: string; public_url: string | null; provider_post_ref: string | null }>, missionStatus: string): { state: "published"; ref: string | null } | { state: "failed"; why: string } | { state: "pending" } {
  const published = results.find(isPublished);
  if (published) return { state: "published", ref: published.public_url ?? published.provider_post_ref };
  if (["rejected", "cancelled", "expired", "failed"].includes(missionStatus)) return { state: "failed", why: `Mission SPG ${missionStatus} : rien n'a été publié.` };
  const last = latestResults(results);
  if (!SENDING.includes(missionStatus) && last.length > 0 && last.every((r) => r.outcome === "failed_permanent")) return { state: "failed", why: "La SPG n'a pas pu publier (échec définitif)." };
  return { state: "pending" };
}

/** The SPG's read token for the media endpoint, checked against its sha256 kept in the environment (never the token itself). */
export function mediaTokenOk(header: string | null, expectedSha256: string | undefined): boolean {
  if (!expectedSha256 || !/^[0-9a-f]{64}$/.test(expectedSha256) || !header?.startsWith("Bearer ")) return false;
  const got = createHash("sha256").update(header.slice(7).trim(), "utf8").digest();
  return timingSafeEqual(got, Buffer.from(expectedSha256, "hex"));
}

/** A media reference this site serves to the SPG: formations:animation/<id>[/carousel], formations:long/<id>, formations:image/<id>, or formations:still/<id> for a picture the studio made to order. Pure. */
export function parseMediaRef(ref: string): { kind: "animation" | "carousel" | "image" | "long" | "still"; id: number } | null {
  const m = /^formations:(animation|image|long|still)\/(\d{1,9})(\/carousel)?$/.exec(ref);
  if (!m) return null;
  if (m[1] !== "animation" && m[3]) return null;
  return { kind: m[3] ? "carousel" : (m[1] as "animation" | "image" | "long" | "still"), id: Number(m[2]) };
}

/** A stored visual is a PNG, except an image given as JPEG (an upload, a carousel's first page): its name says which. Pure. */
export const storedImageType = (pathname: string): "image/png" | "image/jpeg" => (/\.jpe?g$/i.test(pathname) ? "image/jpeg" : "image/png");

/** The first page of a carousel PDF, as the JPEG it was made from (lib/marketing/motion/pdf.ts draws one per page); null for any other PDF. Pure. */
export function firstPageJpeg(pdf: Uint8Array): Uint8Array | null {
  const bytes = Buffer.from(pdf.buffer, pdf.byteOffset, pdf.byteLength);
  const head = /\/Filter \/DCTDecode \/Length (\d+) >>\nstream\n/.exec(bytes.subarray(0, 4096).toString("latin1"));
  if (!head) return null;
  const start = head.index + head[0].length;
  const page = bytes.subarray(start, start + Number(head[1]));
  return page.length === Number(head[1]) && page[0] === 0xff && page[1] === 0xd8 ? new Uint8Array(page) : null;
}
