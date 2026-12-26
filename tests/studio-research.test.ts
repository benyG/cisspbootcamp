import { beforeEach, describe, expect, it, vi } from "vitest";

import { NOTES_MAX, type ResearchNote, checkNotes, noteLines, notesAsFacts, notesForWriter, numberTokens, orientationRule, pageText, parseNoteLines } from "@/lib/research/research";

/**
 * From a simple request, with research (mission 2, piste 9): sourced notes
 * kept with the video and editable; the script states only what the notes
 * and the offer's facts say, with the product orientation asked.
 */
const read = new Set(["https://www.who.int/news/item/1", "https://example.test/page"]);
const note = (over: Record<string, unknown> = {}) => ({ kind: "figure", text: "En 2025, 72 % des PME ont subi un hameçonnage.", url: "https://www.who.int/news/item/1", title: "OMS", ...over });

describe("the notes", () => {
  it("are kept only on an address actually read, never twice, at most forty", () => {
    const notes = checkNotes({ notes: [note(), note(), note({ url: "https://invented.test/x" }), note({ text: "court" }), note({ kind: "quote", text: "« La sécurité est un processus », Bruce Schneier.", url: "https://example.test/page/" })] }, read);
    expect(notes).toEqual([
      { kind: "figure", text: "En 2025, 72 % des PME ont subi un hameçonnage.", source: { title: "OMS", url: "https://www.who.int/news/item/1" } },
      { kind: "quote", text: "« La sécurité est un processus », Bruce Schneier.", source: { title: "OMS", url: "https://example.test/page/" } },
    ]);
    expect(checkNotes({ notes: Array.from({ length: 60 }, (_, i) => note({ text: `Un fait vérifié numéro ${i}.` })) }, read)).toHaveLength(NOTES_MAX);
    expect(checkNotes("x", read)).toEqual([]);
  });

  it("are read by the writer with their source, and edited by Ben as lines, every one keeping an https address", () => {
    const notes = checkNotes({ notes: [note()] }, read);
    expect(notesForWriter(notes)).toBe("1. [Chiffre] En 2025, 72 % des PME ont subi un hameçonnage. (source : OMS, https://www.who.int/news/item/1)");
    const lines = noteLines(notes);
    expect(lines).toBe("Chiffre | En 2025, 72 % des PME ont subi un hameçonnage. | https://www.who.int/news/item/1 | OMS");
    expect(parseNoteLines(lines)).toEqual({ ok: true, notes });
    expect(parseNoteLines("Fait | Sans adresse du tout ici | pas-un-lien")).toMatchObject({ ok: false, problems: [expect.stringContaining("Ligne 1")] });
  });

  it("give their numbers one by one to the figure check", () => {
    expect(numberTokens("En 2025, 72 % des 1 200 PME, soit 3,5 fois plus")).toEqual(["2025", "72", "1 200", "3,5"]);
    expect(notesAsFacts(checkNotes({ notes: [note()] }, read))).toEqual([{ value: "2025" }, { value: "72" }]);
  });

  it("read a page's text without its scripts and markup", () => {
    expect(pageText("<html><script>x()</script><nav>menu</nav><p>Le <b>texte</b> &amp; plus</p></html>")).toBe("Le texte & plus");
  });

  it("tell the writer how much the product is pushed", () => {
    expect(orientationRule("none")).toContain("ne parle ni de l'offre ni du produit");
    expect(orientationRule("light")).toContain("une seule phrase-pont");
    expect(orientationRule("strong")).toContain("l'offre est au centre");
  });
});

/* The request, over mocked research, writer and database. */
const store = vi.hoisted(() => ({ rows: [] as Array<Record<string, unknown>> }));
const db = vi.hoisted(() => ({
  marketingAnimation: {
    create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => { const r = { id: 60 + store.rows.length, postId: null, blogPostId: null, brandVersionId: null, status: "draft", error: null, blobPathname: null, renderRequestedAt: null, renderedAt: null, autoRender: null, createdAt: new Date(), updatedAt: new Date(), ...data }; store.rows.push(r); return r; }),
    findUnique: vi.fn(async ({ where }: { where: { id: number } }) => store.rows.find((r) => r.id === where.id) ?? null),
    update: vi.fn(async ({ where, data }: { where: { id: number }; data: Record<string, unknown> }) => Object.assign(store.rows.find((r) => r.id === where.id)!, data)),
  },
  actionLog: { create: vi.fn(async () => ({ id: 1 })) },
  marketingVideo: { findMany: vi.fn(async () => []) },
  productionMission: { findUnique: vi.fn(async () => null) },
}));
vi.mock("@/lib/db", () => ({ prisma: db }));
vi.mock("@vercel/blob", () => ({ put: vi.fn() }));
vi.mock("@/lib/minimax", () => ({ minimaxEnabled: () => false, startVideo: vi.fn(), syncVideo: vi.fn(), generateSpeech: vi.fn(), generatePhoto: vi.fn(), readBytes: vi.fn() }));
vi.mock("@/lib/marketing/editorial", () => ({ loadEditorial: vi.fn(async () => ({})), editorialForModel: () => "LIGNE" }));
vi.mock("@/lib/marketing/data", () => ({ cohortFacts: vi.fn(async () => null), factsForModel: () => "" }));
const claude = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock("@anthropic-ai/sdk", () => ({ default: class { messages = { create: claude.create }; } }));
vi.mock("@/lib/ai-usage-server", () => ({ aiBudgetGate: vi.fn(async () => ({ ok: true })), recordAiUsage: vi.fn(async () => undefined) }));
process.env.ANTHROPIC_API_KEY = "test";
const research = vi.hoisted(() => ({ runResearch: vi.fn() }));
vi.mock("@/lib/research/server", () => research);
const topics = vi.hoisted(() => ({ getTopic: vi.fn(async () => null as unknown), markTopicUsed: vi.fn(async () => ({ ok: true })) }));
vi.mock("@/lib/topics/server", () => topics);
const usage = vi.hoisted(() => ({ recordTopicUse: vi.fn(async () => undefined), topicBrandMismatch: vi.fn(async () => null as string | null), cohortCampaign: (id?: number | null) => (id ? `cohort:${id}` : "") }));
vi.mock("@/lib/veille/usage", () => usage);
vi.mock("@/lib/brands/server", () => ({ activeCharter: vi.fn(async () => null), charterByVersionId: vi.fn(async () => null), brandFacts: vi.fn(async () => []) }));

import { createFromRequest, updateResearch } from "@/lib/marketing/motion/server";

import { askedOf, claudeFilm, isStory, story } from "./helpers/claude-film";

const told = (figure: string) => story({ screens: ["Un clic suffit", `${figure} des PME touchées`, "Le réflexe"] });
const notes: ResearchNote[] = [{ kind: "figure", text: "En 2025, 72 % des PME ont subi un hameçonnage.", source: { title: "OMS", url: "https://www.who.int/news/item/1" } }];

beforeEach(() => {
  vi.clearAllMocks();
  store.rows = [];
  research.runResearch.mockResolvedValue({ ok: true, research: { request: "Le hameçonnage des PME", link: null, notes, at: "2026-12-16T10:00:00.000Z" } });
});

describe("a video from a request", () => {
  it("researches, then writes from the notes only, with the orientation asked, and keeps the notes with the video", async () => {
    claude.create.mockImplementation(claudeFilm({ story: told("72 %") }));
    const r = await createFromRequest({ request: "Le hameçonnage des PME", orientation: "none", seconds: 20, createdBy: "admin" });
    expect(r.ok ? "" : r.error).toBe("");
    const { prompt } = askedOf(claude.create.mock.calls[0]!);
    expect(prompt).toContain("LA DEMANDE : Le hameçonnage des PME");
    expect(prompt).toContain("Durée visée : 20 secondes.");
    expect(prompt).toContain("ne parle ni de l'offre ni du produit");
    expect(prompt).toContain("1. [Chiffre] En 2025, 72 % des PME");
    expect(store.rows[0]).toMatchObject({ kind: "cert", research: { request: "Le hameçonnage des PME", orientation: "none", seconds: 20, notes } });
  });

  it("keeps the script and has only the sentence rewritten when it gives a figure the notes do not hold", async () => {
    claude.create.mockImplementation(claudeFilm({ story: told("85 %"), fix: { plans: [{ plan: 2, line: "", screen: "Beaucoup de PME touchées", button: "", draw: "" }] } }));
    const r = await createFromRequest({ request: "Le hameçonnage des PME", createdBy: "admin" });
    expect(r).toMatchObject({ ok: true, warning: expect.stringContaining("1 écart") });
    const board = JSON.parse(String(store.rows[0]!.storyboard));
    expect(board.scenes[0].text).toBe("Un clic suffit");
    expect(board.scenes[1].text).toBe("Beaucoup de PME touchées");
    expect(board.figures).toBeUndefined();
    expect(board.notes.join(" ")).toContain("85 %");
    expect(claude.create.mock.calls.filter(isStory)).toHaveLength(1);
  });

  it("takes a topic of the bank as the request, its orientation by default, and records the video on it", async () => {
    topics.getTopic.mockResolvedValue({ id: 4, brandId: "ia", title: "Les agents IA en PME", angle: "Ce qu'ils changent au quotidien.", orientation: "strong" });
    claude.create.mockImplementation(claudeFilm({ story: told("72 %") }));
    const r = await createFromRequest({ topicId: 4, createdBy: "admin" });
    expect(r.ok).toBe(true);
    expect(research.runResearch).toHaveBeenCalledWith(expect.objectContaining({ request: "Les agents IA en PME. Ce qu'ils changent au quotidien.", brand: "Bâtisseur IA" }), expect.any(Date));
    expect(store.rows[0]).toMatchObject({ kind: "ia", research: { orientation: "strong" } });
    expect(usage.recordTopicUse).toHaveBeenCalledWith({ topicId: 4, brandId: "ia", format: "video", campaign: "", kind: "video", refId: 60 }, expect.any(Date));
  });

  it("refuses a topic of another brand, before any research", async () => {
    topics.getTopic.mockResolvedValue({ id: 4, brandId: "ia", title: "Les agents IA en PME", angle: "", orientation: "light" });
    usage.topicBrandMismatch.mockResolvedValueOnce("Ce sujet appartient à la marque ia, pas à cissp.");
    expect(await createFromRequest({ topicId: 4, brand: "cissp", createdBy: "admin" })).toEqual({ ok: false, error: "Ce sujet appartient à la marque ia, pas à cissp." });
    expect(research.runResearch).not.toHaveBeenCalled();
  });

  it("asks for something to start from; a failed research stops everything", async () => {
    expect(await createFromRequest({ createdBy: "admin" })).toMatchObject({ ok: false });
    research.runResearch.mockResolvedValue({ ok: false, error: "Aucune note sourcée" });
    expect(await createFromRequest({ request: "Un sujet assez long", createdBy: "admin" })).toMatchObject({ ok: false, error: "Aucune note sourcée" });
    expect(claude.create).not.toHaveBeenCalled();
  });

  it("keeps Ben's corrected notes, and writes the script again from them when asked", async () => {
    claude.create.mockImplementation(claudeFilm({ story: told("72 %") }));
    await createFromRequest({ request: "Le hameçonnage des PME", createdBy: "admin" });
    const edited = [{ ...notes[0]!, text: "En 2025, 64 % des PME ont subi un hameçonnage." }];
    expect(await updateResearch(60, edited)).toMatchObject({ ok: true, research: { notes: edited } });
    expect(claude.create.mock.calls.filter(isStory)).toHaveLength(1);
    claude.create.mockImplementation(claudeFilm({ story: told("64 %") }));
    const r = await updateResearch(60, edited, { rewrite: true });
    expect(r).toMatchObject({ ok: true, animation: { id: 60 } });
    expect(String(store.rows[0]!.storyboard)).toContain("64 %");
  });
});
