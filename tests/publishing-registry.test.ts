import { beforeEach, describe, expect, it, vi } from "vitest";

import { type RegistryAccount, deriveAccounts, emitDecision, modeOf } from "@/lib/publishing/registry";

/**
 * Publishing account registry, step 1 (EBOS 16/12): every connected account
 * once, its owner, explicit per-brand sharing, local mode only; recorded,
 * never a token, and nothing about publishing changes yet.
 */

type Row = { id: number; ref: string; network: string; provider: string; owner: string; displayName: string; mode: string; present: boolean; bufferChannelId: string | null };
type GrantRow = { id: number; accountId: number; brandId: string; state: string; decidedAt: Date | null };

const db = vi.hoisted(() => ({
  linkedin: null as { name: string } | null,
  meta: null as { pageName: string; igUsername: string | null; igUserId: string | null } | null,
  social: [] as { brandId: string; network: string; account: string }[],
  accounts: [] as Row[],
  grants: [] as GrantRow[],
  logs: [] as { type: string; payload: Record<string, unknown> }[],
}));

vi.mock("@/lib/brands/server", () => ({ listBrands: vi.fn(async () => [{ brandId: "cissp", label: "CISSP Bootcamp" }, { brandId: "ia", label: "Bâtisseur IA" }]) }));
vi.mock("@/lib/db", () => ({
  prisma: {
    // The registry reads names only: these mocks have no token column to leak.
    linkedinCredential: { findUnique: vi.fn(async () => db.linkedin) },
    metaCredential: { findUnique: vi.fn(async () => db.meta) },
    socialConnection: { findMany: vi.fn(async () => db.social) },
    publishingAccount: {
      upsert: vi.fn(async ({ where, create, update }: { where: { ref: string }; create: Omit<Row, "id" | "mode" | "present" | "bufferChannelId">; update: Partial<Row> }) => {
        const found = db.accounts.find((a) => a.ref === where.ref);
        if (found) return Object.assign(found, update);
        const row: Row = { id: db.accounts.length + 1, mode: "local", present: true, bufferChannelId: null, ...create };
        db.accounts.push(row);
        return row;
      }),
      updateMany: vi.fn(async ({ where, data }: { where: { ref: { notIn: string[] }; present: boolean }; data: Partial<Row> }) => {
        const hit = db.accounts.filter((a) => !where.ref.notIn.includes(a.ref) && a.present === where.present);
        hit.forEach((a) => Object.assign(a, data));
        return { count: hit.length };
      }),
      findMany: vi.fn(async () => db.accounts.map((a) => ({ ...a, grants: db.grants.filter((g) => g.accountId === a.id) }))),
      findUnique: vi.fn(async ({ where }: { where: { id: number } }) => db.accounts.find((a) => a.id === where.id) ?? null),
    },
    publishingGrant: {
      upsert: vi.fn(async ({ where, create, update }: { where: { accountId_brandId: { accountId: number; brandId: string } }; create: Omit<GrantRow, "id" | "decidedAt"> & { decidedAt?: Date }; update: Partial<GrantRow> }) => {
        const k = where.accountId_brandId;
        const found = db.grants.find((g) => g.accountId === k.accountId && g.brandId === k.brandId);
        if (found) return Object.assign(found, update);
        const row: GrantRow = { id: db.grants.length + 1, decidedAt: null, ...create };
        db.grants.push(row);
        return row;
      }),
    },
    actionLog: { create: vi.fn(async ({ data }: { data: { type: string; payload: Record<string, unknown> } }) => void db.logs.push(data)) },
  },
}));

const { decideGrant, registry, syncRegistry } = await import("@/lib/publishing/server");

const BRANDS = ["cissp", "ia"];

describe("registry derivation (pure)", () => {
  it("lists each connected account once, platform accounts with the pillars that already use them as proposed", () => {
    const out = deriveAccounts(
      { linkedin: { name: "Profil LinkedIn" }, meta: { pageName: "Page", igUsername: "cissp.bootcamp", igUserId: "17" }, social: [{ brandId: "ia", network: "youtube", account: "Chaîne IA" }] },
      BRANDS,
    );
    expect(out.map((a) => [a.ref, a.owner, a.provider, a.legacyBrands])).toEqual([
      ["linkedin:platform", "platform", "native_linkedin", ["cissp", "ia"]],
      ["facebook:platform", "platform", "native_meta", ["cissp", "ia"]],
      ["instagram:platform", "platform", "native_meta", ["cissp", "ia"]],
      ["youtube:ia", "ia", "native_youtube", []],
    ]);
    expect(out[2]!.displayName).toBe("@cissp.bootcamp");
  });

  it("adds no Instagram without a linked professional account, and ignores unknown networks", () => {
    const out = deriveAccounts({ linkedin: null, meta: { pageName: "Page", igUsername: null, igUserId: null }, social: [{ brandId: "cissp", network: "myspace", account: "x" }] }, BRANDS);
    expect(out.map((a) => a.ref)).toEqual(["facebook:platform"]);
  });

  it("proposes grants only to brands that exist", () => {
    expect(deriveAccounts({ linkedin: { name: "L" }, meta: null, social: [] }, ["cissp"])[0]!.legacyBrands).toEqual(["cissp"]);
  });
});

describe("who may emit (pure)", () => {
  const platform: RegistryAccount = { ref: "linkedin:platform", network: "linkedin", owner: "platform", mode: "open", present: true };
  const own: RegistryAccount = { ref: "youtube:cissp", network: "youtube", owner: "cissp", mode: "open", present: true };

  it("lets the owner emit, and no other brand without an explicit grant", () => {
    expect(emitDecision(own, "cissp", []).allowed).toBe(true);
    expect(emitDecision(own, "ia", [])).toEqual({ allowed: false, why: "Aucune autorisation pour cette marque." });
    expect(emitDecision(platform, "ctffactory", []).allowed).toBe(false);
  });

  it("keeps a use from before the registry until Ben refuses it", () => {
    expect(emitDecision(platform, "ia", [{ brandId: "ia", state: "proposed" }]).allowed).toBe(true);
    expect(emitDecision(platform, "ia", [{ brandId: "ia", state: "granted" }]).allowed).toBe(true);
    expect(emitDecision(platform, "ia", [{ brandId: "ia", state: "refused" }]).allowed).toBe(false);
  });

  it("emits nothing on a disconnected or cut account; any other stored mode reads as open", () => {
    expect(emitDecision({ ...own, present: false }, "cissp", []).allowed).toBe(false);
    expect(emitDecision({ ...own, mode: "disabled" }, "cissp", []).allowed).toBe(false);
    // The per-account modes of before 26/12 no longer decide: the site's switch does.
    expect(["local", "delegated", "hybrid", "disabled", undefined].map((m) => modeOf(m))).toEqual(["open", "open", "open", "disabled", "open"]);
  });
});

describe("registry in the database", () => {
  beforeEach(() => {
    db.linkedin = { name: "Profil LinkedIn" };
    db.meta = null;
    db.social = [{ brandId: "cissp", network: "youtube", account: "Chaîne CISSP" }];
    db.accounts = [];
    db.grants = [];
    db.logs = [];
  });

  it("mirrors the connections, all open, and is idempotent", async () => {
    await syncRegistry();
    await syncRegistry();
    expect(db.accounts.map((a) => [a.ref, a.mode, a.present])).toEqual([
      ["linkedin:platform", "local", true],
      ["youtube:cissp", "local", true],
    ]);
    expect(db.grants.map((g) => [g.accountId, g.brandId, g.state])).toEqual([
      [1, "cissp", "proposed"],
      [1, "ia", "proposed"],
    ]);
  });

  it("keeps a disconnected account, marked absent, with its grants", async () => {
    await syncRegistry();
    db.linkedin = null;
    await syncRegistry();
    expect(db.accounts.find((a) => a.ref === "linkedin:platform")?.present).toBe(false);
    expect(db.grants).toHaveLength(2);
    db.linkedin = { name: "Profil LinkedIn" };
    await syncRegistry();
    expect(db.accounts.find((a) => a.ref === "linkedin:platform")?.present).toBe(true);
  });

  it("never overwrites Ben's decision when it syncs again, and journals it", async () => {
    await syncRegistry();
    const r = await decideGrant(1, "ia", "refused", new Date("2026-12-17T10:00:00Z"));
    expect(r).toEqual({ ok: true, message: "Bâtisseur IA refusé sur LinkedIn « Profil LinkedIn » (Plateforme (partagé)). Appliqué dès la prochaine publication." });
    await syncRegistry();
    expect(db.grants.find((g) => g.brandId === "ia")?.state).toBe("refused");
    expect(db.logs).toEqual([{ type: "publishing_grant_decided", payload: { account: "linkedin:platform", brand: "ia", state: "refused" } }]);
  });

  it("refuses a grant to the owner itself, to an unknown brand or account", async () => {
    await syncRegistry();
    expect(await decideGrant(2, "cissp", "granted")).toEqual({ ok: false, error: "Ce compte appartient déjà à cette marque." });
    expect(await decideGrant(2, "ctffactory", "granted")).toEqual({ ok: false, error: "Marque inconnue." });
    expect(await decideGrant(99, "ia", "granted")).toEqual({ ok: false, error: "Compte inconnu." });
  });

  it("shows, per brand, who may emit, and carries no token or connection id", async () => {
    const view = await registry();
    const yt = view.find((a) => a.ref === "youtube:cissp")!;
    expect(yt.brands).toEqual([
      { brandId: "cissp", allowed: true, why: "Compte de la marque." },
      { brandId: "ia", allowed: false, why: "Aucune autorisation pour cette marque." },
    ]);
    expect(JSON.stringify(view)).not.toMatch(/token|sealed|secret|refresh/i);
  });
});
