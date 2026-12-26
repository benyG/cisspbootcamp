import { beforeEach, describe, expect, it, vi } from "vitest";

const ANIM = vi.hoisted(() => ({
  id: 4, postId: 9, blogPostId: null, kind: "cert", format: "vertical", title: "Test", status: "ready", error: null, blobPathname: "marketing/animations/4-1.mp4", renderRequestedAt: null, renderedAt: new Date(), autoRender: null, createdBy: "admin", createdAt: new Date(), updatedAt: new Date(),
  storyboard: JSON.stringify({ seed: 3, concept: { treatment: "Une idée.", tone: "sobre" }, scenes: [
    { type: "hook", seconds: 3, text: "Une accroche", keyword: "" },
    { type: "figure", seconds: 3, value: "8 domaines", label: "à relier" },
    { type: "cta", seconds: 3, text: "Faites l'analyse", button: "Je commence", url: "cisspbootcamp.online/scanner" },
  ] }),
}));
const db = vi.hoisted(() => ({
  actionLog: { create: vi.fn(async () => ({ id: 1 })) },
  marketingPost: { findUnique: vi.fn(async () => null as unknown), update: vi.fn(async () => ({})) },
  marketingVideo: { findMany: vi.fn(async () => [] as unknown[]) },
  marketingAnimation: {
    findUnique: vi.fn(async () => null as unknown),
    update: vi.fn(async (a: { data: object }) => ({ ...ANIM, ...a.data })),
    create: vi.fn(async (a: { data: object }) => ({ ...ANIM, id: 5, ...a.data })),
    findMany: vi.fn(async () => []),
    updateMany: vi.fn(async () => ({ count: 0 })),
  },
}));
vi.mock("@/lib/db", () => ({ prisma: db }));
const claude = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock("@anthropic-ai/sdk", () => ({ default: class { messages = { create: claude.create }; } }));
vi.mock("@/lib/ai-usage-server", () => ({ aiBudgetGate: vi.fn(async () => ({ ok: true })), recordAiUsage: vi.fn(async () => undefined) }));
process.env.ANTHROPIC_API_KEY = "test";
vi.mock("next/cache", () => ({ revalidateTag: vi.fn(), revalidatePath: vi.fn(), unstable_cache: (fn: unknown) => fn }));
vi.mock("@/lib/minimax", () => ({ minimaxEnabled: () => false, startVideo: vi.fn(), syncVideo: vi.fn(), generateSpeech: vi.fn() }));
vi.mock("@/lib/ai/writer", () => ({ writeText: vi.fn(), loadWriterSettings: vi.fn(), saveWriterSettings: vi.fn() }));
vi.mock("@/lib/marketing/data", () => ({ cohortFacts: vi.fn(async () => ({ program: "cissp" })), factsForModel: () => "Cohorte de janvier." }));
vi.mock("@/lib/marketing/editorial", () => ({ loadEditorial: vi.fn(async () => ({})), editorialForModel: () => "LIGNE" }));

import { writeText } from "@/lib/ai/writer";
import { handleMessage, toolListing } from "@/lib/mcp/protocol";
import { WRITE_TOOLS } from "@/lib/mcp/tools-write";

import { claudeFilm, story } from "./helpers/claude-film";

/** Rapport studio vidéo, piste 7 : the MCP does what the admin does. */
const ctx = { clientId: "mcp_x", clientName: "Claude", now: new Date("2026-12-15T10:00:00Z") };
const call = async (args: object) => {
  const res = await handleMessage({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "animations", arguments: args } }, ctx, WRITE_TOOLS);
  const r = res?.result as { content: Array<{ text: string }>; isError?: boolean };
  return { error: !!r.isError, text: r.content[0]!.text };
};
const saved = () => JSON.parse((db.marketingAnimation.update.mock.calls.at(-1) as unknown as [{ data: { storyboard: string } }])[0].data.storyboard);

beforeEach(() => vi.clearAllMocks());

describe("animations, as complete as the admin", () => {
  it("describes the staged studio, up to 10 scenes, without the old « no people »", () => {
    const tool = toolListing(WRITE_TOOLS).find((t) => t.name === "animations")!;
    expect(tool.description).not.toMatch(/sans personnes/);
    expect(tool.description).toContain("3 à 10");
    expect(tool.description).toContain("landscape");
    expect(JSON.stringify(tool.inputSchema)).toContain("treatments");
  });

  it("sets the concept, the captions and « sans voix off », keeping the scenes", async () => {
    db.marketingAnimation.findUnique.mockResolvedValue(ANIM);
    expect((await call({ action: "edit", id: 4, concept: { treatment: "Un silence, puis la réponse.", tone: "tendu" }, subtitles: true, noVoice: true })).error).toBe(false);
    const story = saved();
    expect(story.concept).toEqual({ treatment: "Un silence, puis la réponse.", tone: "tendu" });
    expect(story.subtitles).toBe(true);
    expect(story.noVoice).toBe(true);
    expect(story.scenes).toHaveLength(3);
    expect(story.seed).toBe(3);
  });

  it("audits the words, and saves the correction only when asked", async () => {
    db.marketingAnimation.findUnique.mockResolvedValue(ANIM);
    const answer = JSON.stringify({ before: 5, after: 8, verdict: "L'accroche est faible.", groups: [], scenes: [{ index: 0, why: "Plus concret.", type: "hook", text: "Un comité vous demande ce qui reste", keyword: "reste", value: "", label: "", title: "", items: [], caption: "", heading: "", rows: [], button: "", voice: "" }] });
    vi.mocked(writeText).mockResolvedValue({ ok: true, text: answer, provider: "openai", model: "t" });
    const look = await call({ action: "audit", id: 4 });
    expect(look.error).toBe(false);
    expect(JSON.parse(look.text)).toMatchObject({ enregistre: false, audit: { verdict: "L'accroche est faible." } });
    expect(db.marketingAnimation.update).not.toHaveBeenCalled();
    const apply = await call({ action: "audit", id: 4, apply: true });
    expect(JSON.parse(apply.text)).toMatchObject({ enregistre: true });
    expect(saved().scenes[0].text).toBe("Un comité vous demande ce qui reste");
  });

  it("proposes staged treatments of a post, then mounts the one chosen", async () => {
    const post = { id: 9, text: "Le risque résiduel", topic: null, destination: "scanner", channel: "tiktok", cohortId: 2, video: null };
    db.marketingPost.findUnique.mockResolvedValue(post);
    claude.create.mockImplementation(claudeFilm({ story: [story({ title: "Ce qui reste" }), story({ title: "Autre" })] }));
    const r = await call({ action: "treatments", postId: 9, count: 2 });
    expect(r.error).toBe(false);
    const out = JSON.parse(r.text);
    expect(out.miseEnScene).toHaveLength(2);
    expect(out.miseEnScene[0]).toMatchObject({ index: 0, titre: "Ce qui reste", ton: "sobre", plans: expect.arrayContaining([expect.objectContaining({ reads: "Et maintenant ?", action: "Une table de réunion." })]) });
    expect(writeText).not.toHaveBeenCalled();
    const stored = (db.marketingPost.update.mock.calls[0] as unknown as [{ data: { video: string } }])[0].data.video;
    db.marketingPost.findUnique.mockResolvedValue({ ...post, cohort: { program: "cissp" }, video: stored });
    const staged = await call({ action: "stage", postId: 9, index: 1 });
    expect(staged.error).toBe(false);
    expect((db.marketingAnimation.create.mock.calls[0] as unknown as [{ data: { title: string; postId: number } }])[0].data).toMatchObject({ title: "Autre", postId: 9 });
  });

  it("no longer mounts a treatment kept from the former model, and says what to do", async () => {
    const former = { title: "Ancien", storyboard: JSON.parse(ANIM.storyboard as string) };
    db.marketingPost.findUnique.mockResolvedValue({ id: 9, channel: "tiktok", cohortId: 2, cohort: { program: "cissp" }, video: JSON.stringify({ scenes: [], minimaxPrompt: "", treatments: [former] }) });
    const r = await call({ action: "stage", postId: 9, index: 0 });
    expect(r.error).toBe(true);
    expect(r.text).toContain("ancien modèle");
    expect(db.marketingAnimation.create).not.toHaveBeenCalled();
    expect(claude.create).not.toHaveBeenCalled();
  });

  it("lets no plan of the former model into a video drawn by Claude; a former video keeps its own", async () => {
    const drawn = { scenes: [{ type: "free", full: true, seconds: 4, text: "Un", keyword: "", code: "" }, { type: "free", full: true, seconds: 4, text: "Deux", keyword: "", code: "" }, { type: "cta", seconds: 3, text: "c", button: "d", url: "x.test" }] };
    db.marketingAnimation.findUnique.mockResolvedValue({ ...ANIM, storyboard: JSON.stringify(drawn) });
    const list = { type: "list", seconds: 4, title: "Le titre", items: ["Un", "Deux"] };
    for (const args of [{ sceneIndex: 1, sceneFields: list }, { scenes: [list, ...drawn.scenes.slice(1)] }, { sceneIndex: 1, sceneFields: { full: false } }]) {
      const r = await call({ action: "edit", id: 4, ...args });
      expect(r.error).toBe(true);
      expect(r.text).toContain("full: true");
    }
    expect(db.marketingAnimation.update).not.toHaveBeenCalled();
    expect((await call({ action: "edit", id: 4, sceneIndex: 1, sceneFields: { text: "Deux idées" } })).error).toBe(false);
    db.marketingAnimation.findUnique.mockResolvedValue(ANIM);
    expect((await call({ action: "edit", id: 4, sceneIndex: 0, sceneFields: { text: "Ce qui reste à faire" } })).error).toBe(false);
  });

  it("tells agents that Claude writes and draws, not the former model", () => {
    for (const name of ["animations", "long_videos", "studio_produce"]) {
      const text = toolListing(WRITE_TOOLS).find((t) => t.name === name)!.description;
      expect(text).not.toContain("ChatGPT");
      expect(text).toContain("Claude");
      expect(text).not.toMatch(/riskmatrix|beforeafter|dashboard/);
    }
  });
});
