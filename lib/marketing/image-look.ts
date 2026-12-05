import { rng } from "./motion/style";

/**
 * The look of one still visual (Ben, 05/12: « entre les images, on ne doit
 * percevoir aucun pattern »). Drawn from a seed: where the headline sits on
 * the picture (compose.tsx), and how the photograph is framed and lit, with
 * the quiet zone the headline needs (sent to MiniMax, in English). The
 * scene, the colours and the people's rules stay the brand's. Pure, tested.
 */

/** Where the headline goes: on a fade at the bottom, at the top, on a solid night-blue panel, or on an off-white card. */
export const IMAGE_LAYOUTS = ["bottom", "top", "panel", "card"] as const;
export type ImageLayout = (typeof IMAGE_LAYOUTS)[number];

export const FRAMINGS = [
  "Framing: wide establishing shot, the subject small in a real space.",
  "Framing: medium shot at eye level.",
  "Framing: close-up on hands and the objects of the work (documents, notebook, keyboard), faces out of frame or out of focus.",
  "Framing: over-the-shoulder shot, the background softly out of focus.",
  "Framing: slightly low angle, steady and confident.",
  "Framing: top-down view of a work table with the objects of the scene.",
] as const;

export const LIGHTS = [
  "Light: early morning window light, soft and cool.",
  "Light: warm late-afternoon sun, long soft shadows.",
  "Light: soft overcast daylight, even and calm.",
  "Light: evening, a warm desk lamp against a night-blue window.",
] as const;

/** The empty zone each layout needs in the photograph. */
const FREE_ZONE: Record<ImageLayout, string> = {
  bottom: "Composition: calm, subject off-centre in the upper two thirds, lower third dark and quiet for a headline.",
  top: "Composition: calm, subject in the lower half, upper third dark, plain and quiet (wall, sky or shadow) for a headline.",
  panel: "Composition: subject in the right half of the frame, left half calm and dark for a text panel.",
  card: "Composition: calm, negative space, subject off-centre to the right, lower left quarter quiet for a text card.",
};

export type ImageLook = { seed: number; layout: ImageLayout; framing: string; light: string };

export function planImage(seed: number): ImageLook {
  const r = rng(seed ^ 0x2545f491);
  const pick = <T>(items: readonly T[]): T => items[Math.floor(r() * items.length)]!;
  return { seed, layout: pick(IMAGE_LAYOUTS), framing: pick(FRAMINGS), light: pick(LIGHTS) };
}

/** The photographic lines of a look, added to the brand rules; the default keeps the classic bottom headline. */
export function lookForPrompt(look?: Pick<ImageLook, "layout" | "framing" | "light">): string {
  if (!look) return FREE_ZONE.bottom;
  return `${look.framing} ${look.light} ${FREE_ZONE[look.layout]}`;
}
