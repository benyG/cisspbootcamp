import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";
import { marketingKind } from "@/lib/marketing/plan";
import { markTopicUsed } from "@/lib/topics/server";

import type { VeilleFormat } from "./topics";

/**
 * What was made from a Veille topic (direction, 19/12/2026): a usage is per
 * topic, brand, format and campaign, with its deliverable. The same topic can
 * give an article and a video, or posts for two cohorts; it is left out only
 * for the format and campaign it already served. The history kept in
 * topics.uses (before 19/12) still counts, as campaign "".
 */

export type DeliverableKind = "article" | "post" | "video" | "long_video";

export type TopicUseInput = { topicId: number; brandId: string; format: VeilleFormat; campaign?: string | null; kind: DeliverableKind; refId: number };

const CAMPAIGN = /^[a-z0-9][a-z0-9:_-]{0,63}$/;

/** The campaign key: "" when none, else a short lowercase key (cohort:12). */
export function campaignKey(campaign: string | null | undefined): string {
  const c = (campaign ?? "").trim().toLowerCase();
  return CAMPAIGN.test(c) ? c : "";
}

/** The campaign of a cohort's deliverables. */
export const cohortCampaign = (cohortId: number | null | undefined) => (cohortId ? `cohort:${cohortId}` : "");

const usageKey = (format: string, campaign: string) => `${format}|${campaign}`;

const LEGACY_FORMAT: Record<string, VeilleFormat> = { article: "article", post: "post", video: "video" };

/** format|campaign already served, per topic: the new table, plus the history before it. */
export async function usagesOf(topicIds: readonly number[]): Promise<Map<number, Set<string>>> {
  const out = new Map<number, Set<string>>();
  if (!topicIds.length) return out;
  const add = (id: number, key: string) => (out.get(id) ?? out.set(id, new Set()).get(id)!).add(key);
  const [rows, legacy] = await Promise.all([
    prisma.topicUse.findMany({ where: { topicId: { in: [...topicIds] } }, select: { topicId: true, format: true, campaign: true } }),
    prisma.topic.findMany({ where: { id: { in: [...topicIds] } }, select: { id: true, uses: true } }),
  ]);
  for (const r of rows) add(r.topicId, usageKey(r.format, r.campaign));
  for (const t of legacy) {
    for (const u of Array.isArray(t.uses) ? (t.uses as Array<{ kind?: unknown }>) : []) {
      const f = typeof u?.kind === "string" ? LEGACY_FORMAT[u.kind] : undefined;
      if (f) add(t.id, usageKey(f, ""));
    }
  }
  return out;
}

/** True when the topic already served this format in this campaign. */
export function servedFor(used: ReadonlySet<string> | undefined, format: VeilleFormat, campaign: string): boolean {
  return Boolean(used?.has(usageKey(format, campaign)));
}

/**
 * Notes one deliverable made from a topic. Idempotent: the same deliverable
 * noted twice (a retry, two calls at once) is one usage. The topic also gets
 * the bank's « used » mark, for Admin › Sujets; the Veille no longer reads it.
 */
export async function recordTopicUse(use: TopicUseInput, now = new Date()): Promise<void> {
  const data = { topicId: use.topicId, brandId: use.brandId, format: use.format, campaign: campaignKey(use.campaign), kind: use.kind, refId: use.refId, createdAt: now };
  try {
    await prisma.topicUse.upsert({ where: { topicId_kind_refId: { topicId: use.topicId, kind: use.kind, refId: use.refId } }, create: data, update: {} });
  } catch (e) {
    // Two calls at once: the other one wrote the same usage.
    if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")) throw e;
  }
  const legacyKind = use.kind === "long_video" ? "video" : use.kind;
  await markTopicUsed(use.topicId, { kind: legacyKind, id: use.refId }, now).catch(() => undefined);
}

/**
 * A topic belongs to one brand: a deliverable of another brand (the brand
 * asked, or the cohort's) never takes it. Returns the error, or null.
 */
export async function topicBrandMismatch(topicBrand: string, target: { brand?: string | null; cohortId?: number | null }): Promise<string | null> {
  if (target.brand && target.brand !== topicBrand) return `Ce sujet appartient à la marque ${topicBrand}, pas à ${target.brand}.`;
  if (target.cohortId) {
    const cohort = await prisma.cohort.findUnique({ where: { id: target.cohortId }, select: { program: true } });
    if (!cohort) return `Aucune cohorte n°${target.cohortId}.`;
    const brand = marketingKind(cohort.program) === "ia" ? "ia" : "cissp";
    if (brand !== topicBrand) return `Ce sujet appartient à la marque ${topicBrand}, pas à celle de la cohorte n°${target.cohortId} (${brand}).`;
  }
  return null;
}
