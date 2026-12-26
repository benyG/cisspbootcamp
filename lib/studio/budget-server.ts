import { Prisma } from "@prisma/client";

import { activeCharter } from "@/lib/brands/server";
import { prisma } from "@/lib/db";

import { brandMediaOpen } from "./brand-media";
import { type SpendKind, isAgent, spendVerdict } from "./budget";
import { brandSettings } from "./order-settings";
import { orderIdOf } from "./orders";

/**
 * The studio's spending, recorded (actions_log « studio_spend ») and held
 * to each brand's ceilings for the agents (lib/studio/budget.ts).
 */
type Owner = { animationId?: number | null; longVideoId?: number | null };

const monthStart = (now: Date) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

type Db = Pick<typeof prisma, "actionLog">;

async function spent(where: { brand: string; since?: Date; owner?: Owner }, db: Db = prisma): Promise<number> {
  const rows = await db.actionLog.findMany({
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

const spendRecord = (input: { brand: string; usd: number; what: string; by: string } & Owner) => ({
  type: "studio_spend",
  payload: { brand: input.brand, usd: Math.round(input.usd * 10_000) / 10_000, what: input.what.slice(0, 120), by: input.by.slice(0, 80), ...(input.animationId ? { animationId: input.animationId } : {}), ...(input.longVideoId ? { longVideoId: input.longVideoId } : {}) },
});

/**
 * Checks a spend against the brand's ceilings (agents only) and records it
 * when allowed. A video that is a chapter counts within its long video.
 *
 * An agent's check and its record are one step (recette 16/12): the brand's
 * row of the sequences table is locked for the transaction, which reads
 * what is committed (READ COMMITTED), so two spends at the same moment are
 * counted one after the other and cannot both pass the same ceiling.
 */
export async function gateSpend(input: { brand: string; usd: number; what: string; by: string; kind?: SpendKind; record?: boolean } & Owner, now = new Date()): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!(input.usd > 0)) return { ok: true };
  if (!isAgent(input.by)) {
    // Ben's own call is his decision: recorded (best effort), never held to the ceilings.
    if (input.record !== false) {
      try {
        await prisma.actionLog.create({ data: spendRecord(input) });
      } catch {
        // Best effort: Ben's spend is his, recorded when the journal can be written.
      }
    }
    return { ok: true };
  }
  const kind: SpendKind = input.kind ?? (input.longVideoId ? "long" : "short");
  // A client brand of EBOS missions: its paid calls go through its missions, the cost announced and accepted by Ben (recette 16/12),
  // unless Ben opened voice and filmed plans for it (Admin › Marques, 24/12): then its ceilings apply as for any brand.
  // An order is authorised by the brand's own order settings (Admin › Marques): the same ceilings hold it.
  try {
    if (!orderIdOf(input.by) && (await prisma.productionMission.findFirst({ where: { targetBrand: input.brand }, select: { id: true } })) && !(await brandMediaOpen(input.brand)))
      return { ok: false, error: `« ${input.brand} » est une marque cliente de missions EBOS : ses dépenses passent par une mission (coût annoncé, accepté par Ben), sauf si la voix et les plans filmés sont ouverts pour elle dans Admin › Marques.` };
  } catch {
    return { ok: false, error: "Budget illisible pour le moment : dépense non lancée, réessayez." };
  }
  const lock = `spend:${input.brand}`.slice(0, 32);
  try {
    const charter = await activeCharter(input.brand).catch(() => null);
    const budget = await brandSettings(input.brand, charter?.profile);
    await prisma.sequence.createMany({ data: [{ name: lock, value: 0 }], skipDuplicates: true });
    return await prisma.$transaction(
      async (tx) => {
        await tx.sequence.update({ where: { name: lock }, data: { value: { increment: 1 } } });
        const [videoSpent, month] = await Promise.all([input.longVideoId || input.animationId ? spent({ brand: input.brand, owner: input }, tx) : Promise.resolve(0), spent({ brand: input.brand, since: monthStart(now) }, tx)]);
        const verdict = spendVerdict({ budget, kind, cost: input.usd, videoSpent, monthSpent: month, by: input.by });
        if (!verdict.ok) return { ok: false as const, error: verdict.reason };
        if (input.record !== false) await tx.actionLog.create({ data: spendRecord(input) });
        return { ok: true as const };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted, timeout: 15_000, maxWait: 15_000 },
    );
  } catch {
    // Fail closed: an agent does not spend when the budget cannot be read or its spend recorded.
    return { ok: false, error: "Budget illisible pour le moment : dépense non lancée, réessayez." };
  }
}
