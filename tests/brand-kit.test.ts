import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { builtinBrandKit, isBuiltinBrand } from "@/lib/brand-kit/builtin";
import { brandKitSha256 } from "@/lib/brand-kit/fingerprint";
import { ENGINE_FONT_FILES } from "@/lib/brand-kit/engine-fonts";
import { brandKitProblems, brandKitSchema, canonicalJson, engineReadiness } from "@/lib/brand-kit/schema";
import { motionFonts } from "@/lib/marketing/motion/kit";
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
    const missing = brandKitSchema.parse({ ...synthetic(), typography: { display: { family: "Archivo Black", url: null }, body: { family: "Inter", url: null }, mono: { family: "monospace", url: null } } });
    expect(engineReadiness(missing)).toEqual(["Police display « Archivo Black » sans fichier (typography.display.url)."]);
  });

  it("ships Space Grotesk for ExamBoot (direction 17/12): no file needed in the kit, drawn from this site's own copy", () => {
    const examboot = brandKitSchema.parse({ ...synthetic(), typography: { display: { family: "Space Grotesk", url: null }, body: { family: "Inter", url: null }, mono: { family: "ui-monospace", url: null } } });
    expect(engineReadiness(examboot)).toEqual([]);
    expect(motionFonts(examboot)).toMatchObject({ display: "Space Grotesk", displayUrl: "/motion/space-grotesk-latin-wght.woff2", text: "Inter", textUrl: undefined });
    for (const path of Object.values(ENGINE_FONT_FILES)) {
      const bytes = readFileSync(`public${path}`);
      expect(bytes.subarray(0, 4).toString("latin1"), path).toBe("wOF2");
      expect(bytes.length).toBeLessThan(100_000);
    }
    expect(readFileSync("public/motion/SPACE-GROTESK-OFL.txt", "utf8")).toContain("SIL Open Font License, Version 1.1");
    // A kit that gives its own file keeps it.
    const own = brandKitSchema.parse({ ...synthetic(), typography: { display: { family: "Space Grotesk", url: "https://brand.example.test/sg.woff2" }, body: { family: "Inter", url: null }, mono: { family: "ui-monospace", url: null } } });
    expect(motionFonts(own).displayUrl).toBe("https://brand.example.test/sg.woff2");
  });

  it("gives this platform's videos their usual signature, address and dots", () => {
    expect(motionKit("cert")).toMatchObject({ signature: "CISSP Bootcamp", dots: 15, palette: { night: "#071A33", green: "#17B890", placeholder: "#0b2238" }, fonts: { display: "Inter Tight", text: "Inter" } });
    expect(motionKit("ia")).toMatchObject({ signature: "Bâtisseur IA", palette: { green: "#17B890" } });
    expect(motionKit("cert")).not.toHaveProperty("logoUrl");
  });
});
