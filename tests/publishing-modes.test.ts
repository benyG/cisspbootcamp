import { beforeEach, describe, expect, it, vi } from "vitest";

import { publicationTime, resolvePublisher } from "@/lib/publishing/publisher";
import { parseAccountRef, publicationTargets, spgCoverage, uncoveredBrands } from "@/lib/publishing/registry";
import type { SpgAccount } from "@/lib/publishing/spg";

/**
 * Who publishes (Ben, 26/12/2026): one switch for the whole site, EBOS by
 * default, this site as the backup; and each account open or cut. EBOS may
 * hold several accounts of a brand on one network: all of them count.
 */

type Row = { id: number; ref: string; network: string; provider: string; owner: string; displayName: string; mode: string; present: boolean };

const db = vi.hoisted(() => ({ accounts: [] as Row[], logs: [] as { type: string; payload: Record<string, unknown> }[], setting: null as unknown }));

vi.mock("@/lib/brands/server", () => ({ listBrands: vi.fn(async () => [{ brandId: "cissp", label: "CISSP Bootcamp" }, { brandId: "ia", label: "Bâtisseur IA" }]) }));
vi.mock("@/lib/db", () => ({
  prisma: {
    siteSetting: { findUnique: vi.fn(async () => (db.setting ? { value: db.setting } : null)), upsert: vi.fn(async ({ update }: { update: { value: unknown } }) => void (db.setting = update.value)) },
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
const { loadPublisher, savePublisher } = await import("@/lib/publishing/publisher");

const spgAccount = (id: string, network: SpgAccount["network"], brands: string[]): SpgAccount => ({ account_id: id, network, label: `Page ${id}`, status: "active", mode: "delegated", brands: brands.map((brand_id) => ({ brand_id, formats: ["text", "image"] })) });
const SPG: SpgAccount[] = [spgAccount("li-cissp", "linkedin", ["cissp"]), spgAccount("li-ia", "linkedin", ["ia"]), spgAccount("fb-cissp", "facebook", ["cissp"])];
const ok = { state: "ok" as const, accounts: SPG };

describe("the accounts, ours and EBOS's (pure)", () => {
  it("lists every account a publication can go out on, connected here or not", () => {
    expect(publicationTargets()).toEqual(["linkedin:platform", "facebook:platform", "instagram:platform", "youtube:cissp", "tiktok:cissp", "youtube:ia", "tiktok:ia"]);
    expect(parseAccountRef("linkedin:platform")).toEqual({ network: "linkedin", owner: "platform" });
    expect(parseAccountRef("myspace:platform")).toBeNull();
  });

  it("several EBOS accounts for one brand are all listed, and a brand without a working one is said", () => {
    const two = [...SPG, spgAccount("li-cissp-2", "linkedin", ["cissp"])];
    const li = spgCoverage(two, "linkedin", "platform");
    expect(li.find((c) => c.brandId === "cissp")!.accounts.map((a) => a.id)).toEqual(["li-cissp", "li-cissp-2"]);
    expect(uncoveredBrands(li)).toEqual([]);
    expect(uncoveredBrands(spgCoverage(SPG, "facebook", "platform"))).toEqual(["ia"]);
    const paused = SPG.map((a) => (a.account_id === "li-ia" ? { ...a, status: "expired" } : a));
    expect(uncoveredBrands(spgCoverage(paused, "linkedin", "platform"))).toEqual(["ia"]);
  });

  it("a day becomes that day at the set hour in Montréal, winter and summer", () => {
    expect(publicationTime(new Date("2026-12-28T00:00:00Z"), 12).toISOString()).toBe("2026-12-28T17:00:00.000Z");
    expect(publicationTime(new Date("2027-07-01T00:00:00Z"), 9).toISOString()).toBe("2027-07-01T13:00:00.000Z");
  });
});

describe("the one switch", () => {
  beforeEach(() => {
    db.accounts = [{ id: 1, ref: "linkedin:platform", network: "linkedin", provider: "native_linkedin", owner: "platform", displayName: "Profil LinkedIn", mode: "local", present: true }];
    db.logs = [];
    db.setting = null;
  });

  it("is EBOS until someone chooses otherwise, an unknown value included", async () => {
    expect(await loadPublisher()).toEqual({ publisher: "ebos", hour: 12 });
    expect(resolvePublisher({ publisher: "buffer", hour: 99 })).toEqual({ publisher: "ebos", hour: 12 });
  });

  it("goes to this site and back, journaled, and keeps the hour", async () => {
    const at = new Date("2026-12-27T16:00:00Z");
    expect((await savePublisher({ hour: 9 }, "admin:test", at)).ok).toBe(true);
    expect((await savePublisher({ publisher: "site" }, "admin:test", at)).ok).toBe(true);
    expect(await loadPublisher()).toEqual({ publisher: "site", hour: 9 });
    expect(db.logs.at(-1)).toMatchObject({ type: "publishing_publisher_changed", payload: { from: { publisher: "ebos" }, to: { publisher: "site" }, by: "admin:test" } });
    const journaled = db.logs.length;
    await savePublisher({ publisher: "site" }, "admin:test", at);
    expect(db.logs).toHaveLength(journaled);
  });

  it("cuts an account and opens it again, journaled; an account with no local connection too", async () => {
    expect(await setPublishingMode("linkedin:platform", "disabled", "admin:test", new Date("2026-12-23T16:00:00Z"))).toMatchObject({ ok: true });
    expect(db.accounts[0]!.mode).toBe("disabled");
    expect(db.logs[0]).toMatchObject({ type: "publishing_mode_changed", payload: { account: "linkedin:platform", from: "open", to: "disabled" } });
    expect(await setPublishingMode("linkedin:platform", "open", "admin:test")).toMatchObject({ ok: true });
    expect(db.accounts[0]!.mode).toBe("local");
    expect((await setPublishingMode("facebook:platform", "disabled", "admin:test")).ok).toBe(true);
    expect(db.accounts.find((a) => a.ref === "facebook:platform")).toMatchObject({ mode: "disabled", present: false, provider: "native_meta" });
    expect((await setPublishingMode("youtube:ctffactory", "disabled", "admin:test")).ok).toBe(false);
  });

  it("lists every target, open or cut, with what EBOS holds for it", async () => {
    db.accounts[0]!.mode = "delegated";
    const view = await publicationAccounts(ok);
    expect(view).toMatchObject({ spg: "ok", settings: { publisher: "ebos" } });
    expect(view.accounts.map((a) => [a.ref, a.mode, a.local, a.uncovered])).toEqual([
      ["linkedin:platform", "open", true, []],
      ["facebook:platform", "open", false, ["ia"]],
      ["instagram:platform", "open", false, ["cissp", "ia"]],
      ["youtube:cissp", "open", false, ["cissp"]],
      ["tiktok:cissp", "open", false, ["cissp"]],
      ["youtube:ia", "open", false, ["ia"]],
      ["tiktok:ia", "open", false, ["ia"]],
    ]);
    expect(await publicationAccounts({ state: "unreachable", error: "timeout" })).toMatchObject({ spg: "unreachable", spgError: "timeout" });
  });
});
