import { UNREADABLE_SOURCE_NOTE, researchSource } from "@/lib/veille/topics";
import { cohortCampaign, recordTopicUse, topicBrandMismatch } from "@/lib/veille/usage";
import { createHmac } from "node:crypto";

import type { Prisma } from "@prisma/client";

import { writeText } from "@/lib/ai/writer";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { notesForWriter } from "@/lib/research/research";
import { runResearch } from "@/lib/research/server";
import { gateSpend } from "@/lib/studio/budget-server";
import { safeEquals } from "@/lib/tokens";
import { getTopic } from "@/lib/topics/server";
import type { Orientation } from "@/lib/topics/topics";
import { orientationRule } from "@/lib/research/research";

import { CHAPTERS_MAX, type ChapterPlan, LONG_MAX_SECONDS, LONG_MIN_SECONDS, type LongEstimate, type LongState, PLAN_JSON_SCHEMA, PLAN_SYSTEM, checkPlan, estimateLong, youtubeChapters } from "./long";
import { releaseMachine, sandboxRunnerEnabled, startOnSandbox } from "./runner";
import { EXTERNAL_KIND, type ResearchRecord, generateShots, requestRender, scriptFromResearch, writingFor } from "./server";
import { newSeed } from "./style";
import { totalSeconds } from "./storyboard";

/**
 * Long videos (mission 2, piste 10), from a request, a link or a topic:
 * research, then the chapter plan (ChatGPT), its estimate said before
 * anything costs; then a script per chapter, each a 16:9 animation of its
 * own; each chapter rendered by the headless render; then the chapters put
 * end to end without re-encoding on a machine of its own (./runner.ts, ffmpeg concat),
 * which uploads the whole. Nothing is published.
 */
type Result<T> = ({ ok: true } & T) | { ok: false; error: string };

export type LongPlan = { request: string; orientation: Orientation; seconds: number; cohortId: number | null; clips: number; chapters: ChapterPlan[] };
export type LongVideoView = {
  id: number;
  brandId: string;
  title: string;
  status: LongState;
  error: string | null;
  plan: LongPlan;
  estimate: LongEstimate;
  accepted: boolean;
  chapters: Array<{ index: number; animationId: number; title: string; status: string; seconds: number }>;
  youtubeChapters: string | null;
  ready: boolean;
};

async function view(id: number): Promise<LongVideoView | null> {
  const row = await prisma.longVideo.findUnique({ where: { id }, include: { chapters: { select: { id: true, chapterIndex: true, title: true, status: true, storyboard: true }, orderBy: { chapterIndex: "asc" } } } });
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
    chapters: row.chapters.map((c) => ({ index: c.chapterIndex ?? 0, animationId: c.id, title: c.title, status: c.status, seconds: totalSeconds(JSON.parse(c.storyboard) as { scenes: Array<{ seconds: number }> }) })),
    youtubeChapters: row.youtubeChapters,
    ready: row.status === "ready" && Boolean(row.blobPathname),
  };
}
export const getLongVideo = view;

export async function listLongVideos(take = 20): Promise<LongVideoView[]> {
  const rows = await prisma.longVideo.findMany({ orderBy: { createdAt: "desc" }, take, select: { id: true } });
  return (await Promise.all(rows.map((r) => view(r.id)))).filter((v): v is LongVideoView => v !== null);
}

/**
 * The research and the chapter plan, with the estimate. Costs the research
 * and the plan's writing (a few dimes); nothing else is launched.
 */
export async function planLongVideo(input: { request?: string; link?: string; topicId?: number; brand?: string; cohortId?: number; minutes: number; orientation?: Orientation; clips?: number; createdBy: string }, now = new Date()): Promise<Result<{ video: LongVideoView; warning?: string }>> {
  const topic = input.topicId ? await getTopic(input.topicId) : null;
  if (input.topicId && !topic) return { ok: false, error: `Aucun sujet n°${input.topicId}.` };
  const mismatch = topic ? await topicBrandMismatch(topic.brandId, { brand: input.brand, cohortId: input.cohortId }) : null;
  if (mismatch) return { ok: false, error: mismatch };
  const brandId = input.brand ?? topic?.brandId ?? "cissp";
  const request = (input.request?.trim() || (topic ? `${topic.title}. ${topic.angle}` : "")).slice(0, 1200);
  if (!request && !input.link) return { ok: false, error: "Donnez une phrase, un lien ou un sujet de la banque." };
  const seconds = Math.min(LONG_MAX_SECONDS, Math.max(LONG_MIN_SECONDS, Math.round(input.minutes * 60)));
  const prepared = await writingFor(brandId, input.cohortId ?? null);
  if (!prepared.ok) return prepared;
  const w = prepared.w;
  // A topic's source page goes to the research too (EBOS Veille, 18/12), when the page reader can take it.
  const source = !input.link && topic ? researchSource(topic.sources) : { link: null, mention: null, note: null };
  const asked = [request, source.mention].filter(Boolean).join(" ").slice(0, 1200);
  const research = (link: string | null) => runResearch({ request: asked || `Le sujet de la page ${link}`, link, language: w.language, brand: w.signature, ...(w.brand ? { attribution: { brand: brandId, mission: `brand-${brandId}` } } : {}) }, now);
  let researched = await research(input.link ?? source.link);
  let sourceNote = source.note;
  if (!researched.ok && source.link) {
    researched = await research(null);
    sourceNote = UNREADABLE_SOURCE_NOTE;
  }
  if (!researched.ok) return researched;
  const orientation = input.orientation ?? topic?.orientation ?? "light";
  const out = await writeText({
    feature: "motion",
    system: PLAN_SYSTEM,
    prompt: [`Marque : ${w.signature}.`, `LA DEMANDE : ${request}`, `Durée totale : ${seconds} secondes.`, orientationRule(orientation), "", "NOTES DE RECHERCHE :", notesForWriter(researched.research.notes)].join("\n"),
    maxTokens: 4000,
    effort: "medium",
    json: { name: "chapters", schema: PLAN_JSON_SCHEMA as unknown as Record<string, unknown> },
    failure: "Le plan des chapitres n'a pas pu être écrit. Réessayez.",
    ...(w.brand ? { attribution: { brand: brandId, mission: `brand-${brandId}` } } : {}),
  });
  if (!out.ok) return { ok: false, error: out.error };
  let parsed: ReturnType<typeof checkPlan> = null;
  try {
    parsed = checkPlan(JSON.parse(out.text), seconds);
  } catch {
    parsed = null;
  }
  if (!parsed) return { ok: false, error: "Plan des chapitres inexploitable. Réessayez." };
  const clips = Math.max(0, Math.min(3 * CHAPTERS_MAX, Math.round(input.clips ?? 0)));
  const plan: LongPlan = { request, orientation, seconds, cohortId: input.cohortId ?? null, clips, chapters: parsed.chapters };
  const estimate = estimateLong({ seconds, chapters: parsed.chapters.length, clips, images: 0, voice: true, research: true });
  const row = await prisma.longVideo.create({
    data: { brandId, title: parsed.title, plan: plan as unknown as Prisma.InputJsonValue, research: { ...researched.research, orientation, seconds, cohortId: plan.cohortId } as unknown as Prisma.InputJsonValue, estimate: estimate as unknown as Prisma.InputJsonValue, createdBy: input.createdBy.slice(0, 80) },
  });
  if (topic) await recordTopicUse({ topicId: topic.id, brandId: topic.brandId, format: "video", campaign: cohortCampaign(input.cohortId), kind: "long_video", refId: row.id }, now).catch(() => undefined);
  return { ok: true, video: (await view(row.id))!, ...(sourceNote ? { warning: sourceNote } : {}) };
}

/** Ben (or an agent) changes the plan before the chapters are written: titles, summaries, lengths. */
export async function updateLongPlan(id: number, chapters: ChapterPlan[]): Promise<Result<{ video: LongVideoView }>> {
  const row = await prisma.longVideo.findUnique({ where: { id } });
  if (!row) return { ok: false, error: `Aucune vidéo longue n°${id}.` };
  if (row.status !== "planned") return { ok: false, error: "Les chapitres sont déjà écrits : le plan ne change plus." };
  const plan = row.plan as unknown as LongPlan;
  const checked = checkPlan({ title: row.title, chapters }, plan.seconds);
  if (!checked) return { ok: false, error: `Plan refusé : 3 à ${CHAPTERS_MAX} chapitres, chacun avec un titre et un résumé.` };
  const next = { ...plan, chapters: checked.chapters };
  const estimate = estimateLong({ seconds: plan.seconds, chapters: checked.chapters.length, clips: plan.clips, images: 0, voice: true, research: true });
  await prisma.longVideo.update({ where: { id }, data: { plan: next as unknown as Prisma.InputJsonValue, estimate: estimate as unknown as Prisma.InputJsonValue } });
  return { ok: true, video: (await view(id))! };
}

/**
 * A script per chapter, each a 16:9 animation of its own with its own look
 * (distinct seeds), joined to the previous chapter, the last one ending on
 * the call to action. Costs the writing only (a few cents a chapter).
 */
export async function writeLongChapters(id: number): Promise<Result<{ video: LongVideoView }>> {
  const row = await prisma.longVideo.findUnique({ where: { id }, include: { chapters: { select: { id: true } } } });
  if (!row) return { ok: false, error: `Aucune vidéo longue n°${id}.` };
  if (row.status !== "planned" || row.chapters.length) return { ok: false, error: "Les chapitres sont déjà écrits." };
  const plan = row.plan as unknown as LongPlan;
  const record = row.research as unknown as ResearchRecord;
  const prepared = await writingFor(row.brandId, plan.cohortId);
  if (!prepared.ok) return prepared;
  const w = prepared.w;
  // Each chapter its own look: the same video, never the same pattern twice in a row.
  const seeds = plan.chapters.map(() => newSeed());
  const made: number[] = [];
  for (const [i, c] of plan.chapters.entries()) {
    const chapter = { index: i, count: plan.chapters.length, title: c.title, summary: c.summary, seconds: c.seconds, previous: i > 0 ? plan.chapters[i - 1]!.title : null, next: plan.chapters[i + 1]?.title ?? null, finale: i === plan.chapters.length - 1 };
    const script = await scriptFromResearch(w, { ...record, orientation: plan.orientation }, "landscape", plan.clips > 0, chapter);
    if (!script.ok) {
      // Nothing half-written: the chapters already made go, the plan stays.
      await prisma.marketingAnimation.deleteMany({ where: { id: { in: made } } });
      return { ok: false, error: `Chapitre ${i + 1} : ${script.error}` };
    }
    const anim = await prisma.marketingAnimation.create({
      data: {
        postId: null,
        kind: w.brand ? EXTERNAL_KIND : w.kind,
        format: "landscape",
        brandVersionId: w.brandVersionId,
        longVideoId: row.id,
        chapterIndex: i,
        title: `${row.title.slice(0, 60)} · ${i + 1}. ${c.title}`.slice(0, 120),
        storyboard: JSON.stringify({ ...script.storyboard, seed: seeds[i], sfx: true, subtitles: true }),
        createdBy: row.createdBy,
      },
    });
    made.push(anim.id);
  }
  await prisma.longVideo.update({ where: { id }, data: { status: "written", error: null } });
  return { ok: true, video: (await view(id))! };
}

/**
 * The render of every chapter, a separate step with its cost said first:
 * without acceptCost, the estimate only (nothing is launched); with it, the
 * filmed plans asked by the plan are launched, then each chapter's render.
 */
export async function renderLongVideo(id: number, input: { acceptCost: boolean; by: string }, now = new Date()): Promise<Result<{ launched: boolean; estimate: LongEstimate; message: string }>> {
  const row = await prisma.longVideo.findUnique({ where: { id }, include: { chapters: { select: { id: true, status: true }, orderBy: { chapterIndex: "asc" } } } });
  if (!row) return { ok: false, error: `Aucune vidéo longue n°${id}.` };
  const estimate = row.estimate as unknown as LongEstimate;
  if (row.status === "planned") return { ok: false, error: "Écrivez d'abord les chapitres (long_write)." };
  if (row.status !== "written" && row.status !== "failed") return { ok: false, error: "Rendu déjà lancé." };
  if (!input.acceptCost) return { ok: true, launched: false, estimate, message: `Coût estimé : ${estimate.knownUsd} USD connus${estimate.complete ? "" : ", plus des parts non mesurées"}. Relancez avec accept_cost: true pour lancer le rendu.` };
  // An agent accepts within the brand's ceiling for a long video (piste 13); each step then records its own spend.
  const allowed = await gateSpend({ brand: row.brandId, usd: estimate.knownUsd, what: "vidéo longue (devis)", by: input.by, kind: "long", longVideoId: id, record: false }, now);
  if (!allowed.ok) return allowed;
  await prisma.longVideo.update({ where: { id }, data: { status: "rendering", error: null, acceptedAt: now, acceptedBy: input.by.slice(0, 80) } });
  const plan = row.plan as unknown as LongPlan;
  const errors: string[] = [];
  for (const c of row.chapters) {
    if (c.status === "ready") continue;
    if (plan.clips > 0) await generateShots(c.id, undefined, input.by).catch(() => undefined);
    const r = await requestRender(c.id, now);
    // Every machine taken: the chapter waits, advanceLongVideo starts it when one is free.
    if (!r.ok && !r.busy) errors.push(r.error);
  }
  if (errors.length) {
    await prisma.longVideo.update({ where: { id }, data: { status: "failed", error: errors[0]!.slice(0, 300) } });
    return { ok: false, error: errors[0]! };
  }
  return { ok: true, launched: true, estimate, message: `Rendu de ${row.chapters.length} chapitres lancé ; l'assemblage suit seul quand ils sont prêts.` };
}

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
 * Moves a long video on: once every chapter is rendered, the assembly is
 * launched (concat without re-encoding); a failed chapter fails it, a chapter
 * still waiting for a machine is started.
 * Called from the video's page and by the cron.
 */
export async function advanceLongVideo(id: number, now = new Date()): Promise<LongState | null> {
  const row = await prisma.longVideo.findUnique({ where: { id }, include: { chapters: { select: { id: true, status: true, error: true }, orderBy: { chapterIndex: "asc" } } } });
  if (!row) return null;
  if (row.status !== "rendering") return row.status as LongState;
  const failed = row.chapters.find((c) => c.status === "failed");
  if (failed) {
    await prisma.longVideo.update({ where: { id }, data: { status: "failed", error: `Un chapitre n'a pas été rendu : ${failed.error ?? "relancez-le"}`.slice(0, 300) } });
    return "failed";
  }
  for (const c of row.chapters.filter((x) => x.status === "draft")) {
    const r = await requestRender(c.id, now);
    if (r.ok) continue;
    if (r.busy) break;
    await prisma.longVideo.update({ where: { id }, data: { status: "failed", error: r.error.slice(0, 300) } });
    return "failed";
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
