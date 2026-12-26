import type { Prisma } from "@prisma/client";

import { isBuiltinBrand } from "@/lib/brand-kit/builtin";
import { canonicalJson, canonicalSha256 } from "@/lib/brand-kit/canonical";
import { brandKitSha256 } from "@/lib/brand-kit/fingerprint";
import { motionProfileOf } from "@/lib/brands/charter";
import { brandFacts, charterBySha, charterByVersionId, recordMissionCharter } from "@/lib/brands/server";
import { type BrandKit, brandKitProblems, brandKitSchema } from "@/lib/brand-kit/schema";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { externalSceneTypes, factsForBrand, writeStoryboard } from "@/lib/marketing/motion/ai";
import { unclearStory } from "@/lib/marketing/motion/film";
import { EXTERNAL_KIND, requestRender } from "@/lib/marketing/motion/server";
import { MAX_TOTAL_SECONDS, type MotionFormat, type Scene, type Storyboard, totalSeconds } from "@/lib/marketing/motion/storyboard";
import { PRODUCT_SCENE_TYPES } from "@/lib/marketing/motion/product-scenes";
import { newSeed } from "@/lib/marketing/motion/style";
import { spgClient } from "@/lib/publishing/spg";
import { shownAddress, videoKit } from "@/lib/studio/brand-rules";

import { unreachableAssets } from "./assets";
import { type CostPart, MISSION_STATUS_LABEL, type MissionStatus, type ProductionMission, canTransition, missionCost, missionProblems, numbersOutsideFacts, productionMissionSchema } from "./mission";
import { type MotionProfile, motionProfileSchema } from "./motion-profile";

/**
 * Productions for another brand (production-mission.v1, EBOS canonical
 * contract): a mission comes in with the brand's kit (brand-kit.v1) and,
 * optionally, a motion profile (this engine's adaptation, motion-profile.ts).
 * Everything is checked before any paid call; the motion engine writes the
 * storyboard with the kit and the brand's facts only. Nothing is rendered on
 * receipt: the render is a separate step, asked with the cost known
 * beforehand and acknowledged (renderMission). The MP4 then waits for Ben's
 * validation (Admin › Prise MCP › Demandes) before it is delivered. Nothing
 * is ever scheduled or published on this platform's channels.
 *
 * Idempotent: a mission_id is produced once; the same mission_id with other
 * content is refused (mission_sha256), the same content returns the
 * mission as it stands (and retries its writing if that failed).
 */

type Result<T> = ({ ok: true } & T) | { ok: false; error: string; problems?: string[] };
type Client = { clientId: string; clientName: string };
type Row = Awaited<ReturnType<typeof prisma.productionMission.findFirstOrThrow>>;

/** What a mission reports back: the canonical document as it stands, and this platform's trace beside it. */
export type MissionView = {
  /** production-mission.v1, status, asset_ref and cost at their current value (valid against the EBOS schema). */
  mission: ProductionMission;
  suivi: {
    statut: string;
    etape: string;
    animation_id: number | null;
    validation_request_id: number | null;
    cout_detail: CostPart[];
    brand_kit_sha256: string;
    mission_sha256: string;
    motion_profile: boolean;
    error: string | null;
    created_at: string;
    updated_at: string;
  };
};

const MCP_FORMAT: Record<string, MotionFormat> = { linkedin: "portrait", instagram: "portrait", facebook: "portrait", whatsapp_group: "square" };

/** The format of a channel: portrait for the feeds, square for a group, vertical (stories, reels, TikTok, shorts) otherwise. */
export function formatForMissionChannel(channel: string): MotionFormat {
  return MCP_FORMAT[channel] ?? "vertical";
}

/** The deliverable's opaque reference here (asset_ref): never a URL, a storage path nor a token. */
export const assetRefFor = (animationId: number) => `formations:animation/${animationId}`;

const FOLLOW_UP_FIELDS = ["status", "asset_ref", "cost"];

/** The mission's own content, without its follow-up fields (status, asset_ref, cost): what makes it the same mission. Pure. */
export function missionContentSha256(rawMission: unknown): string {
  const content = Object.fromEntries(Object.entries(rawMission as Record<string, unknown>).filter(([k]) => !FOLLOW_UP_FIELDS.includes(k)));
  return canonicalSha256(content);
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
 * (ai_usage with this mission), no MiniMax (no clip, no voice for another
 * brand), and the parts nobody measures (the render's minutes, the file
 * storage) declared unknown. One unknown part makes the total unknown: it
 * is never 0 by default.
 */
export async function measureMissionCost(missionId: string): Promise<ReturnType<typeof missionCost>> {
  const calls = await prisma.actionLog.findMany({ where: { type: "ai_usage", payload: { path: "$.mission", equals: missionId } }, select: { payload: true } });
  const ai = calls.reduce((sum, c) => sum + (typeof (c.payload as { usd?: unknown })?.usd === "number" ? (c.payload as { usd: number }).usd : 0), 0);
  return missionCost([
    { what: "Rédaction du scénario (IA, jetons facturés)", usd: calls.length ? ai : null },
    { what: "Plans et voix MiniMax (aucun pour une autre marque)", usd: 0 },
    { what: "Rendu MP4 (machine Vercel) et stockage (Vercel Blob), non mesurés", usd: null },
  ]);
}

/** What the render step adds, said before it runs: no MiniMax, and two parts nobody measures. Pure. */
export function renderCostEstimate(storyboard?: string | null): ReturnType<typeof missionCost> {
  // Free plans without code are written by Claude when the render is asked: billed to the mission, measured then.
  const freeToCode = (() => {
    try {
      return ((JSON.parse(storyboard ?? "{}") as { scenes?: Array<{ type?: string; code?: string }> }).scenes ?? []).filter((s) => s.type === "free" && !s.code).length;
    } catch {
      return 0;
    }
  })();
  return missionCost([
    { what: "Plans et voix MiniMax : aucun (ni clip ni voix off pour une autre marque)", usd: 0 },
    ...(freeToCode ? [{ what: `Code de ${freeToCode} scène${freeToCode > 1 ? "s" : ""} libre${freeToCode > 1 ? "s" : ""} écrit par Claude au rendu : facturé à la mission, mesuré à l'appel`, usd: null }] : []),
    { what: "Minutes du rendu (machine Vercel, 1 à 5 minutes, prises sur le quota du compte), non mesurées", usd: null },
    { what: "Stockage du MP4 et du PDF (Vercel Blob), non mesuré", usd: null },
  ]);
}

async function saveCost(missionId: string) {
  const cost = await measureMissionCost(missionId);
  await prisma.productionMission.update({ where: { missionId }, data: { costUsd: cost.amount, costUnknown: cost.unknown, costParts: cost.parts as unknown as Prisma.InputJsonValue } });
  return cost;
}

/** The mission's status, with what its validation request became (refused, lapsed): EBOS transitions only. */
async function liveStatus(row: Row, now: Date): Promise<MissionStatus> {
  const status = row.status as MissionStatus;
  if (status !== "awaiting_validation" || !row.requestId) return status;
  const request = await prisma.mcpRequest.findUnique({ where: { id: row.requestId }, select: { status: true, expiresAt: true } });
  const next: MissionStatus | null = request?.status === "rejected" ? "rejected" : request?.status === "expired" || (request?.status === "pending" && request.expiresAt <= now) ? "expired" : null;
  if (!next || !canTransition(status, next)) return status;
  await prisma.productionMission.updateMany({ where: { id: row.id, status }, data: { status: next } });
  return next;
}

/** Where a requested mission stands, for a person. */
async function stepOf(row: Row, status: MissionStatus): Promise<string> {
  if (status !== "requested") return MISSION_STATUS_LABEL[status];
  if (!row.animationId) return row.error ? "Scénario non écrit : renvoyez la même mission pour réessayer." : "Scénario en cours d'écriture.";
  const animation = await prisma.marketingAnimation.findUnique({ where: { id: row.animationId }, select: { status: true } });
  if (animation?.status === "rendering") return "Rendu en cours.";
  if (animation?.status === "failed") return "Rendu en échec : mission_render pour le relancer (coût à accepter).";
  return "Scénario écrit : mission_render pour connaître le coût du rendu, puis le lancer avec accept_cost.";
}

export async function missionView(row: Row, now = new Date()): Promise<MissionView> {
  const status = await liveStatus(row, now);
  const parts = (Array.isArray(row.costParts) ? row.costParts : []) as CostPart[];
  const unknown = row.costUnknown || row.costUsd === null;
  const received = row.mission as ProductionMission;
  const withAsset = status === "awaiting_validation" || status === "delivered";
  return {
    mission: {
      ...received,
      status,
      asset_ref: withAsset ? row.assetRef ?? (row.animationId ? assetRefFor(row.animationId) : null) : null,
      cost: unknown ? { amount: null, currency: null, unknown: true } : { amount: Number(row.costUsd), currency: "USD", unknown: false },
    },
    suivi: {
      statut: MISSION_STATUS_LABEL[status],
      etape: await stepOf(row, status),
      animation_id: row.animationId,
      validation_request_id: row.requestId,
      cout_detail: parts,
      brand_kit_sha256: row.brandKitSha256,
      mission_sha256: row.missionSha256,
      motion_profile: row.motionProfile !== null,
      error: row.error,
      created_at: row.createdAt.toISOString(),
      updated_at: row.updatedAt.toISOString(),
    },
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

const issues = (label: string, error: { issues: Array<{ path: PropertyKey[]; message: string }> }) => error.issues.slice(0, 8).map((i) => `${label}.${i.path.map(String).join(".")} : ${i.message}`);

type Checked = { mission: ProductionMission; kit: BrandKit; profile: MotionProfile | null; kitSha256: string; missionSha256: string };

/**
 * Parses and checks a mission, its kit and its motion profile, without
 * storing or calling anything. The kit's fingerprint is computed on the
 * document as received (canonical JSON, the same function as EBOS and
 * CTFFactory), never on a reshaped copy.
 */
export function checkMission(rawMission: unknown, rawKit: unknown, rawProfile: unknown, now = new Date()): Result<Checked> {
  const kit = brandKitSchema.safeParse(rawKit);
  if (!kit.success) return { ok: false, error: "Charte de marque refusée (brand-kit.v1).", problems: issues("brand_kit", kit.error) };
  const mission = productionMissionSchema.safeParse(rawMission);
  if (!mission.success) return { ok: false, error: "Mission refusée (production-mission.v1).", problems: issues("mission", mission.error) };
  const profile = rawProfile === undefined || rawProfile === null ? null : motionProfileSchema.safeParse(rawProfile);
  if (profile && !profile.success) return { ok: false, error: "Profil motion refusé.", problems: issues("motion_profile", profile.error) };
  const kitSha256 = brandKitSha256(rawKit);
  const problems = [...brandKitProblems(kit.data, now), ...missionProblems(mission.data, kit.data, kitSha256, now)];
  if (profile && profile.data.brand_id !== kit.data.brand_id) problems.push(`Le profil motion est celui de « ${profile.data.brand_id} », la charte celle de « ${kit.data.brand_id} ».`);
  problems.push(...unreachableAssets(kit.data, profile?.data ?? null));
  if (problems.length) return { ok: false, error: "Mission incohérente : rien n'a été produit.", problems };
  return { ok: true, mission: mission.data, kit: kit.data, profile: profile?.data ?? null, kitSha256, missionSha256: missionContentSha256(rawMission) };
}

async function failWriting(missionId: string, error: string) {
  // The mission stays requested (EBOS has no failed state): the same mission sent again retries.
  await prisma.productionMission.update({ where: { missionId }, data: { error: error.slice(0, 300) } });
  await saveCost(missionId);
  return { ok: false as const, error: `${error} Renvoyez la même mission pour réessayer.` };
}

const profileJson = (p: MotionProfile | null) => canonicalJson(p ?? null);

/** Has the storyboard written for a recorded mission. Never renders. */
async function writeMission(c: Checked, client: Client, now: Date): Promise<Result<{ mission: MissionView; message: string }>> {
  const { mission, profile } = c;
  const kit = videoKit(c.kit);
  const maxSeconds = Math.min(mission.brief.max_duration_s ?? MAX_TOTAL_SECONDS, MAX_TOTAL_SECONDS);
  const brief = `${mission.brief.objective} Public : ${mission.brief.audience}. Canal : ${mission.brief.channel}. Durée : ${maxSeconds} secondes au plus.`;
  const written = await writeStoryboard({
    kind: "cert",
    facts: factsForBrand(mission.facts),
    allowed: mission.facts,
    brief,
    destination: { forModel: `le site de ${kit.signature}`, url: shownAddress(kit) },
    footage: false,
    // A mission's video has no voice (its cost counts none): the words on screen carry the story.
    silent: true,
    maxSeconds,
    format: formatForMissionChannel(mission.brief.channel),
    brand: { kit, profile, language: mission.brief.language, missionId: mission.mission_id },
  });
  if (!written.ok) return failWriting(mission.mission_id, written.error);
  // The story is kept even when it still needs a correction (Ben, 26/12): it is said, and its render waits for it.
  const held = unclearStory(written.storyboard);
  const storyboard = fitDuration({ ...written.storyboard, seed: newSeed(), sfx: true, noVoice: true }, maxSeconds);
  const animation = await prisma.marketingAnimation.create({
    data: {
      postId: null,
      kind: EXTERNAL_KIND,
      format: formatForMissionChannel(mission.brief.channel),
      title: `${kit.signature.slice(0, 40)} · ${written.title}`.slice(0, 120),
      storyboard: JSON.stringify(storyboard),
      createdBy: `mcp:${client.clientName}`.slice(0, 80),
    },
  });
  await prisma.productionMission.update({ where: { missionId: mission.mission_id }, data: { animationId: animation.id, error: held ? held.slice(0, 300) : null } });
  await saveCost(mission.mission_id);
  const row = await prisma.productionMission.findUniqueOrThrow({ where: { missionId: mission.mission_id } });
  return { ok: true, mission: await missionView(row, now), message: `Scénario n°${animation.id} écrit à la charte ${kit.brand_id} ${kit.version}. ${held ? `À corriger avant le rendu : ${held} Renvoyez la même mission pour que ce récit soit repris.` : "Rien n'est rendu : mission_render donne le coût du rendu, puis le lance avec accept_cost: true."}` };
}

/** The kept story of a mission put right by Claude (its unsourced figures, or what a newcomer did not follow). Null when nothing holds it back. */
async function takeStoryAgain(row: Row, mission: ProductionMission, now: Date): Promise<Result<{ mission: MissionView; message: string }> | null> {
  const id = row.animationId!;
  const stored = await prisma.marketingAnimation.findUnique({ where: { id }, select: { storyboard: true } });
  const board = stored ? (JSON.parse(stored.storyboard) as Storyboard) : null;
  if (!board || !unclearStory(board)) return null;
  const claim = await prisma.productionMission.updateMany({ where: { id: row.id, error: row.error }, data: { error: null } });
  if (!claim.count) return null;
  const { rewriteFilm } = await import("@/lib/marketing/motion/server");
  const again = await rewriteFilm(id, "", now, { mission: true });
  let held = unclearStory(board);
  if (again.ok) {
    const fitted = fitDuration(again.animation.storyboard, Math.min(mission.brief.max_duration_s ?? MAX_TOTAL_SECONDS, MAX_TOTAL_SECONDS));
    await prisma.marketingAnimation.update({ where: { id }, data: { storyboard: JSON.stringify(fitted) } });
    held = unclearStory(fitted);
  }
  await prisma.productionMission.update({ where: { id: row.id }, data: { error: held ? held.slice(0, 300) : null } });
  await saveCost(row.missionId);
  if (!again.ok) return { ok: false, error: `${again.error} Le scénario n°${id} est gardé : renvoyez la même mission pour le reprendre.` };
  const after = await prisma.productionMission.findUniqueOrThrow({ where: { id: row.id } });
  return { ok: true, mission: await missionView(after, now), message: held ? `Scénario n°${id} repris, encore à corriger : ${held}` : `Scénario n°${id} repris. mission_render donne le coût du rendu.` };
}

/** The stored charter a mission names by its brand and fingerprint, when it came without its kit. */
async function storedCharterFor(rawMission: unknown) {
  const m = rawMission && typeof rawMission === "object" ? (rawMission as { target_brand?: unknown; brand_kit_sha256?: unknown }) : {};
  if (typeof m.target_brand !== "string" || typeof m.brand_kit_sha256 !== "string") return null;
  return charterBySha(m.target_brand, m.brand_kit_sha256);
}

/**
 * Receives a mission (the caller has checked the production permission):
 * checks it (nothing stored, nothing paid when it does not hold), records
 * it, and has the storyboard written. Never renders. Idempotent on
 * mission_id and content.
 */
export async function receiveMission(input: { mission: unknown; brandKit?: unknown; motionProfile?: unknown; client: Client }, now = new Date()): Promise<Result<{ mission: MissionView; duplicate?: true; message: string }>> {
  // The charter may be the one stored for the brand (Admin › Marques): the mission then names its fingerprint only.
  const stored = input.brandKit === undefined || input.brandKit === null ? await storedCharterFor(input.mission) : null;
  if ((input.brandKit === undefined || input.brandKit === null) && !stored) return { ok: false, error: "Pas de charte : joignez brand_kit, ou importez d'abord la charte de la marque (Admin › Marques) avec l'empreinte que nomme la mission." };
  const brandKit = stored ? stored.rawKit : input.brandKit;
  const motionProfile = input.motionProfile ?? (stored ? motionProfileOf(stored.profile) : undefined);
  const checked = checkMission(input.mission, brandKit, motionProfile, now);
  if (!checked.ok) {
    await prisma.actionLog.create({ data: { type: "production_mission_refused", payload: { problems: (checked.problems ?? [checked.error]).slice(0, 8), by: `mcp:${input.client.clientName}`.slice(0, 80) } } }).catch(() => undefined);
    return checked;
  }
  const { mission, kit, profile, kitSha256, missionSha256 } = checked;

  const again = async (existing: Row): Promise<Result<{ mission: MissionView; duplicate?: true; message: string }>> => {
    if (existing.missionSha256 !== missionSha256 || canonicalJson(existing.motionProfile ?? null) !== profileJson(profile)) {
      return { ok: false, error: `La mission ${mission.mission_id} a déjà été reçue avec un autre contenu : rien n'a été produit. Une nouvelle demande prend un nouveau mission_id.` };
    }
    // Same mission whose writing failed: written again, by one call only (the claim clears the error).
    if (existing.status === "requested" && !existing.animationId && existing.error) {
      const claim = await prisma.productionMission.updateMany({ where: { id: existing.id, animationId: null, error: existing.error }, data: { error: null } });
      if (claim.count) return writeMission(checked, input.client, now);
    }
    // Same mission whose story was kept but still needs a correction: that story is taken again, never written from scratch.
    if (existing.status === "requested" && existing.animationId && existing.error) {
      const taken = await takeStoryAgain(existing, mission, now);
      if (taken) return taken;
    }
    return { ok: true, duplicate: true, mission: await missionView(existing, now), message: "Mission déjà reçue : elle n'est pas produite une seconde fois." };
  };

  const existing = await prisma.productionMission.findUnique({ where: { missionId: mission.mission_id } });
  if (existing) return again(existing);
  try {
    await prisma.productionMission.create({
      data: {
        missionId: mission.mission_id,
        requestedBy: mission.requested_by.role,
        capability: mission.capability,
        targetBrand: mission.target_brand,
        brandKitVersion: kit.version,
        brandKitSha256: kitSha256,
        brandKit: brandKit as Prisma.InputJsonValue,
        mission: input.mission as Prisma.InputJsonValue,
        missionSha256,
        ...(profile ? { motionProfile: profile as unknown as Prisma.InputJsonValue } : {}),
        // Receipt is the request (EBOS draft → requested).
        status: "requested",
        createdBy: `mcp:${input.client.clientName}`.slice(0, 80),
        clientId: input.client.clientId.slice(0, 80),
      },
    });
  } catch {
    // Two calls with the same mission at once: the other one produces it.
    const other = await prisma.productionMission.findUnique({ where: { missionId: mission.mission_id } });
    if (other) return again(other);
    return { ok: false, error: "La mission n'a pas pu être enregistrée. Réessayez." };
  }
  await prisma.actionLog.create({ data: { type: "production_mission_received", payload: { missionId: mission.mission_id, brand: kit.brand_id, kitVersion: kit.version, profile: Boolean(profile) } } }).catch(() => undefined);
  // The kit is kept for the brand's next productions (best effort: the mission does not depend on it).
  if (!stored) await recordMissionCharter({ rawKit: brandKit, kit, sha256: kitSha256, profile: profile ?? null, missionId: mission.mission_id }, now).catch(() => undefined);
  return writeMission(checked, input.client, now);
}

/**
 * The render of a mission's video, a separate step with its cost said
 * first: without acceptCost, only the estimate (nothing is launched); with
 * it, the acceptance is traced and the render asked once (a render in
 * progress or a finished MP4 is never asked again; an edit makes a new
 * draft that can be rendered again, with a new acceptance).
 */
export async function renderMission(input: { missionId: string; acceptCost: boolean; client: Client }, now = new Date()): Promise<Result<{ rendered: boolean; estimate: ReturnType<typeof renderCostEstimate>; message: string; mission: MissionView }>> {
  const row = await prisma.productionMission.findUnique({ where: { missionId: input.missionId } });
  if (!row) return { ok: false, error: `Aucune mission ${input.missionId}.` };
  const status = await liveStatus(row, now);
  if (status !== "requested") return { ok: false, error: `Mission « ${MISSION_STATUS_LABEL[status]} » : rien n'est rendu.` };
  if (!row.animationId) return { ok: false, error: "Pas encore de scénario : renvoyez la même mission pour l'écrire." };
  const animation = await prisma.marketingAnimation.findUnique({ where: { id: row.animationId }, select: { status: true, storyboard: true } });
  if (!animation) return { ok: false, error: "Vidéo de la mission introuvable." };
  if (animation.status === "rendering") return { ok: false, error: "Rendu déjà en cours : il n'est pas relancé." };
  if (animation.status === "ready") return { ok: false, error: "Rendu déjà fait : le livrable attend la validation de Ben." };
  const estimate = renderCostEstimate(animation.storyboard);
  const view = await missionView(row, now);
  if (!input.acceptCost) {
    return { ok: true, rendered: false, estimate, mission: view, message: "Rien n'est lancé. Coût du rendu : inconnu (minutes de la machine Vercel et stockage non mesurés), aucun appel MiniMax. Pour lancer le rendu, rappelez mission_render avec accept_cost: true." };
  }
  // The checks again, on what is stored now: the kit's files and the figures on screen.
  const kit = brandKitSchema.safeParse(row.brandKit);
  const profile = row.motionProfile ? motionProfileSchema.safeParse(row.motionProfile) : null;
  if (!kit.success || (profile && !profile.success)) return { ok: false, error: "Charte ou profil enregistrés illisibles : rien n'est rendu." };
  const unreachable = unreachableAssets(kit.data, profile?.data ?? null);
  if (unreachable.length) return { ok: false, error: unreachable.join(" ") };
  let storyboard: Storyboard;
  try {
    storyboard = JSON.parse(animation.storyboard) as Storyboard;
  } catch {
    return { ok: false, error: "Scénario illisible : rien n'est rendu." };
  }
  const outside = numbersOutsideFacts(sceneTexts(storyboard), (row.mission as ProductionMission).facts);
  if (outside.length) return { ok: false, error: `Chiffres absents des faits de la marque : ${outside.slice(0, 6).join(", ")}. Rien n'est rendu.` };
  const held = unclearStory(storyboard);
  if (held) return { ok: false, error: `${held} Rien n'est rendu : renvoyez la même mission pour que ce récit soit repris.` };
  // One acceptance renders once: two calls at the same moment cannot both pass (optimistic claim on the row).
  const claim = await prisma.productionMission.updateMany({ where: { id: row.id, status: "requested", updatedAt: row.updatedAt }, data: { error: "Rendu en cours de lancement." } });
  if (!claim.count) return { ok: false, error: "Une autre demande de rendu de cette mission est en cours : rien n'est relancé." };
  await prisma.actionLog.create({ data: { type: "production_mission_render_accepted", payload: { missionId: row.missionId, animationId: row.animationId, by: `mcp:${input.client.clientName}`.slice(0, 80), estimate: { amount: estimate.amount, unknown: estimate.unknown } } } });
  const r = await requestRender(row.animationId, now);
  if (!r.ok) {
    await prisma.productionMission.update({ where: { id: row.id }, data: { error: `Rendu : ${r.error}`.slice(0, 300) } });
    return { ok: false, error: r.error };
  }
  await prisma.productionMission.update({ where: { id: row.id }, data: { error: null } });
  const after = await prisma.productionMission.findUniqueOrThrow({ where: { id: row.id } });
  return { ok: true, rendered: true, estimate, mission: await missionView(after, now), message: `${r.message} Le livrable attendra ensuite la validation de Ben.` };
}

/**
 * An external animation is being edited: refused once its mission waits for
 * validation or is closed (EBOS has no way back to requested), and when the
 * scenes or the figures leave the brand's own. Otherwise the mission stays
 * requested and its old deliverable is forgotten.
 */
export async function onExternalAnimationEdited(animationId: number, storyboard: Storyboard): Promise<string | null> {
  const row = await prisma.productionMission.findUnique({ where: { animationId } });
  if (!row) return onBrandAnimationEdited(animationId, storyboard);
  if (row.status !== "requested") return `Mission « ${MISSION_STATUS_LABEL[row.status as MissionStatus] ?? row.status} » : sa vidéo ne se modifie plus.`;
  const facts = (row.mission as ProductionMission).facts;
  // A product scene only when the brand's motion profile lists it.
  const profile = row.motionProfile ? motionProfileSchema.safeParse(row.motionProfile) : null;
  const allowed = externalSceneTypes(profile?.success ? profile.data : null);
  const foreign = storyboard.scenes.filter((s) => (PRODUCT_SCENE_TYPES as readonly string[]).includes(s.type) && !allowed.includes(s.type)).map((s) => s.type);
  if (foreign.length) return `Scènes absentes du profil motion de la marque : ${[...new Set(foreign)].join(", ")}.`;
  const outside = numbersOutsideFacts(sceneTexts(storyboard), facts);
  if (outside.length) return `Chiffres absents des faits de la marque : ${outside.slice(0, 6).join(", ")}.`;
  await prisma.productionMission.update({ where: { id: row.id }, data: { error: null, assetRef: null } });
  return null;
}

/** The same rules for a video made for a stored brand outside a mission: its profile's product scenes, its stored facts only. */
async function onBrandAnimationEdited(animationId: number, storyboard: Storyboard): Promise<string | null> {
  const anim = await prisma.marketingAnimation.findUnique({ where: { id: animationId }, select: { brandVersionId: true } });
  const charter = anim?.brandVersionId ? await charterByVersionId(anim.brandVersionId) : null;
  if (!charter) return null;
  const allowed = externalSceneTypes(motionProfileOf(charter.profile));
  const foreign = storyboard.scenes.filter((s) => (PRODUCT_SCENE_TYPES as readonly string[]).includes(s.type) && !allowed.includes(s.type)).map((s) => s.type);
  if (foreign.length) return `Scènes absentes du profil de la marque : ${[...new Set(foreign)].join(", ")}.`;
  const facts = (await brandFacts(charter.brandId)).map((f) => ({ ...f, source_product: charter.brandId, source_tool: "studio_brand" }));
  const outside = numbersOutsideFacts(sceneTexts(storyboard), facts);
  return outside.length ? `Chiffres absents des faits de la marque : ${outside.slice(0, 6).join(", ")}.` : null;
}

/**
 * The MP4 of a mission's animation is there: the mission waits for Ben's
 * validation (requested → awaiting_validation), asked in the existing
 * request circuit (Admin › Prise MCP › Demandes, kind content_brand_delivery).
 * Without the request, it stays requested with the error.
 */
export async function onMissionRendered(animationId: number, pathname: string, now = new Date()): Promise<void> {
  const row = await prisma.productionMission.findUnique({ where: { animationId } });
  if (!row || !canTransition(row.status as MissionStatus, "awaiting_validation")) return;
  await saveCost(row.missionId);
  const { createRequest } = await import("@/lib/mcp/requests");
  const summary = `Livrer à ${row.targetBrand} la vidéo n°${animationId} de la mission ${row.missionId} (charte ${row.brandKitVersion}). Rien n'est publié : le fichier est remis à la marque.`;
  try {
    const request = await createRequest("content_brand_delivery", { missionId: row.missionId, animationId, pathname }, summary, { clientId: row.clientId ?? "production", clientName: row.createdBy.replace(/^mcp:/, "") }, now, "animations");
    await prisma.productionMission.updateMany({ where: { id: row.id, status: "requested" }, data: { status: "awaiting_validation", requestId: request.id, assetRef: assetRefFor(animationId), error: null } });
  } catch (error) {
    console.error("[production] validation request", error instanceof Error ? error.message : error);
    await prisma.productionMission.update({ where: { id: row.id }, data: { error: "Demande de validation non créée : relancez le rendu (mission_render)." } });
  }
}

/** A failed render leaves the mission requested (EBOS has no failed state), with the reason. */
export async function onMissionRenderFailed(animationId: number, error: string): Promise<void> {
  await prisma.productionMission.updateMany({ where: { animationId, status: "requested" }, data: { error: `Rendu : ${error}`.slice(0, 300) } });
}

/**
 * Ben validated the deliverable: it is the one he saw (same file), and the
 * mission is delivered (awaiting_validation → delivered) with its opaque
 * reference. Nothing is published. The video is then declared to EBOS, so
 * that the brand's product can publish it; a declaration that fails never
 * holds the delivery back: the cron tries again (declareDeliveredVideos).
 */
export async function deliverMission(p: { missionId: string; animationId: number; pathname: string }): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  const row = await prisma.productionMission.findUnique({ where: { missionId: p.missionId } });
  if (!row || row.animationId !== p.animationId) return { ok: false, error: "Mission ou vidéo introuvable : rien n'a été livré." };
  if (!canTransition(row.status as MissionStatus, "delivered")) return { ok: false, error: `Mission « ${MISSION_STATUS_LABEL[row.status as MissionStatus] ?? row.status} » : rien n'a été livré.` };
  const animation = await prisma.marketingAnimation.findUnique({ where: { id: p.animationId }, select: { status: true, blobPathname: true } });
  if (animation?.status !== "ready" || animation.blobPathname !== p.pathname) return { ok: false, error: "La vidéo a changé depuis la demande : rien n'a été livré. Relancez son rendu." };
  const done = await prisma.productionMission.updateMany({ where: { id: row.id, status: "awaiting_validation" }, data: { status: "delivered", assetRef: assetRefFor(p.animationId), error: null } });
  if (!done.count) return { ok: false, error: "La mission a changé entre-temps : rien n'a été livré." };
  const cost = await saveCost(row.missionId);
  await prisma.actionLog.create({ data: { type: "production_mission_delivered", payload: { missionId: row.missionId, brand: row.targetBrand, animationId: p.animationId } } }).catch(() => undefined);
  return { ok: true, message: `Mission ${row.missionId} livrée à ${row.targetBrand} (${assetRefFor(p.animationId)} ; coût : ${cost.unknown ? "inconnu en partie" : `${cost.amount} USD`}). Lien de l'éditeur : ${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/admin/marketing/animations/${p.animationId}${await declared(p.animationId, row.targetBrand)}` };
}

/** What the declaration of a delivered video gave, for the message Ben reads. Never throws. */
async function declared(animationId: number, brand: string): Promise<string> {
  if (isBuiltinBrand(brand) || !spgClient()) return "";
  const r = await import("@/lib/studio/publish-server").then((m) => m.declareVideoToSpg({ animationId })).catch((e: unknown) => ({ ok: false as const, error: e instanceof Error ? e.message : "erreur inconnue" }));
  return r.ok ? ` Déclarée à EBOS : ${brand} peut la publier.` : ` Pas encore déclarée à EBOS (${r.error}) : nouvel essai automatique.`;
}
