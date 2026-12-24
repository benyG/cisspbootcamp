import { beforeEach, describe, expect, it, vi } from "vitest";

/** The studio's retention rule (direction, 23/12/2026) on a storage and a database held in memory. */
type Row = Record<string, unknown>;
const db = vi.hoisted(() => ({
  blobs: new Map<string, { uploadedAt: Date; size: number }>(),
  tables: {} as Record<string, Array<Record<string, unknown>>>,
  settings: new Map<string, unknown>(),
  listDown: false,
  delDown: false,
  down: null as string | null,
  beforeRelease: null as null | (() => void),
}));

vi.mock("@vercel/blob", () => ({
  // Two files a page: the pass must read every page.
  list: vi.fn(async ({ prefix, cursor }: { prefix: string; cursor?: string }) => {
    if (db.listDown) throw new Error("storage down");
    const all = [...db.blobs].filter(([p]) => p.startsWith(prefix)).map(([pathname, b]) => ({ pathname, ...b }));
    const from = Number(cursor ?? 0);
    return { blobs: all.slice(from, from + 2), hasMore: from + 2 < all.length, cursor: String(from + 2) };
  }),
  del: vi.fn(async (p: string) => {
    if (db.delDown) throw new Error("storage down");
    db.blobs.delete(p);
  }),
  get: vi.fn(),
  put: vi.fn(),
}));
vi.mock("@/lib/db", () => {
  const same = (a: unknown, b: unknown) => (a instanceof Date && b instanceof Date ? a.getTime() === b.getTime() : (a ?? null) === b);
  const matches = (row: Row, where: Row = {}): boolean =>
    Object.entries(where).every(([k, v]) => {
      if (k === "OR") return (v as Row[]).some((w) => matches(row, w));
      if (v && typeof v === "object" && !(v instanceof Date)) return "not" in v ? (row[k] ?? null) !== null : "gte" in v ? (row[k] as Date) >= (v as { gte: Date }).gte : (row[k] as Date) > (v as { gt: Date }).gt;
      return same(row[k], v);
    });
  const table = (name: string) => {
    const rows = () => {
      if (db.down === name) throw new Error("database down");
      return (db.tables[name] ??= []);
    };
    return {
      findMany: async ({ where }: { where?: Row } = {}) => rows().filter((r) => matches(r, where)).map((r) => ({ ...r })),
      findFirst: async ({ where }: { where: Row }) => rows().find((r) => matches(r, where)) ?? null,
      findUnique: async ({ where }: { where: Row }) => rows().find((r) => matches(r, where)) ?? null,
      updateMany: async ({ where, data }: { where: Row; data: Row }) => {
        const hit = rows().filter((r) => matches(r, where));
        hit.forEach((r) => Object.assign(r, data));
        return { count: hit.length };
      },
      deleteMany: async ({ where }: { where: Row }) => {
        const keep = rows().filter((r) => !matches(r, where));
        const count = rows().length - keep.length;
        db.tables[name] = keep;
        return { count };
      },
      create: async ({ data }: { data: Row }) => void rows().push(data),
    };
  };
  const names = ["marketingAnimation", "longVideo", "marketingImage", "marketingVideo", "studioImage", "marketingPost", "mcpRequest", "blogPost", "actionLog"];
  const prisma: Record<string, unknown> = Object.fromEntries(names.map((n) => [n, table(n)]));
  prisma.siteSetting = {
    findUnique: async ({ where }: { where: { key: string } }) => {
      if (db.down === "siteSetting") throw new Error("database down");
      return db.settings.has(where.key) ? { value: structuredClone(db.settings.get(where.key)) } : null;
    },
    upsert: async ({ where, create }: { where: { key: string }; create: { value: unknown } }) => void db.settings.set(where.key, create.value),
  };
  prisma.$transaction = async (run: (tx: unknown) => Promise<unknown>) => {
    db.beforeRelease?.();
    const before = structuredClone(db.tables);
    try {
      return await run(prisma);
    } catch (e) {
      db.tables = before;
      throw e;
    }
  };
  return { prisma };
});

const { purgeExpiredMedia, saveRetention, expiryNotes, CLOCK_KEY } = await import("@/lib/studio/media-retention-server");
const { isStudioFile, storyboardMedia, withoutMedia } = await import("@/lib/studio/media-retention");

const DAY = 86_400_000;
const START = new Date("2027-01-04T06:00:00Z");
const day = (n: number) => new Date(START.getTime() + n * DAY);
const store = (pathname: string, at = day(-60)) => void db.blobs.set(pathname, { uploadedAt: at, size: 1000 });
const board = (extra: Row = {}) => JSON.stringify({ scenes: [{ type: "title", text: "Bonjour", seconds: 3 }], ...extra });
const animation = (id: number, over: Row = {}) => ({ id, postId: null, status: "ready", storyboard: board(), blobPathname: `marketing/animations/${id}-a.mp4`, carouselPathname: null, autoRender: null, renderRequestedAt: day(-60), publication: null, longVideoId: null, mission: null, updatedAt: day(-60), ...over });
const post = (id: number, over: Row = {}) => ({ id, publishedAt: null, linkedinUrn: null, scheduledFor: null, scheduledImageId: null, scheduledAnimationId: null, publishError: null, spgMissionId: null, autoReview: null, ...over });
const has = (p: string) => db.blobs.has(p);
/** A pass each day from the first to the last given. */
async function passes(from: number, to: number) {
  for (let d = from; d <= to; d++) await purgeExpiredMedia(day(d));
}

beforeEach(() => {
  db.blobs.clear();
  db.tables = {};
  db.settings.clear();
  Object.assign(db, { listDown: false, delDown: false, down: null, beforeRelease: null });
});

describe("a file nothing uses", () => {
  it("already there: 14 days from the first pass, then deleted for good, its scenario kept and the deletion logged", async () => {
    store("marketing/animations/1-a.mp4");
    db.tables.marketingAnimation = [animation(1)];
    await passes(0, 13);
    expect(has("marketing/animations/1-a.mp4")).toBe(true);
    expect((await expiryNotes(day(13)))("marketing/animations/1-a.mp4")).toBe("Suppression du fichier prévue le 18 janvier 2027 : utilisé nulle part.");
    expect(await purgeExpiredMedia(day(14))).toMatchObject({ files: 1, deleted: 1, bytes: 1000 });
    expect(has("marketing/animations/1-a.mp4")).toBe(false);
    expect(db.tables.marketingAnimation[0]).toMatchObject({ status: "draft", blobPathname: null, storyboard: board() });
    expect(db.tables.actionLog).toEqual([{ type: "studio_media_expired", payload: expect.objectContaining({ pathname: "marketing/animations/1-a.mp4", reason: "unused", owners: ["video/1"] }) }]);
  });

  it("an old render no record names any more goes too", async () => {
    store("marketing/animations/1-old.mp4");
    store("marketing/meta/visuel-x.jpg");
    await passes(0, 14);
    expect(db.blobs.size).toBe(0);
  });

  it("work on the video starts the delay again", async () => {
    store("marketing/animations/1-a.mp4");
    db.tables.marketingAnimation = [animation(1)];
    await passes(0, 9);
    db.tables.marketingAnimation[0]!.updatedAt = day(9);
    await passes(10, 22);
    expect(has("marketing/animations/1-a.mp4")).toBe(true);
    await purgeExpiredMedia(day(23));
    expect(has("marketing/animations/1-a.mp4")).toBe(false);
  });

  it("follows the durations set in the admin, within 1 to 90 days", async () => {
    for (const bad of [{ unusedDays: 0, postedDays: 7 }, { unusedDays: 14, postedDays: 91 }, { unusedDays: "", postedDays: 7 }, { unusedDays: null, postedDays: 7 }]) expect((await saveRetention(bad)).ok, JSON.stringify(bad)).toBe(false);
    expect((await saveRetention({ unusedDays: "3", postedDays: "2" })).ok).toBe(true);
    store("marketing/animations/1-old.mp4");
    await passes(0, 2);
    expect(db.blobs.size).toBe(1);
    await purgeExpiredMedia(day(3));
    expect(db.blobs.size).toBe(0);
  });
});

describe("a published file", () => {
  it("goes 7 days after the studio's own publication", async () => {
    await purgeExpiredMedia(day(0));
    store("marketing/animations/1-a.mp4", day(20));
    db.tables.marketingAnimation = [animation(1, { updatedAt: day(20), publication: { state: "published", networks: ["youtube"], at: day(21).toISOString(), results: [{ network: "youtube", ok: true }] } })];
    await passes(21, 27);
    expect(has("marketing/animations/1-a.mp4")).toBe(true);
    await purgeExpiredMedia(day(28));
    expect(has("marketing/animations/1-a.mp4")).toBe(false);
    expect((db.tables.actionLog![0]!.payload as Row).reason).toBe("posted");
  });

  it("already published when the rule starts: the full 14 days", async () => {
    store("marketing-images/post-5-visuel.png");
    store("marketing-images/post-5-photo.jpg");
    db.tables.marketingImage = [{ id: 3, postId: 5, imagePathname: "marketing-images/post-5-visuel.png", photoPathname: "marketing-images/post-5-photo.jpg" }];
    db.tables.marketingPost = [post(5, { publishedAt: day(-30), scheduledFor: day(-30), scheduledImageId: 3 })];
    await passes(0, 13);
    expect(db.blobs.size).toBe(2);
    await purgeExpiredMedia(day(14));
    expect(db.blobs.size).toBe(0);
    expect(db.tables.marketingImage).toEqual([]);
    expect(db.tables.marketingPost).toHaveLength(1);
  });

  it("a video rendered again after the publication was not published: 14 days", async () => {
    await purgeExpiredMedia(day(0));
    store("marketing/animations/1-a.mp4", day(5));
    db.tables.marketingAnimation = [animation(1, { updatedAt: day(5), publication: { state: "published", networks: [], at: day(4).toISOString(), results: [{ network: "youtube", ok: true }] } })];
    await passes(5, 18);
    expect(db.blobs.size).toBe(1);
    await purgeExpiredMedia(day(19));
    expect(db.blobs.size).toBe(0);
  });
});

describe("what something needs stays, however old", () => {
  const video = "marketing/animations/1-a.mp4";
  const image = "marketing-images/post-5-visuel.png";
  const cases: Array<[string, string, () => void]> = [
    ["a scheduled post's video", video, () => { db.tables.marketingPost = [post(5, { scheduledFor: day(200), scheduledAnimationId: 1 })]; }],
    ["a scheduled post's picture", image, () => { db.tables.marketingPost = [post(5, { scheduledFor: day(200), scheduledImageId: 3 })]; }],
    ["a post handed to the SPG", image, () => { db.tables.marketingPost = [post(5, { scheduledFor: day(-3), scheduledImageId: 3, spgMissionId: "pub-1" })]; }],
    ["a network the SPG still has", video, () => { db.tables.marketingAnimation![0]!.publication = { state: "partial", attempts: 3, networks: ["youtube", "tiktok"], at: day(-20).toISOString(), results: [{ network: "youtube", ok: true }, { network: "tiktok", ok: false, spg: { missionId: "m", pending: true } }] }; }],
    ["a validated video", video, () => { db.tables.marketingAnimation![0]!.publication = { state: "validated", networks: ["youtube"] }; }],
    ["a video declared to the SPG", video, () => { db.tables.actionLog = [{ type: "spg_media_handed", payload: { assetRef: "formations:animation/1", pathname: video } }, { type: "spg_production_declared", payload: { assetRef: "formations:animation/1" } }]; }],
    ["a request Ben has not answered", video, () => { db.tables.mcpRequest = [{ status: "pending", expiresAt: day(300), payload: { animationId: 1 } }]; }],
    ["a chapter of a long video not assembled", video, () => { db.tables.marketingAnimation![0]!.longVideoId = 9; db.tables.longVideo = [{ id: 9, status: "failed", blobPathname: null, publication: null, updatedAt: day(-60) }]; }],
    ["a production mission under way", video, () => { db.tables.marketingAnimation![0]!.mission = { status: "awaiting_validation" }; }],
    ["a draft article's cover", image, () => { db.tables.blogPost = [{ imagePathname: image, imageUrl: null, body: "" }]; }],
    ["a picture in an article's text", image, () => { db.tables.blogPost = [{ imagePathname: null, imageUrl: null, body: "![x](/admin/marketing/images/3)" }]; }],
  ];
  it.each(cases)("%s", async (_name, pathname, arrange) => {
    store(video);
    store(image);
    db.tables.marketingAnimation = [animation(1)];
    db.tables.marketingImage = [{ id: 3, postId: 5, imagePathname: image, photoPathname: image }];
    arrange();
    await passes(0, 40);
    expect([...db.blobs.keys()]).toEqual([pathname]);
    expect((await expiryNotes(day(40)))(pathname)).toMatch(/^Fichier gardé : /);
  });

  it("a send the SPG failed keeps its file while it can be relaunched in EBOS, then the delay runs", async () => {
    await saveRetention({ unusedDays: 1, postedDays: 1 });
    await passes(0, 0);
    store("marketing/animations/1-a.mp4", day(1));
    store("marketing-images/3-a.png", day(1));
    db.tables.marketingAnimation = [animation(1, { publication: { state: "partial", attempts: 1, networks: ["youtube", "tiktok"], at: day(2).toISOString(), results: [{ network: "youtube", ok: true }, { network: "tiktok", ok: false, error: "x", spg: { missionId: "m", pending: false, failedAt: day(2).toISOString() } }] } })];
    db.tables.marketingImage = [{ id: 3, postId: 5, imagePathname: "marketing-images/3-a.png", photoPathname: null }];
    db.tables.marketingPost = [post(5, { scheduledFor: day(2), scheduledImageId: 3, spgMissionId: "pub-1", publishError: "x" })];
    db.tables.actionLog = [{ type: "spg_post_failed", payload: { postId: 5 }, createdAt: day(2) }];
    await passes(2, 8);
    expect([has("marketing/animations/1-a.mp4"), has("marketing-images/3-a.png")]).toEqual([true, true]);
    expect((await expiryNotes(day(8)))("marketing/animations/1-a.mp4")).toBe("Fichier gardé : envoi échoué, encore relançable dans EBOS.");
    await passes(9, 11);
    expect(db.blobs.size).toBe(0);
  });

  it("a render under way keeps what it plays", async () => {
    store("marketing/voices/animation-1-plan-1.mp3");
    db.tables.marketingAnimation = [animation(1, { status: "rendering", blobPathname: null, renderRequestedAt: day(14), storyboard: board({ voice: { pathname: "", seconds: 3, lines: [{ pathname: "marketing/voices/animation-1-plan-1.mp3", seconds: 3 }] } }) })];
    await passes(0, 14);
    expect(db.blobs.size).toBe(0 + 1);
  });

  it("the delay starts whole again once the post is taken off the plan", async () => {
    store(video);
    db.tables.marketingAnimation = [animation(1)];
    await passes(0, 5);
    db.tables.marketingPost = [post(5, { scheduledFor: day(50), scheduledAnimationId: 1 })];
    await passes(6, 30);
    db.tables.marketingPost = [];
    await passes(31, 44);
    expect(has(video)).toBe(true);
    await purgeExpiredMedia(day(45));
    expect(has(video)).toBe(false);
  });

  it("files of anything but the studio are never looked at", async () => {
    const others = ["documents/cissp/plan.pdf", "blog-images/cissp-1.png", "agents/portraits/a.png", "replays/lab.zip", "marketing/brand/logo.png", "marketing-kit.pdf"];
    others.forEach((p) => store(p));
    await passes(0, 40);
    expect([...db.blobs.keys()]).toEqual(others);
    expect(others.some(isStudioFile)).toBe(false);
  });
});

describe("what a video is made of", () => {
  const files = ["marketing-videos/animation-1-video-7.mp4", "marketing/stills/animation-1-plan-1.jpg", "marketing/voices/animation-1-plan-1.mp3"];
  const made = board({ scenes: [{ type: "shot", shot: "a desk at night", clip: 7, image: 8, seconds: 3 }], cast: 8, voice: { pathname: "", seconds: 3, text: "x", lines: [{ pathname: files[2], seconds: 3 }, null] } });
  beforeEach(() => {
    files.forEach((p) => store(p));
    db.tables.marketingVideo = [{ id: 7, postId: null, status: "done", prompt: "a desk", blobPathname: files[0] }];
    db.tables.studioImage = [{ id: 8, blobPathname: files[1] }];
  });

  it("goes with it; the scenario keeps its words and shot descriptions, and can be rendered again", async () => {
    db.tables.marketingAnimation = [animation(1, { storyboard: made })];
    store("marketing/animations/1-a.mp4");
    await passes(0, 14);
    expect(db.blobs.size).toBe(0);
    expect(JSON.parse(db.tables.marketingAnimation[0]!.storyboard as string)).toEqual({ scenes: [{ type: "shot", shot: "a desk at night", seconds: 3 }] });
    expect(db.tables.marketingVideo![0]).toMatchObject({ prompt: "a desk", blobPathname: null, status: "failed" });
  });

  it("stays while a copy that shares it is scheduled", async () => {
    db.tables.marketingAnimation = [animation(1, { storyboard: made }), animation(2, { storyboard: made, blobPathname: null })];
    db.tables.marketingPost = [post(5, { scheduledFor: day(90), scheduledAnimationId: 2 })];
    await passes(0, 20);
    expect([...db.blobs.keys()]).toEqual(files);
    expect(db.tables.marketingAnimation[0]!.storyboard).toBe(made);
  });

  it("the storyboard helpers read and drop exactly what is named", () => {
    expect(storyboardMedia(made)).toEqual({ clips: [7], images: [8, 8], voices: [files[2]] });
    expect(withoutMedia(made, { clip: 99, image: 99, voice: "other" })).toBe(made);
  });
});

describe("the daily job", () => {
  it("is started by the site's wake-up, at a route that needs the cron's secret and the real files on disk", async () => {
    const { existsSync, readFileSync } = await import("node:fs");
    const wake = readFileSync("app/api/cron/reminders/route.ts", "utf8");
    const path = /daily:media[\s\S]*?\$\{base\}(\/api\/cron\/media)`/.exec(wake)?.[1];
    expect(path && existsSync(`app${path}/route.ts`)).toBe(true);
    Object.assign(process.env, { DATABASE_URL: "mysql://x:x@127.0.0.1:3306/x", ADMIN_EMAIL: "coach@example.test", AUTH_SECRET: "test-secret-not-used-anywhere-else", NEXT_PUBLIC_APP_URL: "http://127.0.0.1:3000", CRON_SECRET: "test-cron-secret-0123456789" });
    const { GET } = await import("@/app/api/cron/media/route");
    const { NextRequest } = await import("next/server");
    expect((await GET(new NextRequest("http://127.0.0.1:3000/api/cron/media"))).status).toBe(401);
  });
});

describe("when something does not answer, nothing is deleted", () => {
  beforeEach(async () => {
    store("marketing/animations/1-a.mp4");
    db.tables.marketingAnimation = [animation(1)];
    await passes(0, 13);
  });

  it.each(["marketingAnimation", "longVideo", "marketingPost", "mcpRequest", "blogPost", "siteSetting"])("%s unreadable", async (name) => {
    db.down = name;
    await expect(purgeExpiredMedia(day(20))).rejects.toThrow("database down");
    expect(db.blobs.size).toBe(1);
  });

  it("the storage does not list, or the clock is unreadable", async () => {
    db.listDown = true;
    await expect(purgeExpiredMedia(day(20))).rejects.toThrow("storage down");
    db.listDown = false;
    db.settings.set(CLOCK_KEY, { launchedAt: "?" });
    await expect(purgeExpiredMedia(day(20))).rejects.toThrow();
    expect(db.blobs.size).toBe(1);
    expect(db.tables.marketingAnimation![0]!.status).toBe("ready");
  });

  it("the deletion fails: the pass stops, the next one finishes", async () => {
    db.delDown = true;
    await expect(purgeExpiredMedia(day(20))).rejects.toThrow("storage down");
    db.delDown = false;
    await purgeExpiredMedia(day(21));
    expect(db.blobs.size).toBe(0);
  });

  it("a post scheduled, or the video changed, just before its deletion keeps it", async () => {
    db.beforeRelease = () => { db.tables.marketingPost = [post(5, { scheduledFor: day(30), scheduledAnimationId: 1 })]; };
    expect((await purgeExpiredMedia(day(20))).deleted).toBe(0);
    db.tables.marketingPost = [];
    db.beforeRelease = () => { db.tables.marketingAnimation![0]!.updatedAt = day(40); };
    expect((await purgeExpiredMedia(day(40))).deleted).toBe(0);
    expect(db.blobs.size).toBe(1);
    expect(db.tables.actionLog ?? []).toEqual([]);
  });
});
