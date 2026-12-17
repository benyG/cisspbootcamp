import { Prisma } from "@prisma/client";

import { BUILTIN_BRAND_IDS, builtinBrandKit, builtinRawKit, isBuiltinBrand } from "@/lib/brand-kit/builtin";
import { brandKitSha256 } from "@/lib/brand-kit/fingerprint";
import { type BrandKit, brandKitSchema } from "@/lib/brand-kit/schema";
import { prisma } from "@/lib/db";

import { type BrandFact, type StudioProfile, brandFactsSchema, parseCharter, studioProfileSchema } from "./charter";
import { importControlProblems } from "./import-control";

/**
 * Brands and their stored charters (mission 2, piste 0). A charter is
 * imported once, versioned by its fingerprint, and read by every
 * production: a mission only names the fingerprint of the version it was
 * made with. This platform's own brands (cissp, ia) fall back on the
 * charters in the repository until one is stored; any other brand has
 * none until imported.
 */

export type BrandVersionStatus = "pending" | "approved" | "refused";
export type Charter = { versionId: number | null; brandId: string; version: string; sha256: string; kit: BrandKit; rawKit: unknown; profile: StudioProfile | null; source: "stored" | "code" };

const OWNED_LABEL: Record<string, string> = { cissp: "CISSP Bootcamp", ia: "Bâtisseur IA" };

function profileOf(raw: unknown): StudioProfile | null {
  if (raw === null || raw === undefined) return null;
  const p = studioProfileSchema.safeParse(raw);
  return p.success ? p.data : null;
}

function codeCharter(brandId: string): Charter | null {
  if (!isBuiltinBrand(brandId)) return null;
  const kit = builtinBrandKit(brandId === "ia" ? "ia" : "cert");
  const rawKit = builtinRawKit(brandId);
  return { versionId: null, brandId, version: kit.version, sha256: brandKitSha256(rawKit), kit, rawKit, profile: null, source: "code" };
}

function toCharter(v: { id: number; version: string; sha256: string; kit: unknown; profile: unknown }): Charter | null {
  const kit = brandKitSchema.safeParse(v.kit);
  if (!kit.success) return null;
  return { versionId: v.id, brandId: kit.data.brand_id, version: v.version, sha256: v.sha256, kit: kit.data, rawKit: v.kit, profile: profileOf(v.profile), source: "stored" };
}

/** The charter every new production of a brand uses: its active stored version, else (cissp, ia) the repository's. */
export async function activeCharter(brandId: string): Promise<Charter | null> {
  const brand = await prisma.brand.findUnique({ where: { brandId }, select: { activeVersion: { select: { id: true, version: true, sha256: true, kit: true, profile: true } } } });
  const stored = brand?.activeVersion ? toCharter(brand.activeVersion) : null;
  return stored ?? codeCharter(brandId);
}

/** A stored version by its fingerprint (what a mission names), whatever its status but refused. */
export async function charterBySha(brandId: string, sha256: string): Promise<Charter | null> {
  const v = await prisma.brandVersion.findFirst({ where: { sha256, status: { not: "refused" }, brand: { brandId } }, select: { id: true, version: true, sha256: true, kit: true, profile: true } });
  if (v) return toCharter(v);
  const code = codeCharter(brandId);
  return code && code.sha256 === sha256 ? code : null;
}

export async function charterByVersionId(versionId: number): Promise<Charter | null> {
  const v = await prisma.brandVersion.findUnique({ where: { id: versionId }, select: { id: true, version: true, sha256: true, kit: true, profile: true } });
  return v ? toCharter(v) : null;
}

export type BrandSummary = {
  brandId: string;
  label: string;
  owned: boolean;
  active: { versionId: number | null; version: string; sha256: string; source: "stored" | "code"; updatedOn: string } | null;
  pending: number;
  facts: BrandFact[];
};

function factsOf(raw: unknown): BrandFact[] {
  const f = brandFactsSchema.safeParse(raw ?? []);
  return f.success ? f.data : [];
}

/** Every brand: this platform's two, then the others by name. */
export async function listBrands(): Promise<BrandSummary[]> {
  const rows = await prisma.brand.findMany({ orderBy: { label: "asc" }, include: { activeVersion: { select: { id: true, version: true, sha256: true, kit: true, profile: true } }, versions: { where: { status: "pending" }, select: { id: true } } } });
  const out: BrandSummary[] = [];
  for (const id of BUILTIN_BRAND_IDS) {
    const row = rows.find((r) => r.brandId === id);
    const c = (row?.activeVersion ? toCharter(row.activeVersion) : null) ?? codeCharter(id)!;
    out.push({ brandId: id, label: row?.label ?? OWNED_LABEL[id]!, owned: true, active: { versionId: c.versionId, version: c.version, sha256: c.sha256, source: c.source, updatedOn: c.kit.updated_on }, pending: row?.versions.length ?? 0, facts: factsOf(row?.facts) });
  }
  for (const row of rows.filter((r) => !isBuiltinBrand(r.brandId))) {
    const c = row.activeVersion ? toCharter(row.activeVersion) : null;
    out.push({ brandId: row.brandId, label: row.label, owned: false, active: c ? { versionId: c.versionId, version: c.version, sha256: c.sha256, source: "stored", updatedOn: c.kit.updated_on } : null, pending: row.versions.length, facts: factsOf(row.facts) });
  }
  return out;
}

export type VersionView = { id: number; version: string; sha256: string; status: BrandVersionStatus; active: boolean; createdBy: string; createdAt: Date; approvedAt: Date | null; updatedOn: string | null };

export async function brandVersions(brandId: string): Promise<VersionView[]> {
  const brand = await prisma.brand.findUnique({ where: { brandId }, select: { activeVersionId: true, versions: { orderBy: { createdAt: "desc" }, take: 30 } } });
  if (!brand) return [];
  return brand.versions.map((v) => {
    const kit = brandKitSchema.safeParse(v.kit);
    return { id: v.id, version: v.version, sha256: v.sha256, status: v.status as BrandVersionStatus, active: v.id === brand.activeVersionId, createdBy: v.createdBy, createdAt: v.createdAt, approvedAt: v.approvedAt, updatedOn: kit.success ? kit.data.updated_on : null };
  });
}

type Result<T> = ({ ok: true } & T) | { ok: false; error: string; problems?: string[] };

/**
 * Imports a charter. An external brand's (ExamBoot, CTFFactory) only in a
 * version published to the EBOS registry (lib/brands/import-control.ts).
 * Imported by Ben (approve: true), the version is used
 * at once; imported by an agent, it always waits for Ben (pending), even for
 * a new brand: a brand comes into service, with its budget, only by Ben
 * (recette 16/12). The same kit and profile imported twice is the
 * same version; the same kit with another profile is a new version only
 * when the profile changed.
 */
export async function importCharter(input: { raw: unknown; by: string; approve: boolean; label?: string }, now = new Date()): Promise<Result<{ brandId: string; versionId: number; status: BrandVersionStatus; active: boolean; duplicate: boolean; warnings: string[] }>> {
  const parsed = parseCharter(input.raw, now);
  if (!parsed.ok) return { ok: false, error: "Charte refusée : rien n'a été enregistré.", problems: parsed.problems };
  const { kit, rawKit, profile, sha256, warnings } = parsed.charter;
  // An external brand's charter only as its owner published it to the EBOS registry (17/12).
  const control = importControlProblems(kit, sha256);
  if (control.length) return { ok: false, error: "Charte refusée : rien n'a été enregistré.", problems: control };
  const label = (input.label?.trim() || OWNED_LABEL[kit.brand_id] || kit.signature).slice(0, 80);
  const brand = await prisma.brand.upsert({ where: { brandId: kit.brand_id }, create: { brandId: kit.brand_id, label }, update: input.label?.trim() ? { label } : {}, select: { id: true, activeVersionId: true } });
  const existing = await prisma.brandVersion.findUnique({ where: { brandRef_sha256: { brandRef: brand.id, sha256 } } });
  const profileJson = profile ? (profile as unknown as Prisma.InputJsonValue) : undefined;
  const approve = input.approve;
  let versionId: number;
  let duplicate = false;
  if (existing) {
    duplicate = JSON.stringify(existing.profile ?? null) === JSON.stringify(profile ?? null);
    // The kit is the same version: a new profile changes it in place, so only Ben may do it.
    if (!duplicate && !input.approve) return { ok: false, error: "Même charte avec un autre profil studio : seul Ben peut le changer, depuis Admin › Marques." };
    const update = { ...(duplicate ? {} : { profile: profileJson ?? Prisma.JsonNull }), ...(approve && existing.status !== "approved" ? { status: "approved", approvedAt: now } : {}) };
    if (Object.keys(update).length) await prisma.brandVersion.update({ where: { id: existing.id }, data: update });
    versionId = existing.id;
  } else {
    const v = await prisma.brandVersion.create({ data: { brandRef: brand.id, version: kit.version, sha256, kit: rawKit as Prisma.InputJsonValue, ...(profileJson ? { profile: profileJson } : {}), status: approve ? "approved" : "pending", approvedAt: approve ? now : null, createdBy: input.by.slice(0, 80) } });
    versionId = v.id;
  }
  if (approve) await prisma.brand.update({ where: { id: brand.id }, data: { activeVersionId: versionId } });
  await prisma.actionLog.create({ data: { type: "brand_charter_imported", payload: { brand: kit.brand_id, version: kit.version, sha256, by: input.by.slice(0, 80), active: approve } } }).catch(() => undefined);
  return { ok: true, brandId: kit.brand_id, versionId, status: approve ? "approved" : "pending", active: approve, duplicate, warnings };
}

/** Ben makes a version the one every new production uses (a pending one is approved by it). */
export async function activateVersion(versionId: number, now = new Date()): Promise<Result<{ brandId: string }>> {
  const v = await prisma.brandVersion.findUnique({ where: { id: versionId }, select: { id: true, status: true, brandRef: true, brand: { select: { brandId: true } } } });
  if (!v) return { ok: false, error: "Version introuvable." };
  await prisma.$transaction([
    prisma.brandVersion.update({ where: { id: v.id }, data: { status: "approved", ...(v.status !== "approved" ? { approvedAt: now } : {}) } }),
    prisma.brand.update({ where: { id: v.brandRef }, data: { activeVersionId: v.id } }),
  ]);
  return { ok: true, brandId: v.brand.brandId };
}

/** Ben refuses a pending version: it is kept, never used. */
export async function refuseVersion(versionId: number): Promise<Result<{ brandId: string }>> {
  const v = await prisma.brandVersion.findUnique({ where: { id: versionId }, select: { id: true, status: true, brand: { select: { brandId: true, activeVersionId: true } } } });
  if (!v) return { ok: false, error: "Version introuvable." };
  if (v.brand.activeVersionId === v.id) return { ok: false, error: "C'est la version en service : activez-en une autre d'abord." };
  await prisma.brandVersion.update({ where: { id: v.id }, data: { status: "refused" } });
  return { ok: true, brandId: v.brand.brandId };
}

/** The brand's publishable facts, for its productions outside a mission. */
export async function saveBrandFacts(brandId: string, facts: BrandFact[]): Promise<Result<object>> {
  const ok = brandFactsSchema.safeParse(facts);
  if (!ok.success) return { ok: false, error: "Faits illisibles." };
  const label = OWNED_LABEL[brandId];
  if (!label && !(await prisma.brand.findUnique({ where: { brandId }, select: { id: true } }))) return { ok: false, error: `Aucune marque « ${brandId} ».` };
  await prisma.brand.upsert({ where: { brandId }, create: { brandId, label: label ?? brandId, facts: ok.data as unknown as Prisma.InputJsonValue }, update: { facts: ok.data as unknown as Prisma.InputJsonValue } });
  return { ok: true };
}

export async function brandFacts(brandId: string): Promise<BrandFact[]> {
  const row = await prisma.brand.findUnique({ where: { brandId }, select: { facts: true } });
  return factsOf(row?.facts);
}

/**
 * Keeps the kit a mission came with (best effort): the brand is created if
 * new, the kit stored as an approved version (the mission, sent under Ben's
 * production permission, checked its fingerprint) that a later mission may
 * use by its fingerprint. It is never put in service: the studio produces for
 * a client's brand, outside its missions, only once Ben activates a version
 * (recette 16/12).
 */
export async function recordMissionCharter(input: { rawKit: unknown; kit: BrandKit; sha256: string; profile: unknown; missionId: string }, now = new Date()): Promise<void> {
  const brand = await prisma.brand.upsert({ where: { brandId: input.kit.brand_id }, create: { brandId: input.kit.brand_id, label: input.kit.signature.slice(0, 80) }, update: {}, select: { id: true } });
  const existing = await prisma.brandVersion.findUnique({ where: { brandRef_sha256: { brandRef: brand.id, sha256: input.sha256 } }, select: { id: true } });
  if (!existing)
    await prisma.brandVersion.create({ data: { brandRef: brand.id, version: input.kit.version, sha256: input.sha256, kit: input.rawKit as Prisma.InputJsonValue, ...(input.profile ? { profile: input.profile as Prisma.InputJsonValue } : {}), status: "approved", approvedAt: now, createdBy: `mission:${input.missionId}`.slice(0, 80) } });
}
