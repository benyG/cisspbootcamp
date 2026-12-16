import cissp from "@/content/brand-kits/cissp.json";
import ia from "@/content/brand-kits/ia.json";

import { type BrandKit, brandKitSchema } from "./schema";

/**
 * The two brands this platform owns (Formations), as brand-kit.v1 data
 * (content/brand-kits): the engine reads them like any other brand's kit.
 * Their motion palette is the one the videos always had, so their render
 * does not change (tests/motion-brand-regression.test.ts).
 */
export const BUILTIN_BRAND_IDS = ["cissp", "ia"] as const;
export type BuiltinBrandId = (typeof BUILTIN_BRAND_IDS)[number];

const RAW: Record<BuiltinBrandId, unknown> = { cissp, ia };
const KITS: Record<BuiltinBrandId, BrandKit> = { cissp: brandKitSchema.parse(cissp), ia: brandKitSchema.parse(ia) };

/** The kit file as it is in the repository (content/brand-kits), never a parsed copy: what is fingerprinted and served. */
export function builtinRawKit(brandId: BuiltinBrandId): unknown {
  return RAW[brandId];
}

/** The kit of a programme kind (cert → cissp, ia → ia). */
export function builtinBrandKit(kind: "cert" | "ia"): BrandKit {
  return KITS[kind === "ia" ? "ia" : "cissp"];
}

export function isBuiltinBrand(brandId: string): brandId is BuiltinBrandId {
  return (BUILTIN_BRAND_IDS as readonly string[]).includes(brandId);
}
