import { UNREADABLE_SOURCE_NOTE, researchSource } from "@/lib/veille/topics";
import { cohortCampaign, recordTopicUse, topicBrandMismatch } from "@/lib/veille/usage";
import { createHmac } from "node:crypto";

import type { Prisma } from "@prisma/client";

import { aiSpendThisMonth } from "@/lib/ai-usage-server";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { notesForWriter } from "@/lib/research/research";
import { inBrandWords } from "@/lib/studio/brand-rules";
import { gateSpend } from "@/lib/studio/budget-server";
import { type VideoOrder, orderMatter } from "@/lib/studio/orders";
import { researchFor } from "@/lib/studio/orders-store";
import { safeEquals } from "@/lib/tokens";
import { getTopic } from "@/lib/topics/server";
import type { Orientation } from "@/lib/topics/topics";
import { orientationRule } from "@/lib/research/research";

import { brandLanguage } from "./ai";
import { type DrawingBatch, measuredPrice, waitingWords } from "./drawing";
import { loadDrawing } from "./drawing-server";
import { isFilm } from "./film";
import { CHAPTERS_MAX, type ChapterPlan, LONG_MAX_SECONDS, LONG_MIN_SECONDS, type LongEstimate, type LongState, chapterInput, checkPlan, estimateLong, youtubeChapters } from "./long";
import { releaseMachine, sandboxRunnerEnabled, startOnSandbox } from "./runner";
import { EXTERNAL_KIND, type ResearchRecord, continueFilm, generateShots, produceFilm, requestRender, scriptFromResearch, writingFor } from "./server";
import { newSeed } from "./style";
import { type Storyboard, totalSeconds } from "./storyboard";

/**
 * Long videos (mission 2, piste 10), from a request, a link or a topic:
 * research, then the chapter plan, its estimate said before anything costs;
 * then a story per chapter, each a 16:9 animation of its own, by the method
 * of every video (film.ts): Claude writes it, what it wrote is always kept,
 * and draws it plan by plan. A chapter that fails never costs the others:
 * only what is missing is made again. Then the chapters are put
 * end to end without re-encoding on a machine of its own (./runner.ts, ffmpeg concat),
 * which uploads the whole. Nothing is published.
 */
type Result<T> = ({ ok: true } & T) | { ok: false; error: string };

export type LongPlan = { request: string; orientation: Orientation; seconds: number; cohortId: number | null; clips: number; chapters: ChapterPlan[]; /** Who draws its plans, as quoted (drawing.ts). */ drawing?: string; /** Figures of the plan that its research does not hold, still there after it was asked again. */ figures?: string[]; /** Writings that ended with a chapter missing (the autopilot stops after a few). */ attempts?: number };
export type LongVideoView = {
  id: number;
  brandId: string;
  title: string;
  status: LongState;
  error: string | null;
  plan: LongPlan;
  estimate: LongEstimate;
  accepted: boolean;
  /** Its chapters are being written right now. */
  writing: boolean;
  chapters: Array<{ index: number; animationId: number; title: string; status: string; seconds: number; plans: number; drawn: number; notes: number; figures: string[]; error: string | null; /** Its drawings are awaited: how many, since when. */ awaited: string | null }>;
  youtubeChapters: string | null;
  ready: boolean;
};

/** A writing gives its place back after this long: every server call ends within 5 minutes. */
const WRITING_MINUTES = 6;
const stillWriting = (row: { status: string; updatedAt: Date }, now = new Date()) => row.status === "writing" && now.getTime() - row.updatedAt.getTime() < WRITING_MINUTES * 60_000;
/** The batch its drawings are in, while they are awaited. */
const awaited = (c: { drawingBatch: unknown }) => { const b = c.drawingBatch as DrawingBatch | null; return b?.id ? b : null; };
const boardOf = (c: { storyboard: string }) => JSON.parse(c.storyboard) as Storyboard;

async function view(id: number): Promise<LongVideoView | null> {
  const row = await prisma.longVideo.findUnique({ where: { id }, include: { chapters: { select: { id: true, chapterIndex: true, title: true, status: true, error: true, storyboard: true, drawingBatch: true }, orderBy: { chapterIndex: "asc" } } } });
  if (!row) return null;
  return {
    id: row.id,
    brandId: row.brandId,
    title: row.title,
    status: row.status as LongState,
    error: row.error,
    plan: row.plan as unknown as LongPlan,
    estimate: row.estimate as unknown as LongEstimate,
    accepted: Boolean(row.acceptedAt),
    writing: stillWriting(row),
    chapters: row.chapters.map((c) => {
      const board = boardOf(c);
      const drawn = board.scenes.filter((s) => !("code" in s) || s.code).length;
      return { index: c.chapterIndex ?? 0, animationId: c.id, title: c.title, status: c.status, seconds: totalSeconds(board), plans: board.scenes.length, drawn, notes: board.notes?.length ?? 0, figures: board.figures ?? [], error: c.error, awaited: c.status === "draft" && awaited(c) ? waitingWords(awaited(c)!) : null };
    }),
    youtubeChapters: row.youtubeChapters,
    ready: row.status === "ready" && Boolean(row.blobPathname),
  };
}
export const getLongVideo = view;

export async function listLongVideos(take = 20): Promise<LongVideoView[]> {
  const rows = await prisma.longVideo.findMany({ orderBy: { createdAt: "desc" }, take, select: { id: true } });
  return (await Promise.all(rows.map((r) => view(r.id)))).filter((v): v is LongVideoView => v !== null);
}

/** What a drawing really cost lately (drawing.ts measuredPrice); null while too few have been made to tell. */
export async function drawingPrice(): Promise<number | null> {
  try {
    const rows = await prisma.actionLog.findMany({ where: { type: "ai_usage", payload: { path: "$.feature", equals: "free_scenes" } }, orderBy: { id: "desc" }, take: 60, select: { payload: true } });
    return measuredPrice(rows.map((r) => r.payload as { usd?: unknown } | null));
  } catch {
    return null;
  }
}

/** The quote from what is really to be made: the chapters written, or the plan before them. */
async function quoteOf(plan: LongPlan, model: string, boards: Storyboard[] = []): Promise<LongEstimate> {
  const written = boards.length > 0 && boards.length === plan.chapters.length;
  return estimateLong({
    model,
    seconds: written ? Math.round(boards.reduce((s, b) => s + totalSeconds(b), 0)) : plan.seconds,
    chapters: plan.chapters.length,
    clips: written ? boards.reduce((s, b) => s + b.scenes.filter((x) => x.shot).length, 0) : plan.clips,
    images: 0,
    voice: true,
    research: true,
    ...(written ? { plans: boards.reduce((s, b) => s + b.scenes.length, 0) } : {}),
    asked: await drawingPrice(),
  });
}

/** Ben changed who draws since this quote was made: made again, as long as its production is not under way. True when it moved. */
export async function requote(id: number): Promise<boolean> {
  const row = await prisma.longVideo.findUnique({ where: { id }, include: { chapters: { select: { storyboard: true } } } });
  if (!row || !["planned", "written", "failed"].includes(row.status)) return false;
  const plan = row.plan as unknown as LongPlan;
  const model = (await loadDrawing()).long;
  if (plan.drawing === model) return false;
  const estimate = await quoteOf(plan, model, row.chapters.map(boardOf));
  await prisma.longVideo.update({ where: { id }, data: { plan: { ...plan, drawing: model } as unknown as Prisma.InputJsonValue, estimate: estimate as unknown as Prisma.InputJsonValue } });
  return true;
}

/**
 * The research and the chapter plan, with the estimate. Costs the research
 * and the plan's writing (a few dimes); nothing else is launched.
 */
export async function planLongVideo(input: { request?: string; link?: string; topicId?: number; brand?: string; cohortId?: number; minutes: number; orientation?: Orientation; clips?: number; order?: VideoOrder; createdBy: string }, now = new Date()): Promise<Result<{ video: LongVideoView; warning?: string }>> {
  const topic = input.topicId ? await getTopic(input.topicId) : null;
  if (input.topicId && !topic) return { ok: false, error: `Aucun sujet n°${input.topicId}.` };
  const mismatch = topic ? await topicBrandMismatch(topic.brandId, { brand: input.brand, cohortId: input.cohortId }) : null;
  if (mismatch) return { ok: false, error: mismatch };
  const brandId = input.brand ?? topic?.brandId ?? "cissp";
  const request = (input.request?.trim() || (topic ? `${topic.title}. ${topic.angle}` : "")).slice(0, 1200);
  if (!request && !input.link) return { ok: false, error: "Donnez une phrase, un lien ou un sujet de la banque." };
  const seconds = Math.min(LONG_MAX_SECONDS, Math.max(LONG_MIN_SECONDS, Math.round(input.minutes * 60)));
  const prepared = await writingFor(brandId, input.cohortId ?? null, input.order);
  if (!prepared.ok) return prepared;
  const w = prepared.w;
  // A topic's source page goes to the research too (EBOS Veille, 18/12), when the page reader can take it.
  const source = !input.link && topic ? researchSource(topic.sources) : { link: null, mention: null, note: null };
  const asked = [request, source.mention].filter(Boolean).join(" ").slice(0, 1200);
  const research = (link: string | null) => researchFor(input.order, { request: asked || `Le sujet de la page ${link}`, link, language: w.language, brand: w.signature, ...(w.attribution ? { attribution: w.attribution } : {}) }, now);
  let researched = await research(input.link ?? source.link);
  let sourceNote = source.note;
  if (!researched.ok && source.link) {
    researched = await research(null);
    sourceNote = UNREADABLE_SOURCE_NOTE;
  }
  if (!researched.ok) return researched;
  const orientation = input.orientation ?? topic?.orientation ?? "light";
  const { claudeReady, writeLongPlan } = await import("./film-server");
  if (!claudeReady()) return { ok: false, error: "Claude n'est pas configuré ici (ANTHROPIC_API_KEY) : aucune vidéo longue n'est écrite." };
  const notes = notesForWriter(researched.research.notes) || "Aucune.";
  const order = input.order ? [orderMatter(input.order.doc)] : [];
  const parsed = await writeLongPlan({
    prompt: [`Marque : ${w.signature}.`, `Langue : ${w.brand ? brandLanguage(w.brand) : "français"}.`, `LA DEMANDE : ${input.order ? "la vidéo commandée, décrite plus bas" : request}`, `Durée totale : ${seconds} secondes.`, orientationRule(orientation), "", "NOTES DE RECHERCHE :", notes, ...order].join("\n"),
    source: [request, notes, w.facts, ...order].join("\n"),
    seconds,
    ...(w.attribution ? { attribution: w.attribution } : {}),
  }, now);
  if (!parsed.ok) return { ok: false, error: `Plan des chapitres : ${parsed.error} Réessayez.` };
  if (w.brand) {
    const said = inBrandWords(brandId, w.language, { title: parsed.title, chapters: parsed.chapters });
    parsed.title = said.title.slice(0, 120);
    parsed.chapters = said.chapters;
  }
  const clips = Math.max(0, Math.min(3 * CHAPTERS_MAX, Math.round(input.clips ?? 0)));
  const model = (await loadDrawing()).long;
  const plan: LongPlan = { request, orientation, seconds, cohortId: input.cohortId ?? null, clips, chapters: parsed.chapters, drawing: model, ...(parsed.figures.length ? { figures: parsed.figures.slice(0, 20) } : {}) };
  const estimate = await quoteOf(plan, model);
  const row = await prisma.longVideo.create({
    data: { brandId, title: parsed.title, plan: plan as unknown as Prisma.InputJsonValue, research: { ...researched.research, orientation, seconds, cohortId: plan.cohortId, ...(input.order ? { order: input.order } : {}) } as unknown as Prisma.InputJsonValue, estimate: estimate as unknown as Prisma.InputJsonValue, createdBy: input.createdBy.slice(0, 80) },
  });
  if (topic) await recordTopicUse({ topicId: topic.id, brandId: topic.brandId, format: "video", campaign: cohortCampaign(input.cohortId), kind: "long_video", refId: row.id }, now).catch(() => undefined);
  return { ok: true, video: (await view(row.id))!, ...(sourceNote ? { warning: sourceNote } : {}) };
}

/** Ben (or an agent) changes the plan before the chapters are written: titles, summaries, lengths. */
export async function updateLongPlan(id: number, chapters: ChapterPlan[]): Promise<Result<{ video: LongVideoView }>> {
  const row = await prisma.longVideo.findUnique({ where: { id }, include: { chapters: { select: { id: true } } } });
  if (!row) return { ok: false, error: `Aucune vidéo longue n°${id}.` };
  if (row.status === "planned" && row.chapters.length) return { ok: false, error: "Des chapitres sont déjà écrits et gardés : le plan ne change plus. Relancez l'écriture pour ceux qui manquent." };
  if (row.status !== "planned") return { ok: false, error: "Les chapitres sont déjà écrits : le plan ne change plus." };
  const plan = row.plan as unknown as LongPlan;
  const checked = checkPlan({ title: row.title, chapters }, plan.seconds);
  if (!checked) return { ok: false, error: `Plan refusé : 3 à ${CHAPTERS_MAX} chapitres, chacun avec un titre et un résumé.` };
  const model = (await loadDrawing()).long;
  const next = { ...plan, chapters: checked.chapters, drawing: model, figures: undefined };
  const estimate = await quoteOf(next, model);
  await prisma.longVideo.update({ where: { id }, data: { plan: next as unknown as Prisma.InputJsonValue, estimate: estimate as unknown as Prisma.InputJsonValue } });
  return { ok: true, video: (await view(id))! };
}

/**
 * The chapters that are not written yet, side by side, each kept as soon as
 * Claude has written it: a 16:9 animation of its own with its own look
 * (distinct seeds), the last one ending on the call to action. One that
 * fails leaves the others in place, and only it is written the next time.
 * One writing at a time: a second click never pays twice. Costs the writing.
 */
export async function writeLongChapters(id: number, now = new Date()): Promise<Result<{ video: LongVideoView; message: string }>> {
  const row = await prisma.longVideo.findUnique({ where: { id } });
  if (!row) return { ok: false, error: `Aucune vidéo longue n°${id}.` };
  if (row.status !== "planned" && row.status !== "writing") return { ok: false, error: "Les chapitres sont déjà écrits." };
  const plan = row.plan as unknown as LongPlan;
  const record = row.research as unknown as ResearchRecord;
  const prepared = await writingFor(row.brandId, plan.cohortId, record?.order);
  if (!prepared.ok) return prepared;
  const w = prepared.w;
  const claimed = await prisma.longVideo.updateMany({ where: { id, OR: [{ status: "planned" }, { status: "writing", updatedAt: { lt: new Date(now.getTime() - WRITING_MINUTES * 60_000) } }] }, data: { status: "writing", error: null } });
  if (!claimed.count) return { ok: false, error: "Les chapitres sont en cours d'écriture : revenez dans quelques minutes." };
  // Read once the writing is ours: another one may have just ended.
  const there = new Set((await prisma.marketingAnimation.findMany({ where: { longVideoId: id }, select: { chapterIndex: true } })).map((c) => c.chapterIndex));
  const missing = plan.chapters.flatMap((_, i) => (there.has(i) ? [] : [i]));
  const write = async (index: number): Promise<string | null> => {
    const c = plan.chapters[index]!;
    try {
      const chapter = chapterInput(plan, index);
      const script = await scriptFromResearch(w, { ...record, orientation: plan.orientation }, "landscape", chapter.shots > 0, chapter);
      if (!script.ok) return `Chapitre ${index + 1} : ${script.error}`;
      await prisma.marketingAnimation.create({
        data: {
          postId: null,
          kind: w.brand ? EXTERNAL_KIND : w.kind,
          format: "landscape",
          brandVersionId: w.brandVersionId,
          longVideoId: row.id,
          chapterIndex: index,
          title: `${w.brand ? `${w.signature.slice(0, 40)} · ` : ""}${row.title.slice(0, 50)} · ${index + 1}. ${c.title}`.slice(0, 120),
          // Each chapter its own look: the same video, never the same pattern twice in a row.
          storyboard: JSON.stringify({ ...script.storyboard, seed: newSeed(), sfx: true, subtitles: true }),
          createdBy: row.createdBy,
        },
      });
      return null;
    } catch (e) {
      return `Chapitre ${index + 1} : ${e instanceof Error ? e.message : "erreur inconnue"}`;
    }
  };
  const errors = (await Promise.all(missing.map(write))).filter((e): e is string => e !== null);
  if (errors.length) {
    const kept = plan.chapters.length - errors.length;
    const error = `${kept} chapitre${kept > 1 ? "s" : ""} sur ${plan.chapters.length} écrit${kept > 1 ? "s" : ""} et gardé${kept > 1 ? "s" : ""}. Relancez pour les autres. ${errors[0]}`;
    await prisma.longVideo.update({ where: { id }, data: { status: "planned", error: error.slice(0, 300), plan: { ...plan, attempts: (plan.attempts ?? 0) + 1 } as unknown as Prisma.InputJsonValue } });
    return { ok: false, error };
  }
  // The quote again, from what is really to be made: the plans written, their length.
  const boards = (await prisma.marketingAnimation.findMany({ where: { longVideoId: id }, select: { storyboard: true } })).map(boardOf);
  const model = (await loadDrawing()).long;
  const estimate = await quoteOf(plan, model, boards);
  await prisma.longVideo.update({ where: { id }, data: { status: "written", error: null, plan: { ...plan, drawing: model } as unknown as Prisma.InputJsonValue, estimate: estimate as unknown as Prisma.InputJsonValue } });
  return { ok: true, video: (await view(id))!, message: `${boards.length} chapitres écrits par Claude. Devis mis à jour : ${estimate.knownUsd} USD connus.` };
}

/** Has the chapters written in a call of its own: they take minutes, more than the 15-minute tick has. */
export async function continueLong(id: number, now = new Date()): Promise<void> {
  const url = `${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/api/marketing/long/${id}/suite`;
  await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ t: assemblyToken(id, now) }), signal: AbortSignal.timeout(8_000) }).catch((e: unknown) => console.warn("[vidéo longue] chapitres", id, e));
}

/** What the month's AI budget leaves is less than Claude's part of the quote: the production would stop on the way. Null when there is room, or when the budget cannot be read. */
export async function budgetShort(estimate: LongEstimate): Promise<string | null> {
  const needed = Math.round(estimate.parts.filter((p) => /Dessin|Contrôle/.test(p.what)).reduce((s, p) => s + (p.usd ?? 0), 0) * 100) / 100;
  const spend = await aiSpendThisMonth().catch(() => null);
  if (!spend) return null;
  const left = Math.max(0, Math.round((spend.budgetUsd - spend.spentUsd) * 100) / 100);
  return left >= needed ? null : `Le budget IA du mois n'a plus que ${left} USD et les dessins en demandent environ ${needed} : la production s'arrêterait en route, sans rien perdre. Relevez-le dans Garde-fous avant de lancer.`;
}

/**
 * The production of every chapter, a separate step with its cost said first:
 * without acceptCost, the estimate only (nothing is launched); with it, the
 * chapters are made one after the other, what is already made is kept.
 */
export async function renderLongVideo(id: number, input: { acceptCost: boolean; by: string }, now = new Date()): Promise<Result<{ launched: boolean; estimate: LongEstimate; message: string }>> {
  if ((await requote(id)) && input.acceptCost) return { ok: false, error: "Le modèle qui dessine a changé depuis ce devis : il vient d'être refait. Relisez-le, puis acceptez-le." };
  const row = await prisma.longVideo.findUnique({ where: { id }, include: { chapters: { select: { id: true, status: true, storyboard: true }, orderBy: { chapterIndex: "asc" } } } });
  if (!row) return { ok: false, error: `Aucune vidéo longue n°${id}.` };
  const estimate = row.estimate as unknown as LongEstimate;
  if (row.status === "planned" || row.status === "writing") return { ok: false, error: "Écrivez d'abord tous les chapitres (long_write)." };
  if (row.status !== "written" && row.status !== "failed") return { ok: false, error: "Rendu déjà lancé." };
  if (!input.acceptCost) {
    const short = await budgetShort(estimate);
    return { ok: true, launched: false, estimate, message: `Coût estimé : ${estimate.knownUsd} USD connus${estimate.complete ? "" : ", plus des parts non mesurées"}. ${short ? `${short} ` : ""}Relancez avec accept_cost: true pour lancer le rendu.` };
  }
  // An agent accepts within the brand's ceiling for a long video (piste 13); each step then records its own spend.
  const allowed = await gateSpend({ brand: row.brandId, usd: estimate.knownUsd, what: "vidéo longue (devis)", by: input.by, kind: "long", longVideoId: id, record: false }, now);
  if (!allowed.ok) return allowed;
  await prisma.longVideo.update({ where: { id }, data: { status: "rendering", error: null, acceptedAt: now, acceptedBy: input.by.slice(0, 80) } });
  // Asked again: a chapter that failed goes on from where it stopped.
  await prisma.marketingAnimation.updateMany({ where: { longVideoId: id, status: "failed" }, data: { status: "draft", error: null, autoRender: null } });
  // Chapters written the former way order their filmed plans here; the others do it on their way.
  const plan = row.plan as unknown as LongPlan;
  if (plan.clips > 0) for (const c of row.chapters.filter((x) => x.status !== "ready" && !isFilm(boardOf(x)))) await generateShots(c.id, undefined, input.by).catch(() => undefined);
  if ((await advanceLongVideo(id, now)) === "failed") return { ok: false, error: (await prisma.longVideo.findUnique({ where: { id }, select: { error: true } }))?.error ?? "Le rendu n'a pas démarré." };
  return { ok: true, launched: true, estimate, message: `Production de ${row.chapters.length} chapitres lancée : voix, dessins en différé (une heure le plus souvent, un jour au plus), montage ; l'assemblage suit seul quand ils sont prêts. Vous pouvez fermer la page.` };
}

/** Chapters made at the same time (their voice, their filmed plans); one whose drawings are awaited gives its place to the next. */
const CHAPTERS_AT_ONCE = 2;

/* Assembly. */

const ASSEMBLY_TOKEN_MINUTES = 90;
const sign = (id: number, exp: number) => createHmac("sha256", env.AUTH_SECRET).update(`long-video:${id}:${exp}`).digest("base64url");
export function assemblyToken(id: number, now = new Date()): string {
  const exp = Math.floor(now.getTime() / 1000) + ASSEMBLY_TOKEN_MINUTES * 60;
  return `${exp}.${sign(id, exp)}`;
}
export function verifyAssemblyToken(id: number, token: string | null | undefined, now = new Date()): boolean {
  const [expText, sig] = (token ?? "").split(".");
  const exp = Number(expText);
  if (!Number.isInteger(exp) || !sig || exp < now.getTime() / 1000) return false;
  return safeEquals(sig, sign(id, exp));
}

/** The chapters' MP4s, in order, for the assembly (an admin session or the assembly token reads them). */
export async function chapterParts(id: number): Promise<Array<{ index: number; pathname: string }> | null> {
  const chapters = await prisma.marketingAnimation.findMany({ where: { longVideoId: id }, orderBy: { chapterIndex: "asc" }, select: { chapterIndex: true, status: true, blobPathname: true } });
  if (!chapters.length || chapters.some((c) => c.status !== "ready" || !c.blobPathname)) return null;
  return chapters.map((c) => ({ index: c.chapterIndex ?? 0, pathname: c.blobPathname! }));
}

/**
 * Moves a long video on: a chapter being made is given its next step, the
 * following ones start two at a time, and once every chapter is rendered the
 * assembly is launched (concat without re-encoding). A failed chapter stops
 * there, what is made is kept.
 * Called from the video's page, by its chapters and by the cron.
 */
export async function advanceLongVideo(id: number, now = new Date()): Promise<LongState | null> {
  const row = await prisma.longVideo.findUnique({ where: { id }, include: { chapters: { select: { id: true, status: true, error: true, autoRender: true, storyboard: true, drawingBatch: true }, orderBy: { chapterIndex: "asc" } } } });
  if (!row) return null;
  if (row.status !== "rendering") return row.status as LongState;
  const fail = async (error: string) => {
    await prisma.longVideo.update({ where: { id }, data: { status: "failed", error: error.slice(0, 300) } });
    return "failed" as const;
  };
  const failed = row.chapters.find((c) => c.status === "failed");
  if (failed) return fail(`Un chapitre n'a pas été rendu : ${failed.error ?? "relancez-le"}`);
  const drafts = row.chapters.filter((x) => x.status === "draft");
  const making = drafts.filter((c) => /^(voice|silent)/.test(c.autoRender ?? ""));
  // Its next step normally starts by itself: this takes over when it did not (a step under way is left alone).
  await Promise.all(making.map((c) => continueFilm(c.id, now)));
  let free = CHAPTERS_AT_ONCE - making.filter((c) => !awaited(c)).length;
  for (const c of drafts.filter((x) => !making.includes(x))) {
    if (isFilm(boardOf(c))) {
      if (free-- <= 0) break;
      const r = await produceFilm(c.id);
      if (!r.ok) return fail(r.error);
      continue;
    }
    // A chapter written the former way is mounted at once.
    const r = await requestRender(c.id, now);
    if (r.ok) continue;
    if (r.busy) break;
    return fail(r.error);
  }
  if (row.chapters.some((c) => c.status !== "ready")) return "rendering";
  const base = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  const token = process.env.GITHUB_RENDER_TOKEN ?? "";
  const repo = process.env.GITHUB_RENDER_REPO || (process.env.VERCEL_GIT_REPO_OWNER && process.env.VERCEL_GIT_REPO_SLUG ? `${process.env.VERCEL_GIT_REPO_OWNER}/${process.env.VERCEL_GIT_REPO_SLUG}` : "");
  if (sandboxRunnerEnabled()) {
    const t = assemblyToken(id, now);
    const started = await startOnSandbox({ kind: "assembly", id, env: { LONG_VIDEO_ID: String(id), APP_URL: base, ASSEMBLY_TOKEN: t }, report: { url: `${base}/api/marketing/long/${id}/assembled`, token: t } });
    if (started.ok) {
      await prisma.longVideo.update({ where: { id }, data: { status: "assembling" } });
      return "assembling";
    }
    if (started.busy) return "rendering";
    if (!token || !repo) {
      await prisma.longVideo.update({ where: { id }, data: { status: "failed", error: started.error.slice(0, 300) } });
      return "failed";
    }
  }
  if (!token || !repo) {
    await prisma.longVideo.update({ where: { id }, data: { status: "failed", error: "Assemblage automatique non disponible : il tourne sur Vercel." } });
    return "failed";
  }
  const response = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/assemble-video.yml/dispatches`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "Content-Type": "application/json" },
    body: JSON.stringify({ ref: process.env.GITHUB_RENDER_REF || "main", inputs: { long_video_id: String(id), app_url: base, token: assemblyToken(id, now) } }),
    signal: AbortSignal.timeout(15_000),
  }).catch(() => null);
  if (!response?.ok) {
    await prisma.longVideo.update({ where: { id }, data: { status: "failed", error: `GitHub a refusé l'assemblage (${response?.status ?? "injoignable"}).` } });
    return "failed";
  }
  await prisma.longVideo.update({ where: { id }, data: { status: "assembling" } });
  return "assembling";
}

export async function advancePendingLongVideos(now = new Date()): Promise<number> {
  const rows = await prisma.longVideo.findMany({ where: { status: "rendering" }, select: { id: true }, take: 10 });
  for (const r of rows) await advanceLongVideo(r.id, now).catch(() => null);
  // The long videos on autopilot (piste 13) take their next step.
  const auto = await (await import("./autopilot")).advanceAutopilotLongVideos(now).catch(() => 0);
  return rows.length + auto;
}

/** The assembled MP4 is there: the video is ready, its YouTube chapters from the chapters' real lengths. */
export async function attachAssembled(id: number, input: { pathname: string } | { error: string }): Promise<Result<object>> {
  const row = await prisma.longVideo.findUnique({ where: { id }, include: { chapters: { select: { title: true, storyboard: true, chapterIndex: true }, orderBy: { chapterIndex: "asc" } } } });
  if (!row) return { ok: false, error: `Aucune vidéo longue n°${id}.` };
  // Its machine is thrown away once the video is recorded, and may then say it failed: no longer heard.
  if ("error" in input && row.status !== "assembling") return { ok: true };
  await releaseMachine("assembly", id);
  if ("error" in input) {
    await prisma.longVideo.update({ where: { id }, data: { status: "failed", error: input.error.slice(0, 300) } });
    return { ok: true };
  }
  const plan = row.plan as unknown as LongPlan;
  const chapters = row.chapters.map((c, i) => ({ title: plan.chapters[i]?.title ?? c.title, seconds: totalSeconds(JSON.parse(c.storyboard) as { scenes: Array<{ seconds: number }> }) }));
  await prisma.longVideo.update({ where: { id }, data: { status: "ready", error: null, blobPathname: input.pathname, youtubeChapters: youtubeChapters(chapters) } });
  return { ok: true };
}
