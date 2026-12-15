import type { BrandKit } from "@/lib/brand-kit/schema";
import { footerLogoUrl } from "@/lib/marketing/motion/kit";

/**
 * A brand's files (logo, faces) reach the drawing page through this site
 * (app/api/marketing/animations/[id]/marque/[asset]): a brand need not
 * allow other origins, and the page never loads anything the kit does not
 * name. Only the files of the mission's own kit, over https, from a public
 * host, of the expected type and size.
 */
export const BRAND_ASSETS = ["logo", "display", "body"] as const;
export type BrandAsset = (typeof BRAND_ASSETS)[number];

export const ASSET_MAX_BYTES = 2_000_000;

const TYPES: Record<BrandAsset, string[]> = {
  logo: ["image/svg+xml", "image/png"],
  display: ["font/woff2", "font/woff", "font/ttf", "font/otf", "application/font-woff", "application/font-woff2", "application/x-font-ttf", "application/x-font-otf", "application/octet-stream", "binary/octet-stream"],
  body: ["font/woff2", "font/woff", "font/ttf", "font/otf", "application/font-woff", "application/font-woff2", "application/x-font-ttf", "application/x-font-otf", "application/octet-stream", "binary/octet-stream"],
};

/** The URL the kit gives for an asset, or null. */
export function kitAssetUrl(kit: BrandKit, asset: BrandAsset): string | null {
  if (asset === "logo") return footerLogoUrl(kit);
  return kit.typography[asset].url ?? null;
}

/** https, a host name (no IP literal), not a local or internal name. */
export function isPublicAssetUrl(raw: string): boolean {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return false;
  }
  if (u.protocol !== "https:" || u.username || u.password || u.port) return false;
  const host = u.hostname.toLowerCase();
  if (/^[\d.]+$/.test(host) || host.includes(":") || host === "localhost") return false;
  if (/\.(local|internal|localhost|lan|home|corp)$/.test(host) || !host.includes(".")) return false;
  return true;
}

/** Whether a served type is one the asset may have (the charset and parameters ignored). */
export function acceptedType(asset: BrandAsset, contentType: string | null): boolean {
  const type = (contentType ?? "").split(";")[0]!.trim().toLowerCase();
  return TYPES[asset].includes(type);
}
