import { FIGURE_FIX_SYSTEM, FRESH_EYE_SYSTEM, type FigureFix, type FreshEye, MATCH_SYSTEM, type RawFilm } from "@/lib/marketing/motion/film";

/** Claude's answers of the film method (film-server.ts), by what it is asked: no call leaves the machine. */
export const CLEAR_EYE: FreshEye = { about: "Une formation", for_whom: "Les équipes", next_step: "Essayer", unknown_words: [], clear: true, remarks: [] };

type Asked = { system: string; messages: Array<{ content: unknown }> };
export const askedOf = (call: unknown[]): { system: string; prompt: string } => {
  const c = call[0] as Asked;
  return { system: c.system, prompt: String(c.messages[0]!.content) };
};
export const isStory = (call: unknown[]) => askedOf(call).system.startsWith("Tu écris et tu réalises une courte vidéo");

export const reply = (value: unknown, stop_reason = "end_turn") => ({ stop_reason, content: [{ type: "text", text: typeof value === "string" ? value : JSON.stringify(value) }], usage: { input_tokens: 1, output_tokens: 1 } });

/** `story`: what each writing answers, in order (the last one repeats). `fix`: the sentences written again. */
export function claudeFilm(input: { story: RawFilm | RawFilm[]; fix?: FigureFix | ((prompt: string) => FigureFix); eye?: FreshEye }) {
  const stories = Array.isArray(input.story) ? [...input.story] : [input.story];
  return async (params: unknown) => {
    const { system, prompt } = askedOf([params]);
    if (system === FRESH_EYE_SYSTEM) return reply(input.eye ?? CLEAR_EYE);
    if (system === MATCH_SYSTEM) return reply({ same: true, gap: "" });
    if (system === FIGURE_FIX_SYSTEM) return reply(typeof input.fix === "function" ? input.fix(prompt) : input.fix ?? { plans: [] });
    return reply(stories.length > 1 ? stories.shift() : stories[0]);
  };
}

/** A short story in three plans; `lines` and `screens` replace its words. */
export const story = (over: { title?: string; screens?: string[]; lines?: string[]; end?: RawFilm["end"]; tone?: string; openings?: RawFilm["openings"] } = {}): RawFilm => ({
  title: over.title ?? "La question du comité",
  promise: "Ce qu'il reste à décider, pour un comité, dans l'article.",
  idea: "Un comité pose la question qui manque.",
  tone: over.tone ?? "sobre",
  music: "calme",
  ...(over.openings ? { openings: over.openings } : {}),
  plans: [0, 1, 2].map((i) => ({ line: over.lines?.[i] ?? ["Le comité écoute les mesures.", "Puis il demande ce qui reste.", "C'est là que tout se décide."][i]!, screen: over.screens?.[i] ?? ["Et maintenant ?", "Ce qui reste", "La décision"][i]!, keyword: "", draw: "Une table de réunion.", shot: "" })),
  end: over.end ?? { line: "L'article vous l'explique.", screen: "Et votre comité, que décide-t-il ?", button: "Lire l'article", draw: "Le bouton arrive." },
});
