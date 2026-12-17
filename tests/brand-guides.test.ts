import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { canonicalSha256 } from "@/lib/brand-kit/canonical";
import { brandKitSha256 } from "@/lib/brand-kit/fingerprint";
import { brandKitSchema } from "@/lib/brand-kit/schema";

/**
 * The brand guides of CISSP Bootcamp and Bâtisseur IA (17/12, on the model
 * of CTFFactory's 2.0.0 guide): what the brand-kit.v1 contract has no field
 * for, every value sourced. A proposal for Ben: the kits in service stay
 * 1.0.0, untouched. Each guide is locked to its kit by a lock file, and
 * every file it names is checked byte for byte.
 */
const BRANDS = ["cissp", "ia"] as const;
// The kits in service (brand-kit.v1 1.0.0): the guides must not change them.
const KIT_SHA = { cissp: "449a4cad2d069041edc5051d7e7d92692bba78f8baf179ff2d42919ecb0768a4", ia: "1e63035a09ae1827267d4115fc5b7074909bcf55cf97879ca75b2bde14eb8e15" };
const read = (p: string) => JSON.parse(readFileSync(p, "utf8")) as Record<string, unknown>;
const sha = (b: Buffer) => createHash("sha256").update(b).digest("hex");

type Guide = {
  contract: string;
  status: string;
  kit: { brand_id: string; version: string };
  logos: Array<{ file: string; bytes: number; sha256: string }>;
  typography: { hosted_font_files: Array<{ file: string; bytes: number; sha256: string }> };
  editorial: { taglines: Record<string, { text: string; source: string }> };
  known_gaps: string[];
  changelog: Array<{ version: string; date: string; change: string }>;
};

describe.each(BRANDS)("the brand guide of %s", (brand) => {
  const kit = read(`content/brand-kits/${brand}.json`);
  const guide = read(`content/brand-kits/${brand}.brand-guide.json`) as unknown as Guide;
  const lock = read(`content/brand-kits/${brand}.brand-kit.lock.json`);

  it("is a proposal bound to the kit in service, which stays untouched", () => {
    expect(guide.contract).toBe("cisspbootcamp.brand-guide.v1");
    expect(guide.status).toContain("à valider par Ben");
    expect(guide.kit).toEqual({ brand_id: brand, version: "1.0.0" });
    expect(brandKitSchema.parse(kit).version).toBe("1.0.0");
    expect(brandKitSha256(kit)).toBe(KIT_SHA[brand]);
  });

  it("is locked to its kit: the lock file names both fingerprints", () => {
    expect(lock).toEqual({ brand_id: brand, brand_kit_version: "1.0.0", brand_kit_sha256: KIT_SHA[brand], guide_sha256: canonicalSha256(guide) });
  });

  it("names only files that exist, byte for byte", () => {
    for (const f of [...guide.logos, ...guide.typography.hosted_font_files]) {
      expect(existsSync(f.file), f.file).toBe(true);
      const bytes = readFileSync(f.file);
      expect(bytes.length, f.file).toBe(f.bytes);
      expect(sha(bytes), f.file).toBe(f.sha256);
    }
    expect(guide.logos.length).toBeGreaterThan(0);
  });

  it("quotes taglines that are really on the site, with their source", () => {
    const entries = Object.values(guide.editorial.taglines);
    expect(entries.length).toBeGreaterThan(0);
    for (const t of entries) {
      const file = t.source.split(":")[0]!;
      expect(existsSync(file), t.source).toBe(true);
      const first = t.text.replace(/[«»"“”]/g, "").split(/\s+/).slice(0, 3).join(" ");
      // The site's own markup is left out: {{…}} marks the words shown in green, and a headline may be split into tags.
      expect(readFileSync(file, "utf8").replace(/&apos;/g, "'").replace(/&nbsp;|\u00a0/g, " ").replace(/\{\{|\}\}/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " "), t.source).toContain(first);
    }
  });

  it("says what is missing, and keeps its history", () => {
    expect(guide.known_gaps.length).toBeGreaterThan(0);
    expect(guide.changelog[0]).toMatchObject({ date: "2026-12-17" });
  });
});

describe("Bâtisseur IA's guide", () => {
  it("never names Ben (the brand speaks for the team and ExamBoot)", () => {
    // Outside its status and history (« à valider par Ben »), its prohibitions and its gaps (which may quote a page that names him, to fix it),
    // Ben appears only in a rule that forbids naming him.
    const rest = read("content/brand-kits/ia.brand-guide.json");
    for (const key of ["status", "known_gaps", "forbidden", "changelog"]) delete rest[key];
    const texts: string[] = [];
    const walk = (v: unknown): void => {
      if (typeof v === "string") texts.push(v);
      else if (Array.isArray(v)) v.forEach(walk);
      else if (v && typeof v === "object") Object.values(v).forEach(walk);
    };
    walk(rest);
    for (const t of texts.filter((x) => /\bBen\b/.test(x))) expect(t, t).toMatch(/jamais|ne nomme|sans nommer|n.est pas nommé|interdit|ne cite|pas pour Ben|^Nommer Ben/i);
  });
});
