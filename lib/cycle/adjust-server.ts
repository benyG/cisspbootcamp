import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";

import { ADJUSTMENT_TYPES, type Adjustment, type Before, applyAdjustment, describeAdjustment, revertAdjustment, stillValid } from "./adjust";
import { cycleDay, cycleWeekKey } from "./rules";
import { type CycleView, getCycle } from "./server";

/**
 * The adjustments of a week's plan, server side. Until 26/12/2026 Claude
 * reviewed the plan every morning and proposed them (lot 4d): a second
 * strategy beside EBOS's, stopped since; the Dispatcher now moves, cancels
 * or replaces the parts itself (lib/agents/submissions-server.ts). What was
 * proposed or applied before stays readable, and Ben can still decide on it
 * or undo it.
 */

export type Review = { diagnosis: string; reasons: string[]; applied: number; proposed: number; rejected: number; at: string };
export type Reviews = Record<string, Review>;

export type AdjustmentView = { id: number; day: string; type: keyof typeof ADJUSTMENT_TYPES; text: string; why: string; status: string; reason: string; decidedBy: string | null; createdAt: Date };

/** The week's adjustments, newest first, in Ben's words. */
export async function listAdjustments(weekKey: string, cycle?: CycleView | null): Promise<AdjustmentView[]> {
  const c = cycle ?? (await getCycle(weekKey));
  const rows = await prisma.cycleAdjustment.findMany({ where: { weekKey }, orderBy: { id: "desc" }, take: 60 });
  return rows.map((r) => {
    const a = r.change as unknown as Adjustment;
    return { id: r.id, day: r.day, type: a.type, text: describeAdjustment(a, c?.plan ?? [], c?.output.objectives ?? []), why: a.why, status: r.status, reason: r.reason, decidedBy: r.decidedBy, createdAt: r.createdAt };
  });
}

/** Adjustments waiting for Ben this week, for his action queue. */
export async function adjustmentsWaiting(now = new Date()): Promise<AdjustmentView[]> {
  const weekKey = cycleWeekKey(now);
  return (await listAdjustments(weekKey)).filter((a) => a.status === "proposed");
}

/** Ben's answer to a proposed adjustment: apply it (if it still applies) or refuse it. */
export async function decideAdjustment(id: number, approve: boolean, now = new Date()): Promise<{ ok: true } | { ok: false; error: string }> {
  const row = await prisma.cycleAdjustment.findUnique({ where: { id } });
  if (!row || row.status !== "proposed") return { ok: false, error: "Cet ajustement n’attend plus de décision." };
  if (!approve) {
    await prisma.cycleAdjustment.update({ where: { id }, data: { status: "refused", decidedBy: "ben", decidedAt: now } });
    await prisma.actionLog.create({ data: { type: "cycle_adjustment_decided", payload: { id, weekKey: row.weekKey, approved: false } } });
    return { ok: true };
  }
  const cycle = await getCycle(row.weekKey);
  if (!cycle) return { ok: false, error: "Le cycle de cette semaine n’existe plus." };
  const a = row.change as unknown as Adjustment;
  const day = row.weekKey === cycleWeekKey(now) ? cycleDay(now) : 7;
  const invalid = stillValid(a, { plan: cycle.plan, objectives: cycle.output.objectives, day });
  if (invalid) return { ok: false, error: `Ne s’applique plus : ${invalid}` };
  const r = applyAdjustment(a, { plan: cycle.plan, objectives: cycle.output.objectives }, "ben");
  await prisma.weeklyCycle.update({ where: { weekKey: row.weekKey }, data: { plan: r.plan as unknown as Prisma.InputJsonValue, output: { ...cycle.output, objectives: r.objectives } as unknown as Prisma.InputJsonValue } });
  await prisma.cycleAdjustment.update({ where: { id }, data: { status: "applied", before: r.before as unknown as Prisma.InputJsonValue, itemId: r.itemId ?? null, decidedBy: "ben", decidedAt: now } });
  await prisma.actionLog.create({ data: { type: "cycle_adjustment_decided", payload: { id, weekKey: row.weekKey, approved: true } } });
  return { ok: true };
}

/** Undoes an applied adjustment (Ben), if what it changed has not moved since. */
export async function undoAdjustment(id: number, now = new Date()): Promise<{ ok: true } | { ok: false; error: string }> {
  const row = await prisma.cycleAdjustment.findUnique({ where: { id } });
  if (!row || row.status !== "applied") return { ok: false, error: "Cet ajustement n’est pas appliqué." };
  const cycle = await getCycle(row.weekKey);
  if (!cycle) return { ok: false, error: "Le cycle de cette semaine n’existe plus." };
  const r = revertAdjustment(row.change as unknown as Adjustment, (row.before as unknown as Before) ?? {}, row.itemId, { plan: cycle.plan, objectives: cycle.output.objectives });
  if (!r.ok) return r;
  await prisma.weeklyCycle.update({ where: { weekKey: row.weekKey }, data: { plan: r.plan as unknown as Prisma.InputJsonValue, output: { ...cycle.output, objectives: r.objectives } as unknown as Prisma.InputJsonValue } });
  await prisma.cycleAdjustment.update({ where: { id }, data: { status: "reverted", decidedBy: "ben", decidedAt: now } });
  await prisma.actionLog.create({ data: { type: "cycle_adjustment_reverted", payload: { id, weekKey: row.weekKey } } });
  return { ok: true };
}

/** The daily reviews of a cycle, newest first. */
export async function cycleReviews(weekKey: string): Promise<Array<Review & { day: string }>> {
  const row = await prisma.weeklyCycle.findUnique({ where: { weekKey }, select: { reviews: true } });
  const reviews = (row?.reviews as unknown as Reviews) ?? {};
  return Object.entries(reviews).sort(([a], [b]) => b.localeCompare(a)).map(([day, r]) => ({ day, ...r }));
}
