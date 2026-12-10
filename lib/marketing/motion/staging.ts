import { z } from "zod";

import { type Storyboard, storyboardSchema } from "./storyboard";

/**
 * Staging in the Studio (Ben, 10/12): what travels from a post to its
 * animation. A TikTok post carries its cut (plans with image, voice-over
 * and on-screen text), and the treatments the Studio proposed for it (full
 * staged storyboards). Both live in the post's `video` JSON, next to the
 * opening shot's prompt. Pure, tested: « Monter ce découpage » copies a
 * treatment as is, never through a new generation.
 */

const plan = z.object({ seconds: z.number().catch(0), image: z.string().catch(""), voiceover: z.string().catch(""), onScreen: z.string().catch("") });
export const treatmentSchema = z.object({ title: z.string().trim().min(1).max(120), storyboard: storyboardSchema });
export type StoredTreatment = z.infer<typeof treatmentSchema>;

const postVideo = z.object({
  scenes: z.array(plan).catch([]),
  minimaxPrompt: z.string().catch(""),
  treatments: z.array(z.unknown()).catch([]),
});

function read(video: string | null | undefined): { scenes: Array<z.infer<typeof plan>>; minimaxPrompt: string; treatments: unknown[]; rest: Record<string, unknown> } {
  let raw: unknown = null;
  try {
    raw = JSON.parse(video ?? "null");
  } catch {
    raw = null;
  }
  const rest = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const parsed = postVideo.safeParse(rest);
  return parsed.success ? { ...parsed.data, rest } : { scenes: [], minimaxPrompt: "", treatments: [], rest };
}

/** The post's TikTok cut as text for the model, plan by plan; null when the post has none. */
export function studioCut(video: string | null | undefined): string | null {
  const { scenes } = read(video);
  const lines = scenes
    .filter((s) => s.image.trim() || s.voiceover.trim() || s.onScreen.trim())
    .map((s, i) => `Plan ${i + 1}${s.seconds > 0 ? ` (${s.seconds} s)` : ""} — image : ${s.image.trim() || "—"} ; voix : ${s.voiceover.trim() || "—"} ; texte à l'écran : ${s.onScreen.trim() || "—"}`);
  return lines.length ? lines.join("\n") : null;
}

/** The treatments stored on a post; any that no longer validates is left out. */
export function treatmentsOf(video: string | null | undefined): StoredTreatment[] {
  return read(video).treatments.flatMap((t) => {
    const parsed = treatmentSchema.safeParse(t);
    return parsed.success ? [parsed.data] : [];
  });
}

/** The post's video JSON with these treatments in place of the previous ones; everything else kept. */
export function withTreatments(video: string | null | undefined, treatments: StoredTreatment[]): string {
  const { rest } = read(video);
  return JSON.stringify({ scenes: [], minimaxPrompt: "", ...rest, treatments });
}

/** A treatment as Ben reads it in the Studio: one line per plan. */
export function treatmentPlans(storyboard: Storyboard): Array<{ n: number; seconds: number; source: "filmé" | "animé"; action: string; reveal: string; hears: string; reads: string; cut: string | null }> {
  return storyboard.scenes.map((s, i) => ({
    n: i + 1,
    seconds: s.seconds,
    source: s.type === "shot" ? "filmé" : "animé",
    action: s.beat?.action ?? "",
    reveal: s.beat?.reveal ?? "",
    hears: s.audio ? (s.audio.silence ? "Silence" : s.audio.line || "—") : "Voix sur le texte",
    reads: onScreen(s),
    cut: s.beat?.cut ?? null,
  }));
}

function onScreen(s: Storyboard["scenes"][number]): string {
  switch (s.type) {
    case "hook":
    case "statement":
    case "cta":
      return s.text;
    case "shot":
      return s.caption;
    case "figure":
      return `${s.value} ${s.label}`;
    default:
      return "title" in s ? s.title : "";
  }
}
