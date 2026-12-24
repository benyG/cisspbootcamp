import Anthropic from "@anthropic-ai/sdk";

import type { AiFeature } from "@/lib/ai-usage";
import { type AiAttribution, aiBudgetGate, recordAiUsage } from "@/lib/ai-usage-server";
import { reportIntegrationError } from "@/lib/integration-alerts-server";
import { MARKETING_MODEL } from "@/lib/marketing/ai";

import { type StoryboardInput, brandLanguage, brandLines, subjectLines } from "./ai";
import {
  FILM_SCHEMA, FRESH_EYE_SCHEMA, FRESH_EYE_SYSTEM, type FreshEye, LOOK_SCHEMA, LOOK_SYSTEM, MATCH_SCHEMA, MATCH_SYSTEM, PHOTO_CHECK_SCHEMA, PHOTO_CHECK_SYSTEM, type RawFilm,
  faultsOf, withPaidClips, filmFromRaw, filmRules, reviewOf, viewerScript,
} from "./film";
import { MAX_TOTAL_SECONDS, type MotionFormat, type Storyboard, totalSeconds } from "./storyboard";

/**
 * Claude's calls of the method (film.ts): the story, the fresh eye who reads
 * it without knowing the product, the check of a photograph before its
 * filmed plan is paid, and the look at the real pictures before the video is
 * mounted. Every call is counted in the AI budget.
 */

/** Whether Claude can write here; without its key the previous writer does, and it is said. */
export const claudeReady = () => Boolean(process.env.ANTHROPIC_API_KEY?.trim());

type Content = Anthropic.MessageParam["content"];
type Asked<T> = { ok: true; value: T } | { ok: false; error: string };

/** One structured answer of Claude. */
async function ask<T>(input: { system: string; content: Content; schema: object; maxTokens: number; effort: "low" | "medium"; timeoutMs: number; feature?: AiFeature; attribution?: AiAttribution; deadline?: number }, now = new Date()): Promise<Asked<T>> {
  const feature = input.feature ?? "film";
  const timeout = Math.min(input.timeoutMs, input.deadline ? input.deadline - Date.now() : Infinity);
  if (timeout < 15_000) return { ok: false, error: "Le temps de cette étape est écoulé." };
  const gate = await aiBudgetGate(feature, now);
  if (!gate.ok) return gate;
  try {
    const response = await new Anthropic().messages.create(
      {
        model: MARKETING_MODEL,
        max_tokens: input.maxTokens,
        system: input.system,
        output_config: { effort: input.effort, format: { type: "json_schema", schema: input.schema as Record<string, unknown> } },
        messages: [{ role: "user", content: input.content }],
      },
      { timeout, maxRetries: timeout < 60_000 ? 1 : 0 },
    );
    await recordAiUsage(feature, response, now, input.attribution);
    if (response.stop_reason === "refusal" || response.stop_reason === "max_tokens") return { ok: false, error: "Réponse de Claude inexploitable." };
    const text = response.content.filter((b): b is Anthropic.TextBlock => b.type === "text").map((b) => b.text).join("");
    return { ok: true, value: JSON.parse(text) as T };
  } catch (e) {
    await reportIntegrationError("anthropic", e);
    return { ok: false, error: "Claude n'a pas répondu." };
  }
}

/** This platform's own brands: what their videos never say. */
const OWN_RULES = {
  cert: "La marque est CISSP Bootcamp, une formation en français qui prépare à la certification CISSP. « CISSP » s'explique en quelques mots la première fois (la certification de référence des responsables de la sécurité informatique). Des cas plausibles et génériques, jamais un incident réel présenté comme vrai.",
  ia: "La marque est Bâtisseur IA. Parle au nom de l'équipe et d'ExamBoot ; ne nomme jamais Ben ni un formateur ; aucun gain chiffré promis ; jamais de partenariat avec Anthropic. Pas de robots ni de jargon. Les exemples sont des essais génériques, jamais des clients réels.",
} as const;

export type FilmContext = {
  format: MotionFormat;
  seconds: number;
  footage: boolean;
  silent: boolean;
  url: string;
  kind: "cert" | "ia";
  brand?: StoryboardInput["brand"];
  attribution?: AiAttribution;
  /** When this pass must be over: a server call lasts 5 minutes at most. */
  deadline?: number;
};

const rulesFor = (c: FilmContext) =>
  filmRules({ format: c.format, seconds: c.seconds, footage: c.footage, silent: c.silent, language: c.brand ? brandLanguage(c.brand) : "français, vouvoiement" }, c.brand ? brandLines(c.brand) : [OWN_RULES[c.kind]]);

const digits = (text: string): string[] => text.match(/\d+/g) ?? [];

/** The figures of a story that its sources do not hold. */
function strangeFigures(storyboard: Storyboard, source: string): string[] {
  const known = new Set(digits(source));
  const told = storyboard.scenes.map((s) => [("text" in s ? s.text : ""), s.audio?.line ?? "", s.type === "cta" ? s.button : ""].join(" ")).join(" ");
  return [...new Set(digits(told).filter((d) => !known.has(d)))];
}

type Written = { ok: true; title: string; promise: string; storyboard: Storyboard } | { ok: false; error: string };

/** One writing of the story, put right once when its shape does not hold. */
async function writeOnce(c: FilmContext, subject: string, source: string, now: Date): Promise<Written> {
  let correction = "";
  let last = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    const r = await ask<RawFilm>({ system: rulesFor(c), content: subject + correction, schema: FILM_SCHEMA, maxTokens: 12_000, effort: "medium", timeoutMs: 130_000, attribution: c.attribution, deadline: c.deadline }, now);
    if (!r.ok) return r;
    const film = filmFromRaw(r.value, { url: c.url, seconds: c.seconds, footage: c.footage });
    const strange = film.ok ? strangeFigures(film.storyboard, source) : [];
    if (film.ok && !strange.length) return { ...film, storyboard: { ...film.storyboard, ...(c.silent ? { noVoice: true } : { subtitles: true }) } };
    const problems = film.ok ? [`Chiffres absents des faits et des notes : ${strange.slice(0, 6).join(", ")}. Dis-le sans chiffre.`] : film.problems;
    last = problems.join(" ");
    correction = `\n\nTA VERSION PRÉCÉDENTE :\n${JSON.stringify(r.value)}\n\nÀ corriger, sans toucher au reste : ${last}`;
  }
  return { ok: false, error: `Le récit de Claude ne tenait pas dans une vidéo : ${last}` };
}

/** The story read by someone who knows nothing of it. A reading that fails leaves the story unread: nothing is ordered. */
async function freshEye(storyboard: Storyboard, promise: string, rounds: number, { attribution, deadline }: Pick<FilmContext, "attribution" | "deadline">, now: Date): Promise<NonNullable<Storyboard["review"]>> {
  const kept = promise ? { promise: promise.slice(0, 300) } : {};
  const eye = await ask<FreshEye>({ system: FRESH_EYE_SYSTEM, content: viewerScript(storyboard), schema: FRESH_EYE_SCHEMA, maxTokens: 3000, effort: "low", timeoutMs: 45_000, attribution, deadline }, now);
  if (!eye.ok) return { clear: false, rounds, understood: "", remarks: [`Relecture à refaire : ${eye.error}`], ...kept };
  let gap: string | null = null;
  if (eye.value.clear && promise) {
    const understood = [eye.value.about, eye.value.for_whom, eye.value.next_step].join(" · ");
    const m = await ask<{ same: boolean; gap: string }>({ system: MATCH_SYSTEM, content: `CE QUE LA VIDÉO VOULAIT FAIRE COMPRENDRE : ${promise}\n\nCE QUE LE SPECTATEUR A COMPRIS : ${understood}`, schema: MATCH_SCHEMA, maxTokens: 1000, effort: "low", timeoutMs: 30_000, attribution, deadline }, now);
    if (m.ok && !m.value.same) gap = m.value.gap || "l'essentiel n'est pas passé.";
  }
  return { ...reviewOf(eye.value, rounds, gap), ...kept };
}

const rewriteNote = (storyboard: Storyboard, remarks: string[]) =>
  [
    "LA VERSION PRÉCÉDENTE, TELLE QU'UN SPECTATEUR LA REÇOIT :",
    viewerScript(storyboard),
    "",
    ...(remarks.length
      ? [
          "Un spectateur qui découvre tout n'a pas suivi. Ses remarques :",
          ...remarks.map((r) => `- ${r}`),
          "",
          "Réécris toute la vidéo pour que ces questions ne se posent plus. Change la situation, l'exemple ou l'ordre si c'est plus clair ; n'empile pas d'explications.",
        ]
      : ["Réécris la vidéo en gardant ce qui marche."]),
  ].join("\n");

/** Rewritings of one story at most, all passes together. */
export const FILM_ROUNDS = 4;
/** A new writing starts only while there is time left for it in the same call; the production goes on with the others. */
const REWRITE_BEFORE_MS = 70_000;
/** The first writing shares its call with the research; a later pass has one of its own. */
const WRITE_MS = 170_000;
const IMPROVE_MS = 260_000;

/** The story of a video, for any brand: written by Claude, read by a fresh eye, rewritten with its remarks. Nothing is ordered nor drawn. */
export async function writeFilm(input: StoryboardInput, now = new Date()): Promise<{ ok: true; title: string; storyboard: Storyboard } | { ok: false; error: string }> {
  const c: FilmContext = {
    format: input.format ?? "vertical",
    seconds: Math.min(MAX_TOTAL_SECONDS, input.maxSeconds ?? input.research?.seconds ?? 30),
    footage: input.footage === true,
    silent: Boolean(input.silent),
    url: input.destination.url,
    kind: input.kind,
    ...(input.brand ? { brand: input.brand, attribution: { brand: input.brand.kit.brand_id, mission: input.brand.missionId } } : {}),
  };
  const subject = subjectLines(input).join("\n");
  const started = Date.now();
  c.deadline = started + WRITE_MS;
  let best: Extract<Written, { ok: true }> | null = null;
  for (let round = 1; round <= FILM_ROUNDS; round++) {
    const again = best ? `${subject}\n\n${rewriteNote(best.storyboard, best.storyboard.review?.remarks ?? [])}` : subject;
    const w: Written = await writeOnce(c, again, subject, now);
    if (!w.ok) return best ? { ok: true, title: best.title, storyboard: best.storyboard } : w;
    const review = await freshEye(w.storyboard, w.promise, round, c, now);
    best = { ...w, storyboard: { ...w.storyboard, review } };
    if (review.clear || Date.now() - started > REWRITE_BEFORE_MS) break;
  }
  return { ok: true, title: best!.title, storyboard: best!.storyboard };
}

/**
 * One more pass on a story that is not clear yet: rewritten from what it
 * already says (no new fact), then read again. `wish`: what the direction
 * asks to change.
 */
export async function improveFilm(storyboard: Storyboard, context: FilmContext, wish = "", now = new Date()): Promise<{ ok: true; storyboard: Storyboard } | { ok: false; error: string }> {
  const c = { ...context, deadline: Date.now() + IMPROVE_MS };
  const review = storyboard.review;
  const rounds = (review?.rounds ?? 0) + 1;
  const promise = review?.promise ?? "";
  // Only its reading failed: it is read again as it is.
  if (!wish && review && !review.understood) return { ok: true, storyboard: { ...storyboard, review: await freshEye(storyboard, promise, rounds, c, now) } };
  const source = viewerScript(storyboard);
  const paid = storyboard.scenes.filter((s) => s.clip && s.shot);
  const subject = [
    "Tu reprends une vidéo déjà écrite. Seul ce qu'elle dit déjà peut être affirmé : n'ajoute aucun fait, aucun chiffre, aucune promesse.",
    promise ? `Ce qu'elle doit faire comprendre : ${promise}` : null,
    paid.length ? `Ces scènes sont déjà filmées et payées. Reprends-les si elles servent le récit, en recopiant shot mot pour mot ; n'en demande pas d'autres sans nécessité :\n${paid.map((s) => `- ${s.shot}`).join("\n")}` : null,
    wish ? `Ce que la direction demande de changer : ${wish}` : null,
    rewriteNote(storyboard, review?.remarks ?? []),
  ].filter((l): l is string => l !== null).join("\n\n");
  const w = await writeOnce({ ...c, seconds: Math.max(c.seconds, Math.min(MAX_TOTAL_SECONDS, Math.ceil(totalSeconds(storyboard)))) }, subject, `${source} ${wish}`, now);
  if (!w.ok) return w;
  const { music, seed, sfx, subtitles, noVoice } = storyboard;
  const kept = { ...(music ? { music } : {}), ...(seed !== undefined ? { seed } : {}), ...(sfx ? { sfx } : {}), ...(subtitles ? { subtitles } : {}), ...(noVoice ? { noVoice } : {}) };
  return { ok: true, storyboard: { ...w.storyboard, ...kept, scenes: withPaidClips(w.storyboard.scenes, paid), review: await freshEye(w.storyboard, w.promise || promise, rounds, c, now) } };
}

const image = (bytes: Uint8Array, type: string): Anthropic.ImageBlockParam => ({ type: "image", source: { type: "base64", media_type: type as "image/jpeg" | "image/png" | "image/webp", data: Buffer.from(bytes).toString("base64") } });

/** Whether a photograph shows the scene asked for, before its filmed plan is paid. */
export function checkScenePhoto(input: { photo: { bytes: Uint8Array; type: string }; scene: string; attribution?: AiAttribution }, now = new Date()): Promise<Asked<{ fits: boolean; why: string; better: string }>> {
  return ask({ system: PHOTO_CHECK_SYSTEM, content: [image(input.photo.bytes, input.photo.type), { type: "text", text: `Scène demandée : ${input.scene}` }], schema: PHOTO_CHECK_SCHEMA, maxTokens: 1500, effort: "low", timeoutMs: 45_000, attribution: input.attribution }, now);
}

/** What is wrong in the real pictures of the plans (JPEG or PNG data URLs, one per plan in order). */
export async function lookAtStills(input: { storyboard: Storyboard; stills: string[]; attribution?: AiAttribution }, now = new Date()): Promise<Asked<Array<{ index: number; what: string }>>> {
  const content: Array<Anthropic.TextBlockParam | Anthropic.ImageBlockParam> = [];
  for (const [i, still] of input.stills.entries()) {
    const s = input.storyboard.scenes[i]!;
    const [, type, data] = /^data:(image\/(?:jpeg|png));base64,(.+)$/.exec(still) ?? [];
    if (!type || !data) continue;
    content.push({ type: "text", text: `Plan ${i + 1}. Phrase : « ${s.audio?.line ?? ""} ». Mots à l'écran : « ${"text" in s ? s.text : ""} ». Dessin demandé : ${s.beat?.see ?? ""}` });
    content.push({ type: "image", source: { type: "base64", media_type: type as "image/jpeg" | "image/png", data } });
  }
  const r = await ask<unknown>({ system: LOOK_SYSTEM, content, schema: LOOK_SCHEMA, maxTokens: 3000, effort: "low", timeoutMs: 60_000, attribution: input.attribution }, now);
  return r.ok ? { ok: true, value: faultsOf(r.value, input.storyboard.scenes.length) } : r;
}
