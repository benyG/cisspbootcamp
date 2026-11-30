import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  siteSetting: { findUnique: vi.fn(async () => null as unknown), upsert: vi.fn(async () => ({})) },
  actionLog: { findMany: vi.fn(async () => [] as unknown[]), create: vi.fn(async () => ({})), findFirst: vi.fn(async () => null) },
}));
vi.mock("@/lib/db", () => ({ prisma: db }));
vi.mock("@/lib/env", () => ({ env: { NEXT_PUBLIC_APP_URL: "https://x.test", ADMIN_EMAIL: "ben@x.test" } }));
vi.mock("@/lib/guardrails-server", () => ({ loadGuardrails: vi.fn(async () => ({ aiBudgetUsd: 30 })) }));
vi.mock("@/lib/messaging/email", () => ({ sendEmail: vi.fn(async () => ({})) }));
const create = vi.fn();
vi.mock("@anthropic-ai/sdk", () => {
  class APIError extends Error { status = 500; }
  class Anthropic { beta = { messages: { create } }; static APIError = APIError; }
  return { default: Anthropic };
});

import { openaiErrorMessage, openaiUsage, writeText } from "@/lib/ai/writer";
import { chooseWriter, resolveWriterSettings } from "@/lib/ai/writer-settings";

describe("choix de l'IA de rédaction", () => {
  it("par défaut : Claude, le premier modèle ; une valeur illisible revient là", () => {
    expect(resolveWriterSettings(undefined)).toEqual({ provider: "claude", claudeModel: "claude-opus-5-5", openaiModel: "" });
    expect(resolveWriterSettings({ provider: "gemini" }).provider).toBe("claude");
  });

  it("Claude exige sa clé ; ChatGPT exige sa clé puis un modèle (réglage, sinon variable)", () => {
    const claude = resolveWriterSettings({ provider: "claude", claudeModel: "claude-sonnet-5-5" });
    expect(chooseWriter(claude, {})).toMatchObject({ ok: false });
    expect(chooseWriter(claude, { ANTHROPIC_API_KEY: "k" })).toEqual({ ok: true, provider: "claude", model: "claude-sonnet-5-5" });
    const openai = resolveWriterSettings({ provider: "openai" });
    expect(chooseWriter(openai, {})).toMatchObject({ ok: false, error: expect.stringContaining("OPENAI_API_KEY") });
    expect(chooseWriter(openai, { OPENAI_API_KEY: "k" })).toMatchObject({ ok: false, error: expect.stringContaining("modèle") });
    expect(chooseWriter(openai, { OPENAI_API_KEY: "k", OPENAI_MODEL: "gpt-x" })).toEqual({ ok: true, provider: "openai", model: "gpt-x" });
    expect(chooseWriter({ ...openai, openaiModel: "mon-modele" }, { OPENAI_API_KEY: "k", OPENAI_MODEL: "gpt-x" })).toMatchObject({ model: "mon-modele" });
  });

  it("refuse un nom de modèle qui n'en est pas un", () => {
    expect(resolveWriterSettings({ provider: "openai", openaiModel: "gpt 5; rm -rf" })).toEqual({ provider: "claude", claudeModel: "claude-opus-5-5", openaiModel: "" });
  });

  it("compte l'entrée en cache à part et traduit les refus d'OpenAI sans rien révéler", () => {
    expect(openaiUsage({ prompt_tokens: 1000, completion_tokens: 200, prompt_tokens_details: { cached_tokens: 400 } })).toEqual({ input_tokens: 600, output_tokens: 200, cache_read_input_tokens: 400 });
    expect(openaiErrorMessage(401, null)).toContain("OPENAI_API_KEY");
    expect(openaiErrorMessage(429, { error: { code: "insufficient_quota" } })).toContain("crédit");
    expect(openaiErrorMessage(404, null)).toContain("modèle");
  });
});

describe("écrire avec ChatGPT", () => {
  const input = { feature: "studio" as const, system: "Sois bref.", prompt: "Bonjour", maxTokens: 500, effort: "low" as const, json: { name: "x", schema: { type: "object" } }, failure: "échec" };
  beforeEach(() => {
    db.siteSetting.findUnique.mockResolvedValue({ value: { provider: "openai", openaiModel: "gpt-test" } });
    process.env.OPENAI_API_KEY = "sk-test";
    create.mockReset();
  });
  afterEach(() => { delete process.env.OPENAI_API_KEY; vi.unstubAllGlobals(); });

  it("envoie le modèle choisi, le schéma strict, et n'appelle pas Claude", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ choices: [{ finish_reason: "stop", message: { content: "{\"a\":1}" } }], usage: { prompt_tokens: 10, completion_tokens: 5 } }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const r = await writeText(input);
    expect(r).toEqual({ ok: true, text: "{\"a\":1}", provider: "openai", model: "gpt-test" });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.openai.com/v1/chat/completions");
    const body = JSON.parse(String(init.body));
    expect(body.model).toBe("gpt-test");
    expect(body.max_completion_tokens).toBe(500);
    expect(body.response_format.json_schema.strict).toBe(true);
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer sk-test");
    expect(create).not.toHaveBeenCalled();
    expect(db.actionLog.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ type: "ai_usage", payload: expect.objectContaining({ feature: "studio", model: "gpt-test" }) }) }));
  });

  it("une réponse coupée, un refus et un compte sans crédit donnent un message clair", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ choices: [{ finish_reason: "length", message: { content: "{" } }] }), { status: 200 })));
    expect(await writeText(input)).toMatchObject({ ok: false, kind: "max_tokens" });
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ choices: [{ finish_reason: "stop", message: { refusal: "non", content: null } }] }), { status: 200 })));
    expect(await writeText(input)).toMatchObject({ ok: false, kind: "refusal" });
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: { code: "insufficient_quota" } }), { status: 429 })));
    expect(await writeText(input)).toMatchObject({ ok: false, kind: "api", error: expect.stringContaining("crédit") });
  });

  it("sans clé ChatGPT, ne tente rien", async () => {
    delete process.env.OPENAI_API_KEY;
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    expect(await writeText(input)).toMatchObject({ ok: false, kind: "config" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
