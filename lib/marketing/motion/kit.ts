import { ENGINE_FONT_FILES } from "@/lib/brand-kit/engine-fonts";
import type { BrandKit } from "@/lib/brand-kit/schema";
import type { MotionProfile } from "@/lib/production/motion-profile";

import type { Ground, ProductSceneType } from "./product-scenes";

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
export type MotionFonts = { display: string; text: string; displayUrl?: string; textUrl?: string; mono?: string; monoUrl?: string };

/**
 * A product's functional colours (brand-kit extension palette.functional):
 * its AI, services, artifacts, danger and info states, its badge tint.
 * Absent roles fall back on the brand's accents.
 */
export type MotionRoles = { neon: string; ai: string; service: string; artifact: string; danger: string; info: string; badge: string };

/** What a kit with extensions adds to a video: grounds per scene, logos per ground, a mascot, a footer without signature, its product scenes. */
export type BrandWorld = {
  grounds: Partial<Record<Ground, MotionPalette>>;
  /** The grounds the brand alternates, in its order of preference. */
  order: Ground[];
  roles: MotionRoles;
  /** Logo files per ground: the light-text logo goes on dark grounds. */
  logoUrls: Partial<Record<"dark" | "light", string>>;
  mascotUrl?: string;
  signature: boolean;
  scenes: ProductSceneType[];
};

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
  const { display, body, mono } = kit.typography;
  // A face without file (url null) is one the engine ships (BUNDLED_FONTS): the site's two, or a file of ENGINE_FONT_FILES.
  return { display: display.family, text: body.family, displayUrl: display.url ?? ENGINE_FONT_FILES[display.family], textUrl: body.url ?? ENGINE_FONT_FILES[body.family], ...(mono.url ? { mono: mono.family, monoUrl: mono.url } : {}) };
}

const asMotion = (p: { background: string; surface: string; text: string; accent: string; accent_alt: string }): MotionPalette => ({ night: p.background, night2: p.surface, paper: p.text, green: p.accent, greenDeep: p.accent_alt, placeholder: mixHex(p.background, p.surface, 0.3) });

/** Whether a colour is light (its text then goes dark, its logo is the dark-text one). */
export function isLight(hex: string): boolean {
  return 0.2126 * channel(hex, 0) + 0.7152 * channel(hex, 1) + 0.0722 * channel(hex, 2) > 140;
}

/**
 * The brand's world for its videos: its canonical kit (the light variant,
 * a logo per ground) with the motion profile the agent gave beside it
 * (lib/production/motion-profile.ts: product colours, mascot, footer, scenes,
 * grounds). Null without profile: the video keeps the one ground it always had.
 */
export function brandWorld(kit: BrandKit, profile?: MotionProfile | null): BrandWorld | null {
  if (!profile) return null;
  const p = kit.palette;
  const f = profile.roles ?? {};
  const dark = asMotion(p);
  const grounds: BrandWorld["grounds"] = { dark: f.stage ? { ...asMotion({ ...p, background: f.stage, surface: f.stage_deep ?? p.surface }), green: f.neon ?? p.accent } : dark };
  const light = p.variants?.light;
  if (light) grounds.light = asMotion({ ...p, ...light });
  grounds.night = { ...dark, green: f.neon ?? p.accent };
  if (f.story) grounds.story = { ...asMotion({ ...p, background: f.story, surface: mixHex(f.story, "#ffffff", 0.08) }), green: f.ai ?? p.accent, greenDeep: f.badge ?? p.accent_alt };
  const order = (profile.grounds ?? ["dark", "light", "night"]).filter((g) => grounds[g]);
  const logo = (on: "dark" | "light") => {
    const fit = kit.logos.filter((l) => l.background === on || l.background === "any");
    return (fit.find((l) => l.usage === "small") ?? fit.find((l) => l.usage === "wordmark") ?? fit[0])?.url;
  };
  const logoUrls: BrandWorld["logoUrls"] = {};
  const onDark = logo("dark") ?? footerLogoUrl(kit) ?? undefined;
  const onLight = logo("light");
  if (onDark) logoUrls.dark = onDark;
  if (onLight) logoUrls.light = onLight;
  return {
    grounds,
    order: order.length ? order : ["dark"],
    roles: { neon: f.neon ?? p.accent, ai: f.ai ?? p.accent, service: f.service ?? p.accent_alt, artifact: f.artifact ?? p.accent, danger: f.danger ?? p.accent_alt, info: f.info ?? p.accent, badge: f.badge ?? p.muted },
    logoUrls,
    ...(profile.mascot ? { mascotUrl: profile.mascot.url } : {}),
    signature: profile.footer_signature ?? true,
    scenes: profile.scenes ?? [],
  };
}

/** The logo the footer may carry: the small one first, then the mono, then the primary. */
export function footerLogoUrl(kit: BrandKit): string | null {
  for (const usage of ["small", "wordmark", "mono", "primary", "icon"] as const) {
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
export function motionKitFromBrand(kit: BrandKit, opts: { domain?: string; dots?: number; external?: boolean; profile?: MotionProfile | null } = {}) {
  const world = opts.external ? brandWorld(kit, opts.profile) : null;
  return {
    signature: kit.signature,
    domain: opts.domain ?? kit.cta_url.replace(/^https:\/\//, "").replace(/\/$/, ""),
    dots: opts.dots ?? 0,
    ...(opts.external ? { brandId: kit.brand_id } : {}),
    palette: motionPalette(kit),
    fonts: motionFonts(kit),
    // The words the templates add themselves exist in French and English.
    ...(opts.external ? { language: kit.voice.languages[0] === "fr" ? ("fr" as const) : ("en" as const) } : {}),
    ...(world ? { world } : {}),
    ...(opts.external && footerLogoUrl(kit) ? { logoUrl: footerLogoUrl(kit)! } : {}),
  };
}
