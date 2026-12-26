import { runInNewContext } from "node:vm";

import Anthropic from "@anthropic-ai/sdk";

import { type AiAttribution, aiBudgetGate, recordAiUsage } from "@/lib/ai-usage-server";
import { prisma } from "@/lib/db";
import { reportIntegrationError } from "@/lib/integration-alerts-server";
import { MARKETING_MODEL } from "@/lib/marketing/ai";
import { orderMission } from "@/lib/studio/orders";
import { orderOf } from "@/lib/studio/orders-store";

import type { DrawingBatch } from "./drawing";
import { drawingModelOf } from "./drawing-server";
import { freeIndex, freeLoopGuard, guardFreeCode } from "./free-guard";
import { filmDrawingRules, filmPlanBrief, isFilm } from "./film";
import { FREE_CODE_SYSTEM, type WordTime, freeCodeProblems, wordTimes } from "./free-scene";
import { MOTION_FORMATS, type MotionFormat, type Scene, type Storyboard, storyboardSchema } from "./storyboard";

/**
 * The code of the free plans (mission 2, piste 12), written by Claude (the
 * technical montage is Claude's, Ben 16/12). In a film (film.ts) every plan
 * is drawn this way, on the whole frame, knowing the plans around it and the
 * real length of its line. Each code is refused if it names anything outside the canvas, then run dry in
 * an empty sandbox at the start, the middle and the end of its plan with a
 * fake canvas: an error or a slow frame and it is written again once, else
 * the plan keeps its template.
 */

/** The model that writes the code of a free plan among templates (the former videos). A film's plans: drawing.ts. */
export const FREE_CODE_MODEL = MARKETING_MODEL;
const DRY_RUN_MS = 150;

/** A canvas that accepts every call and every property, for the dry run. */
function fakeContext(): unknown {
  const gradient = { addColorStop: () => undefined };
  const target: Record<string | symbol, unknown> = {};
  return new Proxy(target, {
    get: (t, key) => {
      if (key in t) return t[key];
      if (key === "measureText") return (s: string) => ({ width: String(s).length * 10, actualBoundingBoxAscent: 10, actualBoundingBoxDescent: 3 });
      if (key === "createLinearGradient" || key === "createRadialGradient" || key === "createConicGradient" || key === "createPattern") return () => gradient;
      if (key === "getLineDash") return () => [];
      if (key === "canvas") return { width: 1080, height: 1920 };
      return () => undefined;
    },
    set: (t, key, value) => {
      t[key] = value;
      return true;
    },
  });
}

/** Runs the code dry at three moments of its plan; the first error, or null when it holds. */
export function dryRun(code: string, plan: { seconds: number; text: string; keyword: string; words: WordTime[] }, size = { w: 1080, h: 1920 }): string | null {
  const guarded = guardFreeCode(code);
  if (!guarded.ok) return guarded.problems.join(" ");
  for (const t of [0, plan.seconds / 2, plan.seconds]) {
    const api = {
      ctx: fakeContext(),
      w: size.w,
      h: size.h,
      u: size.w / 1080,
      t,
      duration: plan.seconds,
      p: t / plan.seconds,
      palette: { background: "#071A33", surface: "#14324F", text: "#FFFFFF", muted: "rgba(255,255,255,0.7)", accent: "#17B890", accentAlt: "#0F8E73" },
      fonts: { display: "Inter Tight", text: "Inter", mono: "Inter" },
      footage: () => true,
      logo: () => 100,
      text: plan.text,
      keyword: plan.keyword,
      words: plan.words,
      at: (w: string, fallback = 0) => plan.words.find((x) => x.word.toLowerCase().startsWith(w.toLowerCase()))?.at ?? fallback,
      ease: (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3),
      clamp: (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x)),
    };
    try {
      // The rewritten code, in a context that cannot compile code from text; the timeout stops a loop.
      runInNewContext(`(function (api, __g) { "use strict";\n${guarded.code}\n})(api, __g);`, { api, __k: freeIndex, __g: freeLoopGuard() }, { timeout: DRY_RUN_MS, contextCodeGeneration: { strings: false, wasm: false } });
    } catch (error) {
      return `À ${t.toFixed(1)} s : ${error instanceof Error ? error.message : String(error)}`.slice(0, 300);
    }
  }
  return null;
}

/** One plan's code, from what it must show; written again once with the error when the dry run fails. */
export async function codeFreeScene(input: { scene: Extract<Scene, { type: "free" }>; format: MotionFormat; brand: string; attribution?: AiAttribution }, now = new Date()): Promise<{ ok: true; code: string } | { ok: false; error: string }> {
  const gate = await aiBudgetGate("free_scenes", now);
  if (!gate.ok) return gate;
  const { width, height } = MOTION_FORMATS[input.format];
  const words = input.scene.audio?.line ? wordTimes(input.scene.audio.line, Math.max(1, input.scene.seconds - 0.6)) : [];
  const brief = [
    `Marque : ${input.brand}. Cadre : ${width}×${height} (${input.format}). Durée du plan : ${input.scene.seconds} s.`,
    `Phrase à l'écran (api.text) : « ${input.scene.text} »${input.scene.keyword ? `, mot fort : « ${input.scene.keyword} »` : ""}.`,
    `Ce que l'animation doit montrer : ${input.scene.beat?.see || input.scene.beat?.action || input.scene.text}`,
    input.scene.audio?.line ? `La voix dit : « ${input.scene.audio.line} » (api.words donne l'instant de chaque mot).` : "Pas de voix sur ce plan : rythme les apparitions sur api.p.",
  ].join("\n");
  const client = new Anthropic();
  let error: string | null = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await client.messages.create({
        model: FREE_CODE_MODEL,
        max_tokens: 6000,
        system: FREE_CODE_SYSTEM,
        output_config: { effort: "medium", format: { type: "json_schema", schema: { type: "object", additionalProperties: false, required: ["code"], properties: { code: { type: "string" } } } } },
        messages: [{ role: "user", content: error ? `${brief}\n\nTon code précédent a échoué : ${error}\nCorrige-le.` : brief }],
      });
      // A mission's code is billed to the mission (its cost, production-mission.v1), a stored brand's to that brand.
      await recordAiUsage("free_scenes", response, now, input.attribution);
      if (response.stop_reason === "refusal" || response.stop_reason === "max_tokens") return { ok: false, error: "Code de la scène libre inexploitable." };
      const text = response.content.filter((b): b is Anthropic.TextBlock => b.type === "text").map((b) => b.text).join("");
      const code = String((JSON.parse(text) as { code?: unknown }).code ?? "");
      error = dryRun(code, { seconds: input.scene.seconds, text: input.scene.text, keyword: input.scene.keyword, words }, { w: width, h: height });
      if (!error) return { ok: true, code };
    } catch (e) {
      await reportIntegrationError("anthropic", e);
      return { ok: false, error: "Claude n'a pas pu écrire la scène libre." };
    }
  }
  return { ok: false, error: `La scène libre reste sur son gabarit : ${error}` };
}

/**
 * Who pays for a video's free plans (recette 16/12): a mission's video bills
 * its mission (cost of production-mission.v1), a stored brand's video its
 * brand, as the other AI calls made for them; our own videos, nobody.
 */
export async function attributionOf(id: number, row: { kind: string; brandVersionId: number | null; createdBy?: string }): Promise<AiAttribution | undefined> {
  // Made for an order: its cost is told to whoever ordered it.
  const order = await orderOf(row.createdBy);
  if (order) return { brand: order.brandId, mission: orderMission(order.id) };
  if (row.kind !== "ext") return undefined;
  const mission = await prisma.productionMission.findUnique({ where: { animationId: id }, select: { missionId: true, targetBrand: true } });
  if (mission) return { brand: mission.targetBrand, mission: mission.missionId };
  if (!row.brandVersionId) return undefined;
  const v = await prisma.brandVersion.findUnique({ where: { id: row.brandVersionId }, select: { brand: { select: { brandId: true } } } });
  return v ? { brand: v.brand.brandId, mission: `brand-${v.brand.brandId}` } : undefined;
}

/** What a film's plan is asked with: the same live and in a batch. `previous` and `fault`: its drawing is made again because of what was seen. */
export function drawingParams(input: { storyboard: Storyboard; index: number; format: MotionFormat; brand: string; model: string; previous?: string; fault?: string }): Anthropic.MessageCreateParamsNonStreaming {
  const scene = input.storyboard.scenes[input.index]!;
  const brief = filmPlanBrief(input.storyboard, input.index, input.brand, Boolean(scene.clip || scene.image));
  return {
    model: input.model,
    max_tokens: 14_000,
    system: `${FREE_CODE_SYSTEM}\n\n${filmDrawingRules(input.format)}`,
    output_config: { effort: "medium", format: { type: "json_schema", schema: { type: "object", additionalProperties: false, required: ["code"], properties: { code: { type: "string" } } } } },
    messages: [{ role: "user", content: input.fault ? `${brief}\n\nTON DESSIN PRÉCÉDENT :\n${input.previous || "(aucun)"}\n\nCe qui ne va pas : ${input.fault}\nCorrige-le et rends le code entier.` : brief }],
  };
}

/** The drawing in Claude's answer, once it has run dry; otherwise what to tell the next try, with the code to correct. */
export function readDrawing(response: Pick<Anthropic.Message, "stop_reason" | "content">, storyboard: Storyboard, index: number, format: MotionFormat): { ok: true; code: string } | { ok: false; code: string; error: string; refused?: true } {
  const scene = storyboard.scenes[index]!;
  if (response.stop_reason === "refusal") return { ok: false, code: "", error: "Claude n'a pas dessiné ce plan.", refused: true };
  if (response.stop_reason === "max_tokens") return { ok: false, code: "", error: "Le code était trop long et s'est arrêté avant la fin : fais plus court." };
  let code: string;
  try {
    code = String((JSON.parse(response.content.filter((b): b is Anthropic.TextBlock => b.type === "text").map((b) => b.text).join("")) as { code?: unknown }).code ?? "");
  } catch {
    return { ok: false, code: "", error: "Ta réponse était illisible : rends seulement le code." };
  }
  const line = storyboard.noVoice ? "" : scene.audio?.line ?? "";
  const words = line ? wordTimes(line, storyboard.voice?.lines?.[index]?.seconds ?? Math.max(1, scene.seconds - 0.6)) : [];
  const { width, height } = MOTION_FORMATS[format];
  const problems = freeCodeProblems(code);
  const failed = problems.length ? problems.join(" ") : dryRun(code, { seconds: scene.seconds, text: "text" in scene ? scene.text : "", keyword: scene.type === "cta" ? scene.button : "keyword" in scene ? String(scene.keyword ?? "") : "", words }, { w: width, h: height });
  return failed ? { ok: false, code, error: failed } : { ok: true, code };
}

/**
 * One plan of a film: drawn on the whole frame, with what the plans around
 * it show, the real length of its line and whether its clip is there.
 * Asked live, twice at most.
 */
export async function codeFilmPlan(input: { storyboard: Storyboard; index: number; format: MotionFormat; brand: string; model: string; attribution?: AiAttribution; previous?: string; fault?: string }, now = new Date()): Promise<{ ok: true; code: string } | { ok: false; error: string }> {
  const gate = await aiBudgetGate("free_scenes", now);
  if (!gate.ok) return gate;
  const { storyboard, index, format } = input;
  const scene = storyboard.scenes[index]!;
  if (scene.type !== "free" && scene.type !== "cta") return { ok: false, error: "Ce plan n'est pas dessiné par Claude." };
  let code = input.previous ?? "";
  let error = input.fault ?? "";
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await new Anthropic().messages.create(drawingParams({ ...input, previous: code, fault: error }), { timeout: 130_000, maxRetries: 0 });
      await recordAiUsage("free_scenes", response, now, input.attribution);
      const r = readDrawing(response, storyboard, index, format);
      if (r.ok) return r;
      if (r.refused) return { ok: false, error: r.error };
      code = r.code || code;
      error = r.error;
    } catch (e) {
      await reportIntegrationError("anthropic", e);
      return { ok: false, error: "Claude n'a pas répondu pour ce plan." };
    }
  }
  return { ok: false, error: error.slice(0, 200) };
}

/** Who a video is made for, as its drawings are told. */
export const brandName = (row: { kind: string; title: string }) => (row.kind === "ia" ? "Bâtisseur IA" : row.kind === "cert" ? "CISSP Bootcamp" : row.title.split(" · ")[0] ?? "la marque");

/** The plans of a film that have no drawing yet, all at once, `most` of them at most. Each drawing is kept as soon as the pass is over. */
async function ensureFilmCode(id: number, storyboard: Storyboard, format: MotionFormat, brand: string, model: string, attribution: AiAttribution | undefined, now: Date, most: number): Promise<{ coded: number; failed: string[] }> {
  const todo = storyboard.scenes.flatMap((s, i) => ((s.type === "free" || s.type === "cta") && !s.code ? [i] : [])).slice(0, most);
  if (!todo.length) return { coded: 0, failed: [] };
  const drawn = await Promise.all(todo.map(async (index) => ({ index, r: await codeFilmPlan({ storyboard, index, format, brand, model, ...(attribution ? { attribution } : {}) }, now) })));
  const codes = new Map(drawn.flatMap(({ index, r }) => (r.ok ? [[index, r.code] as const] : [])));
  if (codes.size) await prisma.marketingAnimation.update({ where: { id }, data: { storyboard: JSON.stringify({ ...storyboard, scenes: storyboard.scenes.map((s, i) => (codes.has(i) ? { ...s, code: codes.get(i)! } : s)) }) } });
  return { coded: codes.size, failed: drawn.flatMap(({ index, r }) => (r.ok ? [] : [`plan ${index + 1} : ${r.error}`])) };
}

/** Writes the code of every free plan of a video that has none yet; the others keep theirs. A plan without code is drawn by its template. */
export async function ensureFreeCode(id: number, now = new Date(), most = Infinity): Promise<{ coded: number; failed: string[] }> {
  const row = await prisma.marketingAnimation.findUnique({ where: { id }, select: { storyboard: true, format: true, kind: true, title: true, brandVersionId: true, longVideoId: true, drawingBatch: true } });
  if (!row) return { coded: 0, failed: [] };
  const attribution = await attributionOf(id, row);
  const parsed = storyboardSchema.safeParse(JSON.parse(row.storyboard));
  if (!parsed.success) return { coded: 0, failed: [] };
  const format = (row.format in MOTION_FORMATS ? row.format : "vertical") as MotionFormat;
  const brand = brandName(row);
  if (isFilm(parsed.data)) {
    // Already asked for in a batch: asking again would pay for them twice.
    if ((row.drawingBatch as DrawingBatch | null)?.id) return { coded: 0, failed: ["les dessins sont déjà demandés à Claude en différé : ils arrivent seuls"] };
    return ensureFilmCode(id, parsed.data, format, brand, await drawingModelOf(row), attribution, now, most);
  }
  const scenes = [...parsed.data.scenes];
  let coded = 0;
  const failed: string[] = [];
  for (const [i, sc] of scenes.entries()) {
    if (sc.type !== "free" || sc.code) continue;
    const r = await codeFreeScene({ scene: sc, format, brand, ...(attribution ? { attribution } : {}) }, now);
    if (r.ok) {
      scenes[i] = { ...sc, code: r.code };
      coded++;
    } else failed.push(`plan ${i + 1} : ${r.error}`);
  }
  if (coded) await prisma.marketingAnimation.update({ where: { id }, data: { storyboard: JSON.stringify({ ...parsed.data, scenes }) } });
  return { coded, failed };
}
