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

const account = (over: Partial<RegistryAccount> = {}): RegistryAccount => ({ ref: "linkedin:platform", network: "linkedin", owner: "platform", mode: "local", present: true, ...over });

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
    expect(routeFor(null, "cissp", [])).toMatchObject({ route: "refused", why: expect.stringContaining("absent du registre") });
    expect(routeFor(account(), "cissp", [{ brandId: "cissp", state: "proposed" }])).toMatchObject({ route: "local" });
    expect(routeFor(account(), "ia", [{ brandId: "ia", state: "granted" }])).toMatchObject({ route: "local" });
    expect(routeFor(account({ ref: "youtube:ctffactory", network: "youtube", owner: "ctffactory" }), "ctffactory", [])).toMatchObject({ route: "local" });
  });

  it("refuses only what Ben refused or cut, a gone account, another brand's account without grant", () => {
    expect(routeFor(account(), "cissp", [{ brandId: "cissp", state: "refused" }])).toMatchObject({ route: "refused", why: expect.stringContaining("refusé par Ben") });
    expect(routeFor(account({ mode: "disabled" }), "cissp", [{ brandId: "cissp", state: "granted" }])).toMatchObject({ route: "refused" });
    expect(routeFor(account({ present: false }), "cissp", [{ brandId: "cissp", state: "granted" }])).toMatchObject({ route: "refused" });
    expect(routeFor(account({ ref: "youtube:ctffactory", network: "youtube", owner: "ctffactory" }), "cissp", [])).toMatchObject({ route: "refused" });
  });

  it("one authority per account (SPG directive 16/12): delegated and hybrid go to the SPG only, refused while it is off, never local", () => {
    for (const mode of ["delegated", "hybrid"] as const) {
      expect(routeFor(account({ mode }), "cissp", [{ brandId: "cissp", state: "granted" }])).toMatchObject({ route: "refused", why: expect.stringContaining("SPG") });
      expect(routeFor(account({ mode }), "cissp", [{ brandId: "cissp", state: "granted" }], { spgActive: true })).toMatchObject({ route: "delegated" });
      // Local grants do not apply there: the SPG holds the delegated authorisations.
      expect(routeFor(account({ mode }), "cissp", [{ brandId: "cissp", state: "refused" }], { spgActive: true })).toMatchObject({ route: "delegated" });
    }
    expect(routeFor(account({ mode: "disabled" }), "cissp", [], { spgActive: true })).toMatchObject({ route: "refused" });
  });

  it("no active local mode for a stopped connector, registered or not", () => {
    const stopped = "Connecteur Meta arrêté sur ce déploiement (META_APP_ID absent) : pas de publication locale.";
    expect(routeFor(null, "cissp", [], { stopped })).toEqual({ route: "refused", why: stopped });
    expect(routeFor(account({ ref: "instagram:platform", network: "instagram" }), "cissp", [{ brandId: "cissp", state: "granted" }], { stopped })).toEqual({ route: "refused", why: stopped });
  });

  it("says what was not sent, and where Ben decides, without any token", () => {
    const m = refusalMessage("linkedin", "linkedin:platform", "Partage refusé par Ben.");
    expect(m).toContain("Rien n'a été envoyé sur linkedin");
    expect(m).toContain("Registre des comptes de publication");
  });
});

describe("the port's gate, on the registry", () => {
  beforeEach(() => {
    conn.stopped = null;
    sync.rows = new Map();
    sync.fail = false;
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
    const r = await publishingRoute({ network: "youtube", brandId: "cissp" });
    expect(r).toMatchObject({ route: "refused", ref: "youtube:cissp", message: expect.stringContaining("absent du registre") });
  });

  it("another product's brand never goes out from here, whatever account is connected: EBOS publishes it", async () => {
    db.publishingAccount.findUnique.mockResolvedValue({ ref: "youtube:ctffactory", network: "youtube", owner: "ctffactory", mode: "local", present: true, grants: [] });
    for (const brandId of ["ctffactory", "examboot", "inconnue"]) expect(await publishingRoute({ network: "youtube", brandId })).toMatchObject({ route: "refused", message: expect.stringContaining("EBOS") });
    expect(db.publishingAccount.findUnique).not.toHaveBeenCalled();
  });

  it("CISSP's Instagram falls back to the platform's account, and Ben's refusal there stops it", async () => {
    db.publishingAccount.findUnique.mockResolvedValue({ ref: "instagram:platform", network: "instagram", owner: "platform", mode: "local", present: true, grants: [{ brandId: "cissp", state: "refused" }] });
    const r = await publishingRoute({ network: "instagram", brandId: "cissp" });
    expect(db.publishingAccount.findUnique).toHaveBeenCalledWith(expect.objectContaining({ where: { ref: "instagram:platform" } }));
    expect(r).toMatchObject({ route: "refused", ref: "instagram:platform", message: expect.stringContaining("Rien n'a été envoyé") });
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

  it("an account confided to the SPG is not published locally while the SPG is off (spgClient() is null)", async () => {
    db.publishingAccount.findUnique.mockResolvedValue({ ref: "linkedin:platform", network: "linkedin", owner: "platform", mode: "hybrid", present: true, grants: [] });
    expect(await publishingRoute({ network: "linkedin", brandId: "ia" })).toMatchObject({ route: "refused", message: expect.stringContaining("SPG") });
  });
});
