import { beforeEach, describe, expect, it, vi } from "vitest";

const claude = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock("@anthropic-ai/sdk", () => ({ default: class { messages = { create: claude.create }; } }));
vi.mock("@/lib/ai-usage-server", () => ({ aiBudgetGate: vi.fn(async () => ({ ok: true })), recordAiUsage: vi.fn(async () => undefined) }));
vi.mock("@/lib/integration-alerts-server", () => ({ reportIntegrationError: vi.fn(async () => undefined) }));
vi.mock("@/lib/ai/writer", () => ({ writeText: vi.fn() }));
const db = vi.hoisted(() => ({
  actionLog: { create: vi.fn(async (a: unknown) => a) },
  marketingAnimation: { findMany: vi.fn<(args: unknown) => Promise<Array<{ storyboard: string }>>>(async () => []) },
}));
vi.mock("@/lib/db", () => ({ prisma: db }));
process.env.ANTHROPIC_API_KEY = "test";

import { writeStoryboard } from "@/lib/marketing/motion/ai";
import { FIGURE_FIX_SYSTEM, FRESH_EYE_SYSTEM, filmFromRaw, filmRules, viewerScript } from "@/lib/marketing/motion/film";
import { improveFilm, writeFilmProposals } from "@/lib/marketing/motion/film-server";
import { OPENING_KEYS, type OpeningKey, freshOpenings, openingRules, sharedOpenings } from "@/lib/marketing/motion/openings";

import { CLEAR_EYE, askedOf, claudeFilm, isStory, story } from "./helpers/claude-film";

/**
 * Several ways to open a video instead of one recipe (Ben, 26/12): written
 * with the story, chosen by the fresh eye, different from the brand's latest
 * videos, and without one more paid call.
 */
const way = (technique: string, line: string, screen = line) => ({ technique, line, screen, keyword: "", draw: "Une porte s'ouvre.", shot: "" });
const openings = [way("suspense", "Il reste une réponse à donner."), way("mistake", "Il vient de cliquer."), way("dilemma", "Payer, ou attendre ?")];
const input = { kind: "cert" as const, facts: "Aucune offre.", article: { title: "Le CISSP en 2027", matter: "Trois assistants ont répondu à 150 questions." }, destination: { forModel: "l'article", url: "cisspbootcamp.online/blog/x" } };
const asked = (system: string) => claude.create.mock.calls.filter((c) => askedOf(c).system === system);
const offered = (call: unknown[]) => (call[0] as { output_config: { format: { schema: { properties: { openings: { items: { properties: { technique: { enum: OpeningKey[] } } } } } } } } }).output_config.format.schema.properties.openings.items.properties.technique.enum;
const told = (technique?: OpeningKey) => ({ storyboard: JSON.stringify({ scenes: [{ type: "free", full: true, seconds: 3, text: "x" }, { type: "cta" }], ...(technique ? { opening: { technique } } : {}) }) });

beforeEach(() => {
  vi.clearAllMocks();
  db.marketingAnimation.findMany.mockResolvedValue([]);
});

describe("the techniques", () => {
  it("are all but the ones of the brand's three latest videos, the one of a story taken again excepted", () => {
    const open = freshOpenings(["suspense", "situation", "figure", "action"]);
    expect(open).not.toContain("suspense");
    expect(open).not.toContain("situation");
    expect(open).toContain("action");
    expect(freshOpenings(["suspense", "suspense", "suspense"], "suspense")).toContain("suspense");
  });

  it("are shared out between proposals, none given twice", () => {
    const shared = sharedOpenings(freshOpenings(["suspense", "situation", "figure"]), 3);
    expect(shared.flat().sort()).toEqual(freshOpenings(["suspense", "situation", "figure"]).sort());
    for (const s of shared) expect(s.length).toBeGreaterThanOrEqual(2);
  });

  it("are told to the writer with what stays honest, and no longer one recipe", () => {
    const rules = filmRules({ format: "vertical", seconds: 30, footage: false, silent: false, language: "français", openings: ["suspense", "result"] });
    expect(rules).toContain("2 ouvertures différentes");
    expect(rules).toContain("aucune fausse alerte");
    expect(rules).not.toContain("Pars d'une situation concrète que tout le monde connaît");
    expect(rules).not.toContain("dilemma");
    expect(openingRules(OPENING_KEYS, true)).toContain("les premiers mots à l'écran");
  });
});

describe("a story's openings", () => {
  const made = (over = {}) => {
    const r = filmFromRaw({ ...story({ openings }), ...over }, { url: "x.test", seconds: 40, footage: false });
    if (!r.ok) throw new Error(r.error);
    return r;
  };
  it("make the first plan, the others are kept beside it", () => {
    const { storyboard } = made();
    expect(storyboard.scenes.map((s) => s.audio?.line).slice(0, 2)).toEqual(["Il reste une réponse à donner.", "Le comité écoute les mesures."]);
    expect(storyboard.opening).toMatchObject({ technique: "suspense", others: [{ technique: "mistake" }, { technique: "dilemma" }] });
  });

  it("are shown to the fresh eye as versions of the plan he judges", () => {
    const r = made();
    const script = viewerScript(r.storyboard, r.openings);
    expect(script).toContain("Plan 1, version 3\nOn entend : « Payer, ou attendre ? »");
    expect(script.match(/^Plan 2$/gm)).toHaveLength(1);
  });

  it("told again as the next plan are told once, and a story without them still holds", () => {
    const plans = story().plans!;
    expect(made({ plans: [openings[0]!, ...plans] }).storyboard.scenes).toHaveLength(5);
    expect(made({ openings: undefined }).storyboard.opening).toBeUndefined();
  });

  it("stay alone when a story has too many plans", () => {
    const plans = Array.from({ length: 22 }, (_, i) => ({ line: `Phrase ${i}.`, screen: "", keyword: "", draw: "d", shot: "" }));
    expect(made({ plans }).storyboard.scenes[0]!.audio!.line).toBe("Il reste une réponse à donner.");
  });
});

describe("writing a video", () => {
  it("opens with the version that holds the fresh eye, in the calls already made", async () => {
    claude.create.mockImplementation(claudeFilm({ story: story({ openings }), eye: { ...CLEAR_EYE, opening: 2, stays: true, opening_why: "On veut savoir ce qu'il a déclenché." } }));
    const r = await writeStoryboard(input);
    if (!r.ok) throw new Error(r.error);
    expect(r.storyboard.scenes[0]!.audio!.line).toBe("Il vient de cliquer.");
    expect(r.storyboard.opening).toMatchObject({ technique: "mistake", stays: true, others: [{ technique: "suspense" }, { technique: "dilemma" }] });
    // The story, its reading, and the comparison of what was understood: as before.
    expect(claude.create).toHaveBeenCalledTimes(3);
  });

  it("says when no opening holds, without paying for another writing", async () => {
    claude.create.mockImplementation(claudeFilm({ story: story({ openings }), eye: { ...CLEAR_EYE, opening: 1, stays: false, opening_why: "Rien ne se joue." } }));
    const r = await writeStoryboard(input);
    if (!r.ok) throw new Error(r.error);
    expect(r.storyboard.opening).toMatchObject({ stays: false, why: "Rien ne se joue." });
    expect(claude.create.mock.calls.filter(isStory)).toHaveLength(1);
  });

  it("leaves aside an opening whose figure no source holds: nothing is paid to rewrite it", async () => {
    claude.create.mockImplementation(claudeFilm({ story: story({ openings: [way("figure", "87 % échouent."), ...openings] }), eye: { ...CLEAR_EYE, opening: 1, stays: true, opening_why: "Bien." } }));
    const r = await writeStoryboard(input);
    if (!r.ok) throw new Error(r.error);
    expect(r.storyboard.scenes[0]!.audio!.line).toBe("Il reste une réponse à donner.");
    expect(JSON.stringify(r.storyboard)).not.toContain("87");
    expect(asked(FIGURE_FIX_SYSTEM)).toHaveLength(0);
    expect(askedOf(asked(FRESH_EYE_SYSTEM)[0]!).prompt).not.toContain("87");
  });

  it("does not offer the techniques of the brand's latest videos, an older story counting as a familiar situation", async () => {
    db.marketingAnimation.findMany.mockResolvedValue([told("suspense"), told(), told("question"), told("action")]);
    claude.create.mockImplementation(claudeFilm({ story: story({ openings }) }));
    await writeStoryboard(input);
    const open = offered(claude.create.mock.calls.find(isStory)!);
    for (const k of ["suspense", "situation", "question"] as const) expect(open).not.toContain(k);
    expect(open).toContain("action");
    expect(JSON.stringify(db.marketingAnimation.findMany.mock.calls[0]![0])).toContain('"kind":"cert"');
  });

  it("looks at the videos of the brand it writes for, mission or not", async () => {
    claude.create.mockImplementation(claudeFilm({ story: story({ openings }) }));
    const c = { format: "vertical" as const, seconds: 30, footage: false, silent: true, url: "x", kind: "cert" as const, brand: { kit: { brand_id: "examboot", signature: "ExamBoot", voice: { languages: ["fr"], tone: [] }, forbidden: { words: [], representations: [], claims: [] } }, missionId: "m1" } as never };
    const board = filmFromRaw(story({ openings }), { url: "x.test", seconds: 30, footage: false });
    if (!board.ok) throw new Error(board.error);
    await improveFilm(board.storyboard, c, "Plus court").catch(() => null);
    const where = JSON.stringify(db.marketingAnimation.findMany.mock.calls[0]![0]);
    expect(where).toContain('"targetBrand":"examboot"');
    expect(where).toContain('"brandId":"examboot"');
  });
});

describe("the Studio's proposals", () => {
  it("each open in their own ways", async () => {
    claude.create.mockImplementation(claudeFilm({ story: story({ openings }) }));
    await writeFilmProposals({ ...input, count: 3 });
    const sets = claude.create.mock.calls.filter(isStory).map(offered);
    expect(sets).toHaveLength(3);
    expect(new Set(sets.flat()).size).toBe(sets.flat().length);
  });
});
