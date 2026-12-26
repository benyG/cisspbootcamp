import Anthropic from "@anthropic-ai/sdk";
import type { Prisma } from "@prisma/client";

import type { AiFeature } from "@/lib/ai-usage";
import { type AiAttribution, aiBudgetGate, recordAiUsage } from "@/lib/ai-usage-server";
import { prisma } from "@/lib/db";
import { reportIntegrationError } from "@/lib/integration-alerts-server";
import { MARKETING_MODEL } from "@/lib/marketing/ai";
import { numbersOutsideFacts } from "@/lib/production/mission";

import { type StoryboardInput, brandLanguage, brandLines, subjectLines } from "./ai";
import {
  FIGURE_FIX_SCHEMA, FIGURE_FIX_SYSTEM, FILM_SCHEMA, type FigureFix, FRESH_EYE_SCHEMA, FRESH_EYE_SYSTEM, type FreshEye, LOOK_SCHEMA, LOOK_SYSTEM, MATCH_SCHEMA, MATCH_SYSTEM, PHOTO_CHECK_SCHEMA, PHOTO_CHECK_SYSTEM, type RawFilm,
  applyFigureFix, faultsOf, figureFixRequest, withPaidClips, filmFromRaw, filmRules, reviewOf, strangeFigures, tellsFigure, viewerScript,
} from "./film";
import { MAX_TOTAL_SECONDS, type MotionFormat, type Storyboard, totalSeconds } from "./storyboard";

/**
 * Claude's calls of the method (film.ts): the story, the fresh eye who reads
 * it without knowing the product, the check of a photograph before its
 * filmed plan is paid, and the look at the real pictures before the video is
 * mounted. Every call is counted in the AI budget.
 */

/** Whether Claude can write here; without its key no new video is written, and it is said. */
export const claudeReady = () => Boolean(process.env.ANTHROPIC_API_KEY?.trim());

type Content = Anthropic.MessageParam["content"];
type Asked<T> = { ok: true; value: T } | { ok: false; error: string };

/** One structured answer of Claude. */
async function ask<T>(input: { /** What was paid for but cannot be used as it is (cut, unreadable): kept, never dropped. */ unread?: (text: string) => Promise<void>; system: string; content: Content; schema: object; maxTokens: number; effort: "low" | "medium"; timeoutMs: number; feature?: AiFeature; attribution?: AiAttribution; deadline?: number }, now = new Date()): Promise<Asked<T>> {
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
    const text = response.content.filter((b): b is Anthropic.TextBlock => b.type === "text").map((b) => b.text).join("");
    if (response.stop_reason === "refusal") return { ok: false, error: "Claude a refusé cette demande." };
    if (response.stop_reason === "max_tokens") {
      await input.unread?.(text);
      return { ok: false, error: "La réponse de Claude s'est arrêtée avant la fin." };
    }
    try {
      return { ok: true, value: JSON.parse(text) as T };
    } catch {
      await input.unread?.(text);
      return { ok: false, error: "La réponse de Claude est illisible." };
    }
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

/** What Claude wrote, kept as it answered (Journal), whatever becomes of the video: a writing that is paid is never lost. */
async function keepWriting(payload: Record<string, unknown>): Promise<void> {
  await prisma.actionLog.create({ data: { type: "film_writing", payload: payload as Prisma.InputJsonValue } }).catch((e: unknown) => console.error("[film] récit non gardé", e));
}

/** The figures of a story that nothing given to its writer holds. */
type Sources = {
  text: string;
  /** The only figures allowed on screen, when they are listed one by one (a brand's facts, sourced notes). */
  allowed?: StoryboardInput["allowed"];
};
function figuresOutside(storyboard: Storyboard, sources: Sources): string[] {
  const screen = storyboard.scenes.flatMap((s) => [("text" in s ? s.text : ""), s.type === "cta" ? s.button : ""]).filter(Boolean);
  return [...new Set([...strangeFigures(storyboard, sources.text), ...(sources.allowed ? numbersOutsideFacts(screen, sources.allowed) : [])])];
}

/**
 * The only rewriting that is paid for (Ben, 26/12): the sentences that tell
 * a figure the sources do not hold, and nothing else. What is still there
 * afterwards is marked on the story (`figures`), which is kept.
 */
async function fixFigures(storyboard: Storyboard, figures: string[], { attribution, deadline }: Pick<FilmContext, "attribution" | "deadline">, now: Date): Promise<Storyboard> {
  let board: Storyboard = { ...storyboard, figures: figures.length ? figures.map((f) => f.slice(0, 40)).slice(0, 20) : undefined };
  for (let attempt = 0; attempt < 2 && board.figures?.length; attempt++) {
    const r = await ask<FigureFix>({ system: FIGURE_FIX_SYSTEM, content: figureFixRequest(board, board.figures), schema: FIGURE_FIX_SCHEMA, maxTokens: 3000, effort: "low", timeoutMs: 45_000, attribution, deadline }, now);
    if (!r.ok) break;
    board = applyFigureFix(board, r.value, board.figures);
  }
  return board;
}

type Written = { ok: true; title: string; promise: string; storyboard: Storyboard } | { ok: false; error: string };

/** One writing of the story: one call, always kept; its departures are accepted and said, its unsourced figures taken out. */
async function writeOnce(c: FilmContext, subject: string, sources: Sources, now: Date): Promise<Written> {
  const about = { brand: c.brand?.kit.brand_id ?? c.kind, ...(c.brand ? { mission: c.brand.missionId } : {}) };
  const r = await ask<RawFilm>({ system: rulesFor(c), content: subject, schema: FILM_SCHEMA, maxTokens: 12_000, effort: "medium", timeoutMs: 130_000, attribution: c.attribution, deadline: c.deadline, unread: (text) => keepWriting({ ...about, unread: text.slice(0, 40_000) }) }, now);
  if (!r.ok) return r;
  const film = filmFromRaw(r.value, { url: c.url, seconds: c.seconds, footage: c.footage });
  const figures = film.ok ? figuresOutside(film.storyboard, sources) : [];
  await keepWriting({ ...about, title: r.value.title ?? "", film: r.value, ...(film.ok ? { notes: film.storyboard.notes ?? [], figures } : { error: film.error }) });
  if (!film.ok) return { ok: false, error: `Récit de Claude inutilisable (gardé dans le Journal) : ${film.error}` };
  const board = figures.length ? await fixFigures(film.storyboard, figures, c, now) : film.storyboard;
  return { ...film, storyboard: { ...board, ...(c.silent ? { noVoice: true } : { subtitles: true }) } };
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

const contextOf = (input: StoryboardInput): FilmContext => ({
  format: input.format ?? "vertical",
  seconds: Math.min(MAX_TOTAL_SECONDS, input.maxSeconds ?? input.research?.seconds ?? 30),
  footage: input.footage === true,
  silent: Boolean(input.silent),
  url: input.destination.url,
  kind: input.kind,
  ...(input.brand ? { brand: input.brand, attribution: { brand: input.brand.kit.brand_id, mission: input.brand.missionId } } : {}),
});

/** The story of a video, for any brand: written by Claude, read by a fresh eye, rewritten with its remarks. Nothing is ordered nor drawn. */
export async function writeFilm(input: StoryboardInput, now = new Date()): Promise<{ ok: true; title: string; storyboard: Storyboard } | { ok: false; error: string }> {
  const c = contextOf(input);
  const subject = subjectLines(input).join("\n");
  const sources: Sources = { text: subject, ...(input.allowed ? { allowed: input.allowed } : {}) };
  const started = Date.now();
  c.deadline = started + WRITE_MS;
  let best: Extract<Written, { ok: true }> | null = null;
  for (let round = 1; round <= FILM_ROUNDS; round++) {
    const again = best ? `${subject}\n\n${rewriteNote(best.storyboard, best.storyboard.review?.remarks ?? [])}` : subject;
    const w: Written = await writeOnce(c, again, sources, now);
    if (!w.ok) return best ? { ok: true, title: best.title, storyboard: best.storyboard } : w;
    const review = await freshEye(w.storyboard, w.promise, round, c, now);
    best = { ...w, storyboard: { ...w.storyboard, review } };
    if (review.clear || Date.now() - started > REWRITE_BEFORE_MS) break;
  }
  return { ok: true, title: best!.title, storyboard: best!.storyboard };
}

/** How each proposal of a same subject starts, so that they differ by their construction and not only by their words. */
const APPROACHES = [
  "Pour cette proposition, pars d'une situation vécue, jouée du début à la fin.",
  "Pour cette proposition, commence par le résultat, puis montre comment on y arrive.",
  "Pour cette proposition, pose un choix à celui qui regarde, puis montre la conséquence de chaque option.",
] as const;

/** The Studio's proposals (« Mise en scène »): 1 to 3 stories of the same subject, each written by Claude and read once. One that fails does not lose the others. */
export async function writeFilmProposals(input: StoryboardInput & { count: number }, now = new Date()): Promise<{ ok: true; treatments: Array<{ title: string; storyboard: Storyboard }> } | { ok: false; error: string }> {
  const count = Math.min(APPROACHES.length, Math.max(1, Math.round(input.count)));
  const subject = subjectLines(input).join("\n");
  const sources: Sources = { text: subject, ...(input.allowed ? { allowed: input.allowed } : {}) };
  const c: FilmContext = { ...contextOf(input), deadline: Date.now() + IMPROVE_MS };
  const written = await Promise.all(APPROACHES.slice(0, count).map(async (approach) => {
    const w = await writeOnce(c, count > 1 ? `${subject}\n\n${approach}` : subject, sources, now);
    return w.ok ? { ok: true as const, title: w.title, storyboard: { ...w.storyboard, review: await freshEye(w.storyboard, w.promise, 1, c, now) } } : w;
  }));
  const treatments = written.flatMap((w) => (w.ok ? [{ title: w.title, storyboard: w.storyboard }] : []));
  return treatments.length ? { ok: true, treatments } : { ok: false, error: written.find((w) => !w.ok)!.error };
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
  // A figure its sources do not hold goes first, sentence by sentence; the rest of the story does not move.
  if (!wish && storyboard.figures?.length) return { ok: true, storyboard: await fixFigures(storyboard, storyboard.figures, c, now) };
  // Only its reading failed: it is read again as it is.
  if (!wish && review && !review.understood) return { ok: true, storyboard: { ...storyboard, review: await freshEye(storyboard, promise, rounds, c, now) } };
  // What it already says may be said again, except a figure that no source holds.
  const source = viewerScript(storyboard).split("\n").map((l) => (tellsFigure(l, storyboard.figures ?? []) ? l.replace(/\d+/g, "") : l)).join("\n");
  const paid = storyboard.scenes.filter((s) => s.clip && s.shot);
  const subject = [
    "Tu reprends une vidéo déjà écrite. Seul ce qu'elle dit déjà peut être affirmé : n'ajoute aucun fait, aucun chiffre, aucune promesse.",
    promise ? `Ce qu'elle doit faire comprendre : ${promise}` : null,
    paid.length ? `Ces scènes sont déjà filmées et payées. Reprends-les si elles servent le récit, en recopiant shot mot pour mot ; n'en demande pas d'autres sans nécessité :\n${paid.map((s) => `- ${s.shot}`).join("\n")}` : null,
    wish ? `Ce que la direction demande de changer : ${wish}` : null,
    rewriteNote(storyboard, review?.remarks ?? []),
  ].filter((l): l is string => l !== null).join("\n\n");
  const w = await writeOnce({ ...c, seconds: Math.max(c.seconds, Math.min(MAX_TOTAL_SECONDS, Math.ceil(totalSeconds(storyboard)))) }, subject, { text: `${source} ${wish}` }, now);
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
