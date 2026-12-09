import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ env: { META_APP_ID: "123", META_APP_SECRET: "s", META_GRAPH_VERSION: "v26.0", META_PAGE_ID: "", NEXT_PUBLIC_APP_URL: "https://cisspbootcamp.online", GOOGLE_TOKEN_ENCRYPTION_KEY: "", AUTH_SECRET: "x" } }));
vi.mock("@/lib/db", () => ({ prisma: {} }));
vi.mock("@/lib/integration-alerts-server", () => ({ reportIntegrationError: vi.fn() }));
vi.mock("@vercel/blob", () => ({ put: vi.fn() }));

import { PNG } from "pngjs";

import { toJpeg } from "@/lib/jpeg";
import { mediaToken, mediaUrl, readMediaToken } from "@/lib/media-link";
import { META_SCOPES, metaConsentUrl, pickPage } from "@/lib/meta";

describe("signed media links", () => {
  const now = new Date("2026-12-09T10:00:00Z");
  it("reads back the file it names, with its type", () => {
    expect(readMediaToken(mediaToken("marketing/animations/12-a.mp4", "k", now), "k", now)).toEqual({ pathname: "marketing/animations/12-a.mp4", type: "video/mp4" });
  });
  it("refuses a forged, foreign or expired link", () => {
    const t = mediaToken("marketing/meta/visuel-x.jpg", "k", now);
    expect(readMediaToken(t, "other", now)).toBeNull();
    expect(readMediaToken(`${t.split(".")[0]}x.${t.split(".")[1]}`, "k", now)).toBeNull();
    expect(readMediaToken(t, "k", new Date("2026-12-09T17:00:01Z"))).toBeNull();
    expect(readMediaToken(mediaToken("secret.txt", "k", now), "k", now)).toBeNull();
    expect(readMediaToken("garbage", "k", now)).toBeNull();
  });
  it("builds the public URL Meta fetches", () => {
    expect(mediaUrl("https://cisspbootcamp.online/", "a/b/clip.mp4", "k", now)).toMatch(/^https:\/\/cisspbootcamp\.online\/api\/media\/[\w-]+\.[\w-]+\/clip\.mp4$/);
  });
});

describe("Meta connection", () => {
  it("asks for the publishing permissions on the right redirect", () => {
    const url = new URL(metaConsentUrl("st4te"));
    expect(url.origin + url.pathname).toBe("https://www.facebook.com/v26.0/dialog/oauth");
    expect(url.searchParams.get("redirect_uri")).toBe("https://cisspbootcamp.online/api/meta/callback");
    expect(url.searchParams.get("scope")!.split(",")).toEqual(META_SCOPES);
    expect(META_SCOPES).toEqual(expect.arrayContaining(["pages_manage_posts", "instagram_content_publish"]));
  });
  it("picks the Page Ben named, else the first", () => {
    const pages = [{ id: "1", name: "Perso", access_token: "a" }, { id: "2", name: "CISSP Bootcamp", access_token: "b" }];
    expect(pickPage(pages, "")?.id).toBe("1");
    expect(pickPage(pages, "2")?.name).toBe("CISSP Bootcamp");
    expect(pickPage(pages, "9")).toBeNull();
    expect(pickPage([], "")).toBeNull();
  });
});

describe("toJpeg", () => {
  it("turns a PNG into a JPEG, transparent pixels on white", () => {
    const png = new PNG({ width: 4, height: 2 });
    png.data.fill(0);
    const jpeg = toJpeg(new Uint8Array(PNG.sync.write(png)));
    expect([jpeg[0], jpeg[1]]).toEqual([0xff, 0xd8]);
  });
  it("leaves a JPEG as it is", () => {
    const already = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
    expect(toJpeg(already)).toBe(already);
  });
});
