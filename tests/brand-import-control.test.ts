import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { brandKitSha256 } from "@/lib/brand-kit/fingerprint";
import { EXPECTED_KITS, externalBrands, importControlProblems } from "@/lib/brands/import-control";

// Controlled import (EBOS, 17/12): an external brand's charter only as its owner published it.
const kit = JSON.parse(readFileSync("tests/fixtures/brand-kits/ctffactory.synthetic.json", "utf8")) as { brand_id: string; version: string };
const sha = brandKitSha256(kit);
const registry = { kits: [{ brand_id: "ctffactory", version: kit.version, sha256: sha, ebos_commit: "test" }] };

describe("controlled import of an external brand's charter", () => {
  it("the brands under control are the catalogue's external ones; the pinned registry starts empty, like EBOS's", () => {
    expect(externalBrands().sort()).toEqual(["ctffactory", "examboot"]);
    expect(EXPECTED_KITS.kits).toEqual([]);
  });

  it("accepts the published version with its fingerprint", () => {
    expect(importControlProblems(kit, sha, registry)).toEqual([]);
  });

  it("refuses an unpublished brand, version or fingerprint, and says the fingerprint it computed", () => {
    expect(importControlProblems({ ...kit, brand_id: "examboot" }, sha, registry).join(" ")).toContain("Aucune charte « examboot » publiée");
    expect(importControlProblems({ ...kit, version: "9.9.9" }, sha, registry).join(" ")).toContain("n'est pas publiée au registre EBOS (publiées : 0.1.0)");
    const p = importControlProblems(kit, "0".repeat(64), registry).join(" ");
    expect(p).toContain(`empreinte attendue ${sha}`);
    expect(p).toContain(`Empreinte calculée : ${"0".repeat(64)}`);
  });

  it("refuses a brand the EBOS catalogue does not declare", () => {
    expect(importControlProblems({ ...kit, brand_id: "inconnue" }, sha, registry).join(" ")).toContain("absente du catalogue EBOS");
  });

  it("leaves this platform's own brands (cissp, ia) to Ben's existing flow", () => {
    expect(importControlProblems({ ...kit, brand_id: "cissp" }, sha, { kits: [] })).toEqual([]);
    expect(importControlProblems({ ...kit, brand_id: "ia" }, sha, { kits: [] })).toEqual([]);
  });
});
