import type { Prisma } from "@prisma/client";

import { brandKitSha256 } from "@/lib/brand-kit/fingerprint";
import { type BrandKit, brandKitSchema } from "@/lib/brand-kit/schema";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { externalSceneTypes, factsForBrand, writeStoryboard } from "@/lib/marketing/motion/ai";
import { EXTERNAL_KIND, requestRender } from "@/lib/marketing/motion/server";
import { MAX_TOTAL_SECONDS, type MotionFormat, type Scene, type Storyboard, displayUrl, totalSeconds } from "@/lib/marketing/motion/storyboard";
import { PRODUCT_SCENE_TYPES } from "@/lib/marketing/motion/product-scenes";
import { newSeed } from "@/lib/marketing/motion/style";

import { type CostPart, MISSION_STATUS_LABEL, type MissionStatus, type ProductionMission, missionCost, missionProblems, numbersOutsideFacts, productionMissionSchema } from "./mission";

/**
 * Productions for another brand (production-mission.v1, EBOS): a mission
 * comes in with the brand's kit (brand-kit.v1); it is checked before any
 * paid call, the motion engine writes and renders the video with that kit
 * and the brand's facts only, and the deliverable waits for Ben's validation
 * (Admin › Prise MCP › Demandes) before it is handed over. Nothing is ever
 * scheduled or published on this platform's channels: the animation has no
 * post. Every step is traced on the mission row.
 */

type Result<T> = ({ ok: true } & T) | { ok: false; error: string; problems?: string[] };
type Client = { clientId: string; clientName: string };
type Row = Awaited<ReturnType<typeof prisma.productionMission.findFirstOrThrow>>;

/** What a mission reports back (production-mission.v1 fields, plus the trace). */
export type MissionView = {
  mission_id: string;
  target_brand: string;
  brand_kit_version: string;
  brand_kit_sha256: string;
  capability: string;
  requested_by: string;
  provider: { product: string; tool: string };
  status: MissionStatus | "failed";
  statut: string;
  animation_id: number | null;
  asset_ref: string | null;
  validation_request_id: number | null;
  cost: { amount: number | null; currency: "USD"; unknown: boolean; parts: CostPart[] };
  error: string | null;
  created_at: string;
  updated_at: string;
};

const MCP_FORMAT: Record<string, MotionFormat> = { linkedin: "portrait", instagram: "portrait", facebook: "portrait", whatsapp_group: "square" };

/** The format of a channel: portrait for the feeds, square for a group, vertical (stories, reels, TikTok, shorts) otherwise. */
export function formatForMissionChannel(channel: string): MotionFormat {
  return MCP_FORMAT[channel] ?? "vertical";
}

/** Every word a viewer reads on screen (the address of the call to action excepted). */
export function sceneTexts(storyboard: Storyboard): string[] {
  const out: string[] = [];
  for (const sc of storyboard.scenes as Scene[]) {
    const s = sc as Record<string, unknown>;
    for (const key of ["text", "keyword", "value", "label", "title", "caption", "heading", "button"]) if (typeof s[key] === "string") out.push(s[key] as string);
    for (const key of ["items", "rows"]) if (Array.isArray(s[key])) out.push(...(s[key] as string[]));
    if (Array.isArray(s.cells)) out.push(...(s.cells as Array<{ label: string }>).map((c) => c.label));
  }
  return out.filter(Boolean);
}

/** The video within the brief's length: every plan shortened in the same proportion, never under a second. */
export function fitDuration(storyboard: Storyboard, maxSeconds: number): Storyboard {
  const total = totalSeconds(storyboard);
  if (total <= maxSeconds) return storyboard;
  const k = maxSeconds / total;
  return { ...storyboard, scenes: storyboard.scenes.map((s) => ({ ...s, seconds: Math.max(1, Math.floor(s.seconds * k * 10) / 10) })) };
}

/**
 * The cost of a mission as measured: the writing AI's calls billed to it
 * (ai_usage with this mission), and the parts nobody measures (the render's
 * minutes, the file storage) declared unknown. One unknown part makes the
 * total unknown: it is never 0 by default.
 */
export async function measureMissionCost(missionId: string): Promise<ReturnType<typeof missionCost>> {
  const calls = await prisma.actionLog.findMany({ where: { type: "ai_usage", payload: { path: "$.mission", equals: missionId } }, select: { payload: true } });
  const ai = calls.reduce((sum, c) => sum + (typeof (c.payload as { usd?: unknown })?.usd === "number" ? (c.payload as { usd: number }).usd : 0), 0);
  return missionCost([
    { what: "Rédaction du scénario (IA, jetons facturés)", usd: calls.length ? ai : null },
    { what: "Rendu MP4 (GitHub Actions) et stockage (Vercel Blob), non mesurés", usd: null },
  ]);
}

async function saveCost(missionId: string) {
  const cost = await measureMissionCost(missionId);
  await prisma.productionMission.update({ where: { missionId }, data: { costUsd: cost.amount, costUnknown: cost.unknown, costParts: cost.parts as unknown as Prisma.InputJsonValue } });
  return cost;
}

/** The mission's status, with what its validation request became (refused, lapsed). */
async function liveStatus(row: Row, now: Date): Promise<MissionStatus | "failed"> {
  if (row.status !== "awaiting_validation" || !row.requestId) return row.status as MissionStatus | "failed";
  const request = await prisma.mcpRequest.findUnique({ where: { id: row.requestId }, select: { status: true, expiresAt: true } });
  const next: MissionStatus | null = request?.status === "rejected" ? "rejected" : request && request.status === "pending" && request.expiresAt <= now ? "expired" : request?.status === "expired" ? "expired" : null;
  if (!next) return "awaiting_validation";
  await prisma.productionMission.update({ where: { id: row.id }, data: { status: next } });
  return next;
}

export async function missionView(row: Row, now = new Date()): Promise<MissionView> {
  const mission = row.mission as ProductionMission;
  const status = await liveStatus(row, now);
  const parts = (Array.isArray(row.costParts) ? row.costParts : []) as CostPart[];
  return {
    mission_id: row.missionId,
    target_brand: row.targetBrand,
    brand_kit_version: row.brandKitVersion,
    brand_kit_sha256: row.brandKitSha256,
    capability: row.capability,
    requested_by: row.requestedBy,
    provider: mission.provider,
    status,
    statut: MISSION_STATUS_LABEL[status],
    animation_id: row.animationId,
    asset_ref: status === "delivered" ? row.assetRef : null,
    validation_request_id: row.requestId,
    cost: { amount: row.costUnknown || row.costUsd === null ? null : Number(row.costUsd), currency: "USD", unknown: row.costUnknown || row.costUsd === null, parts },
    error: row.error,
    created_at: row.createdAt.toISOString(),
    updated_at: row.updatedAt.toISOString(),
  };
}

export async function getMission(missionId: string, now = new Date()): Promise<MissionView | null> {
  const row = await prisma.productionMission.findUnique({ where: { missionId } });
  return row ? missionView(row, now) : null;
}

export async function listMissions(filter: { brand?: string; take?: number } = {}, now = new Date()): Promise<MissionView[]> {
  const rows = await prisma.productionMission.findMany({ where: filter.brand ? { targetBrand: filter.brand } : {}, orderBy: { createdAt: "desc" }, take: filter.take ?? 20 });
  return Promise.all(rows.map((r) => missionView(r, now)));
}

/** Parses and checks a mission and its kit, without storing or calling anything. */
export function checkMission(rawMission: unknown, rawKit: unknown, now = new Date()): Result<{ mission: ProductionMission; kit: BrandKit; sha256: string }> {
  const kit = brandKitSchema.safeParse(rawKit);
  if (!kit.success) return { ok: false, error: "Charte de marque refusée (brand-kit.v1).", problems: kit.error.issues.slice(0, 8).map((i) => `brand_kit.${i.path.join(".")} : ${i.message}`) };
  const mission = productionMissionSchema.safeParse(rawMission);
  if (!mission.success) return { ok: false, error: "Mission refusée (production-mission.v1).", problems: mission.error.issues.slice(0, 8).map((i) => `mission.${i.path.join(".")} : ${i.message}`) };
  const sha256 = brandKitSha256(kit.data);
  const problems = missionProblems(mission.data, kit.data, sha256, now, MAX_TOTAL_SECONDS);
  if (problems.length) return { ok: false, error: "Mission incohérente : rien n'a été produit.", problems };
  return { ok: true, mission: mission.data, kit: kit.data, sha256 };
}

async function fail(missionId: string, error: string) {
  await prisma.productionMission.update({ where: { missionId }, data: { status: "failed", error: error.slice(0, 300) } });
  await saveCost(missionId);
  return { ok: false as const, error };
}

/**
 * Receives a mission: checks it (nothing stored, nothing paid when it does
 * not hold), records it, has the storyboard written with the brand's kit
 * and facts, refuses any figure the facts do not supply, and asks the
 * render when `render`. The same mission_id is never produced twice.
 */
export async function receiveMission(input: { mission: unknown; brandKit: unknown; format?: MotionFormat; render?: boolean; client: Client }, now = new Date()): Promise<Result<{ mission: MissionView; duplicate?: true; message: string }>> {
  const checked = checkMission(input.mission, input.brandKit, now);
  if (!checked.ok) {
    await prisma.actionLog.create({ data: { type: "production_mission_refused", payload: { problems: (checked.problems ?? [checked.error]).slice(0, 8), by: `mcp:${input.client.clientName}`.slice(0, 80) } } }).catch(() => undefined);
    return checked;
  }
  const { mission, kit, sha256 } = checked;
  const existing = await prisma.productionMission.findUnique({ where: { missionId: mission.mission_id } });
  if (existing) return { ok: true, duplicate: true, mission: await missionView(existing, now), message: "Mission déjà reçue : elle n'est pas produite une seconde fois." };
  try {
    await prisma.productionMission.create({
      data: {
        missionId: mission.mission_id,
        requestedBy: mission.requested_by,
        capability: mission.capability,
        targetBrand: mission.target_brand,
        brandKitVersion: kit.version,
        brandKitSha256: sha256,
        brandKit: kit as unknown as Prisma.InputJsonValue,
        mission: mission as unknown as Prisma.InputJsonValue,
        status: "requested",
        createdBy: `mcp:${input.client.clientName}`.slice(0, 80),
        clientId: input.client.clientId.slice(0, 80),
      },
    });
  } catch {
    // Two calls with the same mission at once: the other one produces it.
    const other = await prisma.productionMission.findUnique({ where: { missionId: mission.mission_id } });
    if (other) return { ok: true, duplicate: true, mission: await missionView(other, now), message: "Mission déjà reçue : elle n'est pas produite une seconde fois." };
    return { ok: false, error: "La mission n'a pas pu être enregistrée. Réessayez." };
  }
  await prisma.actionLog.create({ data: { type: "production_mission_received", payload: { missionId: mission.mission_id, brand: kit.brand_id, kitVersion: kit.version } } }).catch(() => undefined);

  const brief = `${mission.brief.objective} Public : ${mission.brief.audience}. Canal : ${mission.brief.channel}. Durée : ${mission.brief.max_duration_s} secondes au plus.`;
  const written = await writeStoryboard({
    kind: "cert",
    facts: factsForBrand(mission.facts),
    brief,
    destination: { forModel: `le site de ${kit.signature}`, url: displayUrl(kit.cta_url) },
    footage: false,
    brand: { kit, missionId: mission.mission_id },
  });
  if (!written.ok) return fail(mission.mission_id, written.error);
  const outside = numbersOutsideFacts(sceneTexts(written.storyboard), mission.facts);
  if (outside.length) return fail(mission.mission_id, `Chiffres absents des faits de la marque : ${outside.slice(0, 6).join(", ")}. Rien n'a été rendu.`);
  const storyboard = fitDuration({ ...written.storyboard, seed: newSeed(), sfx: true, noVoice: true }, mission.brief.max_duration_s);
  const animation = await prisma.marketingAnimation.create({
    data: {
      postId: null,
      kind: EXTERNAL_KIND,
      format: input.format ?? formatForMissionChannel(mission.brief.channel),
      title: `${kit.signature.slice(0, 40)} · ${written.title}`.slice(0, 120),
      storyboard: JSON.stringify(storyboard),
      createdBy: `mcp:${input.client.clientName}`.slice(0, 80),
    },
  });
  await prisma.productionMission.update({ where: { missionId: mission.mission_id }, data: { animationId: animation.id } });
  await saveCost(mission.mission_id);
  let message = `Vidéo n°${animation.id} écrite à la charte ${kit.brand_id} ${kit.version}.`;
  if (input.render) {
    const r = await requestRender(animation.id, now);
    message += r.ok ? ` ${r.message} Le livrable attendra ensuite la validation de Ben.` : ` Rendu non lancé : ${r.error}`;
  } else {
    message += " Rendu : action render (id) quand le scénario convient ; le livrable attendra ensuite la validation de Ben.";
  }
  const row = await prisma.productionMission.findUniqueOrThrow({ where: { missionId: mission.mission_id } });
  return { ok: true, mission: await missionView(row, now), message };
}

/** An external animation changed after its render: its mission goes back to production (a pending validation can no longer deliver it). */
export async function onExternalAnimationEdited(animationId: number, storyboard: Storyboard): Promise<string | null> {
  const row = await prisma.productionMission.findUnique({ where: { animationId } });
  if (!row) return null;
  const facts = (row.mission as ProductionMission).facts;
  // A product scene only when the brand's kit lists it (brand-kit extension motion.scenes).
  const kit = brandKitSchema.safeParse(row.brandKit);
  const allowed = kit.success ? externalSceneTypes(kit.data) : [];
  const foreign = storyboard.scenes.filter((s) => (PRODUCT_SCENE_TYPES as readonly string[]).includes(s.type) && !allowed.includes(s.type)).map((s) => s.type);
  if (foreign.length) return `Scènes absentes de la charte de la marque : ${[...new Set(foreign)].join(", ")}.`;
  const outside = numbersOutsideFacts(sceneTexts(storyboard), facts);
  if (outside.length) return `Chiffres absents des faits de la marque : ${outside.slice(0, 6).join(", ")}.`;
  await prisma.productionMission.update({ where: { id: row.id }, data: { status: "requested", error: null, assetRef: null } });
  return null;
}

/**
 * The MP4 of a mission's animation is there: the mission waits for Ben's
 * validation, asked in the existing request circuit (Admin › Prise MCP ›
 * Demandes, kind content_brand_delivery, at most « checked »).
 */
export async function onMissionRendered(animationId: number, pathname: string, now = new Date()): Promise<void> {
  const row = await prisma.productionMission.findUnique({ where: { animationId } });
  if (!row) return;
  await saveCost(row.missionId);
  const { createRequest } = await import("@/lib/mcp/requests");
  const summary = `Livrer à ${row.targetBrand} la vidéo n°${animationId} de la mission ${row.missionId} (charte ${row.brandKitVersion}). Rien n'est publié : le fichier est remis à la marque.`;
  try {
    const request = await createRequest("content_brand_delivery", { missionId: row.missionId, animationId, pathname }, summary, { clientId: row.clientId ?? "production", clientName: row.createdBy.replace(/^mcp:/, "") }, now, "animations");
    await prisma.productionMission.update({ where: { id: row.id }, data: { status: "awaiting_validation", requestId: request.id, error: null } });
  } catch (error) {
    console.error("[production] validation request", error instanceof Error ? error.message : error);
    await prisma.productionMission.update({ where: { id: row.id }, data: { status: "awaiting_validation", error: "Demande de validation non créée : relancez le rendu." } });
  }
}

export async function onMissionRenderFailed(animationId: number, error: string): Promise<void> {
  await prisma.productionMission.updateMany({ where: { animationId }, data: { status: "failed", error: `Rendu : ${error}`.slice(0, 300) } });
}

/**
 * Ben validated the deliverable: it is the one he saw (same file), and the
 * mission is delivered with its reference. Nothing is published.
 */
export async function deliverMission(p: { missionId: string; animationId: number; pathname: string }): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  const row = await prisma.productionMission.findUnique({ where: { missionId: p.missionId } });
  if (!row || row.animationId !== p.animationId) return { ok: false, error: "Mission ou vidéo introuvable : rien n'a été livré." };
  const animation = await prisma.marketingAnimation.findUnique({ where: { id: p.animationId }, select: { status: true, blobPathname: true } });
  if (animation?.status !== "ready" || animation.blobPathname !== p.pathname) return { ok: false, error: "La vidéo a changé depuis la demande : rien n'a été livré. Relancez son rendu." };
  await prisma.productionMission.update({ where: { id: row.id }, data: { status: "delivered", assetRef: p.pathname, error: null } });
  const cost = await saveCost(row.missionId);
  await prisma.actionLog.create({ data: { type: "production_mission_delivered", payload: { missionId: row.missionId, brand: row.targetBrand, animationId: p.animationId } } }).catch(() => undefined);
  return { ok: true, message: `Mission ${row.missionId} livrée à ${row.targetBrand} (coût : ${cost.unknown ? "inconnu en partie" : `${cost.amount} USD`}). Lien de l'éditeur : ${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/admin/marketing/animations/${p.animationId}` };
}
