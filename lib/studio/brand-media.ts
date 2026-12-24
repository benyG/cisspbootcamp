import { prisma } from "@/lib/db";

/**
 * The voice and the filmed plans (MiniMax) of a client brand of EBOS
 * missions (Ben, 24/12: « ouvre-les à CTFFactory dans le studio »): closed
 * unless Ben opens them in Admin › Marques. Opened, the studio's agents may
 * order them for a video made outside a mission, within the brand's own
 * ceilings (lib/studio/budget.ts). A mission's video still has neither.
 */
export const BRAND_MEDIA_KEY = "studio_brand_media";

/** The brands Ben opened; an unreadable value opens nothing. Pure. */
export function openBrands(value: unknown): string[] {
  const list = (value as { brands?: unknown } | null | undefined)?.brands;
  return Array.isArray(list) ? list.filter((b): b is string => typeof b === "string") : [];
}

export async function brandMediaOpen(brand: string): Promise<boolean> {
  const row = await prisma.siteSetting.findUnique({ where: { key: BRAND_MEDIA_KEY } });
  return openBrands(row?.value).includes(brand);
}

export async function setBrandMedia(brand: string, open: boolean): Promise<void> {
  const row = await prisma.siteSetting.findUnique({ where: { key: BRAND_MEDIA_KEY } });
  const others = openBrands(row?.value).filter((b) => b !== brand);
  const value = { brands: open ? [...others, brand].sort() : others };
  await prisma.siteSetting.upsert({ where: { key: BRAND_MEDIA_KEY }, create: { key: BRAND_MEDIA_KEY, value }, update: { value } });
}
