import Anthropic from "@anthropic-ai/sdk";

import { type AiFeature, type UsageLike } from "@/lib/ai-usage";
import { aiBudgetGate, recordAiUsage } from "@/lib/ai-usage-server";
import { prisma } from "@/lib/db";

import { WRITER_KEY, type WriterSettings, chooseWriter, resolveWriterSettings } from "./writer-settings";

/**
 * The one place the Studio's texts are written (posts, subject ideas,
 * follow-ups): with Claude or with ChatGPT, as Ben chose (Ben, 30/11). The
 * callers give the instructions and the schema; they read back a text and
 * say what a refusal or a cut answer means for them. Every call is priced
 * and counted in the monthly AI budget, whichever provider answers.
 */

export type WriteInput = {
  feature: AiFeature;
  system: string;
  prompt: string;
  maxTokens: number;
  effort: "low" | "medium";
  /** A JSON schema the answer must follow (strict: every property required, no extras). */
  json?: { name: string; schema: Record<string, unknown> };
  /** What to say when the call fails for a reason we cannot name. */
  failure: string;
};

export type WriteResult =
  | { ok: true; text: string; provider: "claude" | "openai"; model: string }
  | { ok: false; kind: "config" | "budget" | "refusal" | "max_tokens" | "api"; error: string };

export async function loadWriterSettings(): Promise<WriterSettings> {
  const row = await prisma.siteSetting.findUnique({ where: { key: WRITER_KEY } }).catch(() => null);
  return resolveWriterSettings(row?.value);
}

export async function saveWriterSettings(value: unknown): Promise<WriterSettings> {
  const parsed = resolveWriterSettings(value);
  await prisma.siteSetting.upsert({ where: { key: WRITER_KEY }, create: { key: WRITER_KEY, value: parsed }, update: { value: parsed } });
  return parsed;
}

export async function writeText(input: WriteInput): Promise<WriteResult> {
  const choice = chooseWriter(await loadWriterSettings(), process.env);
  if (!choice.ok) return { ok: false, kind: "config", error: choice.error };
  const gate = await aiBudgetGate(input.feature);
  if (!gate.ok) return { ok: false, kind: "budget", error: gate.error };
  return choice.provider === "claude" ? writeWithClaude(input, choice.model) : writeWithOpenai(input, choice.model);
}

async function writeWithClaude(input: WriteInput, model: string): Promise<WriteResult> {
  try {
    const client = new Anthropic();
    const response = await client.beta.messages.create({
      model,
      max_tokens: input.maxTokens,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: [{ type: "text", text: input.system, cache_control: { type: "ephemeral" } }],
      output_config: { effort: input.effort, ...(input.json ? { format: { type: "json_schema" as const, schema: input.json.schema } } : {}) },
      messages: [{ role: "user", content: input.prompt }],
    });
    await recordAiUsage(input.feature, response);
    if (response.stop_reason === "refusal") return { ok: false, kind: "refusal", error: "Le modèle a refusé cette demande." };
    if (response.stop_reason === "max_tokens") return { ok: false, kind: "max_tokens", error: "Réponse coupée. Réessayez." };
    const text = response.content.filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text").map((b) => b.text).join("");
    return { ok: true, text, provider: "claude", model };
  } catch (error) {
    if (error instanceof Anthropic.APIError) {
      console.error(`[writer] Claude API ${error.status}: ${error.message}`);
      return { ok: false, kind: "api", error: `Le service d'IA a répondu ${error.status}. Réessayez dans un instant.` };
    }
    console.error("[writer]", error);
    return { ok: false, kind: "api", error: input.failure };
  }
}

const OPENAI_BASE = (process.env.OPENAI_BASE_URL ?? "https://api.openai.com").replace(/\/$/, "");

type OpenaiResponse = {
  choices?: Array<{ finish_reason?: string; message?: { content?: string | null; refusal?: string | null } }>;
  usage?: { prompt_tokens?: number; completion_tokens?: number; prompt_tokens_details?: { cached_tokens?: number } };
  model?: string;
  error?: { message?: string; code?: string; type?: string };
};

/** OpenAI usage in the shape the budget counts (cached input priced apart). Pure, tested. */
export function openaiUsage(usage: OpenaiResponse["usage"]): UsageLike {
  const cached = usage?.prompt_tokens_details?.cached_tokens ?? 0;
  return { input_tokens: Math.max(0, (usage?.prompt_tokens ?? 0) - cached), output_tokens: usage?.completion_tokens ?? 0, cache_read_input_tokens: cached };
}

/** What a refused OpenAI call means for Ben, without ever echoing the key. Pure, tested. */
export function openaiErrorMessage(status: number, body: OpenaiResponse | null): string {
  if (status === 401) return "OpenAI refuse la clé : vérifiez OPENAI_API_KEY sur Vercel.";
  if (status === 429 && body?.error?.code === "insufficient_quota") return "OpenAI : plus de crédit sur ce compte. Ajoutez du solde sur platform.openai.com › Billing, ou choisissez Claude.";
  if (status === 429) return "OpenAI : trop de demandes à la fois. Réessayez dans une minute.";
  if (status === 404 || body?.error?.code === "model_not_found") return "OpenAI ne trouve pas ce modèle : vérifiez son nom (Studio › Rédaction, ou OPENAI_MODEL).";
  if (status === 400) return `OpenAI a refusé la demande : ${(body?.error?.message ?? "requête invalide").slice(0, 160)}`;
  return `OpenAI a répondu ${status}. Réessayez dans un instant.`;
}

async function writeWithOpenai(input: WriteInput, model: string): Promise<WriteResult> {
  try {
    const res = await fetch(`${OPENAI_BASE}/v1/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        max_completion_tokens: input.maxTokens,
        messages: [{ role: "system", content: input.system }, { role: "user", content: input.prompt }],
        ...(input.json ? { response_format: { type: "json_schema", json_schema: { name: input.json.name, strict: true, schema: input.json.schema } } } : {}),
      }),
      signal: AbortSignal.timeout(240_000),
    });
    const body = (await res.json().catch(() => null)) as OpenaiResponse | null;
    if (!res.ok) {
      console.error(`[writer] OpenAI ${res.status}: ${body?.error?.code ?? body?.error?.type ?? ""}`);
      return { ok: false, kind: "api", error: openaiErrorMessage(res.status, body) };
    }
    await recordAiUsage(input.feature, { model, usage: openaiUsage(body?.usage) });
    const choice = body?.choices?.[0];
    if (choice?.message?.refusal || choice?.finish_reason === "content_filter") return { ok: false, kind: "refusal", error: "Le modèle a refusé cette demande." };
    if (choice?.finish_reason === "length") return { ok: false, kind: "max_tokens", error: "Réponse coupée. Réessayez." };
    const text = (choice?.message?.content ?? "").trim();
    return text ? { ok: true, text, provider: "openai", model } : { ok: false, kind: "api", error: input.failure };
  } catch (error) {
    console.error("[writer] OpenAI", error instanceof Error ? error.name : error);
    return { ok: false, kind: "api", error: input.failure };
  }
}
