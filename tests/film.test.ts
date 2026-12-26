import { describe, expect, it } from "vitest";

import { type CharterMedia, brandedImagePrompt, brandedVideoPrompt } from "@/lib/marketing/brand";
import { type FreshEye, type RawFilm, applyFigureFix, faultsOf, figureFixRequest, filmDrawingRules, filmFromRaw, filmPlanBrief, filmRules, filmZone, isFilm, notDrawnYet, readableUrl, reviewOf, sceneOfShot, strangeFigures, undrawn, unclearStory, viewerScript, withPaidClips } from "@/lib/marketing/motion/film";
import { settleClips } from "@/lib/marketing/motion/final";
import { type Storyboard, storyboardSchema } from "@/lib/marketing/motion/storyboard";

/** The method of every video (Ben, 24/12): the story first, a fresh eye, and nothing paid that is not used. */
const plan = (line: string, extra: Partial<NonNullable<RawFilm["plans"]>[number]> = {}) => ({ line, screen: "A short title", keyword: "title", draw: "Une alarme sonne dans un couloir.", shot: "", ...extra });
const raw = (over: Partial<RawFilm> = {}): RawFilm => ({
  title: "Fire drill",
  promise: "Practise a cyberattack like a fire drill, for security teams, try it on the site.",
  idea: "A fire drill, but for hackers",
  tone: "sobre",
  music: "calme",
  plans: [plan("Every office practises its fire drill."), plan("Almost nobody practises for a hacker."), plan("Here is one exercise, from the first clue to the answer.")],
  end: { line: "Try the first exercise today.", screen: "Try the first exercise", button: "Try it", draw: "Le bouton arrive." },
  ...over,
});
const input = { url: "ctffactory.com", seconds: 30, footage: true };
const made = (r: RawFilm = raw(), i = input): Storyboard => {
  const f = filmFromRaw(r, i);
  if (!f.ok) throw new Error(f.error);
  return f.storyboard;
};

describe("the story", () => {
  it("becomes plans drawn on the whole frame, then the call to action", () => {
    const board = made();
    expect(isFilm(board)).toBe(true);
    expect(board.scenes).toHaveLength(4);
    expect(board.scenes[0]).toMatchObject({ type: "free", full: true, code: "", audio: { line: "Every office practises its fire drill." } });
    expect(board.scenes.at(-1)).toMatchObject({ type: "cta", url: "ctffactory.com", button: "Try it" });
    expect(undrawn(board)).toEqual([0, 1, 2, 3]);
    // Before its drawings it is neither shown nor exported: its words alone look like the former templates (Ben, 26/12).
    expect(notDrawnYet(board)).toContain("Produire la vidéo");
    expect(notDrawnYet({ scenes: board.scenes.map((s, i) => (i === 2 ? s : { ...s, code: "api.text()" })) as typeof board.scenes })).toContain("plan 3.");
    expect(notDrawnYet({ scenes: board.scenes.map((s) => ({ ...s, code: "api.text()" })) as typeof board.scenes })).toBeNull();
    expect(notDrawnYet({ scenes: [{ type: "hook", seconds: 3, text: "Une vidéo d'avant", keyword: "" }] })).toBeNull();
    expect(isFilm(storyboardSchema.parse({ scenes: [{ type: "hook", seconds: 3, text: "a", keyword: "" }, { type: "free", seconds: 3, text: "b", keyword: "" }, { type: "cta", seconds: 3, text: "c", button: "d", url: "x" }] }))).toBe(false);
  });

  it("keeps a story a little over what was asked, whole, and says each departure", () => {
    const screen = "x".repeat(150);
    const line = Array.from({ length: 30 }, () => "bonjour").join(" ");
    const board = made(raw({ plans: [plan(line, { screen }), plan(line), plan(line), plan(line)], end: { line: "Lisez l'article.", screen: "Dans l'article, confrontez votre parcours au marché et au coût réel du titre.", button: "Lire l'article complet du blog", draw: "" } }));
    expect(board.scenes[0]).toMatchObject({ text: screen, audio: { line } });
    expect(board.scenes.at(-1)).toMatchObject({ text: "Dans l'article, confrontez votre parcours au marché et au coût réel du titre.", button: "Lire l'article complet du blog" });
    expect(JSON.stringify(board)).not.toContain("…");
    const seconds = board.scenes.reduce((n, s) => n + s.seconds, 0);
    expect(seconds).toBeGreaterThan(40);
    expect(board.notes!.join(" ")).toMatch(/150 caractères au lieu de 110, gardé en entier/);
    expect(board.notes!.join(" ")).toMatch(/au lieu de 30 : acceptée/);
    expect(made().notes).toBeUndefined();
  });

  it("arranges what cannot hold at all rather than losing it", () => {
    // A line no plan can say goes on in the next one; every word is still there.
    const long = Array.from({ length: 90 }, (_, i) => `mot${i}`).join(" ");
    const board = made(raw({ plans: [plan(long), plan("b"), plan("c")] }));
    expect(board.scenes.flatMap((s) => s.audio?.line.split(" ") ?? []).filter((w) => w.startsWith("mot"))).toHaveLength(90);
    // Too many plans: neighbours are told together, no line is dropped.
    const many = made(raw({ plans: Array.from({ length: 22 }, (_, i) => plan(`Ligne${i}.`)) }));
    expect(many.scenes).toHaveLength(16);
    for (let i = 0; i < 22; i++) expect(many.scenes.some((s) => s.audio?.line.includes(`Ligne${i}.`))).toBe(true);
    // One plan, no button, no drawing: still a video.
    expect(isFilm(made(raw({ plans: [plan("Une seule idée.", { draw: "", screen: "" })], end: { line: "", screen: "", button: "", draw: "" } })))).toBe(true);
    expect(filmFromRaw(raw({ plans: [] }), input).ok).toBe(false);
  });

  it("never cuts an address in the middle", () => {
    expect(readableUrl("cisspbootcamp.online/blog/faut-il-passer-le-cissp-a-l-ere-de-l-ia")).toBe("cisspbootcamp.online/blog");
    expect(readableUrl("cisspbootcamp.online/scanner")).toBe("cisspbootcamp.online/scanner");
  });

  it("keeps filmed plans only when they are asked for, three at most", () => {
    const shots = raw({ plans: [1, 2, 3, 4].map((n) => plan(`Line ${n}.`, { shot: "[Static shot] An office corridor" })) });
    expect(made(shots).scenes.filter((s) => s.shot)).toHaveLength(3);
    expect(made(shots, { ...input, footage: false }).scenes.some((s) => s.shot)).toBe(false);
  });

  it("written again, takes back the clips already paid", () => {
    const board = made(raw({ plans: [plan("One.", { shot: "[Static shot] An office" }), plan("Two."), plan("Three.", { shot: "[Push in] A street" })] }));
    const paid = [{ ...board.scenes[0]!, clip: 7, image: 3 }] as Storyboard["scenes"];
    const again = withPaidClips(board.scenes, paid);
    expect(again[0]).toMatchObject({ clip: 7, image: 3 });
    expect(again[2]!.clip ?? null).toBeNull();
  });

  it("tells the writer that the viewer knows nothing, and that filmed plans are paid", () => {
    const rules = filmRules({ format: "portrait", seconds: 30, footage: true, silent: false, language: "anglais" }, ["RÈGLE DE MARQUE"]);
    expect(rules).toContain("il ne connaît ni la marque, ni le produit");
    expect(rules).toContain("zéro est une bonne réponse");
    expect(rules).toContain("RÈGLE DE MARQUE");
    expect(filmRules({ format: "portrait", seconds: 30, footage: false, silent: true, language: "anglais" })).toContain("n'aura pas de voix");
  });
});

describe("the figures", () => {
  const source = "Trois assistants ont répondu à 150 questions. L'examen coûte 1 100 $ ; 74,8 % des offres n'en parlent pas. En avril 2026.";
  const telling = (...screens: string[]) => made(raw({ plans: ["a", "b", "c"].map((l, i) => plan(l, { screen: screens[i] ?? "Rien" })) }));

  it("are known in digits or in words, whatever their separators", () => {
    expect(strangeFigures(telling("3 assistants, 150 questions", "1100 $ en 2026", "74.8 % des offres"), source)).toEqual([]);
    expect(strangeFigures(telling("87 % réussissent", "1 200 $"), source)).toEqual(["87", "1 200"]);
  });

  it("without a source, only their sentence is sent and written again", () => {
    const board = telling("Rien", "87 % réussissent");
    const asked = figureFixRequest(board, ["87"]);
    expect(asked).toContain("87 % réussissent");
    expect(asked).not.toContain("Try the first exercise");
    const fixed = applyFigureFix(board, { plans: [{ plan: 2, line: "Une autre phrase", screen: "Beaucoup réussissent" }, { plan: 1, screen: "Touché à tort" }] }, ["87"]);
    expect(fixed.scenes.map((s) => ("text" in s ? s.text : ""))).toEqual(["Rien", "Beaucoup réussissent", "Rien", "Try the first exercise"]);
    expect(fixed.scenes[1]!.audio!.line).toBe("b");
    expect(fixed.figures).toBeUndefined();
    expect(fixed.notes!.at(-1)).toContain("87 % réussissent");
  });

  it("a rewriting that keeps the figure or brings another is not taken, and holds the production", () => {
    const board = telling("87 % réussissent");
    for (const screen of ["Près de 87 % réussissent", "90 % réussissent", ""]) {
      const r = applyFigureFix(board, { plans: [{ plan: 1, screen }] }, ["87"]);
      expect(r.figures).toEqual(["87"]);
      expect(unclearStory(r)).toContain("87");
    }
  });
});

describe("the fresh eye", () => {
  const eye: FreshEye = { about: "An exercise", for_whom: "Security teams", next_step: "Try it", unknown_words: [], clear: true, remarks: [] };
  it("sees only what a viewer hears, reads and sees", () => {
    const board = { ...made(), concept: { treatment: "SECRET IDEA", tone: "sobre" as const }, review: { clear: false, rounds: 1, understood: "", promise: "SECRET PROMISE", remarks: [] } };
    const script = viewerScript(board);
    expect(script).toContain("On entend : « Every office practises its fire drill. »");
    expect(script).not.toContain("SECRET");
    expect(viewerScript({ ...board, noVoice: true })).not.toContain("On entend");
  });

  it("blocks everything while a word or the point is not understood", () => {
    expect(reviewOf(eye, 1, null).clear).toBe(true);
    expect(reviewOf({ ...eye, unknown_words: ["CTF"] }, 1, null)).toMatchObject({ clear: false, remarks: [expect.stringContaining("CTF")] });
    expect(reviewOf(eye, 1, "Il croit à un jeu").clear).toBe(false);
    expect(unclearStory({ review: reviewOf({ ...eye, clear: false, remarks: ["Qui est attaqué ?"] }, 2, null) })).toContain("Qui est attaqué ?");
    expect(unclearStory({ review: reviewOf(eye, 1, null) })).toBeNull();
    expect(unclearStory({})).toBeNull();
  });
});

describe("the drawings", () => {
  it("stay in the free part of the frame, in every format", () => {
    for (const f of ["vertical", "portrait", "square", "landscape"] as const) {
      const z = filmZone(f);
      expect(z.top).toBeGreaterThan(0);
      expect(z.bottom).toBeLessThan(z.height);
      expect(z.bottom - z.top).toBeGreaterThan(z.height * 0.4);
      expect(z.right - z.left).toBeGreaterThan(z.width * 0.6);
      expect(filmDrawingRules(f)).toContain(`y = ${z.top} et ${z.bottom}`);
    }
  });

  it("know the whole video, their own line and whether a clip is there", () => {
    const board = made();
    const brief = filmPlanBrief(board, 1, "CTFFactory", false);
    expect(brief).toContain("→ Plan 2");
    expect(brief).toContain("Every office practises its fire drill.");
    expect(brief).toContain("n'appelle pas api.footage");
    expect(filmPlanBrief(board, 3, "CTFFactory", false)).toContain("« Try it »");
  });

  it("are made again only for plans that exist", () => {
    expect(faultsOf({ faults: [{ plan: 2, what: "Texte coupé" }, { plan: 2, what: "doublon" }, { plan: 9, what: "x" }, { plan: 1, what: " " }] }, 4)).toEqual([{ index: 1, what: "Texte coupé" }]);
    expect(faultsOf(null, 4)).toEqual([]);
  });

  it("drop the drawing made around a clip that never came", () => {
    const board = made(raw({ plans: [plan("One.", { shot: "[Static shot] An office" }), plan("Two."), plan("Three.")] }));
    const scenes = board.scenes.map((s, i) => (i === 0 ? { ...s, clip: 7, code: "api.footage(0,0,api.w,api.h);" } : s)) as Storyboard["scenes"];
    const settled = settleClips({ ...board, scenes }, new Set());
    expect(settled?.scenes[0]).toMatchObject({ clip: null, code: "" });
    expect(settled?.scenes[0]!.shot).toBeUndefined();
  });
});

describe("the photograph and the clip of a scene", () => {
  const charter: CharterMedia = {
    kit: {
      photo_style: "Dark security operations room lit by screens. ".repeat(20),
      video_style: "Slow camera over dark monitors. ".repeat(30),
      palette: { background: "#0B1220", surface: "#111A2E", accent: "#17B890", accent_alt: "#0E8F70" },
      forbidden: { representations: ["hackers in hoodies ".repeat(20)], words: [] },
    } as unknown as CharterMedia["kit"],
    profile: { image: { people: "Two colleagues seen from behind. ".repeat(10), look: "cold blue light ".repeat(20), avoid: "handcuffs ".repeat(20) } },
  };
  const scene = "A bright office corridor, employees walking calmly to the exit during a fire drill";
  it("show the scene asked for first, whatever the length of the charter", () => {
    const image = brandedImagePrompt(scene, charter);
    expect(image.length).toBeLessThan(1500);
    expect(image).toContain(scene);
    const video = brandedVideoPrompt(`[Tracking shot] ${scene}`, charter);
    expect(video.length).toBeLessThanOrEqual(2000);
    expect(video).toContain(scene);
  });

  it("the still is asked without the camera's movement", () => {
    expect(sceneOfShot(`[Tracking shot] ${scene}`)).toBe(scene);
  });
});
