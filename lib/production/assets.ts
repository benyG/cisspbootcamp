import type { BrandKit } from "@/lib/brand-kit/schema";
import { brandWorld, footerLogoUrl } from "@/lib/marketing/motion/kit";

import type { MotionProfile } from "./motion-profile";
import { isPublicAssetUrl } from "./safe-fetch";

/**
 * A brand's files (logos, faces, mascot) reach the drawing page through
 * this site (app/api/marketing/animations/[id]/marque/[asset]): the brand
 * need not allow other origins, and the page loads nothing the mission
 * does not name. Only the files of the mission's own kit and motion
 * profile, fetched by fetchPublic (public https, resolved addresses
 * checked, no redirect, byte ceiling), of the expected kind by their first
 * bytes, and the same bytes every time (pinned by sha256 on first use).
 */
export const BRAND_ASSETS = ["logo", "display", "body", "mono", "logo_dark", "logo_light", "mascot"] as const;
export type BrandAsset = (typeof BRAND_ASSETS)[number];

export const ASSET_MAX_BYTES = 2_000_000;

type Kind = "image" | "png" | "font";
const KIND: Record<BrandAsset, Kind> = { logo: "image", display: "font", body: "font", mono: "font", logo_dark: "image", logo_light: "image", mascot: "png" };

const FONT_TYPES = ["font/woff2", "font/woff", "font/ttf", "font/otf", "application/font-woff", "application/font-woff2", "application/x-font-ttf", "application/x-font-otf", "application/octet-stream", "binary/octet-stream"];
const IMAGE_TYPES = ["image/svg+xml", "image/png", "image/webp"];

/** The URL the mission names for an asset (kit, or motion profile for the mascot), or null. */
export function kitAssetUrl(kit: BrandKit, asset: BrandAsset, profile?: MotionProfile | null): string | null {
  switch (asset) {
    case "logo":
      return footerLogoUrl(kit);
    case "display":
    case "body":
    case "mono":
      return kit.typography[asset].url;
    case "logo_dark":
      return brandWorld(kit, profile)?.logoUrls.dark ?? null;
    case "logo_light":
      return brandWorld(kit, profile)?.logoUrls.light ?? null;
    case "mascot":
      return profile?.mascot?.url ?? null;
  }
}

/** Whether a served type is one the asset may have (the charset and parameters ignored). Pure. */
export function acceptedType(asset: BrandAsset, contentType: string | null): boolean {
  const type = (contentType ?? "").split(";")[0]!.trim().toLowerCase();
  const kind = KIND[asset];
  return kind === "font" ? FONT_TYPES.includes(type) : kind === "png" ? type === "image/png" : IMAGE_TYPES.includes(type);
}

const starts = (b: Uint8Array, sig: number[], at = 0) => sig.every((x, i) => b[at + i] === x);
const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));

/** What the first bytes say the file is: png, webp, svg, a font, or something else. Pure, tested. */
export function sniff(bytes: Uint8Array): "png" | "webp" | "svg" | "font" | null {
  if (starts(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "png";
  if (starts(bytes, ascii("RIFF")) && starts(bytes, ascii("WEBP"), 8)) return "webp";
  if (starts(bytes, ascii("wOF2")) || starts(bytes, ascii("wOFF")) || starts(bytes, ascii("OTTO")) || starts(bytes, [0x00, 0x01, 0x00, 0x00]) || starts(bytes, ascii("true"))) return "font";
  const head = new TextDecoder("utf-8", { fatal: false }).decode(bytes.slice(0, 1024)).replace(/^﻿/, "").trimStart();
  if ((head.startsWith("<?xml") || head.startsWith("<svg") || head.startsWith("<!--")) && head.includes("<svg")) return "svg";
  return null;
}

/** Whether the bytes are of the kind the asset must be (a logo an image, a face a font, the mascot a PNG). Pure. */
export function acceptedBytes(asset: BrandAsset, bytes: Uint8Array): boolean {
  const kind = sniff(bytes);
  return KIND[asset] === "font" ? kind === "font" : KIND[asset] === "png" ? kind === "png" : kind === "png" || kind === "webp" || kind === "svg";
}

/** The kit's and profile's URLs the relay would refuse (a port, a private name…): the mission says so before any cost. Pure. */
export function unreachableAssets(kit: BrandKit, profile?: MotionProfile | null): string[] {
  return BRAND_ASSETS.flatMap((a) => {
    const url = kitAssetUrl(kit, a, profile);
    return url && !isPublicAssetUrl(url) ? [`Fichier ${a} : adresse refusée par le relais (${url}).`] : [];
  });
}

export { isPublicAssetUrl };

/**
 * The pin of a relayed file: the first bytes relayed for this asset at this
 * address are the brand's file for the whole mission ("new": pin them);
 * the same bytes again are "same"; other bytes are "changed" and refused. Pure.
 */
export function pinVerdict(pins: unknown, asset: BrandAsset, url: string, sha256: string): { verdict: "new" | "same" | "changed"; key: string; pins: Record<string, string> } {
  const current = pins && typeof pins === "object" && !Array.isArray(pins) ? (pins as Record<string, string>) : {};
  const key = `${asset}:${url}`;
  const pinned = current[key];
  return { verdict: !pinned ? "new" : pinned === sha256 ? "same" : "changed", key, pins: current };
}
