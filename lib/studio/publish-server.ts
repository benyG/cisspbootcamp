import { after } from "next/server";

import type { Network } from "@/lib/brands/charter";
import { prisma } from "@/lib/db";
import { reportIntegrationError } from "@/lib/integration-alerts-server";
import { brandConnections, publishOnBrandInstagram, publishOnTikTok, publishOnYouTube } from "@/lib/social/server";

import { type NetworkResult, type Publication, pendingNetworks, publicationOutcome } from "./publication";
import { brandIdOf, publicationOf, savePublication } from "./publication-server";

/**
 * Ben's validation publishes (mission 2, pistes 13 and 14): « validation =
 * publication ». His yes marks the video validated; the video then goes,
 * as it is, to each network its publication names, on the brand's own
 * accounts (Admin › Marques). Each network's result is kept; a network
 * that failed is tried again by the cron, never one that succeeded.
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
  const p = await publicationOf(target);
  if (!p || p.state !== "awaiting") return { ok: false, error: "Cette vidéo n'attend pas de validation." };
  if (!p.final) return { ok: false, error: "Les textes de publication manquent : préparez-les d'abord." };
  await savePublication(target, { ...p, state: "validated", at: now.toISOString() });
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
    return { network, ok: false, error: e instanceof Error ? e.message.slice(0, 300) : "Erreur inconnue." };
  }
}

/** Publishes a validated video on its networks still to do, and records the outcome. */
export async function deliverPublication(target: Target, now = new Date()): Promise<Publication | null> {
  const p = await publicationOf(target);
  if (!p || !p.final) return p;
  const stale = p.state === "publishing" && (!p.at || now.getTime() - new Date(p.at).getTime() > PUBLISHING_STALE_MINUTES * 60_000);
  const retry = (p.state === "partial" || p.state === "failed") && (p.attempts ?? 1) < MAX_ATTEMPTS;
  if (p.state !== "validated" && !stale && !retry) return p;
  const todo = pendingNetworks(p);
  await savePublication(target, { ...p, state: "publishing", at: now.toISOString() });
  const pathname = await mp4Of(target);
  const brandId = await brandIdOf(target);
  const connected = (await brandConnections(brandId).catch(() => [])).map((c) => c.network);
  const fresh: NetworkResult[] = [];
  for (const n of todo) {
    if (!pathname) fresh.push({ network: n, ok: false, error: "MP4 introuvable." });
    else if (!connected.includes(n)) fresh.push({ network: n, ok: false, error: "Compte non connecté pour cette marque (Admin › Marques)." });
    else fresh.push(await onNetwork(n, { brandId, pathname, p }, now));
  }
  const out = publicationOutcome(p.networks, p.results ?? [], fresh);
  const next: Publication = { ...p, state: out.state, results: out.results, at: now.toISOString(), attempts: (p.attempts ?? 0) + 1 };
  await savePublication(target, next);
  await prisma.actionLog.create({ data: { type: "studio_published", payload: { ...target, brand: brandId, state: out.state, results: out.results.map((r) => ({ network: r.network, ok: r.ok, url: r.url ?? null })) } } }).catch(() => undefined);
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
