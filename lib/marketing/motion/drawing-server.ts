import Anthropic from "@anthropic-ai/sdk";
import { Prisma } from "@prisma/client";

import type { UsageLike } from "@/lib/ai-usage";
import { aiSpendThisMonth, recordAiUsage } from "@/lib/ai-usage-server";
import { prisma } from "@/lib/db";
import { reportIntegrationError } from "@/lib/integration-alerts-server";

import { BATCH_ROUNDS, DRAWING_KEY, type DrawingBatch, type DrawingSettings, askedPrice, drawingKey, resolveDrawing, waitingWords } from "./drawing";
import { undrawn } from "./film";
import { MOTION_FORMATS, type MotionFormat, type Storyboard } from "./storyboard";

/** Who draws, as Ben set it (Studio vidéo). */
export async function loadDrawing(): Promise<DrawingSettings> {
  try {
    return resolveDrawing((await prisma.siteSetting.findUnique({ where: { key: DRAWING_KEY } }))?.value);
  } catch {
    return resolveDrawing(null);
  }
}
export async function saveDrawing(value: unknown): Promise<DrawingSettings> {
  const settings = resolveDrawing(value);
  await prisma.siteSetting.upsert({ where: { key: DRAWING_KEY }, create: { key: DRAWING_KEY, value: settings }, update: { value: settings } });
  return settings;
}

/** Who draws this video: a chapter goes by the quote that was accepted, any other video by the setting. */
export async function drawingModelOf(row: { longVideoId: number | null }): Promise<string> {
  if (!row.longVideoId) return (await loadDrawing()).short;
  const long = await prisma.longVideo.findUnique({ where: { id: row.longVideoId }, select: { plan: true } });
  return (long?.plan as { drawing?: string } | null)?.drawing ?? (await loadDrawing()).long;
}

const save = (id: number, batch: DrawingBatch | null, storyboard?: Storyboard) =>
  prisma.marketingAnimation.update({ where: { id }, data: { drawingBatch: batch ? (batch as unknown as Prisma.InputJsonValue) : Prisma.DbNull, ...(storyboard ? { storyboard: JSON.stringify(storyboard) } : {}) } });

/** `sent`, `waiting`: come back later; `drawn`: some came in, go on at once; `stopped`: nothing more will come by itself. */
export type BatchStep = { state: "sent" | "waiting" | "drawn" | "stopped"; message: string };

/**
 * One step of a chapter's drawings, asked for in one batch at half the price
 * (Ben, 26/12): the plans still to draw are sent together; once the batch is
 * over, every drawing that holds is kept, and only the plans that are missing
 * or refused by the dry run are asked again, a few times at most. The caller
 * holds the row (server.ts advanceFilm): one batch at a time.
 */
export async function drawInBatch(id: number, now = new Date()): Promise<BatchStep> {
  const row = (await prisma.marketingAnimation.findUnique({ where: { id } }))!;
  const batch = row.drawingBatch as unknown as DrawingBatch | null;
  return batch?.id ? collect(row, { ...batch, id: batch.id }, now) : send(row, batch, now);
}

type Row = { id: number; storyboard: string; format: string; kind: string; title: string; brandVersionId: number | null; longVideoId: number | null };
const formatOf = (row: Row) => (row.format in MOTION_FORMATS ? row.format : "landscape") as MotionFormat;

/** What the batches under way will cost, not counted in the month's spend until they come in. */
async function comingUsd(): Promise<number> {
  const rows = await prisma.marketingAnimation.findMany({ where: { drawingBatch: { not: Prisma.DbNull } }, select: { drawingBatch: true } });
  return rows.reduce((s, r) => s + (((r.drawingBatch as DrawingBatch | null)?.id && (r.drawingBatch as DrawingBatch).usd) || 0), 0);
}

async function send(row: Row, before: DrawingBatch | null, now: Date): Promise<BatchStep> {
  const { brandName, drawingParams } = await import("./free-code-server");
  const board = JSON.parse(row.storyboard) as Storyboard;
  const todo = undrawn(board);
  if (!todo.length) {
    if (before) await save(row.id, null);
    return { state: "drawn", message: "Tous les plans sont dessinés." };
  }
  const model = await drawingModelOf(row);
  const usd = askedPrice(model, true) * todo.length;
  const [spend, coming] = await Promise.all([aiSpendThisMonth(now), comingUsd()]);
  const left = spend.budgetUsd - spend.spentUsd - coming;
  if (left < usd) return { state: "stopped", message: `Budget IA du mois : il reste ${Math.max(0, left).toFixed(2)} USD et ces ${todo.length} dessins en demandent environ ${usd.toFixed(2)}. Relevez-le dans Garde-fous, puis relancez : tout ce qui est fait est gardé.` };
  const faults = new Map((before?.faults ?? []).map((f) => [f.index, f]));
  const client = new Anthropic();
  let made: { id: string };
  try {
    // Never sent twice by the SDK itself: a batch whose answer was lost would be paid for without being read.
    made = await client.messages.batches.create({
      requests: todo.map((index) => {
        const f = faults.get(index);
        return { custom_id: `plan-${index}`, params: drawingParams({ storyboard: board, index, format: formatOf(row), brand: brandName(row), model, ...(f ? { previous: f.code, fault: f.error } : {}) }) };
      }),
    }, { timeout: 90_000, maxRetries: 0 });
  } catch (e) {
    await reportIntegrationError("anthropic", e);
    // Refused because it is busy: nothing was taken, the next tick asks again.
    const status = e instanceof Anthropic.APIError ? e.status : undefined;
    if (status === 429 || status === 529) return { state: "waiting", message: "Claude est très demandé : les dessins sont redemandés dans quelques minutes." };
    return { state: "stopped", message: "Claude n'a pas pris la demande de dessins. Relancez : tout ce qui est fait est gardé." };
  }
  const batch: DrawingBatch = { id: made.id, model, at: now.toISOString(), round: (before?.round ?? 0) + 1, usd, plans: todo.map((index) => ({ index, key: drawingKey(board.scenes[index]!) })) };
  try {
    await save(row.id, batch);
  } catch (e) {
    // Without its number the batch could never be read: it is given up before it costs.
    await client.messages.batches.cancel(made.id).catch(() => undefined);
    throw e;
  }
  return { state: "sent", message: `${todo.length} dessins demandés à Claude en différé, à moitié prix : une heure le plus souvent, un jour au plus. La suite part toute seule.` };
}

const ADDED = ["input_tokens", "output_tokens", "cache_read_input_tokens", "cache_creation_input_tokens"] as const;

async function collect(row: Row, batch: DrawingBatch & { id: string }, now: Date): Promise<BatchStep> {
  const { attributionOf, readDrawing } = await import("./free-code-server");
  const board = JSON.parse(row.storyboard) as Storyboard;
  const waiting: BatchStep = { state: "waiting", message: `${waitingWords(batch, now)}, à moitié prix : une heure le plus souvent, un jour au plus. La suite part toute seule.` };
  const asked = new Map(batch.plans.map((p) => [p.index, p.key]));
  const codes = new Map<number, string>();
  const faults: NonNullable<DrawingBatch["faults"]> = [];
  const usage: Record<(typeof ADDED)[number], number> = { input_tokens: 0, output_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 };
  let answers = 0;
  let wrong = "";
  try {
    const { messages } = new Anthropic();
    if ((await messages.batches.retrieve(batch.id)).processing_status !== "ended") return waiting;
    for await (const { custom_id, result } of await messages.batches.results(batch.id)) {
      const index = Number(custom_id.replace("plan-", ""));
      if (result.type === "errored" && /invalid_request|not_found|authentication|permission|billing/.test(result.error.error.type)) wrong = result.error.error.message;
      if (result.type !== "succeeded") continue;
      answers++;
      for (const k of ADDED) usage[k] += result.message.usage[k] ?? 0;
      const scene = board.scenes[index];
      // Drawn meanwhile, or its words changed: that plan keeps what it has.
      if (!scene || (scene.type !== "free" && scene.type !== "cta") || scene.code || asked.get(index) !== drawingKey(scene)) continue;
      const r = readDrawing(result.message, board, index, formatOf(row));
      if (r.ok) codes.set(index, r.code);
      else faults.push({ index, error: r.error.slice(0, 400), code: r.code.slice(0, 12_000) });
    }
  } catch (e) {
    // Its results are kept 29 days at Anthropic: a reading that fails is made again. A batch that is no longer there is asked again.
    if (!(e instanceof Anthropic.NotFoundError)) {
      await reportIntegrationError("anthropic", e);
      return waiting;
    }
  }
  const next: Storyboard = codes.size ? { ...board, scenes: board.scenes.map((s, i) => (codes.has(i) ? { ...s, code: codes.get(i)! } : s)) as Storyboard["scenes"] } : board;
  const missing = undrawn(next).length;
  const over = missing > 0 && (batch.round >= BATCH_ROUNDS || Boolean(wrong));
  // What came in is kept first, then counted.
  await save(row.id, missing && !over ? { id: null, model: batch.model, at: batch.at, round: batch.round, usd: 0, plans: [], faults } : null, codes.size ? next : undefined);
  if (answers) await recordAiUsage("free_scenes", { model: batch.model, usage: usage satisfies UsageLike, batch: true, calls: answers }, now, await attributionOf(row.id, row));
  if (over) return { state: "stopped", message: `${missing} plan${missing > 1 ? "s" : ""} sans dessin${wrong ? ` : ${wrong.slice(0, 120)}` : ` après ${batch.round} essais`}. Relancez : seuls ceux-là seront redemandés.` };
  return { state: "drawn", message: `${codes.size} plan${codes.size > 1 ? "s" : ""} dessiné${codes.size > 1 ? "s" : ""}${missing ? `, ${missing} à redemander` : ""}.` };
}
