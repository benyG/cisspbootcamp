import { randomBytes } from "node:crypto";

import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The networks' tokens (recette 16/12): sealed with AES-256-GCM before they
 * reach the database, never read back by anything that shows a brand's
 * accounts, and never written in the journal.
 */
const KEY = randomBytes(32).toString("base64");
const db = vi.hoisted(() => ({ upserts: [] as Array<Record<string, unknown>>, logs: [] as unknown[], findManyArgs: [] as unknown[] }));

vi.mock("@/lib/env", () => ({ env: { GOOGLE_TOKEN_ENCRYPTION_KEY: KEY, TIKTOK_CLIENT_KEY: "ck", TIKTOK_CLIENT_SECRET: "cs", AUTH_GOOGLE_ID: "g", AUTH_GOOGLE_SECRET: "gs", NEXT_PUBLIC_APP_URL: "https://app.test", AUTH_SECRET: "s" } }));
vi.mock("@/lib/integration-alerts-server", () => ({ reportIntegrationError: vi.fn(async () => undefined) }));
vi.mock("@/lib/meta", () => ({ metaConfigured: () => false, metaStatus: vi.fn(async () => null), metaPagesFromCode: vi.fn(), publishOnInstagram: vi.fn() }));
vi.mock("@/lib/minimax", () => ({ readBytes: vi.fn() }));
vi.mock("@/lib/db", () => ({
  prisma: {
    socialConnection: {
      upsert: vi.fn(async (a: { create: Record<string, unknown> }) => void db.upserts.push(a.create)),
      findMany: vi.fn(async (a: unknown) => {
        db.findManyArgs.push(a);
        return [];
      }),
    },
    actionLog: { create: vi.fn(async (a: unknown) => void db.logs.push(a)) },
  },
}));

describe("the tokens of a brand's accounts", () => {
  beforeEach(() => {
    db.upserts = [];
    db.logs = [];
    db.findManyArgs = [];
  });

  it("are sealed before they are stored, and the journal only names the account", async () => {
    const access = "act.SECRET-ACCESS-TOKEN";
    const refresh = "rft.SECRET-REFRESH-TOKEN";
    vi.stubGlobal("fetch", vi.fn(async (url: string) => new Response(JSON.stringify(String(url).includes("oauth/token") ? { access_token: access, refresh_token: refresh, expires_in: 86400, open_id: "o1" } : { data: { user: { display_name: "acme_tiktok" } } }), { status: 200 })));
    const { connect } = await import("@/lib/social/server");
    const { decrypt, loadKey } = await import("@/lib/crypto");
    expect(await connect("tiktok", "acme", "code123")).toEqual({ account: "acme_tiktok" });
    const row = db.upserts[0]!;
    expect(JSON.stringify(row)).not.toContain("SECRET");
    expect(decrypt(String(row.tokenSealed), loadKey(KEY))).toBe(access);
    expect(decrypt(String(row.refreshSealed), loadKey(KEY))).toBe(refresh);
    expect(String(row.tokenSealed).split(".")).toHaveLength(3);
    expect(JSON.stringify(db.logs)).not.toContain("SECRET");
    vi.unstubAllGlobals();
  });

  it("are never read by the list of a brand's accounts", async () => {
    const { brandConnections } = await import("@/lib/social/server");
    await brandConnections("acme");
    expect(db.findManyArgs[0]).toEqual({ where: { brandId: "acme" }, select: { network: true, account: true, connectedAt: true } });
  });
});
