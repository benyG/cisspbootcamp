import { describe, expect, it } from "vitest";

import { chapterRule } from "@/lib/marketing/motion/ai";
import { CHAPTER_MIN_SECONDS, chapterInput, checkPlan, writtenPlan, estimateLong, minutes, repeatedTypes, youtubeChapters } from "@/lib/marketing/motion/long";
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

  it("tells the writer its place, the whole plan, and that the plan is no source", () => {
    const plan = { clips: 4, chapters: ["L'accroche", "Le contexte", "Le cœur"].map((title) => ({ title, summary: `${title}, en deux phrases.`, seconds: 90 })) };
    const rule = chapterRule(chapterInput(plan, 1));
    expect(rule).toContain("CHAPITRE 2 SUR 3");
    expect(rule).toContain("reprends-en le fil");
    expect(rule).toContain("3. Le cœur : Le cœur, en deux phrases.");
    expect(rule).toContain("une intention, pas une source");
    expect(chapterRule(chapterInput(plan, 2))).toContain("puis invite à agir");
    // The filmed plans of the quote are shared out, never more in all.
    expect([0, 1, 2].map((i) => chapterInput(plan, i).shots)).toEqual([1, 1, 2]);
  });
});

describe("the plan and its estimate", () => {
  it("scales the chapters to the length asked, each between 45 s and the chapter limit", () => {
    const plan = checkPlan({ title: "La cybersécurité des PME", chapters: [{ title: "Accroche", summary: "Un lundi matin, un courriel piégé.", seconds: 30 }, { title: "Contexte", summary: "Pourquoi les PME sont visées maintenant.", seconds: 60 }, { title: "Défenses", summary: "Les trois réflexes qui changent tout.", seconds: 90 }, { title: "Conclusion", summary: "Ce qu'il faut retenir et faire demain.", seconds: 20 }] }, 600);
    expect(plan!.chapters.map((c) => c.seconds)).toEqual([90, 150, 150, 60]);
    for (const c of plan!.chapters) expect(c.seconds).toBeGreaterThanOrEqual(CHAPTER_MIN_SECONDS);
    expect(checkPlan({ title: "x", chapters: [] }, 600)).toBeNull();
  });

  it("arranges the writer's plan instead of refusing it: too many chapters, a missing summary, a title too long", () => {
    const chapters = Array.from({ length: 14 }, (_, i) => ({ title: i ? `Chapitre ${i}` : "T".repeat(90), summary: i === 3 ? "" : "Court.", seconds: 60 }));
    const plan = writtenPlan({ title: "", chapters }, 600)!;
    expect(plan.chapters).toHaveLength(12);
    expect(plan.chapters[0]!.title).toHaveLength(60);
    expect(plan.title.length).toBeGreaterThan(0);
    expect(writtenPlan({ title: "x", chapters: chapters.slice(0, 2) }, 600)).toBeNull();
  });

  it("gives YouTube its chapters from 00:00, from the real lengths", () => {
    expect(youtubeChapters([{ title: "Accroche", seconds: 62.5 }, { title: "Contexte", seconds: 125 }, { title: "Conclusion", seconds: 3600 }])).toBe("00:00 Accroche\n01:02 Contexte\n03:07 Conclusion");
    expect(youtubeChapters([{ title: "A", seconds: 3600 }, { title: "B", seconds: 10 }])).toBe("00:00 A\n1:00:00 B");
    expect(minutes(605)).toBe("10 min 05");
  });

  it("says each cost before anything is launched, the unmeasured ones as unknown, never zero", () => {
    const e = estimateLong({ model: "claude-opus-5-5", seconds: 600, chapters: 6, clips: 4, images: 0, voice: true, research: true });
    expect(e.parts.find((p) => p.what.startsWith("Voix off"))?.usd).toBe(0.84);
    expect(e.parts.find((p) => p.what.startsWith("4 plans"))?.usd).toBe(1.12);
    expect(e.parts.filter((p) => p.usd === null)).toHaveLength(2);
    expect(e.complete).toBe(false);
    // 6 chapters of 100 s: 13 plans each, and the call to action.
    expect(e.parts.find((p) => p.what.startsWith("Dessin"))).toEqual({ what: "Dessin d'environ 79 plans par Claude Opus, en différé à moitié prix (estimation, pas encore mesuré)", usd: 6.42 });
    expect(e.knownUsd).toBe(10.39);
    const measured = estimateLong({ model: "claude-sonnet-5-6", seconds: 600, chapters: 6, clips: 4, images: 0, voice: true, research: true, plans: 70, asked: 0.1 });
    expect(measured.parts.find((p) => p.what.startsWith("Dessin"))).toEqual({ what: "Dessin de 70 plans par Claude Sonnet, en différé à moitié prix (au prix des derniers dessins)", usd: 2.28 });
  });

  it("finds the plans that repeat the previous one's type", () => {
    expect(repeatedTypes([{ type: "hook" }, { type: "statement" }, { type: "statement" }, { type: "chart" }, { type: "chart" }])).toEqual([2, 4]);
  });
});
