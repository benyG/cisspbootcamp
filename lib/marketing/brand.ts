import type { BrandKit as BrandKitDoc } from "@/lib/brand-kit/schema";

import type { Channel, MarketingKind } from "./plan";
import { IA_JOURNEES } from "@/lib/ia-days";
import { MEDIA_IA_SCENE } from "@/lib/marketing/instructions";

import { type ImageLook, lookForPrompt } from "./image-look";

/**
 * The brand kit for generated media (Ben, 03/10): every MiniMax image and
 * clip must read as cisspbootcamp.online. Two locks, so the brand does not
 * depend on the model's goodwill:
 * - the prompt: a fixed style block (photography, people, setting, light,
 *   grade, clichés to avoid) wraps whatever scene Ben asks for;
 * - the layout: the model draws the photograph only, never text; headline,
 *   colours, fonts and signature are composed by the app (lib/marketing/compose.tsx)
 *   with the site's own tokens (app/globals.css) and fonts.
 * Pure, so the rules are tested and Ben can retune them here.
 */

/** The site's tokens (app/globals.css), the only colours a visual may carry. */
export const BRAND_COLORS = {
  night: "#071A33",
  night2: "#14324F",
  paper: "#F7F8F6",
  green: "#17B890",
  greenDeep: "#0F8E73",
} as const;

/**
 * Each brand's palette (Ben, 13/12/2026, the e-mail charter), for everything
 * the system draws or asks a model to draw, with white:
 * - CISSP Bootcamp: night #071A33, green #0F8E73, soft green #DFF8F0;
 * - Bâtisseur IA: night #071A33, green #17B890, plan blue #2F6FB5, and the
 *   tape yellow #F5B700 as the one warm touch (lines, dots, labels).
 * keyword: the headline's coloured word; rule: dots, bars and borders.
 */
export type Palette = { night: string; night2: string; paper: string; keyword: string; keywordOnLight: string; rule: string; soft: string };
export const BRAND_PALETTES: Record<MarketingKind, Palette> = {
  cert: { night: "#071A33", night2: "#14324F", paper: "#FFFFFF", keyword: "#0F8E73", keywordOnLight: "#0F8E73", rule: "#0F8E73", soft: "#DFF8F0" },
  ia: { night: "#071A33", night2: "#14324F", paper: "#FFFFFF", keyword: "#17B890", keywordOnLight: "#0B6E56", rule: "#F5B700", soft: "#E6EEF8" },
};
export const paletteFor = (kind: MarketingKind = "cert"): Palette => BRAND_PALETTES[kind];

/** The 15 dots of the signature line: the 15 days of the bootcamp. */
export const PROGRESS_DOTS = 15;
export const SIGNATURE = "CISSP Bootcamp";

/**
 * Photography rules, in English (what the image models follow best). Kept
 * in step with ART_DIRECTION (lib/marketing/plan.ts), which briefs Claude in
 * French.
 */
const PHOTO_STYLE = [
  "Style: realistic editorial documentary photo, 35mm lens, natural depth of field, real skin texture; not an illustration or 3D render.",
  "People: Black African francophone cybersecurity professionals, aged 30 to 45, women and men, smart business attire, focused on their work, not posing.",
  "Place: a credible, tidy modern African workplace (office, meeting room, security operations room, server room).",
  "Colour: warm light on skin, deep night-blue shadows (#071A33), white, one small touch of deep green (#0F8E73) or pale mint (#DFF8F0); no other strong colour.",
].join(" ");

const AVOID = "Strictly no text, letters, numbers, logos or watermarks. Avoid: hooded hacker, Matrix code, padlocks, glowing shields, digital globes, handshakes, stock smiles at camera, neon, holograms.";

/**
 * Bâtisseur IA (Ben, 04/11; 03/12: the scene follows the audience's real
 * context, not always a freelancer on a laptop). No robot clichés. Kept in
 * step with IA_ART_DIRECTION.
 */
const IA_PHOTO_STYLE = [
  "Style: realistic editorial documentary photo, 35mm lens, natural depth of field, real skin texture; not an illustration or 3D render.",
  MEDIA_IA_SCENE,
  "People, when they appear: Black African francophone women and men, aged 25 to 55, fictional, smart casual clothes, focused, not posing, in a West or Central African city.",
  "Colour: warm light on skin, deep night-blue shadows (#071A33), white, touches of emerald green (#17B890) and plan blue (#2F6FB5); no yellow and no other strong colour.",
].join(" ");

const IA_AVOID = "Strictly no text, letters, numbers, logos or watermarks; screens blurred and unreadable. Avoid: robots, humanoids, glowing brains, circuit faces, robotic hands, Matrix code, holograms, neon, stock smiles at camera.";

/** What changes from one audience to the other: the people, the clichés, the signature. */
export type BrandKit = { photoStyle: string; avoid: string; videoPeople: string; dots: number; signature: string };

export function brandKit(kind: MarketingKind = "cert"): BrandKit {
  return kind === "ia"
    ? { photoStyle: IA_PHOTO_STYLE, avoid: IA_AVOID, videoPeople: "People: Black African francophone women and men aged 25 to 55, fictional, naturally working in the context of the scene.", dots: IA_JOURNEES, signature: "Bâtisseur IA" }
    : { photoStyle: PHOTO_STYLE, avoid: AVOID, videoPeople: "People: Black African francophone cybersecurity professionals aged 30 to 45 in a credible workplace.", dots: PROGRESS_DOTS, signature: SIGNATURE };
}

/**
 * An opening clip plays alone on screen (Ben, 07/12): it can move more than
 * a clip under animated text, to stop the scroll in the first second.
 */
const OPENING_STYLE = "Cinematic documentary look with energy: one decisive camera move (tracking, dolly in, orbit or whip pan as written), a visible action in the very first second, natural motion with rhythm, shallow depth of field, cool night-blue shadows and warm light on skin, the brand colours below, no text, no logo, no subtitles on screen.";

/** A filmed plan in the foreground of a staged video (Ben, 10/12): the gesture or the reaction carries it, without speech. */
const PERFORMANCE_STYLE = "Cinematic short-film look: the action or the facial reaction described is the whole point, readable in the first second and held long enough to land; natural acting, no talking and no lip movement toward the camera, a motivated camera (static for a reaction, a short push in for a realisation), shallow depth of field, cool night-blue shadows and warm light on skin, the brand colours below, no text, no logo, no subtitles on screen.";

const VIDEO_STYLE = "Cinematic documentary look: slow, steady camera moves, discreet handheld feel, shallow depth of field, cool night-blue shadows and warm light on skin, the brand colours below, realistic motion, no text, no logo, no subtitles on screen.";

/** Longest prompt MiniMax accepts for an image (characters). */
export const IMAGE_PROMPT_MAX = 1500;
/** Longest prompt MiniMax accepts for a clip (characters). */
export const VIDEO_PROMPT_MAX = 2000;

function clip(text: string, max: number): string {
  return text.length <= max ? text : text.slice(0, max - 1).trimEnd() + "…";
}

/**
 * A brand's charter, for the generated media (mission 2, piste 6): MiniMax
 * reads the stored charter of the brand (Admin › Marques); the rules written
 * in this file are only the fallback of CISSP Bootcamp and Bâtisseur IA when
 * no charter is stored. One recipe for every brand: a fixed technical block
 * (realism, lens, the plan's role, no text nor logo in the picture), then
 * the charter's photo or film style, its people, its look, its colours and
 * what it never shows.
 */
export type CharterMedia = { kit: Pick<BrandKitDoc, "photo_style" | "video_style" | "palette" | "forbidden">; profile?: { image?: { people?: string; look?: string; avoid?: string } } | null };
export type MediaBrand = MarketingKind | CharterMedia;

const TECH_IMAGE = "Style: realistic editorial documentary photo, natural depth of field, real skin texture; not an illustration or 3D render.";
const NO_TEXT = "Strictly no text, letters, numbers, logos or watermarks; screens blurred and unreadable.";
const ROLE_MOTION = {
  background: "Cinematic documentary look: slow, steady camera moves, discreet handheld feel, shallow depth of field, realistic motion.",
  opening: "Cinematic documentary look with energy: one decisive camera move (tracking, dolly in, orbit or whip pan as written), a visible action in the very first second, natural motion with rhythm, shallow depth of field.",
  performance: "Cinematic short-film look: the action or the facial reaction described is the whole point, readable in the first second and held long enough to land; natural acting, no talking and no lip movement toward the camera, a motivated camera (static for a reaction, a short push in for a realisation), shallow depth of field.",
} as const;

function charterColours(kit: CharterMedia["kit"]): string {
  const p = kit.palette;
  return `Brand colours only, as light, set or wardrobe touches: ${[p.background, p.surface, p.accent, p.accent_alt].join(", ")}; no other strong colour.`;
}
function charterAvoid(c: CharterMedia): string {
  const avoid = [...c.kit.forbidden.representations, ...(c.profile?.image?.avoid ? [c.profile.image.avoid] : [])].join("; ");
  return `${NO_TEXT}${avoid ? ` Never show: ${avoid}.` : ""}`;
}

/** The fixed blocks for a brand: its charter's, or (CISSP Bootcamp, Bâtisseur IA without a stored charter) this file's. Pure. */
export function imageDirection(brand: MediaBrand, look?: Pick<ImageLook, "layout" | "framing" | "light">): string {
  if (typeof brand === "string") {
    const kit = brandKit(brand);
    return `${kit.photoStyle} ${lookForPrompt(look)} ${kit.avoid}`;
  }
  const img = brand.profile?.image;
  return [TECH_IMAGE, `Brand photo style: ${brand.kit.photo_style}`, img?.look ?? null, img?.people ? `People, when they appear: ${img.people}` : null, charterColours(brand.kit), lookForPrompt(look), charterAvoid(brand)].filter(Boolean).join(" ");
}

export function videoDirection(prompt: string, brand: MediaBrand, role: "background" | "opening" | "performance"): string {
  if (typeof brand === "string") {
    const kind = brand;
    const kit = brandKit(kind);
    const colours = kind === "ia" ? "Brand colours only: night blue #071A33, white, emerald green #17B890, plan blue #2F6FB5; no yellow." : "Brand colours only: night blue #071A33, white, deep green #0F8E73, pale mint #DFF8F0.";
    return [role === "opening" ? OPENING_STYLE : role === "performance" ? PERFORMANCE_STYLE : VIDEO_STYLE, colours, kind === "ia" ? MEDIA_IA_SCENE : null, showsPeople(prompt) ? kit.videoPeople : null, kit.avoid].filter(Boolean).join(" ");
  }
  const img = brand.profile?.image;
  return [ROLE_MOTION[role], `Brand film style: ${brand.kit.video_style}`, img?.look ?? null, showsPeople(prompt) && img?.people ? `People: ${img.people}` : null, charterColours(brand.kit), "No text, no logo, no subtitles on screen.", charterAvoid(brand)].filter(Boolean).join(" ");
}

/** Said first in the fixed block, so the image model reads it before the style (Ben, 19/12/2026: a title was drawn in the photo). */
export const PHOTO_ONLY = "Photograph only: no text, no headline, no caption, no letters or numbers anywhere in the image; the layout adds the headline later.";

/**
 * Pure: the scene without what would make the model draw text: an on-screen
 * text or headline it describes (« texte à l'écran : … ») and words in quotes,
 * which image models tend to letter onto a sign or a screen.
 */
export function photoOnlyScene(scene: string): string {
  return scene
    .replace(/(?<!\p{L})(?:texte|titre|légende|text|headline|caption|on-screen text)(?:\s+(?:à|a|sur)\s+l['’]écran|\s+on\s+screen)?\s*:\s*[^.\n]*(?:[.\n]|$)/giu, " ")
    .replace(/[«“"]\s*[^»”"\n]{0,120}?\s*[»”"]/gu, " ")
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([.,;:])/g, "$1")
    .trim();
}

/** The scene Ben asked for, wrapped in the brand's photography rules (its charter's, else this file's). */
export function brandedImagePrompt(scene: string, brand: MediaBrand = "cert", look?: Pick<ImageLook, "layout" | "framing" | "light">): string {
  const fixed = `${PHOTO_ONLY} ${imageDirection(brand, look)}`;
  return `${clip(photoOnlyScene(scene), IMAGE_PROMPT_MAX - fixed.length - 2)}\n\n${fixed}`;
}

/**
 * Whether a shot description shows people (or their hands). The brand's
 * description of the people (who they are, where) is only added then: a shot
 * of a street, a room or an object is left as written (Ben, 30/11: not every
 * clip has to be a person at work).
 */
export function showsPeople(shot: string): boolean {
  return /\b(person|people|man|men|woman|women|girl|boy|professional|professionals|entrepreneur|entrepreneurs|freelancer|owner|founder|engineer|analyst|manager|colleague|colleagues|team|student|worker|developer|trader|seller|shopkeeper|expert|consultant|speaker|hands?|fingers?|face|silhouette)\b/i.test(shot);
}

/** A clip prompt; role "background" (under an animation's text: calm) or "opening" (alone, at the start of a TikTok: livelier). Camera moves in brackets kept as Ben wrote them) with the brand's film rules; the people's description only when the shot shows people. */
export function brandedVideoPrompt(prompt: string, brand: MediaBrand = "cert", role: "background" | "opening" | "performance" = "background"): string {
  const fixed = videoDirection(prompt, brand, role);
  const room = VIDEO_PROMPT_MAX - fixed.length - 2;
  return `${clip(prompt.trim(), room)}\n\n${fixed}`;
}

/**
 * Canvas per channel: the final size, and the aspect ratio asked from
 * MiniMax (it has no 4:5, so LinkedIn is drawn in 3:4 and cropped).
 */
export const CANVAS: Record<Channel, { width: number; height: number; aspectRatio: "3:4" | "9:16" | "1:1" }> = {
  linkedin: { width: 1080, height: 1350, aspectRatio: "3:4" },
  whatsapp_status: { width: 1080, height: 1920, aspectRatio: "9:16" },
  whatsapp_group: { width: 1080, height: 1080, aspectRatio: "1:1" },
  tiktok: { width: 1080, height: 1920, aspectRatio: "9:16" },
  facebook: { width: 1080, height: 1350, aspectRatio: "3:4" },
  instagram: { width: 1080, height: 1350, aspectRatio: "3:4" },
};

/** Longest headline the layout carries (the charter asks for 5 to 8 words). */
export const HEADLINE_MAX = 70;

/**
 * The single word in green (charter: "un seul mot ou chiffre en vert"):
 * a figure when there is one, otherwise the longest word.
 */
export function defaultKeyword(headline: string): string {
  const words = headline.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? [];
  const figure = words.find((w) => /\p{N}/u.test(w));
  if (figure) return figure;
  return words.reduce((best, w) => (w.length > best.length ? w : best), "");
}

const core = (word: string) => word.toLocaleLowerCase("fr").replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");

/**
 * Pure: the headline as words, the keyword's words in green (first match
 * only). Words, not substrings, so the layout wraps between words and a
 * comma stays with its word.
 */
export function headlineParts(headline: string, keyword: string): Array<{ text: string; green: boolean }> {
  const words = headline.trim().split(/\s+/).filter(Boolean);
  const key = keyword.trim().split(/\s+/).map(core).filter(Boolean);
  const at = key.length ? words.findIndex((_, i) => key.every((k, j) => core(words[i + j] ?? "") === k)) : -1;
  return words.map((text, i) => ({ text, green: at >= 0 && i >= at && i < at + key.length }));
}

/** Headline size: big and few words, smaller as it grows, so it never runs past three or four lines. */
export function headlineSize(headline: string, width: number): number {
  const length = headline.trim().length;
  const base = width * (length <= 20 ? 0.105 : length <= 40 ? 0.085 : 0.068);
  return Math.round(base);
}
