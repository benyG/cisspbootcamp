import { type MotionKit, drawSceneStill } from "./draw";
import { prepareKit } from "./export";
import { MOTION_FORMATS, type MotionFormat, type Storyboard } from "./storyboard";

/** Largest still accepted by the server (a Vercel function takes 4.5 MB). */
export const STILL_MAX_BYTES = 4_000_000;

/**
 * One scene of an animation as a PNG at the animation's size (Ben, 08/12),
 * drawn in the browser, then kept as a visual of the post: it can be
 * scheduled or published on LinkedIn like a generated photo.
 */
export async function saveSceneStill(animationId: number, storyboard: Storyboard, brandKit: MotionKit, format: MotionFormat, sceneIndex: number): Promise<{ imageId: number }> {
  const kit = await prepareKit(brandKit);
  const { width, height } = MOTION_FORMATS[format];
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Ce navigateur ne sait pas dessiner l'image.");
  drawSceneStill(ctx, storyboard, kit, width, height, sceneIndex);
  const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!png) throw new Error("L'image n'a pas pu être dessinée.");
  if (png.size > STILL_MAX_BYTES) throw new Error("Image trop lourde.");
  const response = await fetch(`/api/marketing/animations/${animationId}/visuel?scene=${sceneIndex}`, { method: "POST", headers: { "Content-Type": "image/png" }, body: png });
  const result = (await response.json().catch(() => null)) as { imageId?: number; error?: string } | null;
  if (!response.ok || !result?.imageId) throw new Error(result?.error ?? `Enregistrement refusé (${response.status}).`);
  return { imageId: result.imageId };
}

/**
 * Every plan of an animation as a small JPEG (rapport studio vidéo, piste 8),
 * drawn in the browser as the video shows it settled, for the audit that
 * looks at the pictures. Small on purpose: enough to judge a frame.
 */
export async function sceneThumbnails(storyboard: Storyboard, brandKit: MotionKit, format: MotionFormat, longSide = 640): Promise<string[]> {
  // The brand's own faces, logos and mascot (#193), so another brand's frames are judged as they will be seen.
  const kit = await prepareKit(brandKit);
  const { width, height } = MOTION_FORMATS[format];
  const scale = longSide / Math.max(width, height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Ce navigateur ne sait pas dessiner les images.");
  return storyboard.scenes.map((_, i) => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    drawSceneStill(ctx, storyboard, kit, canvas.width, canvas.height, i);
    return canvas.toDataURL("image/jpeg", 0.72);
  });
}
