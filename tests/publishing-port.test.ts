import { beforeEach, describe, expect, it, vi } from "vitest";

import { accountRefFor, postBrandId, refusalMessage, routeFor } from "@/lib/publishing/port";
import type { RegistryAccount } from "@/lib/publishing/registry";

/**
 * Publishing port, step 2 (docs/EBOS-PUBLICATION-AUDIT-FORMATIONS.md §3):
 * the account each publication uses and whether its brand may emit there,
 * checked right before the connector. Same behaviour as before the registry
 * except where Ben refused a brand or cut an account.
 */
const db = vi.hoisted(() => ({
  siteSetting: { findUnique: vi.fn(async () => null as unknown) },
  socialConnection: { findUnique: vi.fn(async () => null as unknown) },
  publishingAccount: { findUnique: vi.fn<(args?: unknown) => Promise<unknown>>(async () => null) },
}));
vi.mock("@/lib/db", () => ({ prisma: db }));
const conn = vi.hoisted(() => ({ stopped: null as string | null }));
vi.mock("@/lib/publishing/connectors", () => ({ stoppedConnector: () => conn.stopped }));
// The explicit migration: syncRegistry records the connected accounts and their legacy uses as proposed grants.
const sync = vi.hoisted(() => ({ rows: new Map<string, unknown>(), fail: false }));
vi.mock("@/lib/publishing/server", () => ({
  syncRegistry: vi.fn(async () => {
    if (sync.fail) throw new Error("base injoignable");
    for (const [ref, row] of sync.rows) db.publishingAccount.findUnique.mockImplementation(async (args?: unknown) => ((args as { where: { ref: string } }).where.ref === ref ? row : null));
  }),
}));

import { publishingRoute } from "@/lib/publishing/gate";

const account = (over: Partial<RegistryAccount> = {}): RegistryAccount => ({ ref: "linkedin:platform", network: "linkedin", owner: "platform", mode: "open", present: true, ...over });

const site = { publisher: "site" as const };

describe("the port, pure", () => {
  it("knows which brand a post speaks for", () => {
    expect(postBrandId({ pillar: "decouverte" }, "cissp")).toBe("cissp");
    expect(postBrandId({ pillar: "cas_usage" }, null)).toBe("ia");
    expect(postBrandId({ pillar: "outils" }, null)).toBe("ia");
    expect(postBrandId({ pillar: null }, "ia")).toBe("ia");
    expect(postBrandId({ pillar: null }, null)).toBe("cissp");
  });

  it("picks the account the connectors use today", () => {
    expect(accountRefFor({ network: "linkedin", brandId: "ia", ownInstagram: false })).toBe("linkedin:platform");
    expect(accountRefFor({ network: "facebook", brandId: "cissp", ownInstagram: true })).toBe("facebook:platform");
    expect(accountRefFor({ network: "instagram", brandId: "cissp", ownInstagram: false })).toBe("instagram:platform");
    expect(accountRefFor({ network: "instagram", brandId: "ctffactory", ownInstagram: true })).toBe("instagram:ctffactory");
    expect(accountRefFor({ network: "youtube", brandId: "ctffactory", ownInstagram: false })).toBe("youtube:ctffactory");
    expect(accountRefFor({ network: "tiktok", brandId: "ia", ownInstagram: false })).toBe("tiktok:ia");
  });

  it("is fail-closed: an account the registry does not hold is refused; a use that predates the registry goes on as a proposed grant", () => {
    expect(routeFor(null, "cissp", [], site)).toMatchObject({ route: "refused", why: expect.stringContaining("absent du registre") });
    expect(routeFor(account(), "cissp", [{ brandId: "cissp", state: "proposed" }], site)).toMatchObject({ route: "local" });
    expect(routeFor(account(), "ia", [{ brandId: "ia", state: "granted" }], site)).toMatchObject({ route: "local" });
    expect(routeFor(account({ ref: "youtube:ctffactory", network: "youtube", owner: "ctffactory" }), "ctffactory", [], site)).toMatchObject({ route: "local" });
  });

  it("refuses only what Ben refused or cut, a gone account, another brand's account without grant", () => {
    expect(routeFor(account(), "cissp", [{ brandId: "cissp", state: "refused" }], site)).toMatchObject({ route: "refused", why: expect.stringContaining("refusé par Ben") });
    expect(routeFor(account({ mode: "disabled" }), "cissp", [{ brandId: "cissp", state: "granted" }], site)).toMatchObject({ route: "refused" });
    expect(routeFor(account({ present: false }), "cissp", [{ brandId: "cissp", state: "granted" }], site)).toMatchObject({ route: "refused" });
    expect(routeFor(account({ ref: "youtube:ctffactory", network: "youtube", owner: "ctffactory" }), "cissp", [], site)).toMatchObject({ route: "refused" });
  });

  it("EBOS publishes: everything goes there, whatever our own accounts and shares say, never here; a cut account sends nothing", () => {
    const ebos = { publisher: "ebos" as const, stopped: "Connecteur arrêté." };
    expect(routeFor(account(), "cissp", [{ brandId: "cissp", state: "granted" }], ebos)).toMatchObject({ route: "delegated" });
    expect(routeFor(account({ present: false }), "cissp", [{ brandId: "cissp", state: "refused" }], ebos)).toMatchObject({ route: "delegated" });
    expect(routeFor(null, "ia", [], ebos)).toMatchObject({ route: "delegated" });
    expect(routeFor(account({ mode: "disabled" }), "cissp", [], ebos)).toEqual({ route: "refused", why: "Compte coupé." });
  });

  it("no active local mode for a stopped connector, registered or not", () => {
    const stopped = "Connecteur Meta arrêté sur ce déploiement (META_APP_ID absent) : pas de publication locale.";
    expect(routeFor(null, "cissp", [], { publisher: "site", stopped })).toEqual({ route: "refused", why: stopped });
    expect(routeFor(account({ ref: "instagram:platform", network: "instagram" }), "cissp", [{ brandId: "cissp", state: "granted" }], { publisher: "site", stopped })).toEqual({ route: "refused", why: stopped });
  });

  it("says what was not sent, and where Ben decides, without any token", () => {
    const m = refusalMessage("linkedin", "linkedin:platform", "Partage refusé par Ben.");
    expect(m).toContain("Rien n'a été envoyé sur linkedin");
    expect(m).toContain("Registre des comptes de publication");
  });
});

describe("the port's gate, on the registry, this site as the backup", () => {
  beforeEach(() => {
    conn.stopped = null;
    sync.rows = new Map();
    sync.fail = false;
    db.siteSetting.findUnique.mockReset().mockResolvedValue({ value: { publisher: "site" } });
    db.socialConnection.findUnique.mockReset().mockResolvedValue(null);
    db.publishingAccount.findUnique.mockReset().mockResolvedValue(null);
  });

  it("explicit migration: an account not yet in the registry is first recorded, its legacy use as a proposed grant, then decided by the registry", async () => {
    sync.rows.set("linkedin:platform", { ref: "linkedin:platform", network: "linkedin", owner: "platform", mode: "local", present: true, grants: [{ brandId: "cissp", state: "proposed" }, { brandId: "ia", state: "proposed" }] });
    const { syncRegistry } = await import("@/lib/publishing/server");
    expect(await publishingRoute({ network: "linkedin", brandId: "cissp" })).toMatchObject({ route: "local", ref: "linkedin:platform", message: null });
    expect(syncRegistry).toHaveBeenCalledTimes(1);
  });

  it("an account still unknown after the migration is refused: no publication without the registry", async () => {
    const r = await publishingRoute({ network: "youtube", brandId: "ia" });
    expect(r).toMatchObject({ route: "refused", ref: "youtube:ia", message: expect.stringContaining("absent du registre") });
  });

  it("CISSP's Instagram falls back to the platform's account, and Ben's refusal there stops it", async () => {
    db.publishingAccount.findUnique.mockResolvedValue({ ref: "instagram:platform", network: "instagram", owner: "platform", mode: "local", present: true, grants: [{ brandId: "cissp", state: "refused" }] });
    const r = await publishingRoute({ network: "instagram", brandId: "cissp" });
    expect(db.publishingAccount.findUnique).toHaveBeenCalledWith(expect.objectContaining({ where: { ref: "instagram:platform" } }));
    expect(r).toMatchObject({ route: "refused", ref: "instagram:platform", message: expect.stringContaining("Rien n'a été envoyé") });
  });

  it("another product's brand never goes out from here, even with its own account connected (direction 19/12)", async () => {
    db.publishingAccount.findUnique.mockResolvedValue({ ref: "youtube:examboot", network: "youtube", owner: "examboot", mode: "local", present: true, grants: [{ brandId: "examboot", state: "granted" }] });
    for (const brandId of ["examboot", "ctffactory"]) expect(await publishingRoute({ network: "youtube", brandId })).toMatchObject({ route: "refused", message: expect.stringContaining("publie par EBOS") });
  });

  it("a brand's own Instagram is its account", async () => {
    db.socialConnection.findUnique.mockResolvedValue({ id: 1 });
    await publishingRoute({ network: "instagram", brandId: "ia" });
    expect(db.publishingAccount.findUnique).toHaveBeenCalledWith(expect.objectContaining({ where: { ref: "instagram:ia" } }));
  });

  it("fail-closed: an unreadable registry, or a migration that cannot run, never lets a publication through (it cannot bypass a refusal)", async () => {
    db.publishingAccount.findUnique.mockRejectedValue(new Error("Table 'publishing_accounts' doesn't exist"));
    expect(await publishingRoute({ network: "youtube", brandId: "cissp" })).toMatchObject({ route: "refused", message: expect.stringContaining("Registre des comptes illisible") });
    db.publishingAccount.findUnique.mockReset().mockResolvedValue(null);
    sync.fail = true;
    expect(await publishingRoute({ network: "linkedin", brandId: "cissp" })).toMatchObject({ route: "refused", message: expect.stringContaining("illisible") });
    db.socialConnection.findUnique.mockRejectedValue(new Error("base injoignable"));
    expect(await publishingRoute({ network: "instagram", brandId: "cissp" })).toMatchObject({ route: "refused" });
  });

  it("the switch comes first: never set, EBOS publishes on every network, even for an account stored as local; unreadable, nothing goes out", async () => {
    db.publishingAccount.findUnique.mockResolvedValue({ ref: "linkedin:platform", network: "linkedin", owner: "platform", mode: "local", present: true, grants: [{ brandId: "ia", state: "granted" }] });
    db.siteSetting.findUnique.mockResolvedValue(null);
    for (const network of ["linkedin", "facebook", "instagram", "youtube", "tiktok"] as const) for (const brandId of ["cissp", "ia"]) expect(await publishingRoute({ network, brandId })).toMatchObject({ route: "delegated" });
    db.siteSetting.findUnique.mockRejectedValue(new Error("base injoignable"));
    expect(await publishingRoute({ network: "linkedin", brandId: "ia" })).toMatchObject({ route: "refused" });
  });

  it("this site publishes again when it is chosen, whatever mode an account had before the switch", async () => {
    for (const mode of ["local", "delegated", "hybrid"]) {
      db.publishingAccount.findUnique.mockResolvedValue({ ref: "linkedin:platform", network: "linkedin", owner: "platform", mode, present: true, grants: [{ brandId: "ia", state: "granted" }] });
      expect(await publishingRoute({ network: "linkedin", brandId: "ia" })).toMatchObject({ route: "local" });
    }
  });
});
