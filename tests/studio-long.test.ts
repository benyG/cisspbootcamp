import { beforeEach, describe, expect, it, vi } from "vitest";

import { chapterRule } from "@/lib/marketing/motion/ai";
import { CHAPTER_MIN_SECONDS, checkPlan, estimateLong, minutes, repeatedTypes, youtubeChapters } from "@/lib/marketing/motion/long";
import { CHAPTER_MAX_SECONDS, MAX_TOTAL_SECONDS, normalizeStoryboard, storyboardSchema } from "@/lib/marketing/motion/storyboard";

/**
 * Long videos (mission 2, piste 10): the chapter plan first, a script per
 * chapter (the only storyboards allowed more time), the estimate before any
 * cost, YouTube chapters from the real lengths, and the chapters put end to
 * end without re-encoding.
 */
const raw = (over: Record<string, unknown> = {}) => ({ type: "statement", seconds: 8, text: "Un temps du récit", keyword: "", value: "", label: "", title: "", items: [], caption: "", heading: "", rows: [], button: "", url: "", ...over });
const cta = { type: "cta", seconds: 3, text: "Abonnez-vous", button: "S'abonner", url: "x.test" };

describe("a chapter's storyboard", () => {
  it("may last up to 150 s; a short stays at 40 s", () => {
    const long = Array.from({ length: 12 }, () => raw({ seconds: 10 }));
    expect(storyboardSchema.safeParse({ scenes: long, chapter: { index: 0, count: 5, title: "Le contexte", finale: false } }).success).toBe(true);
    expect(storyboardSchema.safeParse({ scenes: [...long.slice(0, 5), cta] }).success).toBe(false);
    expect(storyboardSchema.safeParse({ scenes: Array.from({ length: 16 }, () => raw({ seconds: 10 })), chapter: { index: 0, count: 5, title: "x", finale: false } }).success).toBe(false);
    expect(CHAPTER_MAX_SECONDS).toBeGreaterThan(MAX_TOTAL_SECONDS);
  });

  it("has no call to action unless it is the last chapter", () => {
    const body = [raw(), raw(), raw()];
    expect(storyboardSchema.safeParse({ scenes: [...body, cta], chapter: { index: 1, count: 4, title: "x", finale: false } }).success).toBe(false);
    expect(storyboardSchema.safeParse({ scenes: [...body, cta], chapter: { index: 3, count: 4, title: "x", finale: true } }).success).toBe(true);
    const mid = normalizeStoryboard([...body, raw(), { ...cta, keyword: "", value: "", label: "", title: "", items: [], caption: "", heading: "", rows: [] }], "x.test", undefined, undefined, { index: 1, count: 4, title: "x", finale: false });
    expect(mid?.scenes.some((s) => s.type === "cta")).toBe(false);
    expect(mid?.chapter).toMatchObject({ index: 1, finale: false });
    const last = normalizeStoryboard(Array.from({ length: 14 }, () => raw()), "x.test", undefined, undefined, { index: 3, count: 4, title: "x", finale: true });
    expect(last?.scenes.at(-1)?.type).toBe("cta");
    expect(last!.scenes.length).toBeGreaterThan(10);
  });

  it("tells the writer its place, its length, the rhythm, and how it joins the next", () => {
    const rule = chapterRule({ index: 1, count: 6, title: "Le contexte", summary: "Pourquoi maintenant.", seconds: 90, previous: "L'accroche", next: "Le cœur", finale: false });
    expect(rule).toContain("CHAPITRE 2 SUR 6");
    expect(rule).toContain("vise 90 secondes");
    expect(rule).toContain("jamais deux plans de suite du même type");
    expect(rule).toContain("« L'accroche »");
    expect(rule).toContain("Pas de scène cta");
    expect(chapterRule({ index: 5, count: 6, title: "Fin", summary: "Conclure.", seconds: 60, previous: "x", next: null, finale: true })).toContain("finit sur la scène cta");
  });
});

describe("the plan and its estimate", () => {
  it("scales the chapters to the length asked, each between 45 s and the chapter limit", () => {
    const plan = checkPlan({ title: "La cybersécurité des PME", chapters: [{ title: "Accroche", summary: "Un lundi matin, un courriel piégé.", seconds: 30 }, { title: "Contexte", summary: "Pourquoi les PME sont visées maintenant.", seconds: 60 }, { title: "Défenses", summary: "Les trois réflexes qui changent tout.", seconds: 90 }, { title: "Conclusion", summary: "Ce qu'il faut retenir et faire demain.", seconds: 20 }] }, 600);
    expect(plan!.chapters.map((c) => c.seconds)).toEqual([90, 150, 150, 60]);
    for (const c of plan!.chapters) expect(c.seconds).toBeGreaterThanOrEqual(CHAPTER_MIN_SECONDS);
    expect(checkPlan({ title: "x", chapters: [] }, 600)).toBeNull();
  });

  it("gives YouTube its chapters from 00:00, from the real lengths", () => {
    expect(youtubeChapters([{ title: "Accroche", seconds: 62.5 }, { title: "Contexte", seconds: 125 }, { title: "Conclusion", seconds: 3600 }])).toBe("00:00 Accroche\n01:02 Contexte\n03:07 Conclusion");
    expect(youtubeChapters([{ title: "A", seconds: 3600 }, { title: "B", seconds: 10 }])).toBe("00:00 A\n1:00:00 B");
    expect(minutes(605)).toBe("10 min 05");
  });

  it("says each cost before anything is launched, the unmeasured ones as unknown, never zero", () => {
    const e = estimateLong({ seconds: 600, chapters: 6, clips: 4, images: 0, voice: true, research: true });
    expect(e.parts.find((p) => p.what.startsWith("Voix off"))?.usd).toBe(0.84);
    expect(e.parts.find((p) => p.what.startsWith("4 plans"))?.usd).toBe(1.12);
    expect(e.parts.filter((p) => p.usd === null)).toHaveLength(2);
    expect(e.complete).toBe(false);
    expect(e.knownUsd).toBe(2.32);
  });

  it("finds the plans that repeat the previous one's type", () => {
    expect(repeatedTypes([{ type: "hook" }, { type: "statement" }, { type: "statement" }, { type: "chart" }, { type: "chart" }])).toEqual([2, 4]);
  });
});

/* The pipeline, over a mocked database, writer, research and GitHub. */
const store = vi.hoisted(() => ({ longs: [] as Array<Record<string, unknown>>, anims: [] as Array<Record<string, unknown>> }));
const db = vi.hoisted(() => {
  const withChapters = (l: Record<string, unknown> | undefined) => (l ? { ...l, chapters: store.anims.filter((a) => a.longVideoId === l.id).sort((a, b) => Number(a.chapterIndex) - Number(b.chapterIndex)) } : null);
  return {
    longVideo: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => { const r = { id: 1 + store.longs.length, status: "planned", error: null, acceptedAt: null, blobPathname: null, youtubeChapters: null, ...data }; store.longs.push(r); return r; }),
      findUnique: vi.fn(async ({ where }: { where: { id: number } }) => withChapters(store.longs.find((l) => l.id === where.id))),
      findMany: vi.fn(async () => store.longs.filter((l) => l.status === "rendering")),
      update: vi.fn(async ({ where, data }: { where: { id: number }; data: Record<string, unknown> }) => Object.assign(store.longs.find((l) => l.id === where.id)!, data)),
    },
    marketingAnimation: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => { const r = { id: 100 + store.anims.length, status: "draft", error: null, blobPathname: null, ...data }; store.anims.push(r); return r; }),
      findMany: vi.fn(async ({ where }: { where: { longVideoId: number } }) => store.anims.filter((a) => a.longVideoId === where.longVideoId)),
      deleteMany: vi.fn(async () => ({ count: 0 })),
    },
  };
});
vi.mock("@/lib/db", () => ({ prisma: db }));
const writer = vi.hoisted(() => ({ writeText: vi.fn() }));
vi.mock("@/lib/ai/writer", () => writer);
vi.mock("@/lib/research/server", () => ({ runResearch: vi.fn(async () => ({ ok: true, research: { request: "PME", link: null, notes: [{ kind: "figure", text: "En 2025, 72 % des PME ont été visées.", source: { title: "Étude", url: "https://x.test/a" } }], at: "2026-12-16" } })) }));
vi.mock("@/lib/topics/server", () => ({ getTopic: vi.fn(), markTopicUsed: vi.fn() }));
const motion = vi.hoisted(() => ({
  EXTERNAL_KIND: "ext",
  writingFor: vi.fn(async () => ({ ok: true, w: { kind: "cert", facts: "", numberFacts: [], destination: { forModel: "le site", url: "x.test" }, brandVersionId: null, signature: "CISSP Bootcamp", language: "fr" } })),
  scriptFromResearch: vi.fn(async (_w: unknown, _r: unknown, _f: unknown, _footage: unknown, chapter: { index: number; finale: boolean }) => ({ ok: true, title: `Ch ${chapter.index}`, storyboard: { scenes: [{ type: "hook", seconds: 40, text: "x", keyword: "" }, { type: "statement", seconds: 40, text: "y", keyword: "" }], chapter } })),
  requestRender: vi.fn(async (id: number) => { store.anims.find((a) => a.id === id)!.status = "rendering"; return { ok: true, message: "ok" }; }),
  generateShots: vi.fn(async () => ({ ok: true })),
}));
vi.mock("@/lib/marketing/motion/server", () => motion);

import { advanceLongVideo, assemblyToken, attachAssembled, planLongVideo, renderLongVideo, verifyAssemblyToken, writeLongChapters } from "@/lib/marketing/motion/long-server";

const plan = JSON.stringify({ title: "Les PME face au hameçonnage", chapters: [{ title: "Accroche", summary: "Un lundi, un courriel piégé arrive.", seconds: 100 }, { title: "Pourquoi elles", summary: "Ce qui rend les PME si visées.", seconds: 100 }, { title: "Se défendre", summary: "Les réflexes qui changent tout demain.", seconds: 100 }] });

beforeEach(() => {
  vi.clearAllMocks();
  store.longs = [];
  store.anims = [];
  writer.writeText.mockResolvedValue({ ok: true, text: plan, provider: "openai", model: "t" });
  process.env.GITHUB_RENDER_TOKEN = "gh-test";
  process.env.GITHUB_RENDER_REPO = "owner/repo";
});

describe("a long video", () => {
  it("is researched and planned, with its estimate; nothing else is launched", async () => {
    const r = await planLongVideo({ request: "Les PME face au hameçonnage", minutes: 5, createdBy: "admin" });
    expect(r).toMatchObject({ ok: true, video: { status: "planned", title: "Les PME face au hameçonnage" } });
    if (!r.ok) return;
    expect(r.video.plan.chapters.map((c) => c.seconds)).toEqual([100, 100, 100]);
    expect(r.video.estimate.knownUsd).toBeGreaterThan(0);
    expect(motion.requestRender).not.toHaveBeenCalled();
  });

  it("writes a chapter per plan entry, renders only once the cost is accepted, assembles once all are rendered", async () => {
    await planLongVideo({ request: "Les PME face au hameçonnage", minutes: 5, createdBy: "admin" });
    const w = await writeLongChapters(1);
    expect(w).toMatchObject({ ok: true, video: { status: "written" } });
    expect(store.anims.map((a) => [a.chapterIndex, a.format])).toEqual([[0, "landscape"], [1, "landscape"], [2, "landscape"]]);
    expect(motion.scriptFromResearch.mock.calls.map((c) => (c[4] as { finale: boolean }).finale)).toEqual([false, false, true]);
    const ask = await renderLongVideo(1, { acceptCost: false, by: "mcp:x" });
    expect(ask).toMatchObject({ ok: true, launched: false });
    expect(motion.requestRender).not.toHaveBeenCalled();
    const go = await renderLongVideo(1, { acceptCost: true, by: "admin" });
    expect(go).toMatchObject({ ok: true, launched: true });
    expect(motion.requestRender).toHaveBeenCalledTimes(3);
    expect(await advanceLongVideo(1)).toBe("rendering");
    for (const a of store.anims) Object.assign(a, { status: "ready", blobPathname: `marketing/animations/${a.id}.mp4` });
    const fetchMock = vi.fn(async () => new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await advanceLongVideo(1)).toBe("assembling");
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, { body: string }];
    expect(url).toBe("https://api.github.com/repos/owner/repo/actions/workflows/assemble-video.yml/dispatches");
    expect(JSON.parse(init.body).inputs).toMatchObject({ long_video_id: "1" });
    vi.unstubAllGlobals();
    await attachAssembled(1, { pathname: "marketing/long/1-x.mp4" });
    // The machine, thrown away, says it failed: the video stays ready.
    await attachAssembled(1, { error: "Assemblage : fetch failed" });
    expect(store.longs[0]).toMatchObject({ status: "ready", youtubeChapters: "00:00 Accroche\n01:20 Pourquoi elles\n02:40 Se défendre" });
  });

  it("lets a chapter wait when every machine is taken, and starts it later", async () => {
    await planLongVideo({ request: "Les PME face au hameçonnage", minutes: 5, createdBy: "admin" });
    await writeLongChapters(1);
    motion.requestRender.mockResolvedValueOnce({ ok: false, busy: true, error: "Trop de rendus" } as never);
    expect(await renderLongVideo(1, { acceptCost: true, by: "admin" })).toMatchObject({ ok: true, launched: true });
    const waiting = store.anims.filter((a) => a.status !== "rendering");
    expect(waiting).toHaveLength(1);
    waiting[0]!.status = "draft";
    expect(await advanceLongVideo(1)).toBe("rendering");
    expect(store.anims.every((a) => a.status === "rendering")).toBe(true);
  });

  it("signs the assembly for one video and a limited time", () => {
    const t = assemblyToken(3, new Date("2026-12-16T10:00:00Z"));
    expect(verifyAssemblyToken(3, t, new Date("2026-12-16T11:00:00Z"))).toBe(true);
    expect(verifyAssemblyToken(4, t, new Date("2026-12-16T11:00:00Z"))).toBe(false);
    expect(verifyAssemblyToken(3, t, new Date("2026-12-16T12:00:00Z"))).toBe(false);
  });
});
