import { type MotionKit, drawCarouselPage } from "./draw";
import { prepareKit } from "./export";
import { notDrawnYet } from "./film";
import { jpegPdf } from "./pdf";
import type { Storyboard } from "./storyboard";

/** LinkedIn's document posts read best in portrait 4:5. */
export const CAROUSEL = { width: 1080, height: 1350 } as const;

/**
 * The LinkedIn carousel of an animation (Ben, 07/12), made in the browser:
 * one 1080 × 1350 page per scene, in the video's own style, assembled into
 * a PDF to post as a « document » on LinkedIn.
 */
export async function exportCarousel(storyboard: Storyboard, brandKit: MotionKit): Promise<Blob> {
  const undone = notDrawnYet(storyboard);
  if (undone) throw new Error(undone);
  const kit = await prepareKit(brandKit);
  const canvas = document.createElement("canvas");
  canvas.width = CAROUSEL.width;
  canvas.height = CAROUSEL.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Ce navigateur ne sait pas dessiner les pages.");
  const pages = [];
  for (let i = 0; i < storyboard.scenes.length; i++) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, CAROUSEL.width, CAROUSEL.height);
    drawCarouselPage(ctx, storyboard, kit, CAROUSEL.width, CAROUSEL.height, i);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
    if (!blob) throw new Error("Une page n'a pas pu être dessinée.");
    pages.push({ bytes: new Uint8Array(await blob.arrayBuffer()), width: CAROUSEL.width, height: CAROUSEL.height });
  }
  // 1080 × 1350 px on a 540 × 675 pt page: sharp on every screen.
  const pdf = jpegPdf(pages, CAROUSEL.width / 2, CAROUSEL.height / 2);
  return new Blob([pdf], { type: "application/pdf" });
}
