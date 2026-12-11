import { describe, expect, it } from "vitest";

import { keywordWords } from "@/lib/marketing/motion/draw";
import { MAX_TOTAL_SECONDS, type RawScene, clipIds, displayUrl, formatForChannel, normalizeStoryboard, storyboardSchema, totalSeconds } from "@/lib/marketing/motion/storyboard";
import { countUp, frameCount, sceneAt, wrapWords } from "@/lib/marketing/motion/timeline";

const raw = (over: Partial<RawScene>): RawScene => ({ type: "hook", seconds: 3, text: "", keyword: "", value: "", label: "", title: "", items: [], caption: "", heading: "", rows: [], button: "", url: "", ...over });

describe("storyboard", () => {
  it("accepts a storyboard ending with one call to action", () => {
    const ok = storyboardSchema.safeParse({ scenes: [
      { type: "hook", seconds: 3, text: "Le CISSP n'est pas technique", keyword: "technique" },
      { type: "figure", seconds: 3, value: "8 domaines", label: "à relier entre eux" },
      { type: "cta", seconds: 3, text: "Faites l'analyse", button: "Je commence", url: "cisspbootcamp.online/scanner" },
    ] });
    expect(ok.success).toBe(true);
  });

  it("refuses a storyboard whose last scene is not the call to action", () => {
    const bad = storyboardSchema.safeParse({ scenes: [
      { type: "cta", seconds: 3, text: "A", button: "B", url: "c" },
      { type: "hook", seconds: 3, text: "Accroche", keyword: "" },
      { type: "hook", seconds: 3, text: "Accroche", keyword: "" },
    ] });
    expect(bad.success).toBe(false);
  });

  it("refuses scenes out of the time limits", () => {
    expect(storyboardSchema.safeParse({ scenes: [
      { type: "hook", seconds: 10.5, text: "Trop long", keyword: "" },
      { type: "hook", seconds: 3, text: "B", keyword: "" },
      { type: "cta", seconds: 3, text: "A", button: "B", url: "c" },
    ] }).success).toBe(false);
    // Up to 10 s for a plan with much to read (Ben, 11/12).
    expect(storyboardSchema.safeParse({ scenes: [
      { type: "list", seconds: 10, title: "Beaucoup à lire", items: ["Un", "Deux", "Trois"] },
      { type: "hook", seconds: 3, text: "B", keyword: "" },
      { type: "cta", seconds: 3, text: "A", button: "B", url: "c" },
    ] }).success).toBe(true);
  });

  it("turns the model's flat scenes into a valid storyboard, call to action forced last", () => {
    const story = normalizeStoryboard([
      raw({ type: "cta", text: "Réservez", button: "Je réserve", url: "" }),
      raw({ type: "hook", text: "Une accroche", keyword: "accroche", seconds: 2.2 }),
      raw({ type: "list", title: "Trois points", items: ["un", "deux", "trois", "quatre", "cinq"] }),
      raw({ type: "figure", value: "", label: "sans valeur : ignorée" }),
      raw({ type: "mystery", text: "inconnu" }),
      raw({ type: "product", title: "Le tableau de bord", heading: "Pilotage", rows: ["a", "b"], button: "" }),
    ], "cisspbootcamp.online/scanner");
    expect(story).not.toBeNull();
    expect(story!.scenes.map((s) => s.type)).toEqual(["hook", "list", "product", "cta"]);
    expect(story!.scenes[0]!.seconds).toBe(2);
    const list = story!.scenes[1]!;
    expect(list.type === "list" && list.items).toHaveLength(4);
    const cta = story!.scenes[3]!;
    expect(cta.type === "cta" && cta.url).toBe("cisspbootcamp.online/scanner");
  });

  it("adds a call to action when the model forgot it, and keeps within the length", () => {
    const many = Array.from({ length: 12 }, (_, i) => raw({ type: "hook", text: `Accroche ${i}`, seconds: 6 }));
    const story = normalizeStoryboard(many, "batisseur-ia.com/diagnostic", { text: "Faites le diagnostic", button: "Je commence" });
    expect(story).not.toBeNull();
    expect(story!.scenes.at(-1)!.type).toBe("cta");
    expect(totalSeconds(story!)).toBeLessThanOrEqual(MAX_TOTAL_SECONDS);
  });

  it("clips long texts instead of failing", () => {
    const story = normalizeStoryboard([raw({ type: "hook", text: "x ".repeat(80) }), raw({ type: "statement", text: "y" }), raw({ type: "cta" })], "a.b");
    expect(story).not.toBeNull();
    const hook = story!.scenes[0]!;
    expect(hook.type === "hook" && hook.text.length).toBeLessThanOrEqual(70);
  });

  it("keeps a scene's background clip and the shot to generate (« Les deux »)", () => {
    const story = normalizeStoryboard([raw({ type: "hook", text: "Accroche", shot: "  Slow push in on a manager  " }), raw({ type: "statement", text: "Phrase" }), raw({ type: "cta" })], "a.b");
    expect(story!.scenes[0]!.shot).toBe("Slow push in on a manager");
    expect(story!.scenes[1]!.shot).toBeUndefined();
    const withClips = storyboardSchema.parse({ scenes: [{ ...story!.scenes[0]!, clip: 7 }, { ...story!.scenes[1]!, clip: 7 }, { ...story!.scenes[2]!, clip: null }] });
    expect(clipIds(withClips)).toEqual([7]);
  });

  it("shows the address without tracking parameters", () => {
    expect(displayUrl("https://www.cisspbootcamp.online/scanner?utm_source=tiktok&utm_content=TK-1")).toBe("cisspbootcamp.online/scanner");
    expect(displayUrl("https://batisseur-ia.com/")).toBe("batisseur-ia.com");
  });

  it("picks the format from the channel", () => {
    expect(formatForChannel("tiktok")).toBe("vertical");
    expect(formatForChannel("linkedin")).toBe("portrait");
    expect(formatForChannel("whatsapp_group")).toBe("square");
  });
});

describe("timeline", () => {
  it("finds the scene on screen and its progress", () => {
    const at = sceneAt([3, 4, 3], 4);
    expect(at.index).toBe(1);
    expect(at.local).toBeCloseTo(1);
    expect(at.enter).toBe(1);
    expect(at.progress).toBeCloseTo(0.4);
    expect(sceneAt([3, 4, 3], 6.9).exit).toBeLessThan(1);
  });

  it("keeps the last scene fully visible to the end", () => {
    const end = sceneAt([3, 3], 99);
    expect(end.index).toBe(1);
    expect(end.exit).toBe(1);
    expect(sceneAt([3, 3], -1).index).toBe(0);
  });

  it("counts a figure up and keeps what follows it", () => {
    expect(countUp("15 jours", 0)).toBe("0 jours");
    expect(countUp("15 jours", 1)).toBe("15 jours");
    expect(countUp("100 %", 1)).toBe("100 %");
    expect(countUp("2,5 h", 0.3)).toBe("2,5 h");
  });

  it("counts frames", () => {
    expect(frameCount(18, 30)).toBe(540);
  });

  it("wraps words greedily", () => {
    const words = "un deux trois quatre".split(" ").map((text) => ({ text }));
    const lines = wrapWords(words, 10, (s) => s.length, 1);
    expect(lines.map((l) => l.map((w) => w.text).join(" "))).toEqual(["un deux", "trois", "quatre"]);
  });
});

describe("keyword", () => {
  it("colours the keyword's words only", () => {
    expect(keywordWords("Penser comme un responsable des risques,", "responsable des risques").filter((w) => w.green).map((w) => w.text)).toEqual(["responsable", "des", "risques,"]);
    expect(keywordWords("Sans mot vert", "").some((w) => w.green)).toBe(false);
  });
});

describe("music", () => {
  it("writes notes for the whole length only, with percussion where the mood has it", async () => {
    const { score } = await import("@/lib/marketing/motion/music");
    const calm = score("calme", 20);
    expect(calm.length).toBeGreaterThan(0);
    expect(calm.every((n) => n.at < 20)).toBe(true);
    expect(calm.some((n) => n.voice === "kick" || n.voice === "hat")).toBe(false);
    const dyn = score("dynamique", 20);
    expect(dyn.some((n) => n.voice === "kick")).toBe(true);
    expect(dyn.some((n) => n.voice === "hat")).toBe(true);
  });

  it("fades in and out and stays under its level", async () => {
    const { masterGain } = await import("@/lib/marketing/motion/music");
    expect(masterGain(0, 20, false)).toBe(0);
    expect(masterGain(20, 20, false)).toBe(0);
    expect(masterGain(10, 20, false)).toBeGreaterThan(0);
    expect(masterGain(10, 20, true)).toBeLessThan(masterGain(17, 20, true));
    for (let t = 0; t <= 20; t += 0.5) expect(masterGain(t, 20, true)).toBeLessThanOrEqual(0.6);
  });

  it("keeps the chosen music in the storyboard and refuses an unknown one", () => {
    const scenes = [
      { type: "hook", seconds: 3, text: "Accroche", keyword: "" },
      { type: "statement", seconds: 3, text: "Phrase", keyword: "" },
      { type: "cta", seconds: 3, text: "A", button: "B", url: "c" },
    ];
    expect(storyboardSchema.parse({ scenes, music: "inspirant" }).music).toBe("inspirant");
    expect(storyboardSchema.parse({ scenes }).music).toBeUndefined();
    expect(storyboardSchema.safeParse({ scenes, music: "rock" }).success).toBe(false);
  });
});
