import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * A long video made like the others (Ben, 26/12): Claude writes its plan and
 * its chapters, nothing it wrote is lost when one of them fails, only what is
 * missing is paid again, and the chapters are produced two at a time.
 * Over a simulated database, Claude and production: no call leaves the machine.
 */
const store = vi.hoisted(() => ({ drawing: null as unknown, longs: [] as Array<Record<string, unknown>>, anims: [] as Array<Record<string, unknown>>, logs: [] as Array<{ type: string; payload: Record<string, unknown> }> }));
const db = vi.hoisted(() => {
  const withChapters = (l: Record<string, unknown> | undefined) => (l ? { ...l, chapters: store.anims.filter((a) => a.longVideoId === l.id).sort((a, b) => Number(a.chapterIndex) - Number(b.chapterIndex)).map((a) => ({ ...a })) } : null);
  return {
    siteSetting: { findUnique: vi.fn(async () => (store.drawing ? { value: store.drawing } : null)) },
    actionLog: {
      create: vi.fn(async ({ data }: { data: { type: string; payload: Record<string, unknown> } }) => { store.logs.push(data); return data; }),
      findMany: vi.fn(async () => [] as Array<{ payload: unknown }>),
    },
    longVideo: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => { const r = { id: 1 + store.longs.length, status: "planned", error: null, acceptedAt: null, blobPathname: null, youtubeChapters: null, updatedAt: new Date(), ...data }; store.longs.push(r); return r; }),
      findUnique: vi.fn(async ({ where }: { where: { id: number } }) => withChapters(store.longs.find((l) => l.id === where.id))),
      findMany: vi.fn(async () => store.longs),
      update: vi.fn(async ({ where, data }: { where: { id: number }; data: Record<string, unknown> }) => Object.assign(store.longs.find((l) => l.id === where.id)!, data, { updatedAt: new Date() })),
      // The claim of a writing: planned, or a writing that gave no sign of life.
      updateMany: vi.fn(async ({ where, data }: { where: { id: number; OR: Array<{ status: string; updatedAt?: { lt: Date } }> }; data: Record<string, unknown> }) => {
        const l = store.longs.find((x) => x.id === where.id && where.OR.some((o) => o.status === x.status && (!o.updatedAt || (x.updatedAt as Date) < o.updatedAt.lt)));
        if (l) Object.assign(l, data, { updatedAt: new Date() });
        return { count: l ? 1 : 0 };
      }),
    },
    marketingAnimation: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => { const r = { id: 100 + store.anims.length, status: "draft", error: null, blobPathname: null, autoRender: null, ...data }; store.anims.push(r); return r; }),
      findMany: vi.fn(async ({ where }: { where: { longVideoId?: number } }) => (where.longVideoId ? store.anims.filter((a) => a.longVideoId === where.longVideoId) : [])),
      updateMany: vi.fn(async ({ where, data }: { where: { longVideoId: number; status: string }; data: Record<string, unknown> }) => { const rows = store.anims.filter((a) => a.longVideoId === where.longVideoId && a.status === where.status); rows.forEach((a) => Object.assign(a, data)); return { count: rows.length }; }),
      deleteMany: vi.fn(async () => ({ count: 0 })),
    },
  };
});
vi.mock("@/lib/db", () => ({ prisma: db }));
const claude = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock("@anthropic-ai/sdk", () => ({ default: class { messages = { create: claude.create }; } }));
const spend = vi.hoisted(() => ({ spentUsd: 0, budgetUsd: 100 }));
vi.mock("@/lib/ai-usage-server", () => ({ aiBudgetGate: vi.fn(async () => ({ ok: true })), recordAiUsage: vi.fn(async () => undefined), aiSpendThisMonth: vi.fn(async () => spend) }));
vi.mock("@/lib/integration-alerts-server", () => ({ reportIntegrationError: vi.fn(async () => undefined) }));
const writer = vi.hoisted(() => ({ writeText: vi.fn() }));
vi.mock("@/lib/ai/writer", () => writer);
vi.mock("@/lib/research/server", () => ({ runResearch: vi.fn(async () => ({ ok: true, research: { request: "PME", link: null, notes: [{ kind: "figure", text: "En 2025, 72 % des PME ont été visées.", source: { title: "Étude", url: "https://x.test/a" } }], at: "2026-12-16" } })) }));
vi.mock("@/lib/topics/server", () => ({ getTopic: vi.fn(), markTopicUsed: vi.fn() }));
const gate = vi.hoisted(() => ({ gateSpend: vi.fn<(input: { usd: number }) => Promise<{ ok: boolean; error?: string }>>(async () => ({ ok: true })) }));
vi.mock("@/lib/studio/budget-server", () => gate);
const motion = vi.hoisted(() => ({
  EXTERNAL_KIND: "ext",
  writingFor: vi.fn(async () => ({ ok: true, w: { kind: "cert", facts: "", numberFacts: [], destination: { forModel: "le site", url: "x.test" }, brandVersionId: null, signature: "CISSP Bootcamp", language: "fr" } })),
  // What server.ts does with a chapter: hand it to Claude's writer.
  scriptFromResearch: vi.fn(async (_w: unknown, r: { request: string; notes: Array<{ text: string }> }, format: string, footage: boolean, chapter: never) => {
    const { writeStoryboard } = await import("@/lib/marketing/motion/ai");
    return writeStoryboard({ kind: "cert", facts: "", destination: { forModel: "le site", url: "x.test" }, footage, format: format as never, chapter, research: { request: r.request, notes: r.notes.map((n) => n.text).join("\n"), orientation: "light", seconds: 300 } });
  }),
  requestRender: vi.fn(),
  generateShots: vi.fn(async () => ({ ok: true })),
  produceFilm: vi.fn(async (id: number) => { store.anims.find((a) => a.id === id)!.autoRender = "voice"; return { ok: true, message: "ok" }; }),
  continueFilm: vi.fn(async () => undefined),
}));
vi.mock("@/lib/marketing/motion/server", () => motion);
process.env.ANTHROPIC_API_KEY = "test";

import type { RawFilm } from "@/lib/marketing/motion/film";
import { FIGURE_FIX_SYSTEM, FRESH_EYE_SYSTEM, filmFromRaw, filmRules } from "@/lib/marketing/motion/film";
import { PLAN_SYSTEM } from "@/lib/marketing/motion/long";
import { advanceLongVideo, assemblyToken, attachAssembled, budgetShort, getLongVideo, planLongVideo, renderLongVideo, requote, updateLongPlan, verifyAssemblyToken, writeLongChapters } from "@/lib/marketing/motion/long-server";
import { storyboardSchema, totalSeconds } from "@/lib/marketing/motion/storyboard";

import { CLEAR_EYE, askedOf, reply } from "./helpers/claude-film";

const PLAN = { title: "Les PME face au hameçonnage", chapters: [{ title: "Accroche", summary: "Un lundi, un courriel piégé arrive.", seconds: 100 }, { title: "Pourquoi elles", summary: "Ce qui rend les PME si visées.", seconds: 100 }, { title: "Se défendre", summary: "Les réflexes qui changent tout demain.", seconds: 100 }] };
const line = "Le courriel ressemble à tous les autres, et personne ne prend le temps de vérifier son adresse.";
const plans = (n: number, first = line) => Array.from({ length: n }, (_, i) => ({ line: i ? line : first, screen: "Un courriel", keyword: "", draw: "Une boîte.", shot: "" }));
const chapterStory = (over: Partial<RawFilm> = {}): RawFilm => ({ title: "Chapitre", promise: "p", idea: "i", tone: "sobre", music: "calme", plans: plans(12), ...over });
const way = (technique: string, l: string) => ({ technique, line: l, screen: l, keyword: "", draw: "d", shot: "" });
const isChapter = (c: unknown[]) => askedOf(c).system.startsWith("Tu écris et tu réalises un chapitre");
const placeOf = (c: unknown[]) => Number(/CHAPITRE (\d+) SUR/.exec(askedOf(c).prompt)![1]);
const chapters = () => claude.create.mock.calls.filter(isChapter);
const calls = (system: string) => claude.create.mock.calls.filter((c) => askedOf(c).system === system);

/** `chapter`: what the writing of each chapter answers (or throws). */
function claudeLong(chapter: (n: number) => RawFilm = () => chapterStory(), plan: unknown | unknown[] = PLAN) {
  const answers = Array.isArray(plan) ? [...plan] : [plan];
  claude.create.mockImplementation(async (p: unknown) => {
    const { system } = askedOf([p]);
    if (system === PLAN_SYSTEM) return reply(answers.length > 1 ? answers.shift() : answers[0]);
    if (system === FRESH_EYE_SYSTEM) return reply({ ...CLEAR_EYE, opening: 2, stays: true, opening_why: "On veut savoir." });
    if (system === FIGURE_FIX_SYSTEM) return reply({ plans: [{ plan: 1, line: "Presque toutes sont visées.", screen: "", button: "", draw: "" }] });
    return reply(chapter(placeOf([p])));
  });
}
const planned = async () => {
  const r = await planLongVideo({ request: "Les PME face au hameçonnage", minutes: 5, createdBy: "admin" });
  if (!r.ok) throw new Error(r.error);
  return r.video;
};
const last = { end: { line: "Lisez la suite.", screen: "Et chez vous ?", button: "Je teste", draw: "Un bouton." } };
const three = (n: number) => chapterStory({ ...(n === 1 ? { openings: [way("suspense", "Il manque une chose."), way("mistake", "Elle vient de cliquer.")] } : {}), ...(n === 3 ? last : {}) });

beforeEach(() => {
  vi.clearAllMocks();
  store.drawing = null;
  store.longs = [];
  store.anims = [];
  store.logs = [];
  Object.assign(spend, { spentUsd: 0, budgetUsd: 100 });
  gate.gateSpend.mockResolvedValue({ ok: true });
  claudeLong(three);
});

describe("the plan of a long video", () => {
  it("is Claude's, kept in the Journal, with a quote that says the drawings", async () => {
    const v = await planned();
    expect(v).toMatchObject({ status: "planned", title: PLAN.title });
    expect(v.estimate.parts.some((p) => /Dessin d'environ \d+ plans par Claude Sonnet, en différé à moitié prix \(estimation/.test(p.what))).toBe(true);
    expect(store.logs.filter((l) => l.type === "film_writing")).toHaveLength(1);
    expect(writer.writeText).not.toHaveBeenCalled();
  });

  it("is asked again once for a figure its research does not hold, and says what is left", async () => {
    const wrong = { ...PLAN, title: "95 % des PME piégées" };
    claudeLong(three, [wrong, PLAN]);
    expect((await planned()).plan.figures).toBeUndefined();
    expect(calls(PLAN_SYSTEM)).toHaveLength(2);
    claude.create.mockClear();
    claudeLong(three, wrong);
    expect((await planned()).plan.figures).toEqual(["95"]);
    expect(calls(PLAN_SYSTEM)).toHaveLength(2);
  });
});

describe("the chapters", () => {
  it("are written by Claude, one call each, never by the former model; the first opens, the last calls to action", async () => {
    await planned();
    const r = await writeLongChapters(1);
    expect(r).toMatchObject({ ok: true, video: { status: "written" } });
    expect(chapters().map(placeOf).sort()).toEqual([1, 2, 3]);
    expect(writer.writeText).not.toHaveBeenCalled();
    const boards = store.anims.map((a) => storyboardSchema.parse(JSON.parse(a.storyboard as string)));
    const byIndex = boards.sort((a, b) => a.chapter!.index - b.chapter!.index);
    expect(byIndex.map((b) => b.scenes.at(-1)!.type)).toEqual(["free", "free", "cta"]);
    // The opening that holds a newcomer, in one reading; no other chapter is read.
    expect(byIndex[0]!.scenes[0]!.audio!.line).toBe("Elle vient de cliquer.");
    expect(byIndex[0]!.opening).toMatchObject({ technique: "mistake", stays: true });
    expect(byIndex.every((b) => b.review === undefined)).toBe(true);
    expect(calls(FRESH_EYE_SYSTEM)).toHaveLength(1);
    // The quote follows what was really written.
    const count = boards.reduce((s, b) => s + b.scenes.length, 0);
    expect(r.ok && r.video.estimate.parts.some((p) => p.what.startsWith(`Dessin de ${count} plans`))).toBe(true);
  });

  it("already written are kept when one fails; only that one is paid the next time", async () => {
    await planned();
    let down = true;
    claudeLong((n) => {
      if (n === 2 && down) throw new Error("panne");
      return three(n);
    });
    const first = await writeLongChapters(1);
    expect(first).toMatchObject({ ok: false, error: expect.stringContaining("2 chapitres sur 3 écrits et gardés") });
    expect(store.anims).toHaveLength(2);
    expect(db.marketingAnimation.deleteMany).not.toHaveBeenCalled();
    expect(await updateLongPlan(1, PLAN.chapters)).toMatchObject({ ok: false, error: expect.stringContaining("déjà écrits") });
    down = false;
    claude.create.mockClear();
    expect(await writeLongChapters(1)).toMatchObject({ ok: true });
    expect(chapters().map(placeOf)).toEqual([2]);
    expect((await getLongVideo(1))!.chapters.map((c) => c.index)).toEqual([0, 1, 2]);
  });

  it("are never paid twice by two clicks; a writing that died gives its place back", async () => {
    await planned();
    const [a, b] = await Promise.all([writeLongChapters(1), writeLongChapters(1)]);
    expect([a.ok, b.ok].sort()).toEqual([false, true]);
    expect(chapters()).toHaveLength(3);
    Object.assign(store.longs[0]!, { status: "writing", updatedAt: new Date(Date.now() - 7 * 60_000) });
    store.anims.pop();
    claude.create.mockClear();
    expect(await writeLongChapters(1)).toMatchObject({ ok: true });
    expect(chapters()).toHaveLength(1);
  });

  it("keep their departures as they are; only the sentence with an unsourced figure is written again", async () => {
    await planned();
    const long = `${line} ${line} ${line}`;
    claudeLong((n) => (n === 2 ? chapterStory({ plans: plans(16, "95 % des PME sont visées.").map((p, i) => (i === 5 ? { ...p, line: long } : p)) }) : three(n)));
    expect(await writeLongChapters(1)).toMatchObject({ ok: true });
    const board = storyboardSchema.parse(JSON.parse(store.anims.find((a) => a.chapterIndex === 1)!.storyboard as string));
    expect(board.scenes[0]!.audio!.line).toBe("Presque toutes sont visées.");
    expect(board.scenes[5]!.audio!.line).toBe(long);
    expect(board.notes!.join(" ")).toContain("gardé en entier");
    expect(calls(FIGURE_FIX_SYSTEM)).toHaveLength(1);
    expect(chapters()).toHaveLength(3);
  });

  it("do not take a figure of the plan for a sourced one", async () => {
    claudeLong((n) => (n === 2 ? chapterStory({ plans: plans(12, "95 % des PME sont visées.") }) : three(n)), { ...PLAN, chapters: PLAN.chapters.map((c, i) => (i === 1 ? { ...c, summary: "95 % des PME sont visées." } : c)) });
    await planned();
    await writeLongChapters(1);
    expect(calls(FIGURE_FIX_SYSTEM)).toHaveLength(1);
  });

  it("may run a little over 150 s and still hold once their voice is read", () => {
    const chapter = { index: 1, count: 4, title: "x", finale: false, shots: 0 };
    const r = filmFromRaw(chapterStory({ plans: plans(24) }), { url: "", seconds: 150, footage: false, chapter });
    expect(r.ok && totalSeconds(r.storyboard)).toBeGreaterThan(150);
    expect(r.ok && r.storyboard.notes!.join(" ")).toContain("Le chapitre dure environ");
  });

  it("are asked no more filmed plans than the quote holds", () => {
    const chapter = { index: 1, count: 4, title: "x", finale: false, shots: 1 };
    const shot = plans(8).map((p) => ({ ...p, shot: "[Static shot] An office" }));
    const r = filmFromRaw(chapterStory({ plans: shot }), { url: "", seconds: 90, footage: true, chapter });
    expect(r.ok && r.storyboard.scenes.filter((s) => s.shot)).toHaveLength(1);
    expect(filmRules({ format: "landscape", seconds: 90, footage: true, silent: false, language: "français", chapter })).toContain("Aucun appel à l'action");
  });
});

describe("the production", () => {
  const ready = async () => {
    await planned();
    await writeLongChapters(1);
  };
  const states = () => store.anims.slice().sort((a, b) => Number(a.chapterIndex) - Number(b.chapterIndex));

  it("says its cost first, and when the month's AI budget cannot hold it", async () => {
    await ready();
    Object.assign(spend, { spentUsd: 19.5, budgetUsd: 20 });
    const r = await renderLongVideo(1, { acceptCost: false, by: "mcp:x" });
    expect(r).toMatchObject({ ok: true, launched: false, message: expect.stringContaining("n'a plus que 0.5 USD") });
    expect(motion.produceFilm).not.toHaveBeenCalled();
    Object.assign(spend, { spentUsd: 0, budgetUsd: 100 });
    expect(await budgetShort((await getLongVideo(1))!.estimate)).toBeNull();
  });

  it("makes two chapters at a time, then the next, then assembles", async () => {
    await ready();
    expect(await renderLongVideo(1, { acceptCost: true, by: "admin" })).toMatchObject({ ok: true, launched: true });
    expect(states().map((a) => a.autoRender)).toEqual(["voice", "voice", null]);
    Object.assign(states()[0]!, { status: "rendering", autoRender: "mounting" });
    expect(await advanceLongVideo(1)).toBe("rendering");
    expect(states().map((a) => a.autoRender)).toEqual(["mounting", "voice", "voice"]);
    expect(motion.produceFilm).toHaveBeenCalledTimes(3);
    for (const a of store.anims) Object.assign(a, { status: "ready", blobPathname: `marketing/animations/${a.id}.mp4` });
    process.env.GITHUB_RENDER_TOKEN = "gh-test";
    process.env.GITHUB_RENDER_REPO = "owner/repo";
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
    expect(store.longs[0]).toMatchObject({ status: "ready", youtubeChapters: expect.stringMatching(/^00:00 Accroche\n/) });
  });

  it("does not hold the next chapters back while drawings are awaited, and says since when", async () => {
    await ready();
    await renderLongVideo(1, { acceptCost: true, by: "admin" });
    const batch = { id: "b1", model: "claude-sonnet-5-6", at: new Date().toISOString(), round: 1, usd: 0.5, plans: [{ index: 0, key: "k" }, { index: 1, key: "k" }] };
    Object.assign(states()[0]!, { drawingBatch: batch });
    expect(await advanceLongVideo(1)).toBe("rendering");
    expect(states().map((a) => a.autoRender)).toEqual(["voice", "voice", "voice"]);
    expect((await getLongVideo(1))!.chapters.map((c) => c.awaited)).toEqual(["2 dessins demandés à Claude à l'instant", null, null]);
  });

  it("is quoted again when Ben changes who draws, and never launched on the former quote", async () => {
    await ready();
    const before = (await getLongVideo(1))!.estimate.knownUsd;
    store.drawing = { long: "claude-opus-5-5" };
    expect(await renderLongVideo(1, { acceptCost: true, by: "admin" })).toMatchObject({ ok: false, error: expect.stringContaining("vient d'être refait") });
    expect(motion.produceFilm).not.toHaveBeenCalled();
    const v = (await getLongVideo(1))!;
    expect(v.estimate.knownUsd).toBeGreaterThan(before);
    expect(v.plan.drawing).toBe("claude-opus-5-5");
    expect(await renderLongVideo(1, { acceptCost: true, by: "admin" })).toMatchObject({ ok: true, launched: true });
    // Under way, the accepted quote holds.
    store.drawing = { long: "claude-sonnet-5-6" };
    expect(await requote(1)).toBe(false);
  });

  it("asked again after a failure, makes only what is missing", async () => {
    await ready();
    await renderLongVideo(1, { acceptCost: true, by: "admin" });
    Object.assign(states()[0]!, { status: "ready", autoRender: "mounting" });
    Object.assign(states()[1]!, { status: "failed", error: "Dessin non fait", autoRender: null });
    expect(await advanceLongVideo(1)).toBe("failed");
    expect(store.longs[0]!.error).toContain("Dessin non fait");
    motion.produceFilm.mockClear();
    expect(await renderLongVideo(1, { acceptCost: true, by: "admin" })).toMatchObject({ ok: true });
    expect(motion.produceFilm.mock.calls.map((c) => c[0])).toEqual([states()[1]!.id, states()[2]!.id]);
  });

  it("still mounts chapters written the former way, and lets one wait when every machine is taken", async () => {
    await ready();
    for (const a of store.anims) a.storyboard = JSON.stringify({ scenes: [{ type: "hook", seconds: 40, text: "x", keyword: "" }], chapter: { index: a.chapterIndex, count: 3, title: "x", finale: false } });
    motion.requestRender.mockImplementation(async (id: number) => { store.anims.find((a) => a.id === id)!.status = "rendering"; return { ok: true, message: "ok" }; });
    motion.requestRender.mockResolvedValueOnce({ ok: false, busy: true, error: "Trop de rendus" });
    expect(await renderLongVideo(1, { acceptCost: true, by: "admin" })).toMatchObject({ ok: true, launched: true });
    expect(await advanceLongVideo(1)).toBe("rendering");
    expect(store.anims.every((a) => a.status === "rendering")).toBe(true);
    expect(motion.produceFilm).not.toHaveBeenCalled();
  });

  it("signs the assembly for one video and a limited time", () => {
    const t = assemblyToken(3, new Date("2026-12-16T10:00:00Z"));
    expect(verifyAssemblyToken(3, t, new Date("2026-12-16T11:00:00Z"))).toBe(true);
    expect(verifyAssemblyToken(4, t, new Date("2026-12-16T11:00:00Z"))).toBe(false);
    expect(verifyAssemblyToken(3, t, new Date("2026-12-16T12:00:00Z"))).toBe(false);
  });
});

describe("on autopilot", () => {
  const auto = async () => {
    await planned();
    Object.assign(store.longs[0]!, { plan: { ...(store.longs[0]!.plan as object), autopilot: { by: "mcp:agent", networks: null } } });
    return (await import("@/lib/marketing/motion/autopilot")).advanceAutopilotLongVideos;
  };
  it("a quote above the brand's ceiling stops before the chapters are paid, and says it", async () => {
    const advance = await auto();
    gate.gateSpend.mockResolvedValue({ ok: false, error: "Au-delà du budget par vidéo (5 $)." });
    const fetchMock = vi.fn(async () => new Response(null, { status: 202 }));
    vi.stubGlobal("fetch", fetchMock);
    await advance();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(store.longs[0]).toMatchObject({ status: "planned", error: expect.stringMatching(/^Devis de .* : Au-delà du budget/) });
    vi.unstubAllGlobals();
  });

  it("has the chapters written in a call of its own, three times at most", async () => {
    const advance = await auto();
    const fetchMock = vi.fn(async () => new Response(null, { status: 202 }));
    vi.stubGlobal("fetch", fetchMock);
    await advance();
    expect((fetchMock.mock.calls[0] as unknown as [string])[0]).toContain("/api/marketing/long/1/suite");
    Object.assign(store.longs[0]!, { plan: { ...(store.longs[0]!.plan as object), attempts: 3 } });
    await advance();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });
});
