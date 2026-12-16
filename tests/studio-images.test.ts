import { readFileSync } from "node:fs";

import { beforeEach, describe, expect, it, vi } from "vitest";

import { brandedImagePrompt, brandedVideoPrompt } from "@/lib/marketing/brand";
import { framePlacement } from "@/lib/marketing/motion/draw";
import { commercialOk, commonsSearchUrl, creditLine, openverseSearchUrl, pickImage, readCommons, readOpenverse } from "@/lib/media/free-images";

/**
 * More picture sources (mission 2, piste 6): MiniMax reads the brand's
 * stored charter (the platform's rules are the fallback); a still is a plan
 * the camera moves over; free banks with the licence kept and credited.
 */
const kit = JSON.parse(readFileSync("tests/fixtures/brand-kits/ctffactory.synthetic.json", "utf8"));
const charter = { kit, profile: { image: { people: "Fictional security engineers in their thirties.", look: "Dark workstations, green rim light.", avoid: "hooded hackers" } } };

describe("MiniMax reads the brand's charter", () => {
  it("wraps a picture in the charter's photo style, people, colours and refusals, never text", () => {
    const p = brandedImagePrompt("An engineer reviews a challenge", charter);
    expect(p.startsWith("An engineer reviews a challenge\n\n")).toBe(true);
    expect(p).toContain(`Brand photo style: ${kit.photo_style}`);
    expect(p).toContain("People, when they appear: Fictional security engineers");
    expect(p).toContain(kit.palette.accent);
    expect(p).toContain("Strictly no text");
    expect(p).toContain("hooded hackers");
    for (const r of kit.forbidden.representations) expect(p).toContain(r);
  });

  it("wraps a clip in the plan's role and the charter's film style; people only when the shot shows people", () => {
    const withPeople = brandedVideoPrompt("[Push in] An engineer smiles", charter, "performance");
    expect(withPeople).toContain("Cinematic short-film look");
    expect(withPeople).toContain(`Brand film style: ${kit.video_style}`);
    expect(withPeople).toContain("People: Fictional security engineers");
    expect(brandedVideoPrompt("A server room at night", charter)).not.toContain("People:");
  });

  it("keeps the platform's own rules for CISSP Bootcamp and Bâtisseur IA without a stored charter", () => {
    expect(brandedImagePrompt("A CISO presents", "cert")).toContain("cybersecurity professionals");
    expect(brandedVideoPrompt("A shop owner", "ia")).toContain("#17B890");
  });
});

describe("a still moved by the camera", () => {
  const frame = { width: 1000, height: 1000 };
  it("covers the frame and moves as its camera says", () => {
    const start = framePlacement({ ...frame, move: "push" }, 1080, 1920, 0);
    const end = framePlacement({ ...frame, move: "push" }, 1080, 1920, 1);
    expect(end.w).toBeGreaterThan(start.w);
    expect(start.w).toBeGreaterThanOrEqual(1080);
    expect(start.h).toBeGreaterThanOrEqual(1920);
    const left0 = framePlacement({ ...frame, move: "pan_left" }, 1920, 1080, 0);
    const left1 = framePlacement({ ...frame, move: "pan_left" }, 1920, 1080, 1);
    expect(left0.x).not.toBe(left1.x);
    expect(left0.x).toBeLessThanOrEqual(0);
    expect(left0.x + left0.w).toBeGreaterThanOrEqual(1920);
    const rise = framePlacement({ ...frame, move: "rise" }, 1080, 1080, 0.5);
    expect(rise.y).toBeLessThanOrEqual(0);
  });

  it("leaves a clip where it always was (the reference videos do not change)", () => {
    expect(framePlacement(frame, 1080, 1920, 0.7)).toEqual({ x: (1080 - 1920) / 2, y: 0, w: 1920, h: 1920 });
  });
});

describe("free picture banks", () => {
  it("keep CC0, public domain and CC BY only", () => {
    for (const l of ["CC0 1.0", "cc0", "Public domain", "PDM", "CC BY 4.0", "CC-BY-2.0", "by"]) expect(commercialOk(l), l).toBe(true);
    for (const l of ["CC BY-SA 4.0", "CC BY-NC 2.0", "CC BY-ND 3.0", "CC BY-NC-SA", "All rights reserved", ""]) expect(commercialOk(l), l).toBe(false);
  });

  it("read Openverse and Commons answers, with author, licence and page", () => {
    expect(openverseSearchUrl("data center")).toBe("https://api.openverse.org/v1/images/?q=data%20center&license=cc0,pdm,by&page_size=10&mature=false");
    expect(commonsSearchUrl("Lagos skyline")).toContain("gsrsearch=Lagos%20skyline%20filetype%3Abitmap");
    const ov = readOpenverse({ results: [
      { title: "Racks", creator: "Jane", license: "by", license_version: "4.0", license_url: "https://creativecommons.org/licenses/by/4.0/", foreign_landing_url: "https://www.flickr.com/photos/x/1", url: "https://live.staticflickr.com/1.jpg", width: 2000, height: 1300 },
      { title: "Share", license: "by-sa", foreign_landing_url: "https://x.test/2", url: "https://x.test/2.jpg" },
    ] });
    expect(ov).toEqual([{ origin: "openverse", title: "Racks", author: "Jane", licence: "CC BY 4.0", licenceUrl: "https://creativecommons.org/licenses/by/4.0/", sourceUrl: "https://www.flickr.com/photos/x/1", fileUrl: "https://live.staticflickr.com/1.jpg", width: 2000, height: 1300 }]);
    const cm = readCommons({ query: { pages: {
      "1": { title: "File:Lagos.jpg", imageinfo: [{ thumburl: "https://upload.wikimedia.org/a.jpg", descriptionurl: "https://commons.wikimedia.org/wiki/File:Lagos.jpg", thumbwidth: 1920, thumbheight: 1080, extmetadata: { Artist: { value: "<a href='x'>Ade</a>" }, LicenseShortName: { value: "CC BY 2.0" }, LicenseUrl: { value: "https://creativecommons.org/licenses/by/2.0" } } }] },
      "2": { title: "File:SA.jpg", imageinfo: [{ thumburl: "https://upload.wikimedia.org/b.jpg", descriptionurl: "https://commons.wikimedia.org/wiki/File:SA.jpg", extmetadata: { LicenseShortName: { value: "CC BY-SA 4.0" } } }] },
    } } });
    expect(cm).toMatchObject([{ origin: "wikimedia", title: "Lagos", author: "Ade", licence: "CC BY 2.0" }]);
  });

  it("pick the picture closest to the frame, large enough, and credit it", () => {
    const wide = { origin: "openverse" as const, title: "W", author: null, licence: "CC0 1.0", licenceUrl: null, sourceUrl: "https://a.test", fileUrl: "https://a.test/w.jpg", width: 1920, height: 1080 };
    const tall = { ...wide, title: "T", width: 1080, height: 1920 };
    const tiny = { ...wide, title: "S", width: 400, height: 700 };
    expect(pickImage([wide, tall, tiny], 9 / 16)?.title).toBe("T");
    expect(pickImage([wide, tall], 16 / 9)?.title).toBe("W");
    expect(pickImage([tiny], 1)).toBeNull();
    expect(creditLine({ title: "Racks", author: "Jane", licence: "CC BY 4.0", origin: "openverse", sourceUrl: "https://x.test/1" })).toBe("« Racks », Jane, CC BY 4.0, via Openverse (https://x.test/1)");
    expect(creditLine({ title: "x", author: "MiniMax", licence: "Générée par IA", origin: "minimax", sourceUrl: null })).toBe("");
  });
});

/* A plan's still, over mocked banks, Blob and database. */
const store = vi.hoisted(() => ({ animation: null as Record<string, unknown> | null, images: [] as Array<Record<string, unknown>> }));
const db = vi.hoisted(() => ({
  marketingAnimation: {
    findUnique: vi.fn(async () => store.animation),
    update: vi.fn(async ({ data }: { data: Record<string, unknown> }) => Object.assign(store.animation!, data)),
  },
  marketingVideo: { findMany: vi.fn(async () => []) },
  studioImage: { create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => { const r = { id: 900 + store.images.length, ...data }; store.images.push(r); return r; }) },
  productionMission: { findUnique: vi.fn(async () => null) },
}));
vi.mock("@/lib/db", () => ({ prisma: db }));
vi.mock("@vercel/blob", () => ({ put: vi.fn(async (path: string) => ({ pathname: path })) }));
const minimax = vi.hoisted(() => ({ minimaxEnabled: () => true, generatePhoto: vi.fn(), generateSpeech: vi.fn(), startVideo: vi.fn(), syncVideo: vi.fn(), readBytes: vi.fn() }));
vi.mock("@/lib/minimax", () => minimax);
const safe = vi.hoisted(() => ({ fetchPublic: vi.fn() }));
vi.mock("@/lib/production/safe-fetch", () => safe);
vi.mock("@/lib/brands/server", () => ({ activeCharter: vi.fn(async () => null), charterByVersionId: vi.fn(async () => ({ versionId: 7, brandId: "ctffactory", kit, profile: charter.profile, source: "stored" })), brandFacts: vi.fn(async () => []) }));

import { addSceneImage } from "@/lib/marketing/motion/server";

const board = { seed: 3, scenes: [{ type: "hook", seconds: 3, text: "Une accroche", keyword: "" }, { type: "statement", seconds: 3, text: "Une idée", keyword: "" }, { type: "cta", seconds: 3, text: "Go", button: "Go", url: "x.test" }] };
const row = (over: Record<string, unknown> = {}) => ({ id: 5, postId: null, blogPostId: null, brandVersionId: null, kind: "cert", format: "vertical", title: "t", storyboard: JSON.stringify(board), status: "ready", error: null, blobPathname: "x.mp4", renderRequestedAt: null, renderedAt: new Date(), autoRender: null, createdBy: "admin", createdAt: new Date(), updatedAt: new Date(), ...over });

beforeEach(() => {
  vi.clearAllMocks();
  store.images = [];
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ results: [{ title: "Racks", creator: "Jane", license: "cc0", foreign_landing_url: "https://flickr.test/1", url: "https://flickr.test/1.jpg", width: 1080, height: 1920 }] }))));
  safe.fetchPublic.mockResolvedValue({ ok: true, bytes: new Uint8Array([1, 2, 3]), type: "image/jpeg", sha256: "x" });
});

describe("a plan's still picture", () => {
  it("from a free bank: kept with its licence, on the plan, moved, the video back to draft", async () => {
    store.animation = row();
    const r = await addSceneImage(5, 1, { source: "free", query: "server room" }, { move: "pan_left", cast: true, veil: "light" });
    expect(r).toMatchObject({ ok: true, image: { origin: "openverse", licence: "CC0 1.0", credit: "« Racks », Jane, CC0 1.0, via Openverse (https://flickr.test/1)" } });
    expect(store.images[0]).toMatchObject({ animationId: 5, brandId: "cissp", sourceUrl: "https://flickr.test/1", contentType: "image/jpeg" });
    const saved = JSON.parse(String(store.animation!.storyboard));
    expect(saved.scenes[1]).toMatchObject({ image: 900, move: "pan_left", veil: "light" });
    expect(saved.cast).toBe(900);
    expect(store.animation).toMatchObject({ status: "draft", blobPathname: null });
  });

  it("generated by MiniMax with the charter of a stored brand", async () => {
    store.animation = row({ kind: "ext", brandVersionId: 7, format: "landscape" });
    minimax.generatePhoto.mockResolvedValue({ ok: true, bytes: new Uint8Array([9]), type: "image/png", prompt: "p", model: "m" });
    const r = await addSceneImage(5, 0, { source: "minimax", prompt: "An engineer at night" });
    expect(r.ok).toBe(true);
    expect(minimax.generatePhoto).toHaveBeenCalledWith("An engineer at night", "16:9", expect.objectContaining({ kit, profile: charter.profile }));
    expect(store.images[0]).toMatchObject({ origin: "minimax", licence: "Générée par IA", brandId: "ctffactory" });
  });

  it("never for a mission's video, and never on a plan that does not exist", async () => {
    store.animation = row({ kind: "ext", brandVersionId: null });
    expect(await addSceneImage(5, 0, { source: "free", query: "x" })).toMatchObject({ ok: false, error: expect.stringContaining("mission") });
    store.animation = row();
    expect(await addSceneImage(5, 9, { source: "free", query: "x" })).toMatchObject({ ok: false, error: expect.stringContaining("Pas de plan") });
  });
});
