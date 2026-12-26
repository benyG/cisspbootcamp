import Anthropic from "@anthropic-ai/sdk";
import type { Prisma } from "@prisma/client";

import type { AiFeature } from "@/lib/ai-usage";
import { type AiAttribution, aiBudgetGate, recordAiUsage } from "@/lib/ai-usage-server";
import { prisma } from "@/lib/db";
import { reportIntegrationError } from "@/lib/integration-alerts-server";
import { MARKETING_MODEL } from "@/lib/marketing/ai";
import { numbersOutsideFacts } from "@/lib/production/mission";

import { type ChapterInput, type StoryboardInput, chapterRule, brandLanguage, brandLines, subjectLines } from "./ai";
import {
  FIGURE_FIX_SCHEMA, FIGURE_FIX_SYSTEM, type FigureFix, type Opening, FRESH_EYE_SCHEMA, FRESH_EYE_SYSTEM, type FreshEye, LOOK_SCHEMA, LOOK_SYSTEM, MATCH_SCHEMA, MATCH_SYSTEM, PHOTO_CHECK_SCHEMA, PHOTO_CHECK_SYSTEM, type RawFilm,
  applyFigureFix, faultsOf, figureFixRequest, figuresNotIn, filmSchema, withOpening, isFilm, withPaidClips, filmFromRaw, filmRules, reviewOf, strangeFigures, tellsFigure, viewerScript,
} from "./film";
import { inBrandWords } from "@/lib/studio/brand-rules";
import { type ChapterPlan, PLAN_JSON_SCHEMA, PLAN_SYSTEM, writtenPlan } from "./long";
import { type OpeningKey, freshOpenings, sharedOpenings } from "./openings";
import { CHAPTER_MAX_SECONDS, MAX_TOTAL_SECONDS, type MotionFormat, type Storyboard, totalSeconds } from "./storyboard";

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
  /** A chapter of a long video: its place in the plan. */
  chapter?: ChapterInput;
  /** The opening techniques this story may use (openings.ts); all of them when absent. */
  openings?: OpeningKey[];
  /** When this pass must be over: a server call lasts 5 minutes at most. */
  deadline?: number;
};

const rulesFor = (c: FilmContext) =>
  filmRules({ format: c.format, seconds: c.seconds, footage: c.footage, silent: c.silent, ...(c.openings ? { openings: c.openings } : {}), ...(c.chapter ? { chapter: c.chapter } : {}), language: c.brand ? brandLanguage(c.brand) : "français, vouvoiement" }, c.brand ? brandLines(c.brand) : [OWN_RULES[c.kind]]);

/**
 * How the brand's latest videos open, the newest first: a new one opens
 * differently. A story from before the techniques opened on a familiar
 * situation, the only recipe there was. Unreadable: no technique is held back.
 */
async function recentOpenings(c: Pick<FilmContext, "kind" | "brand">): Promise<OpeningKey[]> {
  const brandId = c.brand?.kit.brand_id;
  try {
    const rows = await prisma.marketingAnimation.findMany({
      where: {
        AND: [
          brandId ? { kind: "ext", OR: [{ brandVersion: { brand: { brandId } } }, { mission: { targetBrand: brandId } }] } : { kind: c.kind },
          // A long video opens once: with its first chapter.
          { OR: [{ chapterIndex: null }, { chapterIndex: 0 }] },
        ],
      },
      orderBy: { id: "desc" },
      take: 6,
      select: { storyboard: true },
    });
    return rows.flatMap((r) => {
      const board = JSON.parse(r.storyboard) as Storyboard;
      return board.opening ? [board.opening.technique] : isFilm(board) ? ["situation" as const] : [];
    });
  } catch {
    return [];
  }
}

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
function figuresOutside(storyboard: Pick<Storyboard, "scenes">, sources: Sources): string[] {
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

type Written = { ok: true; title: string; promise: string; storyboard: Storyboard; openings: Opening[] } | { ok: false; error: string };

/** One writing of the story: one call, always kept; its departures are accepted and said, its unsourced figures taken out. */
async function writeOnce(c: FilmContext, subject: string, sources: Sources, now: Date): Promise<Written> {
  const about = { brand: c.brand?.kit.brand_id ?? c.kind, ...(c.brand ? { mission: c.brand.missionId } : {}) };
  const r = await ask<RawFilm>({ system: rulesFor(c), content: subject, schema: filmSchema(c.openings, c.chapter), maxTokens: c.chapter ? 20_000 : 12_000, effort: "medium", timeoutMs: c.chapter ? 200_000 : 130_000, attribution: c.attribution, deadline: c.deadline, unread: (text) => keepWriting({ ...about, unread: text.slice(0, 40_000) }) }, now);
  if (!r.ok) return r;
  // Another brand's own words are put right by code before anything is measured or drawn from them.
  const raw = c.brand ? inBrandWords(c.brand.kit.brand_id, c.brand.language ?? c.brand.kit.voice.languages[0] ?? "fr", r.value) : r.value;
  const film = filmFromRaw(raw, { url: c.url, seconds: c.seconds, footage: c.footage, ...(c.chapter ? { chapter: c.chapter } : {}) });
  // An opening whose figure no source holds is left aside for one that is clean: nothing to pay.
  const clean = film.ok ? film.openings.filter((o) => !figuresOutside({ scenes: [o.scene] }, sources).length) : [];
  const story = film.ok ? (clean.length ? withOpening(film.storyboard, clean, 0) : film.storyboard) : null;
  const figures = story ? figuresOutside(story, sources) : [];
  await keepWriting({ ...about, title: r.value.title ?? "", ...(c.chapter ? { chapter: c.chapter.index + 1 } : {}), film: r.value, ...(film.ok ? { notes: film.storyboard.notes ?? [], figures } : { error: film.error }) });
  if (!film.ok || !story) return { ok: false, error: `Récit de Claude inutilisable (gardé dans le Journal) : ${film.ok ? "" : film.error}` };
  const board = figures.length ? await fixFigures(story, figures, c, now) : story;
  return { ...film, openings: clean, storyboard: { ...board, ...(c.silent ? { noVoice: true } : { subtitles: true }) } };
}

/**
 * The story read by someone who knows nothing of it: which opening makes him
 * stay, and what he understands. A reading that fails leaves the story
 * unread: nothing is ordered. An opening that does not hold him is said on
 * the video's page and to the next rewriting; it never pays for one.
 */
async function freshEye(storyboard: Storyboard, promise: string, rounds: number, { attribution, deadline }: Pick<FilmContext, "attribution" | "deadline">, now: Date, openings: readonly Opening[] = []): Promise<Storyboard> {
  const kept = promise ? { promise: promise.slice(0, 300) } : {};
  const eye = await ask<FreshEye>({ system: FRESH_EYE_SYSTEM, content: viewerScript(storyboard, openings), schema: FRESH_EYE_SCHEMA, maxTokens: 3000, effort: "low", timeoutMs: 45_000, attribution, deadline }, now);
  if (!eye.ok) return { ...storyboard, review: { clear: false, rounds, understood: "", remarks: [`Relecture à refaire : ${eye.error}`], ...kept } };
  const { opening = 1, stays, opening_why: why = "" } = eye.value;
  const opened = stays === undefined ? storyboard : withOpening(storyboard, openings, openings[opening - 1] ? opening - 1 : 0, { stays, why });
  let gap: string | null = null;
  if (eye.value.clear && promise) {
    const understood = [eye.value.about, eye.value.for_whom, eye.value.next_step].join(" · ");
    const m = await ask<{ same: boolean; gap: string }>({ system: MATCH_SYSTEM, content: `CE QUE LA VIDÉO VOULAIT FAIRE COMPRENDRE : ${promise}\n\nCE QUE LE SPECTATEUR A COMPRIS : ${understood}`, schema: MATCH_SCHEMA, maxTokens: 1000, effort: "low", timeoutMs: 30_000, attribution, deadline }, now);
    if (m.ok && !m.value.same) gap = m.value.gap || "l'essentiel n'est pas passé.";
  }
  return { ...opened, review: { ...reviewOf(eye.value, rounds, gap), ...kept } };
}

const rewriteNote = (storyboard: Storyboard, remarks: string[]) =>
  [
    "LA VERSION PRÉCÉDENTE, TELLE QU'UN SPECTATEUR LA REÇOIT :",
    viewerScript(storyboard),
    "",
    ...(storyboard.opening?.stays === false ? [`Son ouverture ne retient pas : ${storyboard.opening.why || "on ne voit pas ce qui se joue."} Trouves-en de plus fortes.`, ""] : []),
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
  ...(input.attribution ? { attribution: input.attribution } : {}),
});

/** The story of a video, for any brand: written by Claude, read by a fresh eye, rewritten with its remarks. Nothing is ordered nor drawn. */
export async function writeFilm(input: StoryboardInput, now = new Date()): Promise<{ ok: true; title: string; storyboard: Storyboard } | { ok: false; error: string }> {
  const c = contextOf(input);
  const subject = subjectLines(input).join("\n");
  const sources: Sources = { text: subject, ...(input.allowed ? { allowed: input.allowed } : {}) };
  c.openings = freshOpenings(await recentOpenings(c));
  const started = Date.now();
  c.deadline = started + WRITE_MS;
  let best: Extract<Written, { ok: true }> | null = null;
  for (let round = 1; round <= FILM_ROUNDS; round++) {
    const again = best ? `${subject}\n\n${rewriteNote(best.storyboard, best.storyboard.review?.remarks ?? [])}` : subject;
    const w: Written = await writeOnce(c, again, sources, now);
    if (!w.ok) return best ? { ok: true, title: best.title, storyboard: best.storyboard } : w;
    best = { ...w, storyboard: await freshEye(w.storyboard, w.promise, round, c, now, w.openings) };
    if (best.storyboard.review?.clear || Date.now() - started > REWRITE_BEFORE_MS) break;
  }
  return { ok: true, title: best!.title, storyboard: best!.storyboard };
}

/**
 * The chapter plan of a long video, by Claude: arranged rather than refused,
 * asked once more only when it holds no plan at all, or when it tells a
 * figure its sources do not hold (its titles are shown on YouTube). Kept in
 * the Journal whatever becomes of it.
 */
export async function writeLongPlan(input: { prompt: string; source: string; seconds: number; attribution?: AiAttribution }, now = new Date()): Promise<{ ok: true; title: string; chapters: ChapterPlan[]; figures: string[] } | { ok: false; error: string }> {
  const about = { brand: input.attribution?.brand ?? "", plan: true };
  let best: { title: string; chapters: ChapterPlan[]; figures: string[] } | null = null;
  let error = "Plan des chapitres inexploitable (gardé dans le Journal).";
  let content = input.prompt;
  for (let attempt = 0; attempt < 2; attempt++) {
    const r = await ask<unknown>({ system: PLAN_SYSTEM, content, schema: PLAN_JSON_SCHEMA, maxTokens: 6000, effort: "medium", timeoutMs: 75_000, attribution: input.attribution, unread: (text) => keepWriting({ ...about, unread: text.slice(0, 40_000) }) }, now);
    if (!r.ok) {
      error = r.error;
      break;
    }
    await keepWriting({ ...about, film: r.value });
    const plan = writtenPlan(r.value, input.seconds);
    if (!plan) continue;
    const figures = figuresNotIn([plan.title, ...plan.chapters.flatMap((c) => [c.title, c.summary])], input.source);
    if (!best || figures.length < best.figures.length) best = { ...plan, figures };
    if (!best.figures.length) break;
    content = `${input.prompt}\n\nTON PLAN PRÉCÉDENT :\n${JSON.stringify(plan)}\n\nIl donne des chiffres absents des notes : ${figures.join(" ; ")}. Rends le même plan, en disant ces idées sans ces chiffres et sans en ajouter d'autres.`;
  }
  return best ? { ok: true, ...best } : { ok: false, error };
}

/** A chapter is written in a call of its own, beside the others. */
const CHAPTER_MS = 265_000;

/**
 * One chapter of a long video: one writing, kept whatever its departures,
 * its unsourced figures taken out. The plan is no source: a figure it gives
 * must be in the notes or the facts. It is not read as a whole video would
 * be (it is only a part of one); only the first one is, for its opening.
 */
export async function writeChapter(input: StoryboardInput & { chapter: ChapterInput }, now = new Date()): Promise<{ ok: true; title: string; storyboard: Storyboard } | { ok: false; error: string }> {
  const { chapter, ...rest } = input;
  const c: FilmContext = { ...contextOf(input), chapter, seconds: Math.min(CHAPTER_MAX_SECONDS, chapter.seconds), deadline: Date.now() + CHAPTER_MS };
  if (chapter.index === 0) c.openings = freshOpenings(await recentOpenings(c));
  const sources: Sources = { text: subjectLines(rest).join("\n").replace(/^Durée visée.*$/m, ""), ...(input.allowed ? { allowed: input.allowed } : {}) };
  const w = await writeOnce(c, subjectLines(input).join("\n"), sources, now);
  if (!w.ok) return w;
  return { ok: true, title: w.title, storyboard: chapter.index === 0 ? { ...(await freshEye(w.storyboard, "", 1, c, now, w.openings)), review: undefined } : w.storyboard };
}

/** How each proposal of a same subject is built after its opening, so that they differ by their construction and not only by their words. */
const APPROACHES = [
  "Pour cette proposition, le récit est une situation vécue, jouée du début à la fin.",
  "Pour cette proposition, le récit démontre : il montre pas à pas comment on arrive au résultat.",
  "Pour cette proposition, le récit compare : il montre la conséquence de chaque option, puis ce qui les départage.",
] as const;

/** The Studio's proposals (« Mise en scène »): 1 to 3 stories of the same subject, each written by Claude and read once. One that fails does not lose the others. */
export async function writeFilmProposals(input: StoryboardInput & { count: number }, now = new Date()): Promise<{ ok: true; treatments: Array<{ title: string; storyboard: Storyboard }> } | { ok: false; error: string }> {
  const count = Math.min(APPROACHES.length, Math.max(1, Math.round(input.count)));
  const subject = subjectLines(input).join("\n");
  const sources: Sources = { text: subject, ...(input.allowed ? { allowed: input.allowed } : {}) };
  const c: FilmContext = { ...contextOf(input), deadline: Date.now() + IMPROVE_MS };
  // Each proposal opens in its own ways: no two of them start alike.
  const ways = sharedOpenings(freshOpenings(await recentOpenings(c)), count);
  const written = await Promise.all(APPROACHES.slice(0, count).map(async (approach, i) => {
    const w = await writeOnce({ ...c, openings: ways[i]! }, count > 1 ? `${subject}\n\n${approach}` : subject, sources, now);
    return w.ok ? { ok: true as const, title: w.title, storyboard: await freshEye(w.storyboard, w.promise, 1, c, now, w.openings) } : w;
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
  if (!wish && review && !review.understood) return { ok: true, storyboard: await freshEye(storyboard, promise, rounds, c, now) };
  // What it already says may be said again, except a figure that no source holds.
  const source = viewerScript(storyboard).split("\n").map((l) => (tellsFigure(l, storyboard.figures ?? []) ? l.replace(/\d+/g, "") : l)).join("\n");
  const paid = storyboard.scenes.filter((s) => s.clip && s.shot);
  const subject = [
    "Tu reprends une vidéo déjà écrite. Seul ce qu'elle dit déjà peut être affirmé : n'ajoute aucun fait, aucun chiffre, aucune promesse.",
    c.chapter ? chapterRule(c.chapter) : null,
    promise ? `Ce qu'elle doit faire comprendre : ${promise}` : null,
    paid.length ? `Ces scènes sont déjà filmées et payées. Reprends-les si elles servent le récit, en recopiant shot mot pour mot ; n'en demande pas d'autres sans nécessité :\n${paid.map((s) => `- ${s.shot}`).join("\n")}` : null,
    wish ? `Ce que la direction demande de changer : ${wish}` : null,
    rewriteNote(storyboard, review?.remarks ?? []),
  ].filter((l): l is string => l !== null).join("\n\n");
  const openings = freshOpenings(await recentOpenings(c), storyboard.opening?.technique ?? "situation");
  const w = await writeOnce({ ...c, openings, seconds: Math.max(c.seconds, Math.min(c.chapter ? CHAPTER_MAX_SECONDS : MAX_TOTAL_SECONDS, Math.ceil(totalSeconds(storyboard)))) }, subject, { text: `${source} ${wish}` }, now);
  if (!w.ok) return w;
  const { music, seed, sfx, subtitles, noVoice } = storyboard;
  const kept = { ...(music ? { music } : {}), ...(seed !== undefined ? { seed } : {}), ...(sfx ? { sfx } : {}), ...(subtitles ? { subtitles } : {}), ...(noVoice ? { noVoice } : {}) };
  const read = !c.chapter ? await freshEye(w.storyboard, w.promise || promise, rounds, c, now, w.openings) : c.chapter.index === 0 ? { ...(await freshEye(w.storyboard, "", 1, c, now, w.openings)), review: undefined } : w.storyboard;
  return { ok: true, storyboard: { ...read, ...kept, scenes: withPaidClips(read.scenes, paid) } };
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
