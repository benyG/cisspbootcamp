import { beforeEach, describe, expect, it, vi } from "vitest";

const claude = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock("@anthropic-ai/sdk", () => ({ default: class { messages = { create: claude.create }; } }));
vi.mock("@/lib/ai-usage-server", () => ({ aiBudgetGate: vi.fn(async () => ({ ok: true })), recordAiUsage: vi.fn(async () => undefined) }));
vi.mock("@/lib/integration-alerts-server", () => ({ reportIntegrationError: vi.fn(async () => undefined) }));
vi.mock("@/lib/ai/writer", () => ({ writeText: vi.fn() }));
const db = vi.hoisted(() => ({ actionLog: { create: vi.fn(async (a: { data: { type: string; payload: Record<string, unknown> } }) => a) } }));
vi.mock("@/lib/db", () => ({ prisma: db }));
process.env.ANTHROPIC_API_KEY = "test";

import { writeText } from "@/lib/ai/writer";
import { writeStoryboard } from "@/lib/marketing/motion/ai";
import { FIGURE_FIX_SYSTEM } from "@/lib/marketing/motion/film";
import { improveFilm, writeFilmProposals } from "@/lib/marketing/motion/film-server";

import { askedOf, claudeFilm, isStory, reply, story } from "./helpers/claude-film";

/**
 * What Claude writes is paid once and always kept (Ben, 26/12): a story a
 * little over is accepted as it is, only the sentence that gives a figure
 * its sources do not hold is written again, and the former model is never
 * the way out.
 */
const input = { kind: "cert" as const, facts: "Aucune offre.", article: { title: "Le CISSP en 2027", matter: "Trois assistants ont répondu à 150 questions." }, destination: { forModel: "l'article", url: "cisspbootcamp.online/blog/x" } };
const long = "Une phrase nettement plus longue que ce qui était demandé au départ, mais que l'écran peut montrer en entier sans la couper au milieu.";
const fixes = () => claude.create.mock.calls.filter((c) => askedOf(c).system === FIGURE_FIX_SYSTEM);

beforeEach(() => vi.clearAllMocks());

describe("writing a short", () => {
  it("keeps a story over the asked lengths: one writing paid, nothing asked again, the former model never called", async () => {
    claude.create.mockImplementation(claudeFilm({ story: story({ screens: [long, "150 questions", "La décision"], lines: [`${long} ${long}`, `${long} ${long}`, `${long} ${long}`] }) }));
    const r = await writeStoryboard(input);
    if (!r.ok) throw new Error(r.error);
    expect(r.storyboard.scenes[0]).toMatchObject({ type: "free", text: long });
    expect(r.storyboard.notes!.length).toBeGreaterThan(2);
    expect(claude.create.mock.calls.filter(isStory)).toHaveLength(1);
    expect(fixes()).toHaveLength(0);
    expect(writeText).not.toHaveBeenCalled();
  });

  it("has only the sentence with an unsourced figure written again, then goes on", async () => {
    claude.create.mockImplementation(claudeFilm({ story: story({ screens: ["3 assistants", "87 % ont réussi", "La décision"] }), fix: { plans: [{ plan: 2, line: "", screen: "Beaucoup ont réussi", button: "", draw: "" }] } }));
    const r = await writeStoryboard(input);
    if (!r.ok) throw new Error(r.error);
    expect(r.storyboard.scenes.map((s) => ("text" in s ? s.text : ""))).toEqual(["3 assistants", "Beaucoup ont réussi", "La décision", "Et votre comité, que décide-t-il ?"]);
    expect(r.storyboard.figures).toBeUndefined();
    expect(fixes()).toHaveLength(1);
    expect(claude.create.mock.calls.filter(isStory)).toHaveLength(1);
  });

  it("keeps every writing as Claude gave it, even one that was cut before its end", async () => {
    claude.create.mockImplementation(claudeFilm({ story: story() }));
    await writeStoryboard(input);
    expect(db.actionLog.create.mock.calls[0]![0].data).toMatchObject({ type: "film_writing", payload: { brand: "cert", film: { title: "La question du comité" } } });
    db.actionLog.create.mockClear();
    claude.create.mockImplementation(async () => reply("{\"title\":\"Le début", "max_tokens"));
    expect(await writeStoryboard(input)).toMatchObject({ ok: false, error: expect.stringContaining("arrêtée avant la fin") });
    expect(db.actionLog.create.mock.calls[0]![0].data.payload).toMatchObject({ unread: "{\"title\":\"Le début" });
    expect(writeText).not.toHaveBeenCalled();
  });

  it("says why when Claude does not answer, and writes nothing with the former model", async () => {
    claude.create.mockRejectedValue(new Error("panne"));
    expect(await writeStoryboard(input)).toMatchObject({ ok: false, error: expect.stringContaining("Rien n'est créé") });
    expect(writeText).not.toHaveBeenCalled();
  });
});

describe("taking a story again", () => {
  it("removes a figure that resisted without touching the rest, and never takes it for a known one", async () => {
    claude.create.mockImplementation(claudeFilm({ story: story({ screens: ["87 % ont réussi", "b", "c"] }) }));
    const r = await writeStoryboard(input);
    if (!r.ok) throw new Error(r.error);
    expect(r.storyboard.figures).toEqual(["87"]);
    claude.create.mockClear();
    claude.create.mockImplementation(claudeFilm({ story: story(), fix: { plans: [{ plan: 1, screen: "Beaucoup ont réussi" }] } }));
    const c = { format: "vertical" as const, seconds: 30, footage: false, silent: false, url: "x", kind: "cert" as const };
    const again = await improveFilm(r.storyboard, c);
    expect(again).toMatchObject({ ok: true, storyboard: { scenes: [{ text: "Beaucoup ont réussi" }, { text: "b" }, { text: "c" }, {}] } });
    expect(claude.create).toHaveBeenCalledTimes(1);
    // Asked to change something else: the figure is still not one its sources hold.
    claude.create.mockImplementation(claudeFilm({ story: story({ screens: ["87 % ont réussi", "b", "c"] }) }));
    expect(await improveFilm(r.storyboard, c, "Plus court")).toMatchObject({ ok: true, storyboard: { figures: ["87"] } });
  });
});

describe("the Studio's proposals", () => {
  it("are written by Claude, one that fails does not lose the others", async () => {
    let n = 0;
    const ok = claudeFilm({ story: story() });
    claude.create.mockImplementation(async (p: unknown) => {
      if (isStory([p]) && ++n === 2) throw new Error("panne");
      return ok(p);
    });
    const r = await writeFilmProposals({ ...input, count: 3 });
    expect(r.ok && r.treatments).toHaveLength(2);
    const approaches = claude.create.mock.calls.filter(isStory).map((c) => askedOf(c).prompt.split("\n").at(-1));
    expect(new Set(approaches).size).toBe(3);
  });
});
