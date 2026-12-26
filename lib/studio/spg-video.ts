import type { Network } from "@/lib/brands/charter";
import { type MissionDraft, type PublicationMission, type SpgAccount, type SpgClient, type SpgFormat, SpgError, buildPublicationMission, maybeHeld } from "@/lib/publishing/spg";
import { SPG_RELAUNCH_DAYS, type SpgPostConfig, missionTargets, pickSpgAccounts, postOutcome, spgUnreachable } from "@/lib/publishing/spg-post";
import { MISSION_OVER, targetStates } from "@/lib/publishing/spg-post-state";

import type { NetworkResult, Publication } from "./publication";

/**
 * A studio video on the central gateway (EBOS SPG, direction 16/12). Pure
 * helpers and the two calls that reach the SPG; the server side that reads
 * the database is lib/studio/publish-server.ts.
 *
 * - A video of one of this product's brands (CISSP Bootcamp, Bâtisseur IA),
 *   validated by Ben, goes to the networks the SPG serves for that brand as
 *   one publication-mission.v1 per network (each network has its own text),
 *   for every account EBOS holds for the brand there:
 *   submitted, then validated with Ben's decision; the direction authorises
 *   it in the SPG, which publishes and keeps the result.
 * - A video made for another brand (ExamBoot, CTF Factory) is never
 *   published from here: the SPG takes a mission only from the product that
 *   owns its issuing brand. The studio declares it to the SPG instead
 *   (POST /v1/productions); that product cites it in its own mission.
 * The SPG reads the MP4 here (app/api/spg/media), with its own read token.
 */
export type VideoTarget = { animationId: number } | { longVideoId: number };

/** The reference the SPG reads the MP4 by (app/api/spg/media). Pure. */
export const videoAssetRef = (t: VideoTarget) => ("longVideoId" in t ? `formations:long/${t.longVideoId}` : `formations:animation/${t.animationId}`);

/** One mission per video and network. Pure. */
export const videoMissionId = (t: VideoTarget, network: Network) => ("longVideoId" in t ? `pub-formations-long-${t.longVideoId}-${network}` : `pub-formations-anim-${t.animationId}-${network}`);

/** Ben's validation of the video in the request circuit: the decision the mission is validated with. Pure. */
export const videoDecisionRef = (t: VideoTarget) => ("longVideoId" in t ? `formations:video/long-${t.longVideoId}/validated` : `formations:video/anim-${t.animationId}/validated`);

export const videoFormat = (t: VideoTarget): SpgFormat => ("longVideoId" in t ? "long_video" : "short_video");

/** The mission of one network: its own text (YouTube with its title), the MP4 by reference and fingerprint. Pure: throws when it does not fit the contract. */
export function videoMission(input: {
  target: VideoTarget;
  network: Network;
  brandId: string;
  accountIds: string[];
  final: NonNullable<Publication["final"]>;
  language: string;
  media: { sha256: string };
  config: SpgPostConfig;
  now: Date;
}): PublicationMission {
  const campaignId = input.config.campaigns[input.brandId];
  if (!campaignId) throw new Error(`Pas de campagne SPG pour ${input.brandId} (SPG_CAMPAIGNS).`);
  const text = input.final[input.network].slice(0, 5000);
  const draft: MissionDraft = {
    missionId: videoMissionId(input.target, input.network),
    createdOn: input.now,
    issuingBrand: input.brandId,
    campaignId,
    policy: input.config.policy,
    source: { production_mission_id: null, asset_ref: videoAssetRef(input.target), asset_sha256: input.media.sha256, media_type: "video/mp4", brand_kit_version: null, brand_kit_sha256: null },
    // The hashtags are already in each network's final text.
    content: { language: /^[a-z]{2}$/.test(input.language) ? input.language : "fr", text, title: input.network === "youtube" ? input.final.youtubeTitle.slice(0, 300) || null : null, link_url: null, hashtags: [], alt_text: null },
    targets: missionTargets(input.accountIds, input.network, videoFormat(input.target), null),
    reviewMode: "human_review",
  };
  return buildPublicationMission(draft);
}

/** What EBOS said when it refused a mission, as a sure failure; when it could not be reached, nothing went: the network waits. */
export const spgFailure = (network: Network, e: unknown): NetworkResult => {
  const why = e instanceof Error ? e.message : "erreur inconnue";
  return spgUnreachable(e) ? { network, ok: false, waiting: true, error: `En attente : EBOS ne répond pas (${why.slice(0, 200)}). Nouvel essai au prochain passage.` } : { network, ok: false, error: why.slice(0, 300) };
};

/**
 * Hands one network of a validated video to the SPG: every account it
 * authorises for the brand, network and format, submits, validates with
 * Ben's decision. A network handed over is pending until the SPG publishes.
 */
export async function handVideoToSpg(client: SpgClient, accounts: SpgAccount[], input: Omit<Parameters<typeof videoMission>[0], "accountIds">): Promise<NetworkResult> {
  const pick = pickSpgAccounts(accounts, input.network, input.brandId, [videoFormat(input.target)]);
  if (!pick.ok) return { network: input.network, ok: false, error: pick.error };
  const states = pick.accounts.map((a, i) => ({ id: `tgt-${i + 1}`, account: a.account_id, label: a.label, state: "waiting" as const }));
  const left = pick.left.map((l) => ` ${l.label} : ${l.why}.`).join("");
  try {
    const mission = videoMission({ ...input, accountIds: pick.accounts.map((a) => a.account_id) });
    const held = await client.submit(mission);
    if (held.status === "awaiting_review" || held.status === "draft") await client.validate(held.mission_id, held.content_sha256, videoDecisionRef(input.target));
    return { network: input.network, ok: false, spg: { missionId: held.mission_id, pending: true, accounts: states }, error: `Confiée à EBOS (${states.map((s) => s.label).join(", ")}) : publiée quand la direction l'autorise.${left}`.slice(0, 300) };
  } catch (e) {
    // The SPG may hold it all the same: followed, never sent another way.
    if (maybeHeld(e)) return { network: input.network, ok: false, spg: { missionId: videoMissionId(input.target, input.network), pending: true, unansweredAt: input.now.toISOString(), accounts: states }, error: "Envoyée à EBOS, qui n'a pas répondu : vérification au prochain passage." };
    return spgFailure(input.network, e);
  }
}

/** A submission without an answer is given this long to appear at the SPG before it is said lost. */
const UNANSWERED_GRACE_MS = 10 * 60_000;

/**
 * Whether the SPG is still asked about this network: while it is pending
 * (even published, when other accounts are still to come),
 * then for SPG_RELAUNCH_DAYS after a failure (the direction may relaunch it
 * in EBOS). A failure noted before failedAt existed counts from the
 * publication's own date. Pure.
 */
export function spgFollowed(r: NetworkResult, publicationAt: string | undefined, now: Date): boolean {
  if (!r.spg) return false;
  if (r.spg.pending) return true;
  if (r.ok) return false;
  return now.getTime() - Date.parse(r.spg.failedAt ?? publicationAt ?? "") < SPG_RELAUNCH_DAYS * 86_400_000;
}

/**
 * The result of a network handed to the SPG, once the SPG has answered:
 * published, failed, pending again when a failed one was relaunched there,
 * or unchanged. A submission without an answer that the SPG does not hold
 * went nowhere: a plain failure, which the publication run may send again.
 * Only reads: nothing is submitted.
 */
export async function followSpgResult(client: SpgClient, r: NetworkResult, now: Date): Promise<NetworkResult> {
  if (!r.spg || (r.ok && !r.spg.pending)) return r;
  let answer: [Awaited<ReturnType<SpgClient["mission"]>>, Awaited<ReturnType<SpgClient["results"]>>];
  try {
    answer = await Promise.all([client.mission(r.spg.missionId), client.results(r.spg.missionId)]);
  } catch (e) {
    if (!r.spg.unansweredAt || !(e instanceof SpgError) || e.status !== 404) throw e;
    if (now.getTime() - Date.parse(r.spg.unansweredAt) < UNANSWERED_GRACE_MS) return r;
    return { network: r.network, ok: false, error: "EBOS n'a pas reçu cette vidéo : rien n'est parti." };
  }
  const [mission, results] = answer;
  const outcome = postOutcome(results, mission.status);
  const states = r.spg.accounts ? targetStates(r.spg.accounts, results, mission.status) : null;
  const accounts = states ? { accounts: states } : {};
  if (outcome.state === "pending") return r.spg.pending ? (states ? { ...r, spg: { ...r.spg, ...accounts } } : r) : { network: r.network, ok: false, error: "Relancée dans EBOS : envoi en cours par la SPG.", spg: { missionId: r.spg.missionId, pending: true, ...accounts } };
  if (outcome.state === "published") {
    const url = outcome.ref && /^https:\/\//.test(outcome.ref) ? outcome.ref : undefined;
    return { network: r.network, ok: true, ...(outcome.ref ? { id: outcome.ref.slice(0, 200) } : {}), ...(url ? { url } : {}), spg: { missionId: r.spg.missionId, pending: !MISSION_OVER.includes(mission.status) && Boolean(states?.some((s) => s.state === "waiting")), ...accounts } };
  }
  // Already known as failed: unchanged, its first date kept.
  if (!r.spg.pending) return r;
  return { network: r.network, ok: false, error: outcome.why, spg: { missionId: r.spg.missionId, pending: false, failedAt: now.toISOString(), ...accounts } };
}
