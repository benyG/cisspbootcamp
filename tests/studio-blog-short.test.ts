import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  blogPost: { findUnique: vi.fn(async () => null as unknown) },
  marketingAnimation: { create: vi.fn(async (args: { data: Record<string, unknown> }) => ({ id: 70, postId: null, status: "draft", error: null, blobPathname: null, renderRequestedAt: null, renderedAt: null, autoRender: null, createdAt: new Date(), updatedAt: new Date(), ...args.data })) },
  actionLog: { create: vi.fn(async () => ({ id: 1 })) },
  marketingVideo: { findMany: vi.fn(async () => [] as unknown[]) },
}));
vi.mock("@/lib/db", () => ({ prisma: db }));
vi.mock("@vercel/blob", () => ({ put: vi.fn() }));
vi.mock("@/lib/minimax", () => ({ minimaxEnabled: () => false, startVideo: vi.fn(), syncVideo: vi.fn(), generateSpeech: vi.fn() }));
vi.mock("@/lib/blog-site-server", () => ({ siteInfo: vi.fn(async (site: string) => ({ origin: site === "ia" ? "https://batisseur-ia.test" : "https://cisspbootcamp.test" })) }));
vi.mock("@/lib/marketing/editorial", () => ({ loadEditorial: vi.fn(async () => ({})), editorialForModel: () => "LIGNE ÉDITORIALE" }));
const claude = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock("@anthropic-ai/sdk", () => ({ default: class { messages = { create: claude.create }; } }));
vi.mock("@/lib/ai-usage-server", () => ({ aiBudgetGate: vi.fn(async () => ({ ok: true })), recordAiUsage: vi.fn(async () => undefined) }));
process.env.ANTHROPIC_API_KEY = "test";

import { articleMatter, loadVideoArticle, shortLink } from "@/lib/marketing/motion/article";
import { createAnimation } from "@/lib/marketing/motion/server";

import { askedOf, claudeFilm, story } from "./helpers/claude-film";

/**
 * Rapport studio vidéo, piste 4 : du blog au short. A published article is
 * the matter of the short; its address is the call to action, tagged so the
 * visit is credited.
 */
const ARTICLE = {
  id: 12,
  site: "cissp",
  slug: "risque-residuel",
  title: "Le risque résiduel expliqué à un comité",
  description: "Ce que le comité doit décider une fois les mesures en place, et pourquoi l'examen insiste dessus.",
  question: "Qu'est-ce que le risque résiduel ?",
  body: "## Une réunion qui dérape\n\nLe RSSI présente ses mesures. ![schéma](/a.png) Le comité demande : « et maintenant ? »\n\n## Ce qu'il reste\n\nVoir [la norme](https://example.test/iso).",
  status: "published",
};

beforeEach(() => vi.clearAllMocks());

describe("the article as the writer reads it", () => {
  it("keeps title, question, summary and body, without images or link syntax", () => {
    const m = articleMatter(ARTICLE);
    expect(m).toContain("Titre : Le risque résiduel");
    expect(m).toContain("Question : Qu'est-ce que le risque résiduel ?");
    expect(m).toContain("## Une réunion qui dérape");
    expect(m).toContain("Voir la norme.");
    expect(m).not.toContain("![schéma]");
    expect(m).not.toContain("https://example.test");
  });

  it("cuts a long article on a paragraph", () => {
    const long = { ...ARTICLE, body: Array.from({ length: 80 }, (_, i) => `Paragraphe ${i} ${"mot ".repeat(30)}`).join("\n\n") };
    const m = articleMatter(long, 2000);
    expect(m.length).toBeLessThanOrEqual(2010);
    expect(m.endsWith("[…]")).toBe(true);
  });

  it("tags the article's address for the short", () => {
    expect(shortLink("https://cisspbootcamp.test/blog/risque-residuel", "risque-residuel")).toBe("https://cisspbootcamp.test/blog/risque-residuel?utm_source=short&utm_medium=video&utm_campaign=blog&utm_content=risque-residuel");
  });

  it("refuses an article that is not online nor programmed", async () => {
    db.blogPost.findUnique.mockResolvedValueOnce({ ...ARTICLE, status: "draft" });
    expect(await loadVideoArticle(12)).toEqual({ error: "Publiez ou programmez l'article d'abord : le short mène à son adresse." });
  });
});

describe("createAnimation from an article", () => {
  it("writes the short from the article, without cohort, and leads to the article", async () => {
    db.blogPost.findUnique.mockResolvedValueOnce(ARTICLE);
    claude.create.mockImplementation(claudeFilm({ story: story() }));
    const r = await createAnimation({ blogPostId: 12, createdBy: "admin" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.animation.blogPostId).toBe(12);
    expect(r.animation.kind).toBe("cert");
    expect(r.animation.format).toBe("vertical");
    const { prompt } = askedOf(claude.create.mock.calls[0]!);
    expect(prompt).toContain("L'ARTICLE QUE LA VIDÉO RACONTE");
    expect(prompt).toContain("## Une réunion qui dérape");
    expect(prompt).toContain("les seuls chiffres permis sont ceux de l'article");
    expect(prompt).toContain("cisspbootcamp.test/blog/risque-residuel");
    const cta = r.animation.storyboard.scenes.at(-1) as { url: string };
    expect(cta.url).toBe("cisspbootcamp.test/blog/risque-residuel");
    expect((db.marketingAnimation.create.mock.calls[0]![0] as { data: { blogPostId: number; postId: null } }).data).toMatchObject({ blogPostId: 12, postId: null });
  });

  it("tells the Bâtisseur IA's articles with its own brand", async () => {
    db.blogPost.findUnique.mockResolvedValueOnce({ ...ARTICLE, site: "ia" });
    claude.create.mockImplementation(claudeFilm({ story: story() }));
    const r = await createAnimation({ blogPostId: 12, format: "square", createdBy: "admin" });
    expect(r.ok && r.animation.kind).toBe("ia");
    expect(r.ok && r.animation.format).toBe("square");
  });

  it("says why when the article cannot be told yet", async () => {
    db.blogPost.findUnique.mockResolvedValueOnce(null);
    expect(await createAnimation({ blogPostId: 99, createdBy: "admin" })).toEqual({ ok: false, error: "Aucun article n°99." });
    expect(claude.create).not.toHaveBeenCalled();
  });
});
