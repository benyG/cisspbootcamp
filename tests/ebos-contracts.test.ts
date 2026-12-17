import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { builtinBrandKit } from "@/lib/brand-kit/builtin";
import { canonicalJson, canonicalSha256, pythonNumber } from "@/lib/brand-kit/canonical";
import { brandKitSha256 } from "@/lib/brand-kit/fingerprint";
import { brandKitProblems, brandKitSchema } from "@/lib/brand-kit/schema";
import { CATALOG, PROVIDER, TRANSITIONS, canTransition, missionProblems, productionMissionSchema } from "@/lib/production/mission";

/**
 * Interoperability with the canonical EBOS contracts (services_examboot-ops
 * contracts/production/, commit 8ffa58ae (fusion d’EBOS #48), catalogue 1.1.0, vendored in contracts/ebos/):
 * the files are the pinned ones, the fingerprint is EBOS's and CTFFactory's
 * (Python json.dumps sort_keys, compact, ensure_ascii False), the zod
 * mirrors give the same verdicts as EBOS's validator (Draft 2020-12) on the
 * vectors it produced (tests/fixtures/ebos/schema-vectors.json), and the
 * EBOS synthetic fixtures pass.
 */
const read = (p: string) => JSON.parse(readFileSync(p, "utf8")) as unknown;
const pin = read("contracts/ebos/PIN.json") as { commit: string; files: string[]; sha256: Record<string, string> };
const ebosKit = read("tests/fixtures/ebos/brand-kits/ctffactory.json");
const missions = [1, 2, 3, 4].map((i) => read(`tests/fixtures/ebos/missions/example-ctf-video-00${i}.json`) as Record<string, unknown>);
const vectors = read("tests/fixtures/ebos/schema-vectors.json") as { brand_kit: Array<{ name: string; valid: boolean; document: unknown }>; mission: Array<{ name: string; valid: boolean; document: unknown }> };
const now = new Date("2026-12-15T10:00:00Z");

describe("vendored EBOS contracts", () => {
  it("are byte for byte the pinned files", () => {
    expect(pin.commit).toBe("8ffa58ae");
    expect((read("contracts/ebos/capability-catalog.v1.json") as { version: string }).version).toBe("1.1.0");
    for (const file of pin.files) {
      const sha = createHash("sha256").update(readFileSync(`contracts/ebos/${file}`)).digest("hex");
      expect(sha, file).toBe(pin.sha256[file]);
    }
  });

  it("declare this platform the provider of video_motion for ctffactory and examboot, never for its own brands", () => {
    const entry = CATALOG.capabilities.find((c) => c.capability === "video_motion" && c.provider.product === PROVIDER.product && c.provider.tool === PROVIDER.tool);
    expect(entry?.serves).toEqual(["ctffactory", "examboot"]);
    expect(entry?.serves).not.toContain("cissp");
    expect(entry?.serves).not.toContain("ia");
    expect(TRANSITIONS.requested).toEqual(["awaiting_validation", "rejected", "expired"]);
    expect(canTransition("awaiting_validation", "requested")).toBe(false);
  });
});

describe("canonical fingerprint (shared with EBOS and CTFFactory)", () => {
  it("gives the EBOS fixture kit the hash its missions carry", () => {
    expect(brandKitSha256(ebosKit)).toBe("3eef1804bda888a39da714af6acc20758adb803670ec96eb6d34fc2c1e6f26b7");
    for (const m of missions) expect(m.brand_kit_sha256).toBe(brandKitSha256(ebosKit));
  });

  it("writes exactly what Python writes for accents, controls, emoji, separators, numbers and key order", () => {
    // Computed with ebos.production.canonical_sha256 (Python 3) on the same document.
    const doc = { "é": "« Ça marche » — naïve façade", z: [1, 2.5, -3, 0, 100, 1e-7, 12345678901234], ctl: "tab\tnew\nline\u0001\u001f\"\\/", emoji: "🚀    ", a: { b: null, a: true, B: false } };
    expect(canonicalJson(doc)).toBe('{"a":{"B":false,"a":true,"b":null},"ctl":"tab\\tnew\\nline\\u0001\\u001f\\"\\\\/","emoji":"🚀    ","z":[1,2.5,-3,0,100,1e-07,12345678901234],"é":"« Ça marche » — naïve façade"}');
    expect(canonicalSha256(doc)).toBe("38e3f339acb06a7c45a8b4ca53524c0da87b753a1d54d3a017e824df753e55d3");
  });

  it("formats numbers as Python's json.dumps(json.loads(JSON.stringify(n)))", () => {
    // Checked against Python 3 on the same JSON text; integral values are ints on both sides.
    expect([0.42, 1e-7, 1e-5, 0.0001, 1e16, 1.5e16, 2.5, -0, 100, 1e22, 0.1 + 0.2, 123.456e5, 1.5e-10, -3.75].map(pythonNumber)).toEqual(["0.42", "1e-07", "1e-05", "0.0001", "10000000000000000", "15000000000000000", "2.5", "0", "100", "10000000000000000000000", "0.30000000000000004", "12345600", "1.5e-10", "-3.75"]);
  });
});

describe("zod mirrors give EBOS's verdicts", () => {
  it.each(vectors.brand_kit.map((v) => [v.name, v] as const))("brand-kit.v1 · %s", (_name, v) => {
    expect(brandKitSchema.safeParse(v.document).success).toBe(v.valid);
  });

  it.each(vectors.mission.map((v) => [v.name, v] as const))("production-mission.v1 · %s", (_name, v) => {
    expect(productionMissionSchema.safeParse(v.document).success).toBe(v.valid);
  });
});

describe("EBOS synthetic fixtures", () => {
  it("parse in every state and pass the checks EBOS runs, mission 001 included", () => {
    for (const m of missions) expect(productionMissionSchema.safeParse(m).success, String(m.mission_id)).toBe(true);
    const kit = brandKitSchema.parse(ebosKit);
    expect(brandKitProblems(kit, now)).toEqual([]);
    expect(missionProblems(productionMissionSchema.parse(missions[0]), kit, brandKitSha256(ebosKit), now)).toEqual([]);
  });

  it("refuses what check_mission refuses: foreign facts, a fact dated after the mission, an unlisted provider, another kit", () => {
    const kit = brandKitSchema.parse(ebosKit);
    const sha = brandKitSha256(ebosKit);
    const base = missions[0] as Record<string, unknown> & { facts: Array<Record<string, unknown>> };
    const check = (over: Record<string, unknown>) => missionProblems(productionMissionSchema.parse({ ...base, ...over }), kit, sha, now).join(" ");
    expect(check({ facts: [{ ...base.facts[0], source_product: "formations" }] })).toContain("seul « ctffactory » fournit");
    expect(check({ facts: [{ ...base.facts[0], as_of: "2026-12-16" }] })).toContain("daté après la création");
    expect(check({ provider: { product: "examboot", tool: "animations" } })).toContain("pas déclaré");
    expect(check({ brand_kit_sha256: "0".repeat(64) })).toContain("empreinte sha256");
    expect(check({ brand_kit_version: "0.2.0" })).toContain("Version de charte");
    expect(check({ cost: { amount: 1, currency: "ZZZ", unknown: false } })).toContain("Devise ZZZ");
    expect(missionProblems(productionMissionSchema.parse(base), kit, sha, new Date("2026-12-14T00:00:00Z")).join(" ")).toContain("created_on est dans le futur");
  });

  it("finds no secret or real address in a kit, and refuses one dated in the future", () => {
    const kit = brandKitSchema.parse(ebosKit);
    expect(brandKitProblems({ ...kit, signature: "contact@ctffactory.com" }, now).join(" ")).toContain("adresse e-mail");
    expect(brandKitProblems({ ...kit, video_style: "ghp_abcdefghijklmnopqrstuvwxyz" }, now).join(" ")).toContain("secret");
    expect(brandKitProblems({ ...kit, updated_on: "2026-12-16" }, now).join(" ")).toContain("futur");
  });

  it("keeps this platform's own kits canonical", () => {
    for (const k of [builtinBrandKit("cert"), builtinBrandKit("ia")]) {
      expect(brandKitSchema.safeParse(k).success).toBe(true);
      expect(brandKitProblems(k, now)).toEqual([]);
    }
  });
});
