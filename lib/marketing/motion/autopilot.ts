import type { Prisma } from "@prisma/client";

import { type Network, networksOf } from "@/lib/brands/charter";
import { activeCharter } from "@/lib/brands/server";
import { prisma } from "@/lib/db";
import { minimaxEnabled } from "@/lib/minimax";
import { gateSpend } from "@/lib/studio/budget-server";
import { type Publication, qualityChecks } from "@/lib/studio/publication";
import { preparePublication } from "@/lib/studio/publication-server";
import { type VideoOrder, orderIdOf } from "@/lib/studio/orders";
import type { Orientation } from "@/lib/topics/topics";

import { isFilm } from "./film";
import { ensureFreeCode } from "./free-code-server";
import type { LongEstimate } from "./long";
import { type LongPlan, planLongVideo, continueLong, renderLongVideo } from "./long-server";
import { type AnimationView, addVoiceover, advanceFinalVideo, createFromRequest, failRender, generateShots, getAnimation, produceFilm } from "./server";
import { type MotionFormat, storyboardSchema } from "./storyboard";

/**
 * Autonomous production (mission 2, piste 13; Ben, 16/12): « 1 à 3
 * instructions = vidéo impeccable, validation = publication ». From a
 * sentence, a link or a topic of the bank, the studio chains everything
 * without stopping: research, story read by a fresh eye, voice, filmed plans
 * really used (within the budget), drawings, render, publication texts; then
 * one request, « prête à valider ». Every spend goes through the brand's
 * budget (lib/studio/budget-server.ts); nothing is published without Ben.
 */
type Result<T> = ({ ok: true } & T) | { ok: false; error: string };

export type ProduceInput = {
  request?: string;
  link?: string;
  topicId?: number;
  brand?: string;
  cohortId?: number;
  format?: MotionFormat;
  seconds?: number;
  orientation?: Orientation;
  /** MiniMax filmed plans (within the budget). */
  footage?: boolean;
  networks?: Network[];
  /** Made for an order: without a network here, it is delivered and never published by the studio. */
  order?: VideoOrder;
  by: string;
};

/** A short video, from the request to the render; its publication is prepared when the MP4 arrives. */
export async function produceVideo(input: ProduceInput, now = new Date()): Promise<Result<{ animation: AnimationView; steps: string[] }>> {
  const steps: string[] = [];
  const created = await createFromRequest({ request: input.request, link: input.link, topicId: input.topicId, brand: input.brand, cohortId: input.cohortId, format: input.format, seconds: input.seconds, orientation: input.orientation, footage: Boolean(input.footage) && minimaxEnabled(), producing: true, ...(input.order ? { order: input.order } : {}), createdBy: input.by }, now);
  if (!created.ok) return created;
  const id = created.animation.id;
  steps.push(`Recherche : ${created.research.notes.length} notes sourcées ; scénario écrit.`);
  if (created.warning) steps.push(created.warning);
  const brandId = input.brand ?? "cissp";
  const networks = input.networks ?? networksOf((await activeCharter(brandId).catch(() => null))?.profile);
  // A film goes on by itself, one step per call, and pays only for what it uses (server.ts advanceFilm).
  if (created.animation.storyboard && isFilm(created.animation.storyboard)) {
    const publication: Publication = { state: "producing", by: input.by, networks };
    if (!input.order || networks.length) await prisma.marketingAnimation.update({ where: { id }, data: { publication: publication as unknown as Prisma.InputJsonValue } });
    const going = await produceFilm(id);
    if (!going.ok) return going;
    steps.push(going.message);
    return { ok: true, animation: (await getAnimation(id))!, steps };
  }
  const code = await ensureFreeCode(id, now).catch(() => ({ coded: 0, failed: [] as string[] }));
  if (code.coded || code.failed.length) steps.push(`Scènes libres : ${code.coded} codée(s)${code.failed.length ? `, ${code.failed.length} sur gabarit` : ""}.`);
  if (input.footage && minimaxEnabled()) {
    const shots = await generateShots(id, undefined, input.by);
    steps.push(shots.ok ? shots.message : `Plans filmés : ${shots.error}`);
  }
  const voice = minimaxEnabled() ? await addVoiceover(id, input.by) : null;
  if (voice) steps.push(voice.ok ? `Voix off : ${voice.seconds} s.` : `Voix off : ${voice.error}`);
  // The free checks: fixed on the way, or blocking.
  const row = await prisma.marketingAnimation.findUnique({ where: { id }, select: { storyboard: true, format: true } });
  const board = storyboardSchema.parse(JSON.parse(row!.storyboard));
  const checks = qualityChecks(board, (row!.format as MotionFormat) ?? "vertical", { voiceExpected: Boolean(voice?.ok) });
  const publication: Publication = { state: "producing", by: input.by, networks, checks: { fixed: checks.fixed, notes: checks.notes } };
  await prisma.marketingAnimation.update({ where: { id }, data: { storyboard: JSON.stringify(checks.storyboard), publication: publication as unknown as Prisma.InputJsonValue, autoRender: voice?.ok ? "voice" : "silent" } });
  if (checks.blocking.length) {
    await failRender(id, `Contrôles : ${checks.blocking.join(" ")}`);
    return { ok: false, error: `Vidéo n°${id} arrêtée par les contrôles : ${checks.blocking.join(" ")}` };
  }
  steps.push(...checks.fixed);
  // The render starts at once, or as soon as the filmed plans are ready (every 15 minutes).
  const advanced = await advanceFinalVideo(id, now);
  steps.push(advanced.message || "Rendu en attente.");
  return { ok: true, animation: (await getAnimation(id))!, steps };
}

/** When a studio video's MP4 arrives: its publication is prepared and Ben's validation asked. */
export async function onAutopilotRendered(id: number, now = new Date()): Promise<void> {
  const row = await prisma.marketingAnimation.findUnique({ where: { id }, select: { publication: true, longVideoId: true } });
  const p = row?.publication as Publication | null;
  if (!row || row.longVideoId || !p) return;
  // A publication that failed outright (nothing sent, nothing uncertain, nothing with the SPG) starts again on the new MP4:
  // new texts from the new script, a new validation for Ben (23/12: edited after the request, published nowhere).
  const failedOutright = p.state === "failed" && !(p.results ?? []).some((r) => r.ok || r.uncertain || r.spg);
  if (p.state !== "producing" && !failedOutright) return;
  if (failedOutright) {
    const fresh: Publication = { state: "producing", by: p.by, networks: p.networks, ...(p.checks ? { checks: p.checks } : {}) };
    await prisma.marketingAnimation.update({ where: { id }, data: { publication: fresh as unknown as Prisma.InputJsonValue } });
  }
  await preparePublication({ animationId: id }, { by: p.by }, now).catch(() => null);
}

/** A long video, on autopilot: planned now; the cron writes, renders (within the budget), assembles, and asks the validation. */
export async function produceLongVideo(input: ProduceInput & { minutes: number; clips?: number }, now = new Date()): Promise<Result<{ id: number; steps: string[] }>> {
  const r = await planLongVideo({ request: input.request, link: input.link, topicId: input.topicId, brand: input.brand, cohortId: input.cohortId, minutes: input.minutes, orientation: input.orientation, clips: input.clips, ...(input.order ? { order: input.order } : {}), createdBy: input.by }, now);
  if (!r.ok) return r;
  const plan = { ...r.video.plan, autopilot: { by: input.by, networks: input.networks ?? null } };
  await prisma.longVideo.update({ where: { id: r.video.id }, data: { plan: plan as unknown as Prisma.InputJsonValue } });
  return { ok: true, id: r.video.id, steps: [`Plan de ${r.video.plan.chapters.length} chapitres écrit ; devis ${r.video.estimate.knownUsd} USD connus.`, "Les chapitres s'écrivent, se rendent et s'assemblent seuls ; la validation vous sera demandée."] };
}

/** Writings the autopilot pays for before it stops and says why. */
const LONG_ATTEMPTS = 3;

/**
 * One step for each long video on autopilot (cron): write, render within the
 * budget, then prepare its publication. The quote is held to the brand's
 * ceiling before the chapters are paid for; above, the video waits for Ben
 * and says it.
 */
export async function advanceAutopilotLongVideos(now = new Date()): Promise<number> {
  const rows = await prisma.longVideo.findMany({ where: { status: { in: ["planned", "writing", "written", "ready"] } }, select: { id: true, brandId: true, status: true, error: true, plan: true, estimate: true, publication: true }, take: 10 });
  let moved = 0;
  for (const row of rows) {
    const auto = (row.plan as unknown as LongPlan & { autopilot?: { by: string; networks: Network[] | null } }).autopilot;
    if (!auto) continue;
    if (row.status !== "ready") {
      const quote = (row.estimate as unknown as LongEstimate).knownUsd;
      const allowed = await gateSpend({ brand: row.brandId, usd: quote, what: "vidéo longue (devis)", by: auto.by, kind: "long", longVideoId: row.id, record: false }, now);
      if (!allowed.ok) {
        const error = `Devis de ${quote} USD : ${allowed.error}`.slice(0, 300);
        if (row.error !== error) await prisma.longVideo.update({ where: { id: row.id }, data: { error } });
        continue;
      }
    }
    if (row.status === "planned" || row.status === "writing") {
      if (((row.plan as unknown as LongPlan).attempts ?? 0) >= LONG_ATTEMPTS) continue;
      await continueLong(row.id, now);
    } else if (row.status === "written") await renderLongVideo(row.id, { acceptCost: true, by: auto.by }, now).catch(() => null);
    // Made for an order that names no network of the studio: it is delivered (lib/studio/orders-server.ts), not published from here.
    else if (!row.publication && !(orderIdOf(auto.by) && !auto.networks?.length)) await preparePublication({ longVideoId: row.id }, { by: auto.by, networks: auto.networks }, now).catch(() => null);
    else continue;
    moved++;
  }
  return moved;
}
