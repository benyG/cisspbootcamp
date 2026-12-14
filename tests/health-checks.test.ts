import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  $queryRaw: vi.fn(async () => [{ 1: 1 }]),
  exchangeRate: { findFirst: vi.fn(async () => null as unknown) },
  linkedinCredential: { findUnique: vi.fn(async () => null as unknown) },
  siteSetting: {
    findUnique: vi.fn(async ({ where }: { where: { key: string } }) => (settings.has(where.key) ? { key: where.key, value: settings.get(where.key) } : null)),
    upsert: vi.fn(async ({ where, update }: { where: { key: string }; update: { value: unknown } }) => { settings.set(where.key, update.value); return null; }),
  },
}));
const settings = vi.hoisted(() => new Map<string, unknown>());
const spend = vi.hoisted(() => ({ spentUsd: 0, budgetUsd: 30 }));
vi.mock("@/lib/ai-usage-server", () => ({ aiSpendThisMonth: vi.fn(async () => ({ ...spend, month: "2026-12", byFeature: {}, calls: 0 })) }));
const speech = vi.hoisted(() => ({ frenchVoices: vi.fn(async () => ["French_MaleNarrator", "French_FemaleAnchor"]), generateSpeech: vi.fn(async (...args: [string]) => (void args, { ok: true, bytes: new Uint8Array(1), seconds: 0.5 }) as { ok: true; bytes: Uint8Array; seconds: number } | { ok: false; error: string }) }));
vi.mock("@/lib/minimax", () => speech);
const alerts = vi.hoisted(() => ({ reportIntegrationSuccess: vi.fn(async () => undefined) }));
vi.mock("@/lib/integration-alerts-server", () => alerts);
vi.mock("@/lib/db", () => ({ prisma: db }));
const envMock = vi.hoisted(() => ({ NEXT_PUBLIC_APP_URL: "https://x.test", ADMIN_EMAIL: "ben@x.test", GOOGLE_TOKEN_ENCRYPTION_KEY: "", LINKEDIN_CLIENT_ID: "", LINKEDIN_CLIENT_SECRET: "" }));
vi.mock("@/lib/env", () => ({ env: envMock }));
vi.mock("@/lib/crypto", () => ({ decrypt: vi.fn(() => "token"), loadKey: vi.fn(() => Buffer.alloc(32)) }));
vi.mock("@/lib/calendar/google", () => ({ getCredential: vi.fn(async () => null), fetchBusy: vi.fn() }));
vi.mock("@vercel/blob", () => ({ list: vi.fn(async () => ({ blobs: [] })) }));

import { CHECKS, runCheck, summary } from "@/lib/health/checks";

const check = (id: string) => runCheck(CHECKS.find((c) => c.id === id)!);
const respond = (status: number, body: unknown = {}) => vi.fn(async () => new Response(JSON.stringify(body), { status }));
const KEYS = ["MINIMAX_API_KEY", "MINIMAX_VOICE_PROBE", "STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET", "RESEND_API_KEY", "EMAIL_FROM", "ANTHROPIC_API_KEY", "CRON_SECRET", "NETTICKET_API_KEY", "NETTICKET_FALLBACK_URL"];

describe("santé des intégrations", () => {
  const saved: Record<string, string | undefined> = {};
  beforeEach(() => { for (const k of KEYS) { saved[k] = process.env[k]; delete process.env[k]; } vi.clearAllMocks(); settings.clear(); });
  afterEach(() => { for (const k of KEYS) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; } vi.unstubAllGlobals(); });

  it("declares each service once, so an alert always finds its check", () => {
    const ids = CHECKS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("never shows a secret, and says where to set a missing key", async () => {
    const r = await check("stripe");
    expect(r.status).toBe("fail");
    expect(r.fix!.join(" ")).toContain("STRIPE_SECRET_KEY");
    expect(r.fix!.join(" ")).toContain("Environment Variables");
  });

  it("tells a refused key from a missing webhook and from test mode", async () => {
    process.env.STRIPE_SECRET_KEY = "sk_test_abc";
    vi.stubGlobal("fetch", respond(401));
    expect((await check("stripe")).detail).toBe("Stripe refuse la clé secrète.");
    vi.stubGlobal("fetch", respond(200));
    expect((await check("stripe")).detail).toContain("STRIPE_WEBHOOK_SECRET manquant");
    process.env.STRIPE_WEBHOOK_SECRET = "whsec_x";
    const test = await check("stripe");
    expect(test.status).toBe("warn");
    expect(test.detail).toContain("TEST");
    expect(JSON.stringify(test)).not.toContain("sk_test_abc");
    process.env.STRIPE_SECRET_KEY = "sk_live_abc";
    expect((await check("stripe")).status).toBe("ok");
  });

  it("accepts a sending-only Resend key and flags an unverified domain", async () => {
    process.env.RESEND_API_KEY = "re_x";
    process.env.EMAIL_FROM = "Ben <ben@cisspbootcamp.online>";
    vi.stubGlobal("fetch", respond(401, { name: "restricted_api_key", message: "This API key is restricted to only send emails" }));
    expect((await check("email")).status).toBe("ok");
    vi.stubGlobal("fetch", respond(200, { data: [{ name: "cisspbootcamp.online", status: "pending" }] }));
    const pending = await check("email");
    expect(pending.status).toBe("fail");
    expect(pending.fix!.join(" ")).toContain("Hostinger");
    vi.stubGlobal("fetch", respond(200, { data: [{ name: "cisspbootcamp.online", status: "verified" }] }));
    expect((await check("email")).status).toBe("ok");
  });

  it("checks the AI key and model without spending anything", async () => {
    process.env.ANTHROPIC_API_KEY = "sk-ant-x";
    const fetchMock = respond(404);
    vi.stubGlobal("fetch", fetchMock);
    expect((await check("anthropic")).status).toBe("warn");
    expect(String((fetchMock.mock.calls[0] as unknown[])[0])).toContain("/v1/models/");
  });

  it("sees a stopped cron from the morning exchange rates", async () => {
    process.env.CRON_SECRET = "s";
    db.exchangeRate.findFirst.mockResolvedValueOnce({ updatedAt: new Date(Date.now() - 50 * 3_600_000) });
    expect((await check("cron")).status).toBe("fail");
    db.exchangeRate.findFirst.mockResolvedValueOnce({ updatedAt: new Date(Date.now() - 3 * 3_600_000) });
    expect((await check("cron")).status).toBe("ok");
  });

  it("turns an exception or a timeout into a failure with what to do", async () => {
    process.env.ANTHROPIC_API_KEY = "sk-ant-x";
    vi.stubGlobal("fetch", vi.fn(async () => { throw new DOMException("The operation was aborted due to timeout", "TimeoutError"); }));
    const r = await check("anthropic");
    expect(r.status).toBe("fail");
    expect(r.detail).toBe("Pas de réponse en 8 s.");
    expect(r.fix).toBeDefined();
  });

  it("marks what is not plugged in yet, and counts by status", async () => {
    expect((await check("meta")).status).toBe("off");
    expect((await check("netticket")).status).toBe("off");
    expect(summary([{ status: "ok" }, { status: "fail" }, { status: "fail" }, { status: "off" }] as never)).toEqual({ ok: 1, fail: 2, warn: 0, off: 1 });
  });

  it("réveil automatique : vert avec le passage de 15 min, orange et alerte sur le seul passage Vercel, rouge sans rien", async () => {
    const ago = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();
    expect((await check("wake")).status).toBe("fail");
    settings.set("cron_wake", { lastAt: ago(0.2), lastGithubAt: ago(0.2), lastVercelAt: ago(5), lastOtherAt: null });
    expect((await check("wake")).status).toBe("ok");
    settings.set("cron_wake", { lastAt: ago(0.2), lastGithubAt: null, lastVercelAt: ago(5), lastOtherAt: ago(0.2) });
    expect((await check("wake")).status).toBe("ok");
    settings.set("cron_wake", { lastAt: ago(3), lastGithubAt: ago(80), lastVercelAt: ago(3), lastOtherAt: null });
    const warn = await check("wake");
    expect(warn).toMatchObject({ status: "warn", alert: true, cause: "stalled" });
    const steps = warn.fix!.join(" ");
    expect(steps).toContain("APP_URL = https://www.cisspbootcamp.online");
    expect(steps).toContain("cisspbootcamp-scheduler");
    expect(steps).toContain("CRON_EXTERNAL_SHA256");
  });

  it("budget IA : orange à 80 %, rouge au plafond", async () => {
    Object.assign(spend, { spentUsd: 5, budgetUsd: 30 });
    expect((await check("ai_budget")).status).toBe("ok");
    Object.assign(spend, { spentUsd: 25 });
    expect((await check("ai_budget")).status).toBe("warn");
    Object.assign(spend, { spentUsd: 30 });
    expect(await check("ai_budget")).toMatchObject({ status: "fail", cause: "budget" });
  });

  it("voix : une phrase courte une fois par jour au plus, désactivable", async () => {
    expect((await check("voice")).status).toBe("off");
    process.env.MINIMAX_API_KEY = "k";
    expect((await check("voice")).status).toBe("ok");
    expect((await check("voice")).status).toBe("ok");
    expect(speech.generateSpeech).toHaveBeenCalledTimes(1);
    expect(speech.generateSpeech.mock.calls[0][0].length).toBeLessThan(10);
    expect(alerts.reportIntegrationSuccess).toHaveBeenCalledWith("voice", undefined, expect.any(Date));

    settings.clear();
    speech.generateSpeech.mockResolvedValueOnce({ ok: false, error: "Clé MiniMax refusée : vérifiez MINIMAX_API_KEY sur Vercel." });
    expect(await check("voice")).toMatchObject({ status: "fail", cause: "invalid_key" });

    // The key works but the voice does not exist: the French voices of the account are listed.
    settings.clear();
    speech.generateSpeech.mockResolvedValueOnce({ ok: false, error: "MiniMax : voice id not exist" });
    const r = await check("voice");
    expect(r).toMatchObject({ status: "fail", detail: expect.stringContaining("MINIMAX_VOICE_ID") });
    expect(r.fix!.join(" ")).toContain("French_MaleNarrator · French_FemaleAnchor");

    settings.clear();
    process.env.MINIMAX_VOICE_PROBE = "off";
    expect((await check("voice")).status).toBe("off");
    expect(speech.generateSpeech).toHaveBeenCalledTimes(3);
  });

  it("LinkedIn : alerte 7 jours avant l'expiration", async () => {
    vi.stubGlobal("fetch", respond(200));
    Object.assign(envMock, { LINKEDIN_CLIENT_ID: "id", LINKEDIN_CLIENT_SECRET: "secret" });
    try {
      db.linkedinCredential.findUnique.mockResolvedValueOnce({ name: "Ben", expiresAt: new Date(Date.now() + 3 * 86_400_000), accessTokenSealed: "x" });
      expect(await check("linkedin")).toMatchObject({ status: "warn", alert: true, cause: "reconnect" });
      db.linkedinCredential.findUnique.mockResolvedValueOnce({ name: "Ben", expiresAt: new Date(Date.now() + 30 * 86_400_000), accessTokenSealed: "x" });
      expect((await check("linkedin")).status).toBe("ok");
    } finally {
      Object.assign(envMock, { LINKEDIN_CLIENT_ID: "", LINKEDIN_CLIENT_SECRET: "" });
    }
  });
});
