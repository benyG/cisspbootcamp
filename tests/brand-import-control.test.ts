import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { brandKitSha256 } from "@/lib/brand-kit/fingerprint";
import { EXPECTED_KITS, expectedFromRegistry, externalBrands, importControlProblems } from "@/lib/brands/import-control";

// Controlled import (EBOS, 17/12): an external brand's charter only as its owner published it.
const kit = JSON.parse(readFileSync("tests/fixtures/brand-kits/ctffactory.synthetic.json", "utf8")) as { brand_id: string; version: string };
const sha = brandKitSha256(kit);
const registry = { kits: [{ brand_id: "ctffactory", version: kit.version, sha256: sha, ebos_commit: "test" }] };

describe("controlled import of an external brand's charter", () => {
  it("accepts both external charters from the pinned EBOS registry", () => {
    expect(externalBrands().sort()).toEqual(["ctffactory", "examboot"]);
    expect(EXPECTED_KITS.kits.map(({ brand_id, version }) => [brand_id, version])).toEqual([
      ["ctffactory", "2.0.0"],
      ["examboot", "1.0.1"],
    ]);
    for (const published of EXPECTED_KITS.kits) {
      expect(published.ebos_commit).toBe(EXPECTED_KITS.ebos_commit);
      expect(importControlProblems(published, published.sha256)).toEqual([]);
      expect(importControlProblems(published, "0".repeat(64))).toHaveLength(1);
    }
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

describe("the expected list, derived from the EBOS registry (scripts/ebos-brand-kits.ts)", () => {
  const ebosKit = JSON.parse(readFileSync("tests/fixtures/ebos/brand-kits/ctffactory.json", "utf8")) as { brand_id: string; version: string };

  it("takes each external brand's published charter with its canonical fingerprint and the EBOS commit", () => {
    const { registry, problems } = expectedFromRegistry([{ name: "ctffactory.json", raw: ebosKit }], "8ffa58ae");
    expect(problems).toEqual([]);
    expect(registry.kits).toEqual([{ brand_id: "ctffactory", version: ebosKit.version, sha256: "3eef1804bda888a39da714af6acc20758adb803670ec96eb6d34fc2c1e6f26b7", ebos_commit: "8ffa58ae" }]);
    expect(importControlProblems(ebosKit, registry.kits[0]!.sha256, registry)).toEqual([]);
  });

  it("leaves this platform's own charters to Ben's flow, even when published to the registry", () => {
    const { registry, problems } = expectedFromRegistry([{ name: "cissp.json", raw: JSON.parse(readFileSync("content/brand-kits/cissp.json", "utf8")) }, { name: "ia.json", raw: JSON.parse(readFileSync("content/brand-kits/ia.json", "utf8")) }], "8ffa58ae");
    expect(problems).toEqual([]);
    expect(registry.kits).toEqual([]);
  });

  it("refuses a misnamed file, an unknown brand or an invalid charter, and then writes nothing", () => {
    expect(expectedFromRegistry([{ name: "examboot.json", raw: ebosKit }], "x").problems.join(" ")).toContain("attendu ctffactory.json");
    expect(expectedFromRegistry([{ name: "inconnue.json", raw: { ...ebosKit, brand_id: "inconnue" } }], "x").problems.join(" ")).toContain("absente du catalogue EBOS");
    expect(expectedFromRegistry([{ name: "ctffactory.json", raw: { ...ebosKit, palette: {} } }], "x").problems.join(" ")).toContain("charte invalide");
  });
});
