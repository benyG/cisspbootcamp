import { after } from "next/server";

import type { Network } from "@/lib/brands/charter";
import { prisma } from "@/lib/db";
import { reportIntegrationError } from "@/lib/integration-alerts-server";
import { declareLater } from "@/lib/production/declare-later";
import { isOwnBrand } from "@/lib/production/mission";
import { SocialError, brandConnections, publishOnBrandInstagram, publishOnTikTok, publishOnYouTube } from "@/lib/social/server";

import { type NetworkResult, type Publication, interruptedResult, pendingNetworks, publicationOutcome } from "./publication";
import { LONG_VIDEO_ELSEWHERE, brandIdOf, claimPublication, missionBound, publicationOf, savePublication } from "./publication-server";
import { publishingRoute } from "@/lib/publishing/gate";

/**
 * Ben's validation publishes (mission 2, pistes 13 and 14): « validation =
 * publication ». His yes marks the video validated; the video then goes,
 * as it is, to each network its publication names, on the brand's own
 * accounts (Admin › Marques). Each network's result is kept; a network
 * that failed is tried again by the cron, never one that succeeded.
 *
 * For another product's brand, his yes publishes nothing here (direction
 * 19/12): the video is declared to EBOS, the product cites it there, and
 * the direction decides there. One way out, so never two posts.
 */
type Target = { animationId: number } | { longVideoId: number };

/** A run that stopped half way (the function was cut) is taken again after this. */
export const PUBLISHING_STALE_MINUTES = 30;
const MAX_ATTEMPTS = 3;

function defer(task: () => Promise<unknown>): void {
  try {
    after(task);
  } catch {
    void task().catch(() => undefined);
  }
}

export async function publishVideo(target: Target, now = new Date()): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  if (await missionBound(target)) return { ok: false, error: "Vidéo d'une mission EBOS : elle est livrée au client, jamais publiée sur nos réseaux." };
  const p = await publicationOf(target);
  if (!p || p.state !== "awaiting") return { ok: false, error: "Cette vidéo n'attend pas de validation." };
  if (!p.final) return { ok: false, error: "Les textes de publication manquent : préparez-les d'abord." };
  const brandId = await brandIdOf(target);
  if (!isOwnBrand(brandId)) {
    if (!("animationId" in target)) return { ok: false, error: LONG_VIDEO_ELSEWHERE };
    if (!(await claimPublication(target, p, { ...p, state: "handed", at: now.toISOString() }))) return { ok: false, error: "Cette vidéo vient d'être validée." };
    declareLater(target.animationId);
    return { ok: true, message: `Vidéo validée et déclarée à EBOS pour ${brandId} : le produit peut la publier, la direction décide dans EBOS.` };
  }
  if (!(await claimPublication(target, p, { ...p, state: "validated", at: now.toISOString() }))) return { ok: false, error: "Cette vidéo vient d'être validée." };
  defer(() => deliverPublication(target));
  return { ok: true, message: `Vidéo validée : publication en cours sur ${p.networks.join(", ")}.` };
}

async function mp4Of(target: Target): Promise<string | null> {
  if ("longVideoId" in target) return (await prisma.longVideo.findUnique({ where: { id: target.longVideoId }, select: { blobPathname: true } }))?.blobPathname ?? null;
  return (await prisma.marketingAnimation.findUnique({ where: { id: target.animationId }, select: { blobPathname: true } }))?.blobPathname ?? null;
}

async function onNetwork(network: Network, input: { brandId: string; pathname: string; p: Publication }, now: Date): Promise<NetworkResult> {
  const final = input.p.final!;
  try {
    if (network === "youtube") {
      const r = await publishOnYouTube({ brandId: input.brandId, pathname: input.pathname, title: final.youtubeTitle, description: final.youtube, tags: (input.p.texts?.hashtags ?? []).map((h) => h.replace(/^#/, "")) });
      return { network, ok: true, id: r.id, url: r.url };
    }
    if (network === "tiktok") return { network, ok: true, id: (await publishOnTikTok({ brandId: input.brandId, pathname: input.pathname, caption: final.tiktok }, now)).id };
    return { network, ok: true, id: (await publishOnBrandInstagram({ brandId: input.brandId, pathname: input.pathname, caption: final.instagram }, now)).id };
  } catch (e) {
    // Only a refusal the network answered (or a check before sending) is sure; anything else may have published.
    const sure = e instanceof SocialError && e.definite;
    return { network, ok: false, error: e instanceof Error ? e.message.slice(0, 300) : "Erreur inconnue.", ...(sure ? {} : { uncertain: true }) };
  }
}

/**
 * A video of another product's brand, validated before the studio stopped
 * posting for it: nothing more is sent. Never sent yet, it is handed to
 * EBOS; already on a network, or perhaps, it stays as it is, so that the
 * product does not post it a second time unless Ben declares it himself.
 */
async function handOver(target: Target, p: Publication, now: Date): Promise<Publication | null> {
  if (!["validated", "publishing", "partial", "failed"].includes(p.state)) return p;
  if (p.state === "publishing" && p.at && now.getTime() - new Date(p.at).getTime() <= PUBLISHING_STALE_MINUTES * 60_000) return p;
  const results = p.inflight ? [...(p.results ?? []).filter((r) => r.network !== p.inflight), interruptedResult(p.inflight)] : (p.results ?? []);
  const base: Publication = { ...p, results, inflight: null, at: now.toISOString() };
  const sent = results.some((r) => r.ok || r.uncertain);
  if (sent || !("animationId" in target)) {
    if (p.state === "partial" || p.state === "failed") return p;
    const out = publicationOutcome(p.networks, results, sent ? [] : p.networks.map((network) => ({ network, ok: false, error: LONG_VIDEO_ELSEWHERE })));
    const closed: Publication = { ...base, state: out.state, results: out.results, attempts: MAX_ATTEMPTS };
    return (await claimPublication(target, p, closed)) ? closed : publicationOf(target);
  }
  const handed: Publication = { ...base, state: "handed" };
  if (!(await claimPublication(target, p, handed))) return publicationOf(target);
  declareLater(target.animationId);
  return handed;
}

/**
 * Publishes a validated video on its networks still to do, and records the
 * outcome. The run is claimed atomically; each network's result is saved as
 * soon as it is known, and the network being sent to is noted first, so a
 * run cut half way leaves it uncertain rather than sent twice.
 */
export async function deliverPublication(target: Target, now = new Date()): Promise<Publication | null> {
  const p = await publicationOf(target);
  if (!p || !p.final) return p;
  const brandId = await brandIdOf(target);
  if (!isOwnBrand(brandId)) return handOver(target, p, now);
  const stale = p.state === "publishing" && (!p.at || now.getTime() - new Date(p.at).getTime() > PUBLISHING_STALE_MINUTES * 60_000);
  const retry = (p.state === "partial" || p.state === "failed") && (p.attempts ?? 1) < MAX_ATTEMPTS;
  if (p.state !== "validated" && !stale && !retry) return p;
  // A run cut half way: the network it was sending to is uncertain, never sent again by itself.
  const carried = stale && p.inflight ? [...(p.results ?? []).filter((r) => r.network !== p.inflight), interruptedResult(p.inflight)] : (p.results ?? []);
  const todo = pendingNetworks({ networks: p.networks, results: carried });
  let current: Publication = { ...p, state: "publishing", at: now.toISOString(), results: carried, inflight: null };
  if (!(await claimPublication(target, p, current))) return publicationOf(target);
  const pathname = await mp4Of(target);
  const connected = (await brandConnections(brandId).catch(() => [])).map((c) => c.network);
  const fresh: NetworkResult[] = [];
  for (const n of todo) {
    let r: NetworkResult;
    // The publishing port (step 2): a brand Ben refused on this account, or an account cut, is a sure failure: nothing is sent.
    const gate = pathname ? await publishingRoute({ network: n, brandId }) : null;
    if (!pathname) r = { network: n, ok: false, error: "MP4 introuvable." };
    else if (gate && gate.route !== "local") r = { network: n, ok: false, error: gate.message! };
    else if (!connected.includes(n)) r = { network: n, ok: false, error: "Compte non connecté pour cette marque (Admin › Marques)." };
    else {
      current = { ...current, inflight: n };
      await savePublication(target, current);
      r = await onNetwork(n, { brandId, pathname, p }, now);
    }
    fresh.push(r);
    current = { ...current, inflight: null, results: publicationOutcome(p.networks, carried, fresh).results };
    await savePublication(target, current);
  }
  const out = publicationOutcome(p.networks, carried, fresh);
  const next: Publication = { ...current, state: out.state, results: out.results, inflight: null, at: now.toISOString(), attempts: (p.attempts ?? 0) + 1 };
  await savePublication(target, next);
  await prisma.actionLog.create({ data: { type: "studio_published", payload: { ...target, brand: brandId, state: out.state, results: out.results.map((r) => ({ network: r.network, ok: r.ok, uncertain: Boolean(r.uncertain), url: r.url ?? null })) } } }).catch(() => undefined);
  if (out.state !== "published") await reportIntegrationError("motion_render", new Error(`Publication ${out.state === "partial" ? "partielle" : "échouée"} : ${out.results.filter((r) => !r.ok).map((r) => `${r.network} (${r.error})`).join(" ; ")}`)).catch(() => undefined);
  return next;
}

/** The cron: validated videos not yet sent, runs cut half way, and failed networks (three tries at most). */
export async function publishValidatedVideos(now = new Date()): Promise<number> {
  const states = ["validated", "publishing", "partial", "failed"];
  const or = states.map((s) => ({ publication: { path: "$.state", equals: s } }));
  const [shorts, longs] = await Promise.all([
    prisma.marketingAnimation.findMany({ where: { longVideoId: null, OR: or }, select: { id: true }, take: 10 }),
    prisma.longVideo.findMany({ where: { OR: or }, select: { id: true }, take: 5 }),
  ]);
  let done = 0;
  for (const t of [...shorts.map((r) => ({ animationId: r.id })), ...longs.map((r) => ({ longVideoId: r.id }))] as Target[]) {
    const before = await publicationOf(t);
    const after_ = await deliverPublication(t, now).catch(() => null);
    if (after_ && after_ !== before && after_.state !== before?.state) done++;
  }
  return done;
}
