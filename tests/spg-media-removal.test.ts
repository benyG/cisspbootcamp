import { createHash } from "node:crypto";

import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Publication } from "@/lib/studio/publication";

/** The SPG's order to remove a published file: what goes, what stays, what waits. Storage and database are in memory. */
type Row = Record<string, unknown> & { id: number };
const db = vi.hoisted(() => ({ blobs: new Set<string>(), notes: [] as Array<{ type: string; payload: Record<string, unknown>; createdAt: Date }>, animations: [] as Row[], longs: [] as Row[], images: [] as Row[], posts: [] as Row[], blobDown: false }));

vi.mock("@vercel/blob", () => ({
  del: vi.fn(async (paths: string[]) => {
    if (db.blobDown) throw new Error("storage down");
    for (const p of paths) db.blobs.delete(p);
  }),
  get: vi.fn(),
  put: vi.fn(),
}));
// Another brand's video, declared to a SPG that answers.
vi.mock("@/lib/minimax", async (original) => ({ ...(await original<object>()), readBytes: vi.fn(async () => Buffer.from("mp4")) }));
vi.mock("@/lib/studio/publication-server", async (original) => ({ ...(await original<object>()), brandIdOf: vi.fn(async () => "examboot") }));
vi.mock("@/lib/publishing/spg", async (original) => ({ ...(await original<object>()), spgClient: () => ({ declareProduction: async (p: object) => p }) }));
vi.mock("@/lib/db", () => {
  const matches = (row: Row, where: Record<string, unknown>) => Object.entries(where).every(([k, v]) => (v && typeof v === "object" && "not" in v ? row[k] !== null && row[k] !== undefined : (row[k] ?? null) === v));
  const table = (rows: () => Row[]) => ({
    findUnique: vi.fn(async ({ where }: { where: { id: number } }) => rows().find((r) => r.id === where.id) ?? null),
    findFirst: vi.fn(async ({ where }: { where: Record<string, unknown> }) => rows().find((r) => matches(r, where)) ?? null),
    updateMany: vi.fn(async ({ where, data }: { where: Record<string, unknown>; data: Record<string, unknown> }) => rows().filter((r) => matches(r, where)).forEach((r) => Object.assign(r, data))),
    deleteMany: vi.fn(async ({ where }: { where: { id: number } }) => void rows().splice(0, rows().length, ...rows().filter((r) => r.id !== where.id))),
  });
  return {
    prisma: {
      marketingAnimation: table(() => db.animations),
      longVideo: table(() => db.longs),
      marketingImage: table(() => db.images),
      marketingPost: table(() => db.posts),
      productionMission: table(() => []),
      actionLog: {
        create: vi.fn(async ({ data }: { data: { type: string; payload: Record<string, unknown> } }) => void db.notes.push({ ...data, createdAt: new Date() })),
        findMany: vi.fn(async ({ where }: { where: { type: string; payload: { equals: string } } }) => db.notes.filter((n) => n.type === where.type && n.payload.assetRef === where.payload.equals)),
      },
    },
  };
});

const { DELETE, GET } = await import("@/app/api/spg/media/route");
const { noteHandover, stillToSend } = await import("@/lib/publishing/spg-media-server");
const { declareVideoToSpg } = await import("@/lib/studio/publish-server");

const TOKEN = "jeton-de-lecture-pour-les-essais";
const call = (method: typeof DELETE, ref: string, token: string | null = TOKEN) =>
  method(new NextRequest(`https://formations.example.test/api/spg/media?ref=${encodeURIComponent(ref)}`, { headers: token ? { authorization: `Bearer ${token}` } : {} }));
const order = async (ref: string, token: string | null = TOKEN) => (await call(DELETE, ref, token)).status;
/** Handed over 72 hours ago. */
async function handed(ref: string, pathname: string) {
  await noteHandover(ref, pathname);
  db.notes.at(-1)!.createdAt = new Date(Date.now() - 72 * 3_600_000);
}

beforeEach(async () => {
  process.env.SPG_MEDIA_TOKEN_SHA256 = createHash("sha256").update(TOKEN).digest("hex");
  db.blobDown = false;
  db.notes = [];
  db.blobs = new Set(["a42.mp4", "a42.pdf", "l7.mp4", "i3.png", "i3-photo.jpg", "a43.mp4"]);
  db.animations = [{ id: 42, status: "ready", blobPathname: "a42.mp4", carouselPathname: "a42.pdf", publication: null, longVideo: null }, { id: 43, status: "ready", blobPathname: "a43.mp4", carouselPathname: null, publication: null, longVideo: null }];
  db.longs = [{ id: 7, status: "ready", blobPathname: "l7.mp4", publication: null }];
  db.images = [{ id: 3, imagePathname: "i3.png", photoPathname: "i3-photo.jpg" }];
  db.posts = [];
});

describe("the SPG's order to remove a published file", () => {
  it.each([
    ["formations:animation/42", "a42.mp4", ["a42.mp4"]],
    ["formations:animation/42/carousel", "a42.pdf", ["a42.pdf"]],
    ["formations:long/7", "l7.mp4", ["l7.mp4"]],
    ["formations:image/3", "i3.png", ["i3.png", "i3-photo.jpg"]],
  ])("%s: deletes that file and nothing else, confirms, then has nothing left", async (ref, pathname, gone) => {
    const before = [...db.blobs];
    await handed(ref, pathname);
    expect(await order(ref)).toBe(204);
    expect([...db.blobs]).toEqual(before.filter((b) => !gone.includes(b)));
    expect((await call(GET, ref)).status).toBe(404);
    expect(await order(ref)).toBe(404);
    expect(db.notes.filter((n) => n.type === "spg_media_removed").map((n) => n.payload.assetRef)).toEqual([ref]);
  });

  it("the short video goes back to draft with its carousel untouched; the long one says when its file went", async () => {
    await handed("formations:animation/42", "a42.mp4");
    await handed("formations:long/7", "l7.mp4");
    await order("formations:animation/42");
    await order("formations:long/7");
    expect(db.animations[0]).toMatchObject({ status: "draft", blobPathname: null, carouselPathname: "a42.pdf" });
    expect(db.longs[0]).toMatchObject({ status: "ready", blobPathname: null, error: expect.stringContaining("à la demande d'EBOS") });
  });

  it.each([
    ["short", { animationId: 43 }, "formations:animation/43", "a43.mp4"],
    ["long", { longVideoId: 7 }, "formations:long/7", "l7.mp4"],
  ])("a %s video declared for another brand and never published goes on the SPG's order", async (_kind, target, ref, file) => {
    const row = "animationId" in target ? db.animations[1]! : db.longs[0]!;
    row.title = "Vidéo d'ExamBoot";
    expect(await declareVideoToSpg(target)).toMatchObject({ ok: true });
    expect(db.notes.map((n) => n.type)).toEqual(["spg_media_handed", "spg_production_declared"]);
    for (const n of db.notes) n.createdAt = new Date(Date.now() - 14 * 86_400_000);
    const before = [...db.blobs];
    expect(await order(ref)).toBe(204);
    expect([...db.blobs]).toEqual(before.filter((b) => b !== file));
    expect(row).toMatchObject({ title: "Vidéo d'ExamBoot", blobPathname: null });
    expect(String(row.error ?? "")).not.toContain("publication terminée");
    expect(await order(ref)).toBe(404);
  });

  it("needs the SPG's token", async () => {
    await handed("formations:animation/42", "a42.mp4");
    for (const token of [null, "autre"]) expect(await order("formations:animation/42", token)).toBe(401);
    delete process.env.SPG_MEDIA_TOKEN_SHA256;
    expect(await order("formations:animation/42")).toBe(401);
    expect(db.blobs.has("a42.mp4")).toBe(true);
  });

  it("never removes a file that was not handed over", async () => {
    await handed("formations:animation/42", "a42.mp4");
    for (const ref of ["", "formations:animation/43", "formations:image/3", "examboot:media/1", "../x"]) expect(await order(ref)).toBe(404);
    expect(db.blobs.size).toBe(6);
  });

  it("a video rendered again since: the old file goes, the new one stays", async () => {
    await handed("formations:animation/42", "a42.mp4");
    db.blobs.add("a42-v2.mp4");
    db.animations[0]!.blobPathname = "a42-v2.mp4";
    expect(await order("formations:animation/42")).toBe(404);
    expect(db.blobs.has("a42.mp4")).toBe(false);
    expect(db.blobs.has("a42-v2.mp4")).toBe(true);
    expect(db.animations[0]).toMatchObject({ status: "ready", blobPathname: "a42-v2.mp4" });
  });

  it("waits while the file is still needed here", async () => {
    await handed("formations:animation/42", "a42.mp4");
    await handed("formations:image/3", "i3.png");
    db.posts = [{ id: 1, scheduledAnimationId: 42, scheduledImageId: null, scheduledFor: new Date() }, { id: 2, scheduledImageId: 3, scheduledFor: new Date() }];
    expect(await order("formations:animation/42")).toBe(409);
    expect(await order("formations:image/3")).toBe(409);
    db.posts = [];
    db.animations[0]!.longVideo = { status: "rendering" };
    expect(await order("formations:animation/42")).toBe(409);
    db.animations[0]!.longVideo = null;
    await noteHandover("formations:animation/42", "a42.mp4");
    expect(await order("formations:animation/42"), "handed again a moment ago").toBe(409);
    expect(db.blobs.size).toBe(6);
  });

  it("a storage failure asks the SPG to come back, and the next order finishes", async () => {
    await handed("formations:long/7", "l7.mp4");
    db.blobDown = true;
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await order("formations:long/7")).toBe(503);
    log.mockRestore();
    expect(db.longs[0]!.blobPathname).toBe("l7.mp4");
    db.blobDown = false;
    expect(await order("formations:long/7")).toBe(204);
  });

  it("knows when the studio still has a network to serve", () => {
    const p = (state: Publication["state"], attempts: number, results: Publication["results"] = []): Publication => ({ state, by: "admin", networks: ["youtube", "tiktok"], attempts, results });
    const spg = { network: "youtube" as const, ok: true };
    expect(stillToSend(null)).toBe(false);
    expect(stillToSend(p("validated", 0))).toBe(true);
    expect(stillToSend(p("partial", 1, [spg]))).toBe(true);
    expect(stillToSend(p("partial", 3, [spg]))).toBe(false);
    expect(stillToSend(p("published", 1, [spg, { network: "tiktok", ok: true }]))).toBe(false);
  });
});
