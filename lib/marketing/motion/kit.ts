import type { BrandKit } from "@/lib/brand-kit/schema";

/**
 * What the motion templates draw with, taken from a brand kit (brand-kit.v1)
 * instead of the colours and faces the engine used to carry. Pure and
 * client-safe: the admin preview and the headless render read it too.
 *
 * The names are the templates' own roles: night = background, night2 =
 * surface, paper = text, green = accent, greenDeep = accent_alt.
 */
export type MotionPalette = { night: string; night2: string; paper: string; green: string; greenDeep: string; placeholder: string };

/** The faces of a video: their family names, and the file of each face the engine does not ship. */
export type MotionFonts = { display: string; text: string; displayUrl?: string; textUrl?: string };

/** The colours every video had before brand kits (CISSP Bootcamp and Bâtisseur IA share them). */
export const DEFAULT_MOTION_PALETTE: MotionPalette = { night: "#071A33", night2: "#14324F", paper: "#F7F8F6", green: "#17B890", greenDeep: "#0F8E73", placeholder: "#0b2238" };
export const DEFAULT_MOTION_FONTS: MotionFonts = { display: "Inter Tight", text: "Inter" };

const channel = (hex: string, i: number) => parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16);

/** "#17B890" → "rgba(23,184,144," : the prefix the templates complete with an alpha. */
export function rgbaPrefix(hex: string): string {
  return `rgba(${channel(hex, 0)},${channel(hex, 1)},${channel(hex, 2)},`;
}

/** A colour between two others (t = 0 → a, 1 → b). */
export function mixHex(a: string, b: string, t: number): string {
  const c = [0, 1, 2].map((i) => Math.round(channel(a, i) + (channel(b, i) - channel(a, i)) * t));
  return `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

export function motionPalette(kit: BrandKit): MotionPalette {
  const p = kit.palette;
  // The placeholder of a filmed plan not loaded yet: between the background and the surface
  // (on the historical background and surface, the exact colour it always had).
  const historical = p.background.toLowerCase() === DEFAULT_MOTION_PALETTE.night.toLowerCase() && p.surface.toLowerCase() === DEFAULT_MOTION_PALETTE.night2.toLowerCase();
  return { night: p.background, night2: p.surface, paper: p.text, green: p.accent, greenDeep: p.accent_alt, placeholder: historical ? DEFAULT_MOTION_PALETTE.placeholder : mixHex(p.background, p.surface, 0.3) };
}

export function motionFonts(kit: BrandKit): MotionFonts {
  return { display: kit.typography.display.family, text: kit.typography.body.family, displayUrl: kit.typography.display.url, textUrl: kit.typography.body.url };
}

/** The logo the footer may carry: the small one first, then the mono, then the primary. */
export function footerLogoUrl(kit: BrandKit): string | null {
  for (const usage of ["small", "mono", "primary"] as const) {
    const logo = kit.logos.find((l) => l.usage === usage);
    if (logo) return logo.url;
  }
  return null;
}

/**
 * The MotionKit of a brand kit. `domain` is the address shown on the
 * signature line (by default the kit's cta_url without its scheme), `dots`
 * the programme days (0 for a brand without them).
 */
export function motionKitFromBrand(kit: BrandKit, opts: { domain?: string; dots?: number; external?: boolean } = {}) {
  return {
    signature: kit.signature,
    domain: opts.domain ?? kit.cta_url.replace(/^https:\/\//, "").replace(/\/$/, ""),
    dots: opts.dots ?? 0,
    ...(opts.external ? { brandId: kit.brand_id } : {}),
    palette: motionPalette(kit),
    fonts: motionFonts(kit),
    ...(opts.external ? { language: kit.voice.languages[0] ?? "fr" } : {}),
    ...(opts.external && footerLogoUrl(kit) ? { logoUrl: footerLogoUrl(kit)! } : {}),
  };
}
