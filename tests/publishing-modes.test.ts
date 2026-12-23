import { beforeEach, describe, expect, it, vi } from "vitest";

import { parseAccountRef, publicationTargets, spgCoverage, spgHandoverCheck } from "@/lib/publishing/registry";
import { routeFor } from "@/lib/publishing/port";
import type { SpgAccount } from "@/lib/publishing/spg";

/**
 * Who publishes on each account (Ben, 23/12/2026): the administrator hands an
 * account to the SPG of EBOS, which knows each brand's page, or keeps it
 * local. Never handed over when the SPG has no account for one of its brands.
 */

type Row = { id: number; ref: string; network: string; provider: string; owner: string; displayName: string; mode: string; present: boolean };

const db = vi.hoisted(() => ({ accounts: [] as Row[], logs: [] as { type: string; payload: Record<string, unknown> }[] }));

vi.mock("@/lib/brands/server", () => ({ listBrands: vi.fn(async () => [{ brandId: "cissp", label: "CISSP Bootcamp" }, { brandId: "ia", label: "Bâtisseur IA" }]) }));
vi.mock("@/lib/db", () => ({
  prisma: {
    linkedinCredential: { findUnique: vi.fn(async () => ({ name: "Profil LinkedIn" })) },
    metaCredential: { findUnique: vi.fn(async () => null) },
    socialConnection: { findMany: vi.fn(async () => []) },
    publishingAccount: {
      upsert: vi.fn(async ({ where, create, update }: { where: { ref: string }; create: Omit<Row, "id">; update: Partial<Row> }) => {
        const found = db.accounts.find((a) => a.ref === where.ref);
        if (found) return Object.assign(found, update);
        const row: Row = { id: db.accounts.length + 1, ...create };
        db.accounts.push(row);
        return row;
      }),
      updateMany: vi.fn(async ({ where, data }: { where: { ref: { notIn: string[] }; present: boolean }; data: Partial<Row> }) => {
        const hit = db.accounts.filter((a) => !where.ref.notIn.includes(a.ref) && a.present === where.present);
        hit.forEach((a) => Object.assign(a, data));
        return { count: hit.length };
      }),
      findMany: vi.fn(async () => db.accounts),
      findUnique: vi.fn(async ({ where }: { where: { ref: string } }) => db.accounts.find((a) => a.ref === where.ref) ?? null),
    },
    publishingGrant: { upsert: vi.fn(async () => ({})) },
    actionLog: { create: vi.fn(async ({ data }: { data: { type: string; payload: Record<string, unknown> } }) => void db.logs.push(data)) },
  },
}));

const { publicationAccounts, setPublishingMode } = await import("@/lib/publishing/server");

const spgAccount = (id: string, network: SpgAccount["network"], brands: string[]): SpgAccount => ({ account_id: id, network, label: `Page ${id}`, status: "connected", mode: "delegated", brands: brands.map((brand_id) => ({ brand_id, formats: ["text", "image"] })) });
const SPG: SpgAccount[] = [spgAccount("li-cissp", "linkedin", ["cissp"]), spgAccount("li-ia", "linkedin", ["ia"]), spgAccount("fb-cissp", "facebook", ["cissp"])];
const ok = { state: "ok" as const, accounts: SPG };

describe("handing an account to the SPG (pure)", () => {
  it("lists every account a publication can go out on, connected here or not", () => {
    expect(publicationTargets()).toEqual(["linkedin:platform", "facebook:platform", "instagram:platform", "youtube:cissp", "tiktok:cissp", "youtube:ia", "tiktok:ia"]);
    expect(parseAccountRef("linkedin:platform")).toEqual({ network: "linkedin", owner: "platform" });
    expect(parseAccountRef("myspace:platform")).toBeNull();
  });

  it("checks that the SPG has an account on that network for every brand of a shared account", () => {
    expect(spgHandoverCheck(spgCoverage(SPG, "linkedin", "platform"), "linkedin")).toEqual({ ok: true });
    const fb = spgHandoverCheck(spgCoverage(SPG, "facebook", "platform"), "facebook");
    expect(fb.ok).toBe(false);
    expect(!fb.ok && fb.error).toContain("aucun compte Facebook pour ia");
    expect(spgHandoverCheck(spgCoverage(SPG, "youtube", "cissp"), "youtube").ok).toBe(false);
  });

  it("refuses an ambiguous handover: two SPG accounts for one brand on one network", () => {
    const two = [...SPG, spgAccount("li-cissp-2", "linkedin", ["cissp"])];
    expect(spgHandoverCheck(spgCoverage(two, "linkedin", "platform"), "linkedin").ok).toBe(false);
  });

  it("ignores accounts the SPG lists as disabled", () => {
    const off = SPG.map((a) => (a.account_id === "li-ia" ? { ...a, mode: "disabled" as const } : a));
    expect(spgHandoverCheck(spgCoverage(off, "linkedin", "platform"), "linkedin").ok).toBe(false);
  });
});

describe("the administrator's switch", () => {
  beforeEach(() => {
    db.accounts = [{ id: 1, ref: "linkedin:platform", network: "linkedin", provider: "native_linkedin", owner: "platform", displayName: "Profil LinkedIn", mode: "local", present: true }];
    db.logs = [];
  });

  it("hands LinkedIn to the SPG, journaled, and the port then routes it to the SPG only", async () => {
    const r = await setPublishingMode("linkedin:platform", "delegated", "admin:test", new Date("2026-12-23T16:00:00Z"), ok);
    expect(r.ok).toBe(true);
    expect(db.accounts[0]!.mode).toBe("delegated");
    expect(db.logs[0]).toMatchObject({ type: "publishing_mode_changed", payload: { account: "linkedin:platform", from: "local", to: "delegated" } });
    const a = db.accounts[0]!;
    expect(routeFor({ ref: a.ref, network: "linkedin", owner: a.owner, mode: "delegated", present: true }, "cissp", [], { spgActive: true }).route).toBe("delegated");
  });

  it("refuses when the SPG lacks an account for one brand, or cannot be read, and changes nothing", async () => {
    expect((await setPublishingMode("facebook:platform", "delegated", "admin:test", new Date(), ok)).ok).toBe(false);
    expect((await setPublishingMode("linkedin:platform", "delegated", "admin:test", new Date(), { state: "unreachable", error: "timeout" })).ok).toBe(false);
    expect((await setPublishingMode("linkedin:platform", "delegated", "admin:test", new Date(), { state: "inactive" })).ok).toBe(false);
    expect(db.accounts.map((a) => a.mode)).toEqual(["local"]);
    expect(db.logs).toEqual([]);
  });

  it("records an account with no local connection when it is handed over", async () => {
    const both = { state: "ok" as const, accounts: [...SPG, spgAccount("fb-ia", "facebook", ["ia"])] };
    expect((await setPublishingMode("facebook:platform", "delegated", "admin:test", new Date(), both)).ok).toBe(true);
    expect(db.accounts.find((a) => a.ref === "facebook:platform")).toMatchObject({ mode: "delegated", present: false, provider: "native_meta" });
  });

  it("refuses an account no publication of this site uses", async () => {
    expect((await setPublishingMode("youtube:ctffactory", "delegated", "admin:test", new Date(), ok)).ok).toBe(false);
  });

  it("lists every target with its mode and what the SPG lists for it", async () => {
    const view = await publicationAccounts(ok);
    expect(view.spg).toBe("ok");
    expect(view.accounts.map((a) => [a.ref, a.local, a.handover.ok])).toEqual([
      ["linkedin:platform", true, true],
      ["facebook:platform", false, false],
      ["instagram:platform", false, false],
      ["youtube:cissp", false, false],
      ["tiktok:cissp", false, false],
      ["youtube:ia", false, false],
      ["tiktok:ia", false, false],
    ]);
  });
});
