import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * An account entrusted to EBOS is published by the SPG only (22/12): never
 * twice, never by the local connector when the SPG does not answer, and the
 * token never in a log or a message. Synthetic data, no network.
 */

const db = vi.hoisted(() => ({
  marketingPost: { findMany: vi.fn<(a?: { where?: { spgMissionId?: unknown } }) => Promise<unknown[]>>(async () => []), update: vi.fn(async () => ({})), updateMany: vi.fn(async () => ({ count: 1 })) },
  marketingImage: { findFirst: vi.fn(async () => null as unknown) },
  marketingAnimation: { findFirst: vi.fn(async () => null as unknown) },
  cohort: { findUnique: vi.fn(async () => null as unknown) },
  actionLog: { create: vi.fn(async () => ({})) },
  publishingAccount: {
    findUnique: vi.fn(async ({ where }: { where: { ref?: string; id?: number } }) => ({ id: 5, ref: where.ref ?? "linkedin:platform", network: "linkedin", owner: "platform", displayName: "Profil (synthétique)", mode: account.mode, present: true, grants: [] }) as unknown),
    updateMany: vi.fn(async () => ({ count: 1 })),
  },
  socialConnection: { findUnique: vi.fn(async () => null as unknown) },
}));
const account = vi.hoisted(() => ({ mode: "delegated" }));
vi.mock("@/lib/db", () => ({ prisma: db }));
vi.mock("@/lib/brands/server", () => ({ listBrands: vi.fn(async () => [{ brandId: "cissp", label: "CISSP Bootcamp" }, { brandId: "ia", label: "Bâtisseur IA" }]) }));
const li = vi.hoisted(() => ({ publishOnLinkedin: vi.fn(async () => ({ urn: "urn:li:share:1", url: "https://linkedin.test/1" })) }));
vi.mock("@/lib/linkedin", () => li);
vi.mock("@/lib/meta", () => ({ publishOnFacebook: vi.fn(), publishOnInstagram: vi.fn() }));
vi.mock("@/lib/minimax", () => ({ readBytes: vi.fn(async () => new Uint8Array([1])) }));
const mail = vi.hoisted(() => ({ sendEmail: vi.fn<(m: { text: string }) => Promise<{ sent: boolean; id: null }>>(async () => ({ sent: true, id: null })) }));
vi.mock("@/lib/messaging/email", () => mail);
vi.mock("@/lib/env", () => ({ env: { NEXT_PUBLIC_APP_URL: "https://x.test", ADMIN_EMAIL: "ben@x.test", LINKEDIN_CLIENT_ID: "li-app", META_APP_ID: "meta-app" } }));

import { publishDuePosts, syncSpgPosts } from "@/lib/marketing/schedule";
import { setAccountMode } from "@/lib/publishing/server";

const TOKEN = "spg_synthetic-token-never-logged";
const now = new Date("2026-12-22T09:00:00Z");
const post = { id: 42, cohortId: null, pillar: null, channel: "linkedin", media: null, scheduledAnimationId: null, scheduledImageId: null, text: "Texte synthétique.", scheduledFor: new Date("2026-12-22T08:00:00Z"), publishedAt: null, linkedinUrn: null, publishError: null, spgMissionId: null };
const context = { policy: { policy_id: "pol-ebos", version: "2.1.0" }, campaigns: [{ campaign_id: "cmp-cissp-hiver", issuing_brand: "cissp", label: "Hiver", starts_on: "2026-12-01", ends_on: null }] };
const spgAccounts = [{ account_id: "acc-li-cissp", network: "linkedin", label: "LinkedIn (synthétique)", status: "active", mode: "delegated", brands: [{ brand_id: "cissp", formats: ["text"] }] }];

type Reply = (url: string, init: RequestInit) => Response | Promise<Response>;
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
let reply: Reply;
const calls: string[] = [];
const logged: unknown[][] = [];

beforeEach(() => {
  vi.clearAllMocks();
  calls.length = 0;
  logged.length = 0;
  account.mode = "delegated";
  vi.stubEnv("SPG_URL", "https://spg.example.test");
  vi.stubEnv("SPG_TOKEN", TOKEN);
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    calls.push(`${init.method} ${new URL(url).pathname}`);
    return reply(url, init);
  });
  for (const level of ["log", "warn", "error"] as const) vi.spyOn(console, level).mockImplementation((...args: unknown[]) => void logged.push(args));
  db.marketingPost.findMany.mockImplementation(async (a) => (a?.where?.spgMissionId === null ? [post] : []));
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const spgUp: Reply = (url, init) => {
  const path = new URL(url).pathname;
  if (path === "/v1/publishing-context") return json(context);
  if (path === "/v1/accounts") return json(spgAccounts);
  if (path === "/v1/missions" && init.method === "POST") return json({ ...JSON.parse(String(init.body)), status: "awaiting_authorization" }, 201);
  return json({ error: "route inconnue" }, 404);
};
const nothingLeaks = () => {
  expect(JSON.stringify(logged)).not.toContain(TOKEN);
  expect(JSON.stringify(mail.sendEmail.mock.calls)).not.toContain(TOKEN);
  expect(JSON.stringify(db.marketingPost.update.mock.calls)).not.toContain(TOKEN);
};

describe("a post on an account entrusted to EBOS", () => {
  it("is submitted to the SPG once, never through the local connector, and waits for the direction", async () => {
    reply = spgUp;
    expect(await publishDuePosts(now)).toBe(1);
    expect(calls).toEqual(["GET /v1/publishing-context", "GET /v1/accounts", "POST /v1/missions"]);
    expect(li.publishOnLinkedin).not.toHaveBeenCalled();
    expect(db.marketingPost.update).toHaveBeenCalledWith({ where: { id: 42 }, data: { publishError: null, spgMissionId: "pub-formations-post-42" } });
    nothingLeaks();
  });

  it("is never published locally when the SPG does not answer", async () => {
    reply = () => {
      throw new Error(`connect ECONNREFUSED (Authorization: Bearer ${TOKEN})`);
    };
    await publishDuePosts(now);
    expect(li.publishOnLinkedin).not.toHaveBeenCalled();
    expect(db.marketingPost.update).toHaveBeenCalledWith({ where: { id: 42 }, data: { publishError: expect.stringContaining("injoignable") } });
    nothingLeaks();
  });

  it("follows its mission when the submission got no answer, instead of failing or sending it again", async () => {
    reply = (url, init) => (new URL(url).pathname === "/v1/missions" && init.method === "POST" ? json({ error: "indisponible" }, 503) : spgUp(url, init));
    await publishDuePosts(now);
    expect(li.publishOnLinkedin).not.toHaveBeenCalled();
    expect(db.marketingPost.update).toHaveBeenCalledWith({ where: { id: 42 }, data: { publishError: null, spgMissionId: "pub-formations-post-42" } });
    // If the SPG never received it, the post fails for sure: nothing went out anywhere.
    db.marketingPost.findMany.mockResolvedValue([{ id: 42, spgMissionId: "pub-formations-post-42" }]);
    reply = () => json({ error: "introuvable" }, 404);
    expect(await syncSpgPosts(now)).toBe(1);
    expect(db.marketingPost.update).toHaveBeenLastCalledWith({ where: { id: 42 }, data: { publishError: expect.stringContaining("jamais reçu") } });
    nothingLeaks();
  });

  it("is not sent anywhere when the SPG is not connected", async () => {
    vi.stubEnv("SPG_TOKEN", "");
    reply = spgUp;
    await publishDuePosts(now);
    expect(calls).toEqual([]);
    expect(li.publishOnLinkedin).not.toHaveBeenCalled();
    expect(db.marketingPost.update).toHaveBeenCalledWith({ where: { id: 42 }, data: { publishError: expect.stringContaining("rien ne part en local") } });
  });

  it("goes out locally again once the direction takes the account back", async () => {
    account.mode = "local";
    db.publishingAccount.findUnique.mockImplementation(async ({ where }: { where: { ref?: string } }) => ({ id: 5, ref: where.ref ?? "linkedin:platform", network: "linkedin", owner: "platform", displayName: "Profil", mode: "local", present: true, grants: [{ brandId: "cissp", state: "granted" }] }));
    reply = spgUp;
    expect(await publishDuePosts(now)).toBe(1);
    expect(calls).toEqual([]);
    expect(li.publishOnLinkedin).toHaveBeenCalledTimes(1);
  });
});

describe("the direction's choice per account", () => {
  it("is journaled with who decided, and applied only if nobody changed it meanwhile", async () => {
    account.mode = "local";
    expect(await setAccountMode(5, "delegated", "direction@example.test", { spgConnected: true })).toMatchObject({ ok: true, message: expect.stringContaining("attendent votre accord dans EBOS") });
    expect(db.publishingAccount.updateMany).toHaveBeenCalledWith({ where: { id: 5, mode: "local" }, data: { mode: "delegated" } });
    expect(db.actionLog.create).toHaveBeenCalledWith({ data: { type: "publishing_mode_changed", payload: { account: "linkedin:platform", from: "local", to: "delegated", by: "direction@example.test" } } });
    db.publishingAccount.updateMany.mockResolvedValueOnce({ count: 0 });
    expect(await setAccountMode(5, "delegated", "direction@example.test", { spgConnected: true })).toMatchObject({ ok: false, error: expect.stringContaining("vient de changer") });
  });

  it("cannot entrust an account to an SPG that is not connected, nor repeat the current mode", async () => {
    account.mode = "local";
    expect(await setAccountMode(5, "delegated", "d@example.test", { spgConnected: false })).toMatchObject({ ok: false, error: expect.stringContaining("pas raccordée") });
    expect(await setAccountMode(5, "local", "d@example.test", { spgConnected: true })).toMatchObject({ ok: false });
    expect(db.publishingAccount.updateMany).not.toHaveBeenCalled();
  });
});
