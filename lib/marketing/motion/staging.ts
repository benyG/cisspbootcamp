import { z } from "zod";

import { SCENE_MAX_SECONDS, type Storyboard, storyboardSchema } from "./storyboard";
import { secondsFor } from "./voice";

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
    source: s.type === "shot" || s.shot ? "filmé" : "animé",
    action: s.beat?.action || (s.type === "free" || s.type === "cta" ? s.beat?.see ?? "" : ""),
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
    case "free":
    case "cta":
    case "outro":
      return s.text;
    case "shot":
      return s.caption;
    case "draft":
      return `${s.text} [${s.label}]`;
    case "figure":
      return `${s.value} ${s.label}`;
    default:
      return "title" in s ? s.title : "";
  }
}

const norm = (t: string) => t.toLocaleLowerCase("fr").replace(/[«»"“”'’.,;:!?…()\[\]-]/g, " ").replace(/\s+/g, " ").trim();
const significant = (t: string) => norm(t).split(" ").length >= 3 || norm(t).length >= 14;

/** Every text a plan shows on screen (titles, lines, items). */
function screenTexts(s: Storyboard["scenes"][number]): string[] {
  const own = s as Record<string, unknown>;
  const out: string[] = [];
  for (const key of ["text", "title", "caption", "heading", "label", "value"]) if (typeof own[key] === "string") out.push(own[key] as string);
  for (const key of ["items", "rows"]) if (Array.isArray(own[key])) out.push(...(own[key] as string[]));
  if (s.type === "draft") out.push(s.text);
  return out.filter((t) => t && significant(t));
}

/**
 * What breaks « une information n'apparaît qu'une fois » (Ben, 10/12): a text
 * shown in two plans, a voice that reads its own plan's text, a plan that
 * reveals nothing new. Shown to Ben in the Studio and the editor; pure, tested.
 */
export function stagingWarnings(storyboard: Storyboard): string[] {
  if (!storyboard.concept && !storyboard.scenes.some((s) => s.beat || s.audio)) return [];
  const warnings: string[] = [];
  const seen = new Map<string, number>();
  storyboard.scenes.forEach((s, i) => {
    if (s.type === "cta") return;
    for (const t of new Set(screenTexts(s).map(norm))) {
      const first = seen.get(t);
      if (first !== undefined && first !== i) warnings.push(`Plans ${first + 1} et ${i + 1} : le même texte revient (« ${t} »).`);
      else seen.set(t, i);
    }
    const line = s.audio?.line ? norm(s.audio.line) : "";
    if (line && significant(line) && screenTexts(s).some((t) => norm(t) === line || norm(t).includes(line))) warnings.push(`Plan ${i + 1} : la voix relit le texte à l'écran.`);
    const spoken = s.audio && !s.audio.silence ? s.audio.line.trim() : "";
    // Plans are lengthened for their lines up to 10 s (fitPlansToVoice); only a longer line is worth a word.
    if (spoken && secondsFor(spoken) > SCENE_MAX_SECONDS) warnings.push(`Plan ${i + 1} : la réplique demande environ ${secondsFor(spoken)} s, plus que les 10 s d'un plan : la voix continuera sur le plan suivant.`);
    // A plan drawn by Claude says what is seen, not what is revealed (film.ts).
    if (s.beat && !s.beat.reveal.trim() && !(s.type === "free" && s.full)) warnings.push(`Plan ${i + 1} : ce que le spectateur découvre n'est pas dit.`);
    const prev = i > 0 ? storyboard.scenes[i - 1]?.beat?.reveal : undefined;
    if (prev && s.beat?.reveal && norm(prev) === norm(s.beat.reveal)) warnings.push(`Plans ${i} et ${i + 1} : ils font découvrir la même chose.`);
  });
  return warnings;
}
