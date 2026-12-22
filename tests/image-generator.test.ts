import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  siteSetting: { findUnique: vi.fn(async () => null as unknown), upsert: vi.fn(async () => ({})) },
  actionLog: { create: vi.fn(async () => ({})) },
}));
vi.mock("@/lib/db", () => ({ prisma: db }));
const alerts = vi.hoisted(() => ({ reportIntegrationError: vi.fn(async () => undefined) }));
vi.mock("@/lib/integration-alerts-server", () => alerts);
// No real MiniMax call: every image is billed (Ben, 19/12/2026).
const minimax = vi.hoisted(() => ({
  minimaxEnabled: vi.fn(() => true),
  generatePhoto: vi.fn(async () => ({ ok: true as const, bytes: new Uint8Array([0xff, 0xd8]), type: "image/jpeg", prompt: "p", model: "image-01" })),
}));
vi.mock("@/lib/minimax", () => minimax);

import { generateBrandPhoto } from "@/lib/media/image-generator";
import { DEFAULT_OPENAI_IMAGE_MODEL, chooseImageGenerator, resolveImageGenerator } from "@/lib/media/image-generator-settings";
import { openaiImageError, openaiImageSize } from "@/lib/openai-image";

describe("réglage du générateur d'images (Ben, 19/12/2026)", () => {
  it("par défaut et tant que Ben ne change rien : MiniMax", () => {
    expect(resolveImageGenerator(undefined)).toEqual({ provider: "minimax", openaiModel: "" });
    expect(resolveImageGenerator({ provider: "dall-e" })).toEqual({ provider: "minimax", openaiModel: "" });
    expect(chooseImageGenerator(resolveImageGenerator(undefined), { MINIMAX_API_KEY: "k" })).toEqual({ ok: true, provider: "minimax" });
  });

  it("OpenAI sans modèle saisi : gpt-image-2.5-flare ; avec un modèle : celui de Ben", () => {
    expect(DEFAULT_OPENAI_IMAGE_MODEL).toBe("gpt-image-2.5-flare");
    expect(chooseImageGenerator(resolveImageGenerator({ provider: "openai" }), { OPENAI_API_KEY: "k" })).toEqual({ ok: true, provider: "openai", model: "gpt-image-2.5-flare" });
    expect(chooseImageGenerator(resolveImageGenerator({ provider: "openai", openaiModel: "gpt-image-2.5-sunburst" }), { OPENAI_API_KEY: "k" })).toEqual({ ok: true, provider: "openai", model: "gpt-image-2.5-sunburst" });
  });

  it("sans clé OpenAI, dit laquelle manque ; refuse un nom qui n'est pas un modèle", () => {
    expect(chooseImageGenerator(resolveImageGenerator({ provider: "openai" }), {})).toMatchObject({ ok: false, error: expect.stringContaining("OPENAI_API_KEY") });
    expect(resolveImageGenerator({ provider: "openai", openaiModel: "gpt image; rm" })).toEqual({ provider: "minimax", openaiModel: "" });
  });

  it("taille standard selon le format, et refus traduits sans la clé", () => {
    expect(openaiImageSize("3:4")).toBe("1024x1536");
    expect(openaiImageSize("9:16")).toBe("1024x1536");
    expect(openaiImageSize("1:1")).toBe("1024x1024");
    expect(openaiImageSize("16:9")).toBe("1536x1024");
    expect(openaiImageError(401, null, "m")).toContain("OPENAI_API_KEY");
    expect(openaiImageError(404, null, "gpt-x")).toContain("gpt-x");
    expect(openaiImageError(400, { error: { message: "bad key sk-abcdef123456" } }, "m")).not.toContain("abcdef123456");
  });
});

describe("dessiner la photo avec le générateur choisi", () => {
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47]).toString("base64");
  beforeEach(() => {
    process.env.OPENAI_API_KEY = "sk-test";
    minimax.generatePhoto.mockClear();
    db.actionLog.create.mockClear();
    alerts.reportIntegrationError.mockClear();
  });
  afterEach(() => { delete process.env.OPENAI_API_KEY; vi.unstubAllGlobals(); });

  it("MiniMax par défaut : aucun appel à OpenAI", async () => {
    process.env.MINIMAX_API_KEY = "k";
    db.siteSetting.findUnique.mockResolvedValueOnce(null);
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const r = await generateBrandPhoto("A CISO at the board", "3:4");
    expect(r).toMatchObject({ ok: true, provider: "minimax", model: "image-01" });
    expect(fetchMock).not.toHaveBeenCalled();
    delete process.env.MINIMAX_API_KEY;
  });

  it("OpenAI : le modèle par défaut, une photo sans texte, sans response_format", async () => {
    db.siteSetting.findUnique.mockResolvedValueOnce({ value: { provider: "openai", openaiModel: "" } });
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ data: [{ b64_json: png }] }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const r = await generateBrandPhoto("A CISO at the board. Texte à l'écran : « arbitrage » en vert.", "3:4");
    expect(r).toMatchObject({ ok: true, provider: "openai", model: "openai:gpt-image-2.5-flare", type: "image/png" });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.openai.com/v1/images/generations");
    const body = JSON.parse(String(init.body));
    expect(body).toMatchObject({ model: "gpt-image-2.5-flare", n: 1, size: "1024x1536" });
    expect(body.response_format).toBeUndefined();
    expect(body.prompt).toMatch(/no text/i);
    expect(body.prompt).not.toMatch(/arbitrage|en vert/);
    expect(minimax.generatePhoto).not.toHaveBeenCalled();
  });

  it("OpenAI échoue : la raison est gardée et MiniMax fait l'image, en le disant", async () => {
    db.siteSetting.findUnique.mockResolvedValueOnce({ value: { provider: "openai", openaiModel: "gpt-image-inconnu" } });
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: { code: "model_not_found", message: "no such model" } }), { status: 404 })));
    const r = await generateBrandPhoto("A CISO at the board", "1:1");
    expect(r).toMatchObject({ ok: true, provider: "minimax", notice: expect.stringContaining("OpenAI a échoué") });
    expect(alerts.reportIntegrationError).toHaveBeenCalledWith("openai", expect.objectContaining({ status: 404, code: "model_not_found" }));
    expect(db.actionLog.create).toHaveBeenCalledWith({ data: { type: "image_generator_failed", payload: expect.objectContaining({ model: "gpt-image-inconnu", reason: expect.stringContaining("gpt-image-inconnu"), fellBackTo: "minimax" }) } });
  });

  it("OpenAI échoue et MiniMax n'est pas configuré : l'erreur dit pourquoi", async () => {
    minimax.minimaxEnabled.mockReturnValueOnce(false);
    db.siteSetting.findUnique.mockResolvedValueOnce({ value: { provider: "openai", openaiModel: "" } });
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: { code: "insufficient_quota" } }), { status: 429 })));
    const r = await generateBrandPhoto("A CISO at the board", "1:1");
    expect(r).toMatchObject({ ok: false, error: expect.stringContaining("crédit") });
    expect(minimax.generatePhoto).not.toHaveBeenCalled();
  });
});
