import { publicationOf, savePublication } from "./publication-server";

/**
 * Ben's validation of a studio video (mission 2, piste 13): recorded here;
 * the direct publication on the networks is wired with piste 14.
 */
type Target = { animationId: number } | { longVideoId: number };

export async function publishVideo(target: Target, now = new Date()): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  const p = await publicationOf(target);
  if (!p || p.state !== "awaiting") return { ok: false, error: "Cette vidéo n'attend pas de validation." };
  await savePublication(target, { ...p, state: "validated", at: now.toISOString() });
  return { ok: true, message: "Vidéo validée." };
}
