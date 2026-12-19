import { createHash } from "node:crypto";

import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { readBytes } from "@/lib/minimax";
import { spgClient } from "@/lib/publishing/spg";
import type { Publication, PublicationState } from "@/lib/studio/publication";

import { CATALOG, type ProductionMission, assetRefFor, ownerProduct } from "./mission";

/**
 * A video the studio made for another product's brand stays here (direction
 * 19/12): it is declared to EBOS's SPG by its reference and fingerprint, the
 * brand's product cites it, and the SPG reads the file here when it
 * publishes (app/api/spg/media). Declared once a person validated it: a
 * mission delivered, or a video of a stored brand whose publication was
 * validated. Idempotent on the SPG's side; what happened is kept in
 * actions_log, so no table is added.
 */
export const DECLARED = "spg_production_declared";
export const DECLARE_FAILED = "spg_production_declare_failed";

/** The cron tries a failed declaration again after this; the button on the video's page does not wait. */
const RETRY_HOURS = 24;
/** Videos declared in one cron pass: each one is read whole to compute its fingerprint. */
const PER_PASS = 3;

/** The states a studio publication only reaches after Ben's validation. */
const VALIDATED: PublicationState[] = ["validated", "publishing", "published", "partial", "failed", "handed"];
/** Our own brands cite their media freely: nothing to declare. */
const OWN_BRANDS = CATALOG.brands.filter((b) => b.owner_product === "formations").map((b) => b.brand_id);

type Deliverable = { animationId: number; pathname: string; renderedAt: Date | null; brand: string; title: string; description: string | null; missionId: string | null; alreadyOn: string[] };

/** Cut to the SPG's limit, never in the middle of a character. */
const cut = (text: string, max: number) => text.slice(0, max).replace(/[\uD800-\uDBFF]$/, "");

/** The studio page where the direction watches the video, with its usual sign-in; null when this site has no plain https address (local). */
export function studioPageUrl(animationId: number, appUrl: string = env.NEXT_PUBLIC_APP_URL): string | null {
  const url = `${appUrl.replace(/\/+$/, "")}/admin/marketing/animations/${animationId}`;
  return /^https:\/\/[a-z0-9.-]+\/[A-Za-z0-9._/-]*$/.test(url) ? url : null;
}

/** The video as it can be declared, or why there is nothing to declare. */
async function deliverableOf(animationId: number): Promise<{ ok: true; video: Deliverable } | { ok: false; error: string }> {
  const row = await prisma.marketingAnimation.findUnique({
    where: { id: animationId },
    select: {
      title: true,
      blobPathname: true,
      renderedAt: true,
      publication: true,
      longVideoId: true,
      mission: { select: { missionId: true, targetBrand: true, status: true, mission: true } },
      brandVersion: { select: { brand: { select: { brandId: true } } } },
    },
  });
  const brand = row?.mission?.targetBrand ?? row?.brandVersion?.brand.brandId;
  if (!row || !brand || row.longVideoId) return { ok: false, error: "Cette vidéo n'est pas faite pour un autre produit : rien à déclarer." };
  if (ownerProduct(brand) === "formations") return { ok: false, error: "Vidéo d'une marque de Formations : rien à déclarer." };
  if (!row.blobPathname) return { ok: false, error: "Le MP4 n'est pas encore rendu." };
  const publication = row.publication as Publication | null;
  if (row.mission ? row.mission.status !== "delivered" : !publication || !VALIDATED.includes(publication.state)) return { ok: false, error: "Validez d'abord la vidéo dans Demandes : elle est déclarée ensuite." };
  const brief = row.mission ? (row.mission.mission as ProductionMission).brief : null;
  const about = (brief ? `${brief.objective} Public : ${brief.audience}. Canal : ${brief.channel}.` : (publication?.final?.youtube ?? "")).trim();
  return {
    ok: true,
    video: { animationId, pathname: row.blobPathname, renderedAt: row.renderedAt, brand, title: cut(row.title.trim(), 200) || `Vidéo n°${animationId}`, description: cut(about, 1000) || null, missionId: row.mission?.missionId ?? null, alreadyOn: (publication?.results ?? []).filter((r) => r.ok || r.uncertain).map((r) => r.network) },
  };
}

/**
 * Declares a validated video to the SPG, or declares it again (same
 * reference, current file). Never throws; a failure is kept with its reason.
 */
export async function declareVideo(animationId: number): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  let brand: string | null = null;
  try {
    const found = await deliverableOf(animationId);
    if (!found.ok) return found;
    const v = found.video;
    brand = v.brand;
    const client = spgClient();
    if (!client) throw new Error("Liaison avec EBOS non configurée ici (SPG_URL et SPG_TOKEN dans Vercel).");
    // The very bytes app/api/spg/media serves: the SPG compares this fingerprint before publishing.
    const bytes = await readBytes(v.pathname);
    if (!bytes) throw new Error("Le MP4 est introuvable dans le stockage.");
    const assetRef = assetRefFor(animationId);
    const production = await client.declareProduction({
      asset_ref: assetRef,
      asset_sha256: createHash("sha256").update(bytes).digest("hex"),
      media_type: "video/mp4",
      brand_id: v.brand,
      title: v.title,
      description: v.description,
      production_mission_id: v.missionId,
      view_url: studioPageUrl(animationId),
    });
    await prisma.actionLog.create({ data: { type: DECLARED, payload: { animationId, brand: v.brand, assetRef, sha256: production.asset_sha256 } } }).catch(() => undefined);
    return { ok: true, message: `Vidéo déclarée à EBOS pour ${v.brand} (${assetRef}).` };
  } catch (error) {
    const reason = (error instanceof Error ? error.message : "erreur inconnue").slice(0, 300);
    if (brand) await prisma.actionLog.create({ data: { type: DECLARE_FAILED, payload: { animationId, brand, reason } } }).catch(() => undefined);
    return { ok: false, error: `Vidéo non déclarée à EBOS : ${reason}` };
  }
}

/**
 * The cron (app/api/cron/posts): validated videos EBOS does not know yet,
 * those delivered before this existed included. Not those the studio once
 * posted itself on the brand's accounts: declaring one is Ben's choice, on
 * its page, as the product could post it again. A few per pass, and a failed
 * one once a day. Returns how many were declared.
 */
export async function declareValidatedVideos(now = new Date()): Promise<number> {
  if (!spgClient()) return 0;
  const logs = await prisma.actionLog.findMany({
    where: { OR: [{ type: DECLARED }, { type: DECLARE_FAILED, createdAt: { gte: new Date(now.getTime() - RETRY_HOURS * 3_600_000) } }] },
    select: { payload: true },
  });
  const settled = [...new Set(logs.map((l) => Number((l.payload as { animationId?: unknown } | null)?.animationId)).filter((n) => Number.isInteger(n)))];
  const rows = await prisma.marketingAnimation.findMany({
    where: {
      id: { notIn: settled },
      longVideoId: null,
      blobPathname: { not: null },
      OR: [
        { mission: { is: { status: "delivered", targetBrand: { notIn: OWN_BRANDS } } } },
        { mission: { is: null }, brandVersion: { is: { brand: { is: { brandId: { notIn: OWN_BRANDS } } } } }, publication: { path: "$.state", equals: "handed" } },
      ],
    },
    orderBy: { id: "asc" },
    select: { id: true },
    take: PER_PASS,
  });
  let done = 0;
  for (const r of rows) if ((await declareVideo(r.id)).ok) done++;
  return done;
}

export type DeclarationView = { declaredAt: Date | null; /** Rendered again since: to be declared again. */ outdated: boolean; error: string | null; /** The networks the studio posted it on itself, or may have, before it stopped. */ alreadyOn: string[] };

/** Where a video stands with EBOS, for its page; null when there is nothing to declare. */
export async function declarationOf(animationId: number): Promise<DeclarationView | null> {
  const found = await deliverableOf(animationId);
  if (!found.ok) return null;
  const last = (type: string) => prisma.actionLog.findFirst({ where: { type, payload: { path: "$.animationId", equals: animationId } }, orderBy: { id: "desc" }, select: { id: true, createdAt: true, payload: true } });
  const [done, failed] = await Promise.all([last(DECLARED), last(DECLARE_FAILED)]);
  const { renderedAt } = found.video;
  return {
    declaredAt: done?.createdAt ?? null,
    outdated: Boolean(done && renderedAt && renderedAt > done.createdAt),
    error: failed && (!done || failed.id > done.id) ? String((failed.payload as { reason?: unknown } | null)?.reason ?? "") || null : null,
    alreadyOn: found.video.alreadyOn,
  };
}
