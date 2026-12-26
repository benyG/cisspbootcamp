import { createHash } from "node:crypto";

import { after } from "next/server";

import { BUILTIN_BRAND_IDS, isBuiltinBrand } from "@/lib/brand-kit/builtin";

import type { Network } from "@/lib/brands/charter";
import { prisma } from "@/lib/db";
import { loadGuardrails } from "@/lib/guardrails-server";
import { reportIntegrationError } from "@/lib/integration-alerts-server";
import { SocialError, brandConnections, publishOnBrandInstagram, publishOnTikTok, publishOnYouTube } from "@/lib/social/server";

import { type NetworkResult, type Publication, interruptedResult, pendingNetworks, publicationOutcome } from "./publication";
import { brandIdOf, claimPublication, missionBound, publicationOf, savePublication } from "./publication-server";
import { activeCharter } from "@/lib/brands/server";
import { env } from "@/lib/env";
import { readBytes } from "@/lib/minimax";
import { publishingRoute } from "@/lib/publishing/gate";
import { type SpgAccount, spgClient } from "@/lib/publishing/spg";
import { MAX_PUBLICATION_ATTEMPTS, noteHandover } from "@/lib/publishing/spg-media-server";
import { type SpgPostConfig, readSpgConfig } from "@/lib/publishing/spg-post";

import { followSpgResult, handVideoToSpg, spgFailure, spgFollowed, videoAssetRef } from "./spg-video";

/**
 * Ben's validation publishes (mission 2, pistes 13 and 14): « validation =
 * publication ». His yes marks the video validated; the video then goes,
 * as it is, to each network its publication names, on the brand's own
 * accounts: through EBOS, or from here when this site is the backup
 * (Admin › Marques). Each network's result is kept; a network that failed
 * is tried again by the cron, never one that succeeded.
 */
type Target = { animationId: number } | { longVideoId: number };

/** A run that stopped half way (the function was cut) is taken again after this. */
export const PUBLISHING_STALE_MINUTES = 30;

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
  // A video edited after the request is no longer rendered: refused at once, never three failed sends (23/12).
  if (!(await mp4Of(target))) {
    // Back in production: the next render prepares new texts and a new request (lib/marketing/motion/autopilot.ts).
    await savePublication(target, { state: "producing", by: p.by, networks: p.networks, ...(p.checks ? { checks: p.checks } : {}) });
    return { ok: false, error: "La vidéo a été modifiée depuis la demande et n'est plus rendue : rien n'est publié. Une nouvelle demande sera préparée quand elle sera rendue de nouveau." };
  }
  if (!(await claimPublication(target, p, { ...p, state: "validated", at: now.toISOString() }))) return { ok: false, error: "Cette vidéo vient d'être validée." };
  defer(() => deliverPublication(target));
  const brandId = await brandIdOf(target);
  return { ok: true, message: isBuiltinBrand(brandId) ? `Vidéo validée : publication en cours sur ${p.networks.join(", ")}.` : `Vidéo validée : remise à EBOS, où ${brandId} la publie.` };
}

/** While the general stop is on, nothing is handed over to EBOS. Unreadable: taken as on. */
const generalStop = () => loadGuardrails().then((g) => g.stopped, () => true);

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
 * Publishes a validated video on its networks still to do, and records the
 * outcome. The run is claimed atomically; each network's result is saved as
 * soon as it is known, and the network being sent to is noted first, so a
 * run cut half way leaves it uncertain rather than sent twice.
 */
export async function deliverPublication(target: Target, now = new Date()): Promise<Publication | null> {
  const p = await publicationOf(target);
  if (!p || !p.final) return p;
  const stale = p.state === "publishing" && (!p.at || now.getTime() - new Date(p.at).getTime() > PUBLISHING_STALE_MINUTES * 60_000);
  const retry = (p.state === "partial" || p.state === "failed") && (p.attempts ?? 1) < MAX_PUBLICATION_ATTEMPTS;
  if (p.state !== "validated" && !stale && !retry) return p;
  // A run cut half way: the network it was sending to is uncertain, never sent again by itself.
  const carried = stale && p.inflight ? [...(p.results ?? []).filter((r) => r.network !== p.inflight), interruptedResult(p.inflight)] : (p.results ?? []);
  const todo = pendingNetworks({ networks: p.networks, results: carried });
  let current: Publication = { ...p, state: "publishing", at: now.toISOString(), results: carried, inflight: null };
  if (!(await claimPublication(target, p, current))) return publicationOf(target);
  const pathname = await mp4Of(target);
  const brandId = await brandIdOf(target);
  if (!isBuiltinBrand(brandId)) return handToBrand(target, current, { brandId, carried, todo }, now);
  const connected = (await brandConnections(brandId).catch(() => [])).map((c) => c.network);
  const spg = spgClient();
  let spgAccounts: SpgAccount[] | null = null;
  let mediaSha: string | null = null;
  let spgConfig: SpgPostConfig | null = null;
  const fresh: NetworkResult[] = [];
  for (const n of todo) {
    let r: NetworkResult;
    // The publishing port (step 2): the site's switch first; an account cut, or a brand Ben refused on it, is a sure failure: nothing is sent.
    const gate = pathname ? await publishingRoute({ network: n, brandId }) : null;
    if (!pathname) r = { network: n, ok: false, error: "MP4 introuvable." };
    else if (gate?.route === "delegated" && (await generalStop())) r = { network: n, ok: false, waiting: true, error: "En attente : l'arrêt général est en place, rien n'est remis à EBOS avant sa levée." };
    else if (gate?.route === "delegated" && !spg) r = { network: n, ok: false, waiting: true, error: "En attente : EBOS n'est pas relié à ce site (SPG_URL et SPG_TOKEN)." };
    else if (gate?.route === "delegated") {
      try {
        if (!spgConfig) {
          const config = await readSpgConfig(spg!, brandId, now);
          if (!config.ok) throw new Error(config.error);
          spgConfig = config.config;
        }
        spgAccounts ??= await spg!.accounts();
        if (!mediaSha) {
          const bytes = await readBytes(pathname);
          if (!bytes) throw new Error("MP4 illisible : rien n'a été confié à la SPG.");
          mediaSha = createHash("sha256").update(bytes).digest("hex");
          await noteHandover(videoAssetRef(target), pathname);
        }
        const language = (await activeCharter(brandId).catch(() => null))?.kit.voice.languages[0] ?? "fr";
        r = await handVideoToSpg(spg!, spgAccounts, { target, network: n, brandId, final: p.final, language, media: { sha256: mediaSha }, config: spgConfig, now });
      } catch (e) {
        r = spgFailure(n, e);
      }
    } else if (gate && gate.route !== "local") r = { network: n, ok: false, error: gate.message! };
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
  // EBOS does not take it now: the video stays validated, the cron tries again, and no attempt is counted.
  if (fresh.some((r) => r.waiting)) {
    const waiting: Publication = { ...current, state: "validated", results: out.results, inflight: null, at: now.toISOString() };
    await savePublication(target, waiting);
    return waiting;
  }
  const next: Publication = { ...current, state: out.state, results: out.results, inflight: null, at: now.toISOString(), attempts: (p.attempts ?? 0) + 1 };
  await savePublication(target, next);
  await prisma.actionLog.create({ data: { type: "studio_published", payload: { ...target, brand: brandId, state: out.state, results: out.results.map((r) => ({ network: r.network, ok: r.ok, uncertain: Boolean(r.uncertain), url: r.url ?? null, spg: r.spg?.missionId ?? null })) } } }).catch(() => undefined);
  if (out.state === "partial" || out.state === "failed") await reportIntegrationError("motion_render", new Error(`Publication ${out.state === "partial" ? "partielle" : "échouée"} : ${out.results.filter((r) => !r.ok).map((r) => `${r.network} (${r.error})`).join(" ; ")}`)).catch(() => undefined);
  return next;
}

/**
 * A validated video of another product's brand (ExamBoot, CTF Factory) has
 * one way out, EBOS (direction 19/12): it is declared there and that product
 * publishes it. Never on a network from here, even with an account of the
 * brand connected: the same video would go out twice. One the studio had
 * already sent somewhere is not declared by itself, for the same reason.
 */
async function handToBrand(target: Target, current: Publication, run: { brandId: string; carried: NetworkResult[]; todo: Network[] }, now: Date): Promise<Publication> {
  const already = run.carried.some((r) => r.ok || r.uncertain);
  const declared = already ? { ok: false as const, error: "elle est peut-être déjà partie d'ici sur un réseau. Pour la remettre quand même, « Déclarer à la SPG » sur sa page." } : await declareVideoToSpg(target, now);
  const note = declared.ok ? `Remise à EBOS : c'est ${run.brandId} qui la publie.` : `Pas encore remise à EBOS : ${declared.error}`;
  const fresh: NetworkResult[] = run.todo.map((network) => ({ network, ok: false, error: note.slice(0, 300) }));
  const out = publicationOutcome(current.networks, run.carried, fresh);
  const next: Publication = { ...current, state: declared.ok ? "handed" : out.state, results: out.results, inflight: null, at: now.toISOString(), attempts: (current.attempts ?? 0) + 1 };
  await savePublication(target, next);
  if (!declared.ok) await reportIntegrationError("motion_render", new Error(note)).catch(() => undefined);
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
  await declareDeliveredVideos(now).catch((e: unknown) => console.error("[spg] déclaration", e instanceof Error ? e.message : e));
  return done + (await syncSpgVideos(now).catch(() => 0));
}

const DECLARED = "spg_production_declared";
const DECLARE_FAILED = "spg_production_declare_failed";
/** A failed declaration is tried again by the cron after this: each try reads the whole file. */
const DECLARE_RETRY_HOURS = 6;

/**
 * Videos delivered to another brand that EBOS does not know yet: the
 * declaration failed when Ben validated the delivery, or the delivery is
 * older than the automatic declaration. Two per pass. Returns how many were declared.
 */
export async function declareDeliveredVideos(now = new Date()): Promise<number> {
  if (!spgClient()) return 0;
  const logs = await prisma.actionLog.findMany({
    where: { OR: [{ type: DECLARED }, { type: DECLARE_FAILED, createdAt: { gte: new Date(now.getTime() - DECLARE_RETRY_HOURS * 3_600_000) } }] },
    select: { payload: true },
  });
  const settled = [...new Set(logs.flatMap((l) => { const n = (l.payload as { animationId?: unknown } | null)?.animationId; return typeof n === "number" ? [n] : []; }))];
  const rows = await prisma.productionMission.findMany({
    where: { status: "delivered", targetBrand: { notIn: [...BUILTIN_BRAND_IDS] }, animation: { is: { id: { notIn: settled }, status: "ready", blobPathname: { not: null } } } },
    orderBy: { id: "asc" },
    select: { animationId: true },
    take: 2,
  });
  let done = 0;
  for (const r of rows) if (r.animationId && (await declareVideoToSpg({ animationId: r.animationId }, now)).ok) done++;
  return done;
}

/**
 * Videos handed to the SPG: each pending network takes the SPG's answer
 * (published with its address, or failed); the others wait. A failed one is
 * read for SPG_RELAUNCH_DAYS more, in case the direction relaunches it in
 * EBOS, and a published one while EBOS has other accounts to come. Never hands anything again. Returns how many videos changed.
 */
export async function syncSpgVideos(now = new Date()): Promise<number> {
  const client = spgClient();
  if (!client) return 0;
  const or = [...["handed", "validated", "partial", "failed"].map((s) => ({ publication: { path: "$.state", equals: s } })), { publication: { path: "$.open", equals: true } }];
  // Newest first: a video partial or failed for good stays in that state, and must not take the place of the recent ones.
  const [shorts, longs] = await Promise.all([
    prisma.marketingAnimation.findMany({ where: { longVideoId: null, OR: or }, select: { id: true }, orderBy: { id: "desc" }, take: 20 }),
    prisma.longVideo.findMany({ where: { OR: or }, select: { id: true }, orderBy: { id: "desc" }, take: 10 }),
  ]);
  let changed = 0;
  for (const t of [...shorts.map((r) => ({ animationId: r.id })), ...longs.map((r) => ({ longVideoId: r.id }))] as Target[]) {
    const p = await publicationOf(t);
    if (!p?.results?.some((r) => spgFollowed(r, p.at, now))) continue;
    const results = await Promise.all(p.results.map((r) => (spgFollowed(r, p.at, now) ? followSpgResult(client, r, now) : Promise.resolve(r)).catch((e: unknown) => (console.error("[spg] vidéo", t, e instanceof Error ? e.message : e), r))));
    if (JSON.stringify(results) === JSON.stringify(p.results)) continue;
    const out = publicationOutcome(p.networks, results, []);
    const next: Publication = { ...p, state: p.state === "validated" && results.some((r) => r.waiting) ? "validated" : out.state, results: out.results, open: results.some((r) => r.ok && r.spg?.pending), at: now.toISOString() };
    if (!(await claimPublication(t, p, next))) continue;
    changed++;
    await prisma.actionLog.create({ data: { type: "studio_published", payload: { ...t, brand: await brandIdOf(t), state: out.state, results: out.results.map((r) => ({ network: r.network, ok: r.ok, url: r.url ?? null, spg: r.spg?.missionId ?? null })) } } }).catch(() => undefined);
    // Only a new failure is reported: a relaunch, or a success beside an old failure, is not one.
    const failedNow = results.some((r, i) => p.results![i]!.spg?.pending && !r.ok && !r.spg?.pending);
    if (failedNow) await reportIntegrationError("motion_render", new Error(`Publication SPG ${out.state === "partial" ? "partielle" : "échouée"} : ${out.results.filter((r) => !r.ok && !r.spg?.pending).map((r) => `${r.network} (${r.error})`).join(" ; ")}`)).catch(() => undefined);
  }
  return changed;
}

/**
 * A video made for another brand (ExamBoot, CTF Factory), declared to the
 * SPG by reference and fingerprint (POST /v1/productions): that brand's own
 * product cites it in its publication mission; the direction authorises it.
 * Nothing is published from here. Done when Ben validates the delivery or
 * the publication of the video, or by his gesture (admin, content_spg_declare).
 */
export async function declareVideoToSpg(target: Target, now = new Date(), { ordered = false } = {}): Promise<{ ok: true; message: string; assetRef: string; sha256: string } | { ok: false; error: string }> {
  const client = spgClient();
  if (!client) return { ok: false, error: "La SPG n'est pas activée sur ce déploiement (SPG_URL, SPG_TOKEN)." };
  const brandId = await brandIdOf(target);
  // An order is delivered by a declaration whatever its brand.
  if (!ordered && isBuiltinBrand(brandId)) return { ok: false, error: "Vidéo d'une marque de Formations : elle se publie par la validation (Demandes), pas par une déclaration." };
  const row =
    "longVideoId" in target
      ? await prisma.longVideo.findUnique({ where: { id: target.longVideoId }, select: { title: true, blobPathname: true } })
      : await prisma.marketingAnimation.findUnique({ where: { id: target.animationId }, select: { title: true, blobPathname: true } });
  if (!row?.blobPathname) return { ok: false, error: "La vidéo n'est pas encore rendue (MP4 manquant)." };
  const bytes = await readBytes(row.blobPathname);
  if (!bytes) return { ok: false, error: "MP4 illisible : rien n'a été déclaré." };
  const sha = createHash("sha256").update(bytes).digest("hex");
  const mission = "animationId" in target ? await prisma.productionMission.findFirst({ where: { animationId: target.animationId }, select: { missionId: true } }) : null;
  const base = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  const view = "longVideoId" in target ? `${base}/admin/marketing/longues/${target.longVideoId}` : `${base}/admin/marketing/animations/${target.animationId}`;
  try {
    await noteHandover(videoAssetRef(target), row.blobPathname);
    const declared = await client.declareProduction({
      asset_ref: videoAssetRef(target),
      asset_sha256: sha,
      media_type: "video/mp4",
      brand_id: brandId,
      title: row.title.slice(0, 200) || "Vidéo du studio",
      description: null,
      production_mission_id: mission?.missionId && /^[a-z0-9][a-z0-9-]{2,63}$/.test(mission.missionId) ? mission.missionId : null,
      view_url: /^https:\/\/[a-z0-9.-]+\/[A-Za-z0-9._/-]*$/.test(view) ? view : null,
    });
    await prisma.actionLog.create({ data: { type: DECLARED, payload: { ...target, brand: brandId, assetRef: declared.asset_ref, sha256: sha, at: now.toISOString() } } }).catch(() => undefined);
    return { ok: true, message: `Vidéo déclarée à la SPG pour ${brandId} (${declared.asset_ref}) : ce produit peut maintenant la citer dans sa mission de publication.`, assetRef: videoAssetRef(target), sha256: sha };
  } catch (e) {
    const reason = (e instanceof Error ? e.message : "SPG injoignable.").slice(0, 300);
    await prisma.actionLog.create({ data: { type: DECLARE_FAILED, payload: { ...target, brand: brandId, reason } } }).catch(() => undefined);
    return { ok: false, error: reason };
  }
}
