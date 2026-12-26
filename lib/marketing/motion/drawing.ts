import { createHash } from "node:crypto";

import { z } from "zod";

import { priceOf } from "@/lib/ai-usage";

import type { Scene } from "./storyboard";

/**
 * Who draws the plans, and at what price (Ben, 26/12: « jouer sur le
 * modèle »). Claude Opus keeps writing the stories; the drawings, nearly all
 * of a video's cost, are Claude Sonnet's, at half the price. A long video's
 * drawings are also asked for later rather than at once (Message Batches:
 * half the price again, an hour most often, a day at most); a short's stay
 * live. Pure. Tested.
 */
export const DRAWING_MODELS = ["claude-sonnet-5-6", "claude-opus-5-5"] as const;
export type DrawingModel = (typeof DRAWING_MODELS)[number];
export const DRAWING_LABEL: Record<DrawingModel, string> = { "claude-sonnet-5-6": "Claude Sonnet", "claude-opus-5-5": "Claude Opus" };
/** The model the drawings' price was estimated on. */
const REFERENCE: DrawingModel = "claude-opus-5-5";

export const DRAWING_KEY = "video-drawing";
const model = z.enum(DRAWING_MODELS).catch(DRAWING_MODELS[0]);
export const drawingSettingsSchema = z.object({ short: model.default(DRAWING_MODELS[0]), long: model.default(DRAWING_MODELS[0]) });
export type DrawingSettings = z.infer<typeof drawingSettingsSchema>;
/** A stored value (or nothing, or something unreadable) → who draws. */
export function resolveDrawing(raw: unknown): DrawingSettings {
  const parsed = drawingSettingsSchema.safeParse(raw ?? {});
  return parsed.success ? parsed.data : drawingSettingsSchema.parse({});
}

/** What a batch costs of the live price. */
export const BATCH_RATE = 0.5;
/** One drawing asked live from the reference model, estimated on 26/12: none made with the method was measured yet. */
const ASKED_USD = 0.125;
/** Drawings asked again per plan kept: refused by the dry run (in the same way as the first), and after the look at the real pictures (always live). */
const AGAIN = { dryRun: 0.1, look: 0.1 };

/** One drawing asked, what it costs with this model. `asked`: what one really cost lately, brought back to the reference model, live. */
export function askedPrice(m: string, batch: boolean, asked: number | null = null): number {
  return (asked ?? ASKED_USD) * (priceOf(m).output / priceOf(REFERENCE).output) * (batch ? BATCH_RATE : 1);
}
/** One plan of the finished video, its second tries included. */
export function planPrice(m: string, batch: boolean, asked: number | null = null): number {
  return askedPrice(m, batch, asked) * (1 + AGAIN.dryRun) + askedPrice(m, false, asked) * AGAIN.look;
}
/** What the last drawings cost each, as if all had been asked live from the reference model; null while too few have been made to tell. */
export function measuredPrice(payloads: Array<{ usd?: unknown; model?: unknown; batch?: unknown; calls?: unknown } | null>): number | null {
  let calls = 0;
  let usd = 0;
  for (const p of payloads) {
    if (typeof p?.usd !== "number") continue;
    calls += Math.max(1, Number(p.calls) || 1);
    usd += p.usd / (p.batch ? BATCH_RATE : 1) / (priceOf(String(p.model ?? "")).output / priceOf(REFERENCE).output);
  }
  return calls < 20 ? null : usd / calls;
}

/**
 * The drawings of a chapter asked for in one batch, kept on its row: the
 * batch at Anthropic (null between two), who draws, when, and for each plan
 * a key of what it must show, so a drawing is never put on a plan that
 * changed meanwhile. `faults`: what the dry run refused, told to the next try.
 */
export type DrawingBatch = { id: string | null; model: string; at: string; round: number; usd: number; plans: Array<{ index: number; key: string }>; faults?: Array<{ index: number; error: string; code: string }> };
/** Tries before a chapter stops and says it. */
export const BATCH_ROUNDS = 3;

/** What a drawing shows: its words, its voice, what is asked for, its clip. The other plans do not count. */
export function drawingKey(scene: Scene): string {
  const s = scene as Scene & { text?: string; keyword?: string; button?: string; url?: string };
  return createHash("sha256").update(JSON.stringify([s.type, s.text ?? "", s.keyword ?? "", s.button ?? "", s.url ?? "", s.audio?.line ?? "", s.beat?.see ?? "", s.clip ?? s.image ?? null])).digest("hex").slice(0, 16);
}

/** « 23 dessins demandés il y a 12 min ». */
export function waitingWords(batch: Pick<DrawingBatch, "at" | "plans">, now = new Date()): string {
  const min = Math.max(0, Math.round((now.getTime() - new Date(batch.at).getTime()) / 60_000));
  const n = batch.plans.length;
  return `${n} dessin${n > 1 ? "s" : ""} demandé${n > 1 ? "s" : ""} à Claude ${min < 1 ? "à l'instant" : min < 60 ? `il y a ${min} min` : `il y a ${Math.floor(min / 60)} h ${String(min % 60).padStart(2, "0")}`}`;
}
