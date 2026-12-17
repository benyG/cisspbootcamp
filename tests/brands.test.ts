import { readFileSync } from "node:fs";

import { beforeEach, describe, expect, it, vi } from "vitest";

import { brandKitSha256 } from "@/lib/brand-kit/fingerprint";
import { builtinBrandKit } from "@/lib/brand-kit/builtin";
import { CHARTER_CONTRACT, DEFAULT_BUDGET, budgetOf, charterFile, factLines, motionProfileOf, networksOf, parseCharter, parseFactLines } from "@/lib/brands/charter";

/**
 * Brands and their stored charters (mission 2, piste 0): one file holds the
 * canonical brand-kit.v1, untouched, and the studio profile beside it; a
 * charter is imported once, versioned by its fingerprint, and read by
 * every production. An agent's import waits for Ben; Ben's is used at once.
 */
const kit = JSON.parse(readFileSync("tests/fixtures/brand-kits/ctffactory.synthetic.json", "utf8")) as Record<string, unknown>;
const profile = { brand_id: "ctffactory", image: { people: "Fictional security engineers, faces turned away.", avoid: "No hooded hacker." }, voice: { voice_id: "English_Narrator", speed: 1.05 }, budget: { short_usd: 1.5 }, networks: ["youtube", "tiktok"] };
const now = new Date("2026-12-16T10:00:00Z");

describe("a charter file", () => {
  it("reads the studio file and a bare brand-kit.v1, fingerprinting the kit as received", () => {
    const file = parseCharter({ contract: CHARTER_CONTRACT, brand_kit: kit, studio_profile: profile }, now);
    expect(file).toMatchObject({ ok: true, charter: { sha256: brandKitSha256(kit), profile: { voice: { voice_id: "English_Narrator" } } } });
    const bare = parseCharter(kit, now);
    expect(bare).toMatchObject({ ok: true, charter: { sha256: brandKitSha256(kit), profile: null } });
  });

  it("refuses another contract, a broken kit, a profile of another brand, an unknown profile field, a secret", () => {
    expect(parseCharter({ contract: "x" }, now)).toMatchObject({ ok: false });
    expect(parseCharter({ ...kit, palette: {} }, now)).toMatchObject({ ok: false, problems: expect.arrayContaining([expect.stringContaining("brand_kit.palette")]) });
    expect(parseCharter({ contract: CHARTER_CONTRACT, brand_kit: kit, studio_profile: { ...profile, brand_id: "examboot" } }, now)).toMatchObject({ ok: false, problems: [expect.stringContaining("« examboot »")] });
    expect(parseCharter({ contract: CHARTER_CONTRACT, brand_kit: kit, studio_profile: { ...profile, colour: "red" } }, now)).toMatchObject({ ok: false });
    expect(parseCharter({ contract: CHARTER_CONTRACT, brand_kit: kit, studio_profile: { ...profile, image: { look: "token sk_live_abcdefghijklmnop" } } }, now)).toMatchObject({ ok: false, problems: [expect.stringContaining("secret")] });
  });

  it("downloads as the file it is imported from (round trip, same fingerprint)", () => {
    const out = charterFile(kit, profile);
    const back = parseCharter(JSON.parse(JSON.stringify(out)), now);
    expect(back).toMatchObject({ ok: true, charter: { sha256: brandKitSha256(kit) } });
  });

  it("gives the renderer its motion profile only, and the studio its budget and networks with Ben's defaults", () => {
    const parsed = parseCharter({ contract: CHARTER_CONTRACT, brand_kit: kit, studio_profile: { ...profile, grounds: ["dark"] } }, now);
    if (!parsed.ok) throw new Error(parsed.problems.join());
    const p = parsed.charter.profile;
    expect(motionProfileOf(p)).toEqual({ brand_id: "ctffactory", grounds: ["dark"] });
    expect(budgetOf(p)).toEqual({ short_usd: 1.5, long_usd: 5, month_usd: 25 });
    expect(budgetOf(null)).toEqual(DEFAULT_BUDGET);
    expect(DEFAULT_BUDGET).toEqual({ short_usd: 2, long_usd: 5, month_usd: 25 });
    expect(networksOf(p)).toEqual(["youtube", "tiktok"]);
    expect(networksOf(null)).toEqual(["youtube", "tiktok", "instagram"]);
  });
});

describe("a brand's facts, one per line", () => {
  it("reads « label | value | unit | date », numbers as numbers, and writes them back", () => {
    const r = parseFactLines("Défis en ligne | 1200 | | 2026-12-01\n\nCatégories | 9,5 | thèmes | 2026-12-01");
    expect(r).toEqual({ ok: true, facts: [{ label: "Défis en ligne", value: 1200, unit: null, as_of: "2026-12-01" }, { label: "Catégories", value: 9.5, unit: "thèmes", as_of: "2026-12-01" }] });
    if (!r.ok) throw new Error(r.problems.join());
    expect(factLines(r.facts)).toBe("Défis en ligne | 1200 |  | 2026-12-01\nCatégories | 9.5 | thèmes | 2026-12-01");
  });

  it("says which line does not hold", () => {
    expect(parseFactLines("ok | 1 | | 2026-12-01\nsans date | 3")).toEqual({ ok: false, problems: ["Ligne 2 : « Libellé | valeur | unité | AAAA-MM-JJ » attendu."] });
  });
});

/* The stored charters, over an in-memory database. */
type B = { id: number; brandId: string; label: string; activeVersionId: number | null; facts: unknown };
type V = { id: number; brandRef: number; version: string; sha256: string; kit: unknown; profile: unknown; status: string; createdBy: string; approvedAt: Date | null; createdAt: Date };
const mem = vi.hoisted(() => ({ brands: [] as B[], versions: [] as V[] }));
const db = vi.hoisted(() => {
  const withActive = (b: B | undefined) => (b ? { ...b, activeVersion: mem.versions.find((v) => v.id === b.activeVersionId) ?? null } : null);
  return {
    brand: {
      findUnique: vi.fn(async ({ where }: { where: { brandId: string } }) => withActive(mem.brands.find((b) => b.brandId === where.brandId))),
      findMany: vi.fn(async () => mem.brands.map((b) => ({ ...withActive(b)!, versions: mem.versions.filter((v) => v.brandRef === b.id && v.status === "pending") }))),
      upsert: vi.fn(async ({ where, create, update }: { where: { brandId: string }; create: Omit<B, "id" | "activeVersionId" | "facts"> & { facts?: unknown }; update: Partial<B> }) => {
        let b = mem.brands.find((x) => x.brandId === where.brandId);
        if (b) Object.assign(b, update);
        else mem.brands.push((b = { id: mem.brands.length + 1, activeVersionId: null, facts: null, ...create }));
        return b;
      }),
      update: vi.fn(async ({ where, data }: { where: { id: number }; data: Partial<B> }) => Object.assign(mem.brands.find((b) => b.id === where.id)!, data)),
    },
    brandVersion: {
      findUnique: vi.fn(async ({ where }: { where: { id?: number; brandRef_sha256?: { brandRef: number; sha256: string } } }) => {
        const v = where.id ? mem.versions.find((x) => x.id === where.id) : mem.versions.find((x) => x.brandRef === where.brandRef_sha256!.brandRef && x.sha256 === where.brandRef_sha256!.sha256);
        if (!v) return null;
        const b = mem.brands.find((x) => x.id === v.brandRef)!;
        return { ...v, brand: { brandId: b.brandId, activeVersionId: b.activeVersionId } };
      }),
      findFirst: vi.fn(async ({ where }: { where: { sha256: string; brand: { brandId: string } } }) => {
        const b = mem.brands.find((x) => x.brandId === where.brand.brandId);
        return mem.versions.find((v) => v.brandRef === b?.id && v.sha256 === where.sha256 && v.status !== "refused") ?? null;
      }),
      create: vi.fn(async ({ data }: { data: Omit<V, "id" | "createdAt"> }) => {
        const v = { id: 100 + mem.versions.length, createdAt: now, ...data, profile: data.profile ?? null } as V;
        mem.versions.push(v);
        return v;
      }),
      update: vi.fn(async ({ where, data }: { where: { id: number }; data: Partial<V> }) => Object.assign(mem.versions.find((v) => v.id === where.id)!, data)),
    },
    actionLog: { create: vi.fn(async () => ({})) },
    $transaction: vi.fn(async (ops: Array<Promise<unknown>>) => Promise.all(ops)),
  };
});
vi.mock("@/lib/db", () => ({ prisma: db }));
// The EBOS registry of these tests: the synthetic CTFFactory kit, published in 0.1.0, 0.2.0 and 0.3.0 (lib/brands/import-control.ts).
vi.mock("@/contracts/ebos/brand-kits.expected.json", async () => {
  const { readFileSync: read } = await import("node:fs");
  const { brandKitSha256: sha } = await import("@/lib/brand-kit/fingerprint");
  const base = JSON.parse(read("tests/fixtures/brand-kits/ctffactory.synthetic.json", "utf8")) as Record<string, unknown>;
  return { default: { kits: ["0.1.0", "0.2.0", "0.3.0"].map((version) => ({ brand_id: "ctffactory", version, sha256: sha({ ...base, version }), ebos_commit: "test" })) } };
});

import { activateVersion, activeCharter, charterBySha, importCharter, listBrands, recordMissionCharter, refuseVersion } from "@/lib/brands/server";

beforeEach(() => {
  mem.brands = [];
  mem.versions = [];
});

describe("stored charters", () => {
  it("CISSP Bootcamp and Bâtisseur IA read the repository's charter until one is imported", async () => {
    const c = await activeCharter("cissp");
    expect(c).toMatchObject({ source: "code", versionId: null, sha256: brandKitSha256(builtinBrandKit("cert")) });
    expect(await activeCharter("ctffactory")).toBeNull();
    const list = await listBrands();
    expect(list.map((b) => [b.brandId, b.active?.source])).toEqual([["cissp", "code"], ["ia", "code"]]);
  });

  it("a charter from an agent always waits for Ben, even a new brand's first (recette 16/12: no brand, no budget without him)", async () => {
    const first = await importCharter({ raw: kit, by: "mcp:Agent", approve: false }, now);
    expect(first).toMatchObject({ ok: true, brandId: "ctffactory", active: false, status: "pending" });
    expect(await activeCharter("ctffactory")).toBeNull();
    await activateVersion((first as { versionId: number }).versionId, now);
    const next = { ...kit, version: "0.2.0" };
    const second = await importCharter({ raw: next, by: "mcp:Agent", approve: false }, now);
    expect(second).toMatchObject({ ok: true, active: false, status: "pending" });
    expect((await activeCharter("ctffactory"))?.version).toBe("0.1.0");
    // Ben puts it in service.
    await activateVersion((second as { versionId: number }).versionId, now);
    expect((await activeCharter("ctffactory"))?.version).toBe("0.2.0");
    expect((await listBrands()).find((b) => b.brandId === "ctffactory")).toMatchObject({ pending: 0, active: { version: "0.2.0", source: "stored" } });
  });

  it("Ben's import is used at once; the same charter twice is one version", async () => {
    await importCharter({ raw: kit, by: "admin", approve: true }, now);
    const again = await importCharter({ raw: { contract: CHARTER_CONTRACT, brand_kit: kit, studio_profile: null }, by: "admin", approve: true }, now);
    expect(again).toMatchObject({ ok: true, duplicate: true });
    expect(mem.versions).toHaveLength(1);
  });

  it("only Ben changes the studio profile of a version already stored", async () => {
    await importCharter({ raw: kit, by: "admin", approve: true }, now);
    const file = { contract: CHARTER_CONTRACT, brand_kit: kit, studio_profile: profile };
    expect(await importCharter({ raw: file, by: "mcp:Agent", approve: false }, now)).toMatchObject({ ok: false, error: expect.stringContaining("seul Ben") });
    expect(await importCharter({ raw: file, by: "admin", approve: true }, now)).toMatchObject({ ok: true, duplicate: false });
    expect((await activeCharter("ctffactory"))?.profile).toMatchObject({ voice: { voice_id: "English_Narrator" } });
  });

  it("refuses an external brand's charter its owner did not publish to the EBOS registry, from Ben too, and stores nothing (17/12)", async () => {
    const unpublished = await importCharter({ raw: { ...kit, version: "0.9.0" }, by: "admin", approve: true }, now);
    expect(unpublished).toMatchObject({ ok: false, problems: [expect.stringContaining("n'est pas publiée au registre EBOS")] });
    const altered = await importCharter({ raw: { ...kit, signature: "Autre signature" }, by: "mcp:Agent", approve: false }, now);
    expect(altered).toMatchObject({ ok: false, problems: [expect.stringContaining("n'est pas celle publiée au registre EBOS")] });
    const examboot = await importCharter({ raw: { ...kit, brand_id: "examboot" }, by: "admin", approve: true }, now);
    expect(examboot).toMatchObject({ ok: false, problems: [expect.stringContaining("Aucune charte « examboot » publiée")] });
    expect(mem.brands).toEqual([]);
    expect(mem.versions).toEqual([]);
  });

  it("refuses a broken charter with its reasons, and stores nothing", async () => {
    const r = await importCharter({ raw: { ...kit, cta_url: "http://x" }, by: "admin", approve: true }, now);
    expect(r).toMatchObject({ ok: false, problems: [expect.stringContaining("cta_url")] });
    expect(mem.brands).toEqual([]);
  });

  it("finds a version by the fingerprint a mission names; a refused one is never used", async () => {
    await importCharter({ raw: kit, by: "admin", approve: true }, now);
    const pending = await importCharter({ raw: { ...kit, version: "0.3.0" }, by: "mcp:Agent", approve: false }, now);
    expect(await charterBySha("ctffactory", brandKitSha256(kit))).toMatchObject({ version: "0.1.0" });
    expect(await refuseVersion((pending as { versionId: number }).versionId)).toMatchObject({ ok: true });
    expect(await charterBySha("ctffactory", brandKitSha256({ ...kit, version: "0.3.0" }))).toBeNull();
    expect(await refuseVersion(mem.brands[0]!.activeVersionId!)).toMatchObject({ ok: false });
  });

  it("keeps a mission's kit for the brand, usable by its fingerprint, never put in service by itself (recette 16/12)", async () => {
    await recordMissionCharter({ rawKit: kit, kit: kit as never, sha256: brandKitSha256(kit), profile: null, missionId: "m-1" }, now);
    expect(await activeCharter("ctffactory")).toBeNull();
    expect((await charterBySha("ctffactory", brandKitSha256(kit)))?.version).toBe("0.1.0");
    const later = { ...kit, version: "0.4.0" };
    await recordMissionCharter({ rawKit: later, kit: later as never, sha256: brandKitSha256(later), profile: null, missionId: "m-2" }, now);
    expect(await activeCharter("ctffactory")).toBeNull();
    expect(mem.versions.map((v) => [v.version, v.status, v.createdBy])).toEqual([["0.1.0", "approved", "mission:m-1"], ["0.4.0", "approved", "mission:m-2"]]);
  });
});
