import { budgetOf } from "@/lib/brands/charter";
import { activeCharter } from "@/lib/brands/server";
import { prisma } from "@/lib/db";

import { type SpendKind, isAgent, spendVerdict } from "./budget";

/**
 * The studio's spending, recorded (actions_log « studio_spend ») and held
 * to each brand's ceilings for the agents (lib/studio/budget.ts).
 */
type Owner = { animationId?: number | null; longVideoId?: number | null };

const monthStart = (now: Date) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

async function spent(where: { brand: string; since?: Date; owner?: Owner }): Promise<number> {
  const rows = await prisma.actionLog.findMany({
    where: {
      type: "studio_spend",
      ...(where.since ? { createdAt: { gte: where.since } } : {}),
      AND: [
        { payload: { path: "$.brand", equals: where.brand } },
        ...(where.owner?.longVideoId ? [{ payload: { path: "$.longVideoId", equals: where.owner.longVideoId } }] : where.owner?.animationId ? [{ payload: { path: "$.animationId", equals: where.owner.animationId } }] : []),
      ],
    },
    select: { payload: true },
    take: 5000,
  });
  return rows.reduce((s, r) => s + (Number((r.payload as { usd?: unknown } | null)?.usd) || 0), 0);
}

export async function monthSpend(brand: string, now = new Date()): Promise<number> {
  return spent({ brand, since: monthStart(now) });
}

/** The brand an animation belongs to. */
export async function brandOfAnimation(row: { id: number; kind: string; brandVersionId?: number | null }): Promise<string> {
  if (row.kind === "ia") return "ia";
  if (row.kind !== "ext") return "cissp";
  return externalBrand(row).catch(() => "unknown");
}

async function externalBrand(row: { id: number; brandVersionId?: number | null }): Promise<string> {
  if (row.brandVersionId) {
    const v = await prisma.brandVersion.findUnique({ where: { id: row.brandVersionId }, select: { brand: { select: { brandId: true } } } });
    if (v) return v.brand.brandId;
  }
  const m = await prisma.productionMission.findUnique({ where: { animationId: row.id }, select: { targetBrand: true } });
  return m?.targetBrand ?? "unknown";
}

/**
 * Checks a spend against the brand's ceilings (agents only) and records it
 * when allowed. A video that is a chapter counts within its long video.
 */
export async function gateSpend(input: { brand: string; usd: number; what: string; by: string; kind?: SpendKind; record?: boolean } & Owner, now = new Date()): Promise<{ ok: true } | { ok: false; error: string }> {
  // Ben's own call is his decision: recorded, never held to the ceilings.
  if (isAgent(input.by) && input.usd > 0) {
    const kind: SpendKind = input.kind ?? (input.longVideoId ? "long" : "short");
    let verdict: ReturnType<typeof spendVerdict>;
    try {
      const charter = await activeCharter(input.brand).catch(() => null);
      const [videoSpent, month] = await Promise.all([input.longVideoId || input.animationId ? spent({ brand: input.brand, owner: input }) : Promise.resolve(0), monthSpend(input.brand, now)]);
      verdict = spendVerdict({ budget: budgetOf(charter?.profile), kind, cost: input.usd, videoSpent, monthSpent: month, by: input.by });
    } catch {
      // Fail closed: an agent does not spend when the budget cannot be read.
      return { ok: false, error: "Budget illisible pour le moment : dépense non lancée, réessayez." };
    }
    if (!verdict.ok) return { ok: false, error: verdict.reason };
  }
  if (input.usd > 0 && input.record !== false) {
    try {
      await prisma.actionLog.create({ data: { type: "studio_spend", payload: { brand: input.brand, usd: Math.round(input.usd * 10_000) / 10_000, what: input.what.slice(0, 120), by: input.by.slice(0, 80), ...(input.animationId ? { animationId: input.animationId } : {}), ...(input.longVideoId ? { longVideoId: input.longVideoId } : {}) } } });
    } catch {
      // The record is best effort: a spend already allowed is not undone for it.
    }
  }
  return { ok: true };
}
