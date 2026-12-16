import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { builtinBrandKit, isBuiltinBrand } from "@/lib/brand-kit/builtin";
import { brandKitSha256 } from "@/lib/brand-kit/fingerprint";
import { brandKitProblems, brandKitSchema, canonicalJson, engineReadiness } from "@/lib/brand-kit/schema";
import { motionKit } from "@/lib/marketing/motion/server";

const synthetic = () => JSON.parse(readFileSync("tests/fixtures/brand-kits/ctffactory.synthetic.json", "utf8")) as Record<string, unknown>;

describe("brand-kit.v1", () => {
  it("accepts the platform's two kits and the synthetic CTFFactory kit", () => {
    expect(builtinBrandKit("cert").brand_id).toBe("cissp");
    expect(builtinBrandKit("ia").brand_id).toBe("ia");
    expect(brandKitSchema.safeParse(synthetic()).success).toBe(true);
    expect(isBuiltinBrand("cissp") && isBuiltinBrand("ia") && !isBuiltinBrand("ctffactory")).toBe(true);
  });

  it("is strict: no unknown field, no bad colour, no signed URL; no secret nor real e-mail address", () => {
    expect(brandKitSchema.safeParse({ ...synthetic(), secret: "x" }).success).toBe(false);
    expect(brandKitSchema.safeParse({ ...synthetic(), palette: { ...(synthetic().palette as object), accent: "green" } }).success).toBe(false);
    expect(brandKitSchema.safeParse({ ...synthetic(), cta_url: "https://ctffactory.example.test/?token=abc" }).success).toBe(false);
    expect(brandKitSchema.safeParse({ ...synthetic(), cta_url: "http://ctffactory.example.test" }).success).toBe(false);
    const now = new Date("2026-12-15T10:00:00Z");
    expect(brandKitProblems(brandKitSchema.parse({ ...synthetic(), signature: "Écrire à contact@ctffactory.com" }), now)).not.toEqual([]);
    expect(brandKitProblems(brandKitSchema.parse({ ...synthetic(), signature: "Écrire à contact@ctffactory.example.test" }), now)).toEqual([]);
    expect(brandKitProblems(brandKitSchema.parse({ ...synthetic(), video_style: "sk_live_0123456789abcdef" }), now)).not.toEqual([]);
  });

  it("has a fingerprint that does not depend on the order of the keys", () => {
    const kit = brandKitSchema.parse(synthetic());
    const reordered = brandKitSchema.parse(JSON.parse(JSON.stringify(Object.fromEntries(Object.entries(synthetic()).reverse()))));
    expect(brandKitSha256(reordered)).toBe(brandKitSha256(kit));
    expect(brandKitSha256(kit)).toMatch(/^[a-f0-9]{64}$/);
    expect(brandKitSha256({ ...kit, version: "0.1.1" })).not.toBe(brandKitSha256(kit));
    expect(canonicalJson({ b: 1, a: [{ d: 2, c: 3 }] })).toBe('{"a":[{"c":3,"d":2}],"b":1}');
  });

  it("asks a file for any face the engine does not ship", () => {
    const kit = brandKitSchema.parse(synthetic());
    expect(engineReadiness(kit)).toEqual([]);
    const missing = brandKitSchema.parse({ ...synthetic(), typography: { display: { family: "Space Grotesk", url: null }, body: { family: "Inter", url: null }, mono: { family: "monospace", url: null } } });
    expect(engineReadiness(missing)).toEqual(["Police display « Space Grotesk » sans fichier (typography.display.url)."]);
  });

  it("gives this platform's videos their usual signature, address and dots", () => {
    expect(motionKit("cert")).toMatchObject({ signature: "CISSP Bootcamp", dots: 15, palette: { night: "#071A33", green: "#17B890", placeholder: "#0b2238" }, fonts: { display: "Inter Tight", text: "Inter" } });
    expect(motionKit("ia")).toMatchObject({ signature: "Bâtisseur IA", palette: { green: "#17B890" } });
    expect(motionKit("cert")).not.toHaveProperty("logoUrl");
  });
});
