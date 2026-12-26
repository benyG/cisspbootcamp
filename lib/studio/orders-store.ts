import { prisma } from "@/lib/db";
import { runResearch } from "@/lib/research/server";

import { type VideoOrder, orderIdOf } from "./orders";

/** The order a video is made for, from who spends for it; null for any other video. */
export async function orderOf(by: string | null | undefined): Promise<{ id: number; brandId: string; language: string | null } | null> {
  const id = orderIdOf(by);
  if (!id) return null;
  const row = await prisma.studioOrder.findUnique({ where: { id }, select: { brandId: true, doc: true } });
  return row ? { id, brandId: row.brandId, language: (row.doc as { language?: string } | null)?.language ?? null } : null;
}

/**
 * The notes of an order: none are looked for when it brings its own text,
 * and a search that finds nothing does not stop it, its brief is enough.
 */
export async function researchFor(order: VideoOrder | undefined, input: Parameters<typeof runResearch>[0], now: Date): ReturnType<typeof runResearch> {
  const none = { ok: true as const, research: { request: input.request, link: input.link ?? null, notes: [], at: now.toISOString() } };
  if (order?.doc.source_text) return none;
  const found = await runResearch({ ...input, ...(order ? { ordered: true } : {}) }, now);
  return found.ok || !order ? found : none;
}
