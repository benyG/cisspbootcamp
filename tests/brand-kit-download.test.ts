import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Admin › Marques hands out the brand kit in service, byte for byte as it is
 * fingerprinted (EBOS mission, 17/12): sha256 of the file served = the kit's
 * canonical fingerprint, the same Python computes for EBOS and CTFFactory.
 * Admin session only; a kit whose bytes do not give its fingerprint is not
 * served.
 */
const session = vi.hoisted(() => ({ value: null as unknown }));
const stored = vi.hoisted(() => ({ version: null as unknown }));
vi.mock("@/auth", () => ({ auth: vi.fn(async () => session.value) }));
vi.mock("@/lib/db", () => ({
  prisma: {
    brand: { findUnique: vi.fn(async () => null) },
    brandVersion: { findUnique: vi.fn(async () => stored.version) },
  },
}));

import { builtinRawKit } from "@/lib/brand-kit/builtin";
import { canonicalJson } from "@/lib/brand-kit/canonical";
import { brandKitDownload } from "@/lib/brands/download";
import { GET as kitRoute } from "@/app/admin/marques/[brandId]/brand-kit/route";
import { GET as charterRoute } from "@/app/admin/marques/[brandId]/charte/route";

const sha = (b: string | Buffer) => createHash("sha256").update(b).digest("hex");
// Computed with Python: json.dumps(kit, sort_keys=True, separators=(",", ":"), ensure_ascii=False), sha256.
const PYTHON = { cissp: "449a4cad2d069041edc5051d7e7d92692bba78f8baf179ff2d42919ecb0768a4", ia: "1e63035a09ae1827267d4115fc5b7074909bcf55cf97879ca75b2bde14eb8e15" };
const call = (route: typeof kitRoute, brandId: string, query = "") => route(new Request(`https://app.test/admin/marques/${brandId}/x${query}`), { params: Promise.resolve({ brandId }) });

beforeEach(() => {
  session.value = { user: { email: "coach@example.test" } };
  stored.version = null;
});

describe("the brand kit served by Admin › Marques", () => {
  it("is only for the admin session", async () => {
    session.value = null;
    expect((await call(kitRoute, "cissp")).status).toBe(401);
    expect((await call(charterRoute, "cissp")).status).toBe(401);
  });

  it("is the canonical file of the kit in service: its sha256 is the fingerprint Python computes", async () => {
    for (const brandId of ["cissp", "ia"] as const) {
      const res = await call(kitRoute, brandId);
      expect(res.status).toBe(200);
      const body = Buffer.from(await res.arrayBuffer());
      expect(sha(body)).toBe(PYTHON[brandId]);
      expect(res.headers.get("x-brand-kit-sha256")).toBe(PYTHON[brandId]);
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect(res.headers.get("content-disposition")).toContain(`${brandId}.brand-kit.1.0.0.json`);
      // Not altered on the way out: the repository's file, canonicalised, nothing added or dropped.
      expect(body.toString("utf8")).toBe(canonicalJson(JSON.parse(readFileSync(`content/brand-kits/${brandId}.json`, "utf8"))));
      expect(JSON.parse(body.toString("utf8"))).toEqual(builtinRawKit(brandId));
    }
  });

  it("serves the full studio charter with the kit's fingerprint, and the kit inside it unchanged", async () => {
    const res = await call(charterRoute, "ia");
    expect(res.status).toBe(200);
    expect(res.headers.get("x-brand-kit-sha256")).toBe(PYTHON.ia);
    const file = JSON.parse(await res.text()) as { contract: string; brand_kit: unknown };
    expect(file.contract).toBe("studio-charter.v1");
    expect(sha(canonicalJson(file.brand_kit))).toBe(PYTHON.ia);
  });

  it("refuses to serve a kit whose bytes do not give the fingerprint on record, and a version of another brand", async () => {
    expect(() => brandKitDownload({ brandId: "acme", version: "1.0.0", rawKit: { a: 1 }, sha256: "0".repeat(64) })).toThrow("rien n'est servi");
    stored.version = { id: 9, version: "2.0.0", sha256: "f".repeat(64), kit: builtinRawKit("cissp"), profile: null };
    expect((await call(kitRoute, "cissp", "?version=9")).status).toBe(500);
    stored.version = { id: 9, version: "1.0.0", sha256: PYTHON.cissp, kit: builtinRawKit("cissp"), profile: null };
    expect((await call(kitRoute, "ia", "?version=9")).status).toBe(404);
    expect((await call(kitRoute, "cissp", "?version=9")).status).toBe(200);
  });
});
