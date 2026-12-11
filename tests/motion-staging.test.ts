import { readFileSync } from "node:fs";

import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/ai/writer", () => ({ writeText: vi.fn() }));

import { parseTreatments } from "@/lib/marketing/motion/ai";
import { keywordWords, tokens } from "@/lib/marketing/motion/draw";
import { silenceSpans } from "@/lib/marketing/motion/soundtrack";
import { sfxCues } from "@/lib/marketing/motion/sfx";
import { stagingWarnings, studioCut, treatmentPlans, treatmentsOf, withTreatments } from "@/lib/marketing/motion/staging";
import { draftTiming } from "@/lib/marketing/motion/timeline";
import { type RawScene, type Storyboard, normalizeStoryboard, storyboardSchema } from "@/lib/marketing/motion/storyboard";
import { CUT_TRANSITION, RANDOM_TRANSITIONS, planStyle, stagedStyle, styleSignature } from "@/lib/marketing/motion/style";
import { fitLine, fitPlansToVoice, lengthenLastPlan, narration, secondsFor, stagedNarration, withVoiceRoom } from "@/lib/marketing/motion/voice";

const raw = (over: Partial<RawScene>): RawScene => ({ type: "hook", seconds: 3, text: "", keyword: "", value: "", label: "", title: "", items: [], caption: "", heading: "", rows: [], button: "", url: "", ...over });

/** A staged storyboard: a filmed reaction in silence, a demo, a filmed return, the call to action. */
const STAGED: Storyboard = storyboardSchema.parse({
  seed: 7,
  concept: { treatment: "Le trombone absent : un silence, puis l'outil repère la pièce manquante.", tone: "drole" },
  scenes: [
    { type: "shot", seconds: 2, caption: "« Tout est dans la pièce jointe. »", shot: "[Static shot] A woman reads an email at her desk", beat: { action: "Elle lit le message", reveal: "Il n'y a pas de pièce jointe", cut: "reaction" }, audio: { line: "", silence: true } },
    { type: "inbox", seconds: 4, title: "Demandes du jour", items: ["Devis — pièce jointe manquante", "Facture n° 12", "Rendez-vous"], caption: "La pièce manquante est repérée.", beat: { action: "L'outil trie", reveal: "La demande est signalée", cut: "match" }, audio: { line: "L'outil repère ce qui manque.", silence: false } },
    { type: "shot", seconds: 2, caption: "", shot: "[Push in] The same woman smiles", beat: { action: "Elle valide", reveal: "", cut: "accelerate" } },
    { type: "cta", seconds: 3, text: "Faites le diagnostic", button: "Je commence", url: "batisseur-ia.com/diagnostic" },
  ],
});

describe("staged storyboard format", () => {
  it("keeps the staging through validation, and reads older storyboards unchanged", () => {
    expect(STAGED.concept?.tone).toBe("drole");
    expect(STAGED.scenes[0]!.beat?.cut).toBe("reaction");
    expect(STAGED.scenes[0]!.audio?.silence).toBe(true);
    const old = { music: "calme", seed: 12, scenes: [{ type: "hook", seconds: 3, text: "Une accroche", keyword: "" }, { type: "figure", seconds: 3, value: "8", label: "domaines" }, { type: "cta", seconds: 3, text: "Go", button: "Go", url: "x.test" }] };
    expect(storyboardSchema.parse(old)).toEqual(old);
  });

  it("survives a save round trip (JSON, as the database stores it)", () => {
    expect(storyboardSchema.parse(JSON.parse(JSON.stringify(STAGED)))).toEqual(STAGED);
  });

  it("allows one-second plans and up to ten plans", () => {
    const scenes = [...Array.from({ length: 9 }, () => ({ type: "shot", seconds: 1, caption: "" })), { type: "cta", seconds: 3, text: "Go", button: "Go", url: "x.test" }];
    expect(storyboardSchema.safeParse({ scenes }).success).toBe(true);
  });

  it("keeps the model's staging word for word when normalising", () => {
    const sb = normalizeStoryboard(
      [raw({ type: "shot", seconds: 1.5, caption: "Ah.", action: "Elle lève les yeux", reveal: "Rien n'est joint", cut: "reaction", silence: true, voice: "ignored" }), raw({ type: "hook", text: "Et maintenant ?", cut: "bogus" }), raw({ type: "cta", text: "Go", button: "Go" })],
      "x.test",
      undefined,
      { treatment: "Une idée", tone: "tendu" },
    )!;
    expect(sb.concept).toEqual({ treatment: "Une idée", tone: "tendu" });
    expect(sb.scenes[0]).toMatchObject({ type: "shot", seconds: 1.5, caption: "Ah.", beat: { action: "Elle lève les yeux", reveal: "Rien n'est joint", cut: "reaction" }, audio: { line: "", silence: true } });
    expect(sb.scenes[1]!.beat).toBeUndefined();
  });
});

describe("cuts that tell something", () => {
  it("keeps the seeded look of older videos (same random pool)", () => {
    const types = ["hook", "figure", "steps", "cta"] as const;
    expect(RANDOM_TRANSITIONS).toEqual(["fade", "pushLeft", "pushUp", "wipe", "zoom", "iris", "slices", "flash"]);
    expect(styleSignature(stagedStyle({ seed: 42, scenes: types.map((type) => ({ type })) }))).toBe(styleSignature(planStyle(types, 42)));
  });

  it("lets the previous plan's cut reason pick the transition, and a hand-set transition win", () => {
    const vs = stagedStyle(STAGED);
    expect(vs.scenes[1]!.transition).toBe(CUT_TRANSITION.reaction);
    expect(vs.scenes[1]!.transition).toBe("cut");
    expect(vs.scenes[2]!.transition).toBe(CUT_TRANSITION.match);
    expect(vs.scenes[3]!.transition).toBe("whip");
    const forced = stagedStyle({ ...STAGED, scenes: STAGED.scenes.map((s, i) => (i === 1 ? { ...s, transition: "wipe" as const } : s)) });
    expect(forced.scenes[1]!.transition).toBe("wipe");
  });

  it("plays no sound cue on a hard cut nor over a silent plan", () => {
    const cues = sfxCues({ ...STAGED, sfx: true });
    expect(cues.filter((c) => c.at < 2)).toEqual([]);
    expect(cues.some((c) => c.at === 2)).toBe(false);
    expect(cues.some((c) => c.at > 2 && c.at < 6)).toBe(true);
  });
});

describe("what is heard", () => {
  it("speaks each plan's line and pauses over the silent ones", () => {
    const text = stagedNarration(STAGED);
    // The silent opening plan is one pause, then the voice comes in on the demo.
    expect(text.startsWith("<#1.70#> L'outil repère ce qui manque.")).toBe(true);
    expect(stagedNarration({ scenes: [STAGED.scenes[0]!, { ...STAGED.scenes[0]!, seconds: 1.5 }, STAGED.scenes[1]!] })).toMatch(/^<#3\.20#> L'outil/);
    expect(text).toContain("L'outil repère ce qui manque.");
    expect(narration(STAGED)).toBe(text);
    expect(text).not.toContain("Tout est dans la pièce jointe");
  });

  it("never cuts a line: the plan is lengthened for it, up to 10 s (Ben, 11/12)", () => {
    const line = "Une phrase beaucoup trop longue pour une seule seconde de plan";
    const sb = { scenes: [{ ...STAGED.scenes[1]!, seconds: 1, audio: { line, silence: false } }] } as Storyboard;
    expect(stagedNarration(sb)).toBe(`${line}.`);
    const fitted = fitPlansToVoice(sb);
    expect(fitted.scenes[0]!.seconds).toBe(secondsFor(`${line}.`));
    expect(fitted.scenes[0]!.seconds).toBeGreaterThan(4);
    const huge = { scenes: [{ ...STAGED.scenes[1]!, seconds: 2, audio: { line: Array(60).fill("mot").join(" "), silence: false } }] } as Storyboard;
    expect(fitPlansToVoice(huge).scenes[0]!.seconds).toBe(10);
    // A plan long enough is left as it is.
    expect(fitPlansToVoice(fitted)).toBe(fitted);
  });

  it("lets the video last until its voice has finished", () => {
    const sb = { scenes: [{ type: "hook", seconds: 3, text: "Un", keyword: "" }, { type: "cta", seconds: 3, text: "Et vous ?", button: "Go", url: "x.test" }], voice: { pathname: "v.mp3", seconds: 9 } } as Storyboard;
    expect(withVoiceRoom(sb).scenes[1]!.seconds).toBeCloseTo(6.8);
    expect(lengthenLastPlan(sb, 9.8).scenes[1]!.seconds).toBe(7);
    expect(withVoiceRoom({ ...sb, voice: { pathname: "v.mp3", seconds: 4 } }).scenes[1]!.seconds).toBe(3);
  });

  it("keeps whole sentences when a line runs over, and never doubles the punctuation", () => {
    expect(fitLine("De mémoire, un devis faux. Plus tard, le client attend. Avec l'outil, tout change ici.", 10)).toBe("De mémoire, un devis faux. Plus tard, le client attend.");
    expect(fitLine("Une phrase beaucoup trop longue pour la place.", 3)).toBe("Une phrase beaucoup…");
    expect(fitLine("Court.", 3)).toBe("Court.");
  });

  it("knows where the music must bow out", () => {
    expect(silenceSpans(STAGED)).toEqual([{ from: 0, to: 2 }]);
    expect(silenceSpans({ scenes: STAGED.scenes.map((s) => ({ ...s, audio: { line: "", silence: true } })) })).toEqual([{ from: 0, to: 11 }]);
  });
});

describe("from the Studio to the editor", () => {
  const studioVideo = JSON.stringify({ scenes: [{ seconds: 3, image: "Une boîte mail", voiceover: "Encore une pièce jointe oubliée", onScreen: "Pièce jointe ?" }], minimaxPrompt: "[Static shot] An inbox" });

  it("hands the post's TikTok cut to the animation", () => {
    expect(studioCut(studioVideo)).toBe("Plan 1 (3 s) — image : Une boîte mail ; voix : Encore une pièce jointe oubliée ; texte à l'écran : Pièce jointe ?");
    expect(studioCut(null)).toBeNull();
    expect(studioCut("not json")).toBeNull();
  });

  it("stores treatments next to the cut without losing it, and reads them back as written", () => {
    const stored = withTreatments(studioVideo, [{ title: "Le trombone absent", storyboard: STAGED }]);
    expect(JSON.parse(stored).minimaxPrompt).toBe("[Static shot] An inbox");
    expect(studioCut(stored)).toBe(studioCut(studioVideo));
    expect(treatmentsOf(stored)).toEqual([{ title: "Le trombone absent", storyboard: STAGED }]);
    expect(treatmentsOf(withTreatments(null, []))).toEqual([]);
  });

  it("describes each plan for Ben", () => {
    const plans = treatmentPlans(STAGED);
    expect(plans[0]).toMatchObject({ n: 1, source: "filmé", hears: "Silence", reads: "« Tout est dans la pièce jointe. »", cut: "reaction" });
    expect(plans[1]).toMatchObject({ source: "animé", hears: "L'outil repère ce qui manque." });
  });
});

describe("French punctuation on screen", () => {
  it("keeps « ? », « ! », « : » and guillemets with their word, so a line never starts with them", () => {
    expect(tokens("Combien de relances écrivez-vous encore à la main ?")).toEqual(["Combien", "de", "relances", "écrivez-vous", "encore", "à", "la", "main\u00A0?"]);
    expect(tokens("« Tout est dans la pièce jointe. »")).toEqual(["«\u00A0Tout", "est", "dans", "la", "pièce", "jointe.\u00A0»"]);
    expect(tokens("Pièce jointe : aucune")).toEqual(["Pièce", "jointe\u00A0:", "aucune"]);
    expect(keywordWords("Et chez vous ?", "vous").map((w) => [w.text, w.green])).toEqual([["Et", false], ["chez", false], ["vous\u00A0?", true]]);
  });
});

describe("one piece of information, once", () => {
  it("flags a text shown twice, a voice that reads its own text, a line too long and a plan that reveals nothing", () => {
    const sb = storyboardSchema.parse({
      concept: { treatment: "Test", tone: "sobre" },
      scenes: [
        { type: "hook", seconds: 2, text: "Vous faites quoi maintenant ?", keyword: "", beat: { action: "a", reveal: "Une question" }, audio: { line: "Vous faites quoi maintenant ?", silence: false } },
        { type: "list", seconds: 1, title: "Vous faites quoi maintenant ?", items: ["Option A", "Option B"], beat: { action: "b", reveal: "" }, audio: { line: "Une réplique bien trop longue pour un plan d'une seule seconde", silence: false } },
        { type: "cta", seconds: 3, text: "Et vous ?", button: "Go", url: "x.test" },
      ],
    });
    const w = stagingWarnings(sb);
    expect(w).toContain("Plans 1 et 2 : le même texte revient (« vous faites quoi maintenant »).");
    expect(w).toContain("Plan 1 : la voix relit le texte à l'écran.");
    // Lengthened at the reading, not flagged: only a line beyond 10 s is worth a word.
    expect(w.some((x) => x.includes("réplique"))).toBe(false);
    expect(w).toContain("Plan 2 : ce que le spectateur découvre n'est pas dit.");
  });

  it("stays quiet on older, unstaged storyboards", () => {
    const sb = storyboardSchema.parse({ scenes: [{ type: "hook", seconds: 3, text: "Même texte ici", keyword: "" }, { type: "statement", seconds: 3, text: "Même texte ici", keyword: "" }, { type: "cta", seconds: 3, text: "Go", button: "Go", url: "x.test" }] });
    expect(stagingWarnings(sb)).toEqual([]);
  });
});

describe("the draft scene", () => {
  it("keeps one readable reply and its state, and lands the badge after the typing", () => {
    const sb = normalizeStoryboard([raw({ type: "draft", seconds: 4, title: "Réponse préparée", text: "Bonjour, pourriez-vous nous envoyer la pièce jointe ?", label: "À valider" }), raw({ type: "hook", text: "x" }), raw({ type: "cta", text: "Go", button: "Go" })], "x.test")!;
    expect(sb.scenes[0]).toMatchObject({ type: "draft", text: "Bonjour, pourriez-vous nous envoyer la pièce jointe ?", label: "À valider" });
    const t = draftTiming(53, 4);
    expect(t.typeTo).toBeGreaterThan(t.typeFrom);
    expect(t.badgeAt).toBeGreaterThan(t.typeTo);
    expect(t.badgeAt).toBeLessThanOrEqual(4 - 0.9);
    expect(sfxCues({ ...sb, sfx: true }).some((c) => c.kind === "pop" && Math.abs(c.at - t.badgeAt) < 1e-9)).toBe(true);
  });
});

describe("the model's treatments", () => {
  const scene = (over: Partial<RawScene> & { action?: string; reveal?: string; cut?: string; voice?: string; silence?: boolean; transition?: string; shot?: string }) => ({ ...raw({}), shot: "", action: "", reveal: "", cut: "", voice: "", silence: false, transition: "", cells: [], trend: "up", answer: 0, ...over });

  it("keeps valid treatments, drops a filmed plan without its shot and the other programme's scenes", () => {
    const text = JSON.stringify({
      treatments: [
        {
          title: "Le trombone absent",
          treatment: "Un silence sur l'absence, puis l'outil.",
          tone: "drole",
          music: "dynamique",
          scenes: [
            scene({ type: "shot", seconds: 2, caption: "Tout est joint.", shot: "[Static shot] A man reads", cut: "reaction", silence: true }),
            scene({ type: "shot", seconds: 2, caption: "Sans plan", shot: "" }),
            scene({ type: "riskmatrix", title: "Hors sujet" }),
            scene({ type: "inbox", seconds: 4, title: "Demandes", items: ["A", "B", "C"], caption: "Repéré.", voice: "Repéré.", cut: "match" }),
            scene({ type: "cta", text: "Faites le diagnostic", button: "Je commence" }),
          ],
        },
        { title: "Vide", treatment: "", tone: "sobre", music: "none", scenes: [] },
      ],
    });
    const out = parseTreatments(text, { kind: "ia", destination: { forModel: "le diagnostic", url: "batisseur-ia.com/diagnostic" } });
    expect(out).toHaveLength(1);
    expect(out[0]!.storyboard.scenes.map((s) => s.type)).toEqual(["shot", "inbox", "cta"]);
    expect(out[0]!.storyboard.concept).toEqual({ treatment: "Un silence sur l'absence, puis l'outil.", tone: "drole" });
    expect(out[0]!.storyboard.music).toBe("dynamique");
    expect(out[0]!.storyboard.scenes[2]).toMatchObject({ type: "cta", url: "batisseur-ia.com/diagnostic" });
  });
});

describe("the three test drafts (tests/fixtures/mise-en-scene-brouillons.json)", () => {
  const drafts = parseTreatments(readFileSync("tests/fixtures/mise-en-scene-brouillons.json", "utf8"), { kind: "ia", destination: { forModel: "le diagnostic", url: "batisseur-ia.com/diagnostic" } });

  it("end on a question written for each video, never on a description of the form", () => {
    const endings = drafts.map((d) => (d.storyboard.scenes.at(-1) as { text: string }).text);
    expect(new Set(endings).size).toBe(3);
    for (const e of endings) {
      expect(e.endsWith("?")).toBe(true);
      expect(e).not.toMatch(/minutes?|questions|découvrez|repérez/i);
    }
  });

  it("show each piece of information once (no staging warning), unlike their first version", () => {
    for (const d of drafts) expect(stagingWarnings(d.storyboard)).toEqual([]);
    // The prepared reply is shown as one readable draft, with its state apart.
    expect(drafts.every((d) => d.storyboard.scenes.some((s) => s.type === "draft" && s.label.length > 0))).toBe(true);
    // The choice is between two credible options.
    expect(drafts[2]!.storyboard.scenes.find((s) => s.type === "list")).toMatchObject({ items: ["Rédiger la relance", "Relire un brouillon prêt"] });
  });

  it("are three valid staged storyboards with the same destination", () => {
    expect(drafts.map((d) => d.title)).toEqual(["Le trombone absent", "Le résultat d'abord", "À vous de choisir"]);
    for (const d of drafts) {
      expect(storyboardSchema.safeParse(d.storyboard).success).toBe(true);
      expect(d.storyboard.scenes.at(-1)).toMatchObject({ type: "cta", button: "Faire le diagnostic", url: "batisseur-ia.com/diagnostic" });
      expect(d.storyboard.scenes.filter((s) => s.type === "shot").length).toBeLessThanOrEqual(3);
    }
  });

  it("differ in construction: opening, tone and where the person appears", () => {
    // A silent filmed situation, the result in big letters, a filmed hesitation with a voice.
    expect(drafts.map((d) => [d.storyboard.scenes[0]!.type, Boolean(d.storyboard.scenes[0]!.audio?.silence)])).toEqual([["shot", true], ["hook", false], ["shot", false]]);
    expect(new Set(drafts.map((d) => d.storyboard.concept!.tone)).size).toBe(3);
    expect(drafts.map((d) => d.storyboard.scenes.findIndex((s) => s.type === "shot"))).toEqual([0, 3, 0]);
    expect(drafts.map((d) => d.storyboard.scenes.map((s) => s.type).join(">"))).toEqual([...new Set(drafts.map((d) => d.storyboard.scenes.map((s) => s.type).join(">")))]);
  });
});
