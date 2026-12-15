import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { brandKitSchema } from "@/lib/brand-kit/schema";
import { acceptedType, isPublicAssetUrl, kitAssetUrl } from "@/lib/production/assets";

const kit = brandKitSchema.parse(JSON.parse(readFileSync("tests/fixtures/brand-kits/ctffactory.synthetic.json", "utf8")));

describe("brand files relayed for the drawing page", () => {
  it("relays only the files the kit names: the small logo first, then the faces", () => {
    expect(kitAssetUrl(kit, "logo")).toBe("https://brand.example.test/ctffactory/logo-small.png");
    expect(kitAssetUrl(kit, "display")).toBe("https://fonts.example.test/jetbrains-mono-800.woff2");
    expect(kitAssetUrl(kit, "body")).toBeNull();
  });

  it("never fetches from an IP, a local or internal host, a port or with credentials", () => {
    expect(isPublicAssetUrl("https://ctffactory.example.test/static/logo.svg")).toBe(true);
    for (const bad of ["http://ctffactory.example.test/a.svg", "https://169.254.169.254/latest", "https://localhost/a.png", "https://intranet/a.png", "https://files.corp/a.png", "https://a.example.test:8443/a.png", "https://[::1]/a.png", "not a url"]) {
      expect(isPublicAssetUrl(bad), bad).toBe(false);
    }
  });

  it("accepts only the types an asset may have", () => {
    expect(acceptedType("logo", "image/svg+xml; charset=utf-8")).toBe(true);
    expect(acceptedType("logo", "text/html")).toBe(false);
    expect(acceptedType("display", "font/woff2")).toBe(true);
    expect(acceptedType("display", "image/png")).toBe(false);
  });
});
