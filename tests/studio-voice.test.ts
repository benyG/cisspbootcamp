import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  marketingAnimation: { findUnique: vi.fn(async () => null as unknown), update: vi.fn(async () => ({})) },
  marketingVideo: { findMany: vi.fn(async () => [] as unknown[]) },
}));
vi.mock("@/lib/db", () => ({ prisma: db }));
const blob = vi.hoisted(() => ({ put: vi.fn(async (path: string) => ({ pathname: `${path}-x` })) }));
vi.mock("@vercel/blob", () => blob);
const minimax = vi.hoisted(() => ({ minimaxEnabled: () => true, startVideo: vi.fn(), syncVideo: vi.fn(), generateSpeech: vi.fn() }));
vi.mock("@/lib/minimax", () => minimax);

import { addVoiceover } from "@/lib/marketing/motion/server";
import { MUSIC_IN_SILENCE, MUSIC_UNDER_VOICE, musicEnvelope } from "@/lib/marketing/motion/soundtrack";
import { type Storyboard, storyboardSchema } from "@/lib/marketing/motion/storyboard";
import { fitPlansToLines, lineStarts, planLines, planVoiceUrl, voiceDue, voiceEnd, voiceKey } from "@/lib/marketing/motion/voice";

/**
 * Rapport studio vidéo, piste 2 : the voice is the thread. Each plan's line
 * is read on its own, its real length fits its plan, and each line starts
 * with its plan.
 */
const STAGED: Storyboard = storyboardSchema.parse({
  seed: 3,
  scenes: [
    { type: "hook", seconds: 2, text: "Tout est joint ?", keyword: "joint", audio: { line: "Elle croit avoir tout envoyé, comme chaque vendredi soir.", silence: false } },
    { type: "statement", seconds: 2, text: "Rien n'est parti.", keyword: "", audio: { line: "", silence: true } },
    { type: "cta", seconds: 3, text: "Et chez vous ?", button: "Je teste", url: "x.test", audio: { line: "Faites le test.", silence: false } },
  ],
});

beforeEach(() => vi.clearAllMocks());

describe("the plans follow their lines", () => {
  it("lists each plan's line, empty for a silent plan", () => {
    expect(planLines(STAGED)).toEqual(["Elle croit avoir tout envoyé, comme chaque vendredi soir.", "", "Faites le test."]);
  });

  it("lengthens a plan to its line's real length, never shortens one", () => {
    const fitted = fitPlansToLines(STAGED, [4.2, 0, 1]);
    expect(fitted.scenes.map((s) => s.seconds)).toEqual([5, 2, 3]);
  });

  it("keeps the whole within 40 s, sharing the extra out", () => {
    const long = { ...STAGED, scenes: STAGED.scenes.map((s) => ({ ...s, seconds: 9 })) };
    const fitted = fitPlansToLines(long, [12, 0, 12]);
    expect(fitted.scenes.reduce((n, s) => n + s.seconds, 0)).toBeLessThanOrEqual(40);
    expect(fitted.scenes[0]!.seconds).toBe(10);
  });

  it("starts each line with its plan, after the line before when that one runs over", () => {
    expect(lineStarts(STAGED, [1.5, null, 1])).toEqual([0.3, null, 4.3]);
    // A first line of 5 s runs past its 2 s plan and the silent one: the last line waits for it.
    const starts = lineStarts(STAGED, [5, null, 1]);
    expect(starts[2]).toBeCloseTo(5.45);
    expect(voiceEnd(STAGED, [5, null, 1])).toBeCloseTo(6.45);
  });

  it("is due again only when a line changes, not when the plans' lengths do", () => {
    const voiced = { ...STAGED, voice: { pathname: "", seconds: 6, text: voiceKey(STAGED), lines: [{ pathname: "a", seconds: 4 }, null, { pathname: "c", seconds: 1 }] } };
    expect(voiceDue(voiced)).toBe(false);
    expect(voiceDue({ ...voiced, scenes: voiced.scenes.map((s) => ({ ...s, seconds: s.seconds + 1 })) })).toBe(false);
    expect(voiceDue({ ...voiced, scenes: voiced.scenes.map((s, i) => (i === 2 ? { ...s, audio: { line: "Testez.", silence: false } } : s)) })).toBe(true);
    expect(voiceDue({ ...voiced, noVoice: true })).toBe(false);
  });

  it("serves one plan's line by its own versioned address", () => {
    expect(planVoiceUrl("/api/marketing/animations/4/voix", 2, "marketing/voices/animation-4-plan-3.mp3-abcdef")).toBe("/api/marketing/animations/4/voix?plan=2&v=lan-3.mp3-abcdef");
    expect(planVoiceUrl("/api/marketing/animations/4/voix?t=tok", 0, "p")).toBe("/api/marketing/animations/4/voix?t=tok&plan=0&v=p");
  });
});

describe("the music breathes around the voice", () => {
  it("lowers under each line, lower still over a silent plan, full between", () => {
    const points = musicEnvelope([{ from: 0.3, to: 2 }, { from: 6, to: 7 }], [{ from: 3, to: 5 }]);
    expect(points[0]).toEqual({ at: 0, level: 1 });
    const at = (t: number) => {
      let level = points[0]!.level;
      for (const p of points) if (p.at <= t) level = p.level;
      return level;
    };
    expect(at(1)).toBe(MUSIC_UNDER_VOICE);
    expect(at(2.5)).toBe(1);
    expect(at(4)).toBe(MUSIC_IN_SILENCE);
    expect(at(5.5)).toBe(1);
    expect(at(6.5)).toBe(MUSIC_UNDER_VOICE);
    expect(points.every((p, i) => i === 0 || p.at >= points[i - 1]!.at)).toBe(true);
  });
});

describe("addVoiceover reads plan by plan", () => {
  it("reads each speaking plan once, fits the plans to the real lengths and keys the voice on the lines", async () => {
    db.marketingAnimation.findUnique.mockResolvedValueOnce({ storyboard: JSON.stringify(STAGED) });
    minimax.generateSpeech.mockResolvedValueOnce({ ok: true, bytes: new Uint8Array([1]), seconds: 4.2 }).mockResolvedValueOnce({ ok: true, bytes: new Uint8Array([2]), seconds: 1 });
    const r = await addVoiceover(5);
    expect(r).toEqual({ ok: true, seconds: expect.any(Number) });
    expect(minimax.generateSpeech).toHaveBeenCalledTimes(2);
    expect(minimax.generateSpeech.mock.calls.map((c) => c[0])).toEqual(["Elle croit avoir tout envoyé, comme chaque vendredi soir.", "Faites le test."]);
    const saved = JSON.parse((db.marketingAnimation.update.mock.calls[0] as unknown as [{ data: { storyboard: string } }])[0].data.storyboard) as Storyboard;
    expect(saved.scenes[0]!.seconds).toBe(5);
    expect(saved.voice?.lines).toEqual([{ pathname: "marketing/voices/animation-5-plan-1.mp3-x", seconds: 4.2 }, null, { pathname: "marketing/voices/animation-5-plan-3.mp3-x", seconds: 1 }]);
    expect(saved.voice?.text).toBe(voiceKey(saved));
    expect(saved.voice!.seconds).toBeGreaterThan(5);
    expect(storyboardSchema.safeParse(saved).success).toBe(true);
  });

  it("stops at the first plan MiniMax cannot read, saving nothing", async () => {
    db.marketingAnimation.findUnique.mockResolvedValueOnce({ storyboard: JSON.stringify(STAGED) });
    minimax.generateSpeech.mockResolvedValueOnce({ ok: false, error: "Solde épuisé." });
    expect(await addVoiceover(5)).toEqual({ ok: false, error: "Voix off du plan 1 : Solde épuisé." });
    expect(db.marketingAnimation.update).not.toHaveBeenCalled();
  });
});
