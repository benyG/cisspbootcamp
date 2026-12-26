import { prisma } from "@/lib/db";

import { orderIdOf } from "./orders";

/** The order a video is made for, from who spends for it; null for any other video. */
export async function orderOf(by: string | null | undefined): Promise<{ id: number; brandId: string; language: string | null } | null> {
  const id = orderIdOf(by);
  if (!id) return null;
  const row = await prisma.studioOrder.findUnique({ where: { id }, select: { brandId: true, doc: true } });
  return row ? { id, brandId: row.brandId, language: (row.doc as { language?: string } | null)?.language ?? null } : null;
}
