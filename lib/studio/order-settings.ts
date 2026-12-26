import { z } from "zod/v4";

import { type StudioProfile, budgetOf } from "@/lib/brands/charter";
import { prisma } from "@/lib/db";

import type { OrderSettings } from "./orders";

/**
 * Per brand (Admin › Marques): whether the studio takes orders, and what it
 * may spend without asking, by short video, by long video and by month. One
 * truth for the orders and for every agent (lib/studio/budget-server.ts):
 * what is set on the screen, else the charter's profile, else 2, 5 and 25 $.
 */
export const ORDER_SETTINGS_KEY = "studio_orders";

const amount = z.number().min(0).max(500);
export const orderSettingsSchema = z.object({ on: z.boolean(), short_usd: amount, long_usd: amount, month_usd: amount }).partial();
export type OrderSettingsChange = z.infer<typeof orderSettingsSchema>;

/** Pure. An unreadable value sets nothing. */
export function resolveOrderSettings(value: unknown, brandId: string, profile: StudioProfile | null | undefined): OrderSettings {
  const own = orderSettingsSchema.safeParse((value as { brands?: Record<string, unknown> } | null | undefined)?.brands?.[brandId]);
  return { on: true, ...budgetOf(profile), ...(own.success ? own.data : {}) };
}

/** Throws when the database does not answer: nothing is then spent. */
export async function brandSettings(brandId: string, profile: StudioProfile | null | undefined): Promise<OrderSettings> {
  return resolveOrderSettings((await prisma.siteSetting.findUnique({ where: { key: ORDER_SETTINGS_KEY } }))?.value, brandId, profile);
}

export async function saveBrandSettings(brandId: string, change: OrderSettingsChange, by: string): Promise<void> {
  const row = await prisma.siteSetting.findUnique({ where: { key: ORDER_SETTINGS_KEY } });
  const brands = (row?.value as { brands?: Record<string, OrderSettingsChange> } | null)?.brands ?? {};
  const value = { brands: { ...brands, [brandId]: { ...brands[brandId], ...change } } };
  await prisma.siteSetting.upsert({ where: { key: ORDER_SETTINGS_KEY }, create: { key: ORDER_SETTINGS_KEY, value }, update: { value } });
  await prisma.actionLog.create({ data: { type: "studio_orders_settings", payload: { brand: brandId, ...change, by } } }).catch(() => undefined);
}
