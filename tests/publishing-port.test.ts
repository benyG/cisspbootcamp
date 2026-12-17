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
  publishingAccount: { findUnique: vi.fn(async () => null as unknown) },
}));
vi.mock("@/lib/db", () => ({ prisma: db }));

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

  it("goes out locally as before when the registry does not hold the account, or the use predates it", () => {
    expect(routeFor(null, "cissp", [])).toMatchObject({ route: "local" });
    expect(routeFor(account(), "cissp", [{ brandId: "cissp", state: "proposed" }])).toMatchObject({ route: "local" });
    expect(routeFor(account(), "ia", [{ brandId: "ia", state: "granted" }])).toMatchObject({ route: "local" });
    expect(routeFor(account({ ref: "youtube:ctffactory", network: "youtube", owner: "ctffactory" }), "ctffactory", [])).toMatchObject({ route: "local" });
  });

  it("refuses only what Ben refused or cut, a gone account, another brand's account without grant, and the delegated modes", () => {
    expect(routeFor(account(), "cissp", [{ brandId: "cissp", state: "refused" }])).toMatchObject({ route: "refused", why: expect.stringContaining("refusé par Ben") });
    expect(routeFor(account({ mode: "disabled" }), "cissp", [{ brandId: "cissp", state: "granted" }])).toMatchObject({ route: "refused" });
    expect(routeFor(account({ present: false }), "cissp", [{ brandId: "cissp", state: "granted" }])).toMatchObject({ route: "refused" });
    expect(routeFor(account({ ref: "youtube:ctffactory", network: "youtube", owner: "ctffactory" }), "cissp", [])).toMatchObject({ route: "refused" });
    expect(routeFor(account({ mode: "delegated" }), "cissp", [{ brandId: "cissp", state: "granted" }])).toMatchObject({ route: "refused", why: expect.stringContaining("contrats EBOS") });
    expect(routeFor(account({ mode: "hybrid" }), "cissp", [{ brandId: "cissp", state: "granted" }])).toMatchObject({ route: "refused" });
  });

  it("says what was not sent, and where Ben decides, without any token", () => {
    const m = refusalMessage("linkedin", "linkedin:platform", "Partage refusé par Ben.");
    expect(m).toContain("Rien n'a été envoyé sur linkedin");
    expect(m).toContain("Registre des comptes de publication");
  });
});

describe("the port's gate, on the registry", () => {
  beforeEach(() => {
    db.socialConnection.findUnique.mockReset().mockResolvedValue(null);
    db.publishingAccount.findUnique.mockReset().mockResolvedValue(null);
  });

  it("an account not in the registry yet goes out as before", async () => {
    expect(await publishingRoute({ network: "linkedin", brandId: "cissp" })).toMatchObject({ route: "local", ref: "linkedin:platform", message: null });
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

  it("an unreadable registry leaves publishing as before it", async () => {
    db.publishingAccount.findUnique.mockRejectedValue(new Error("Table 'publishing_accounts' doesn't exist"));
    expect(await publishingRoute({ network: "youtube", brandId: "cissp" })).toMatchObject({ route: "local", ref: "youtube:cissp" });
  });
});
