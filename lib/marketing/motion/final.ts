import { type Scene, type Storyboard, storyboardSchema } from "./storyboard";

/**
 * « Produire la vidéo finale » (Ben, 11/12): once MiniMax has answered for
 * every clip, the storyboard is settled before the render, so a failed clip
 * never blocks the video. A scene keeps its clip only when the clip is
 * ready; otherwise it stands on the brand's background. A full-screen filmed
 * plan without its clip becomes a statement with its words (caption, then
 * the voice's line, then what the viewer discovers), or is dropped when it
 * has none. Pure; null when what remains is not a valid video.
 */
export function settleClips(storyboard: Storyboard, ready: ReadonlySet<number>): Storyboard | null {
  const scenes: Scene[] = [];
  for (const scene of storyboard.scenes) {
    const hasClip = typeof scene.clip === "number" && ready.has(scene.clip);
    if (hasClip) {
      scenes.push(scene);
      continue;
    }
    if (scene.type !== "shot") {
      // A drawing made around a clip that never came is drawn again without it.
      const around = scene.type === "free" && scene.full && typeof scene.clip === "number";
      scenes.push({ ...scene, clip: null, ...(around ? { code: "", shot: undefined } : {}) } as Scene);
      continue;
    }
    const words = [scene.caption, scene.audio?.line, scene.beat?.reveal].map((w) => (w ?? "").trim()).find(Boolean);
    if (!words) continue;
    scenes.push({ type: "statement", seconds: scene.seconds, text: words.slice(0, 110), keyword: "", ...(scene.beat ? { beat: scene.beat } : {}), ...(scene.audio ? { audio: scene.audio } : {}), ...(scene.transition ? { transition: scene.transition } : {}) });
  }
  const parsed = storyboardSchema.safeParse({ ...storyboard, scenes });
  return parsed.success ? parsed.data : null;
}

/** The clips still being made (neither ready nor failed): the final video waits for them. */
export function clipsStillComing(storyboard: Pick<Storyboard, "scenes">, clips: ReadonlyArray<{ id: number; status: string; ready: boolean }>): number[] {
  const ids = [...new Set(storyboard.scenes.map((s) => s.clip).filter((c): c is number => typeof c === "number"))];
  return ids.filter((id) => {
    const c = clips.find((x) => x.id === id);
    return Boolean(c) && !c!.ready && c!.status !== "failed";
  });
}
