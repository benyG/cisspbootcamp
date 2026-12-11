import { beforeEach, describe, expect, it, vi } from "vitest";

import { blogPath, isOnline, postSchema, publishMoment, publishProblem, renderArticle, slugify } from "@/lib/blog";
import { articleEvents } from "@/lib/marketing/calendar";

const db = vi.hoisted(() => ({
  blogPost: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
  actionLog: { create: vi.fn(async () => ({})) },
}));
vi.mock("@/lib/db", () => ({ prisma: db }));

const { saveBlogPost } = await import("@/lib/blog-server");

const NOW = new Date("2026-12-11T12:00:00Z");
const words = (n: number) => Array.from({ length: n }, (_, i) => `mot${i}`).join(" ");
const input = (over: Record<string, unknown> = {}) =>
  postSchema.parse({ site: "cissp", title: "Combien coûte l’examen CISSP ?", description: "Le prix de l’examen CISSP en 2027, en dollars et en FCFA, et comment le financer.", body: words(320), status: "draft", ...over });

describe("blog : adresses et mise en ligne (Ben, 11/12)", () => {
  it("tire une adresse propre du titre", () => {
    expect(slugify("Combien coûte l’examen CISSP ?")).toBe("combien-coute-l-examen-cissp");
    expect(slugify("  IA & données : la loi ")).toBe("ia-donnees-la-loi");
  });

  it("met un article en ligne seulement programmé ou publié, et une fois son heure venue", () => {
    expect(isOnline({ status: "scheduled", publishAt: new Date("2026-12-11T07:00:00Z") }, NOW)).toBe(true);
    expect(isOnline({ status: "scheduled", publishAt: new Date("2026-12-12T07:00:00Z") }, NOW)).toBe(false);
    expect(isOnline({ status: "review", publishAt: new Date("2026-12-01T07:00:00Z") }, NOW)).toBe(false);
    expect(isOnline({ status: "published", publishAt: null }, NOW)).toBe(false);
  });

  it("exige un jour pour programmer, publie tout de suite sinon", () => {
    expect(publishMoment({ status: "scheduled" }, NOW).error).toBeTruthy();
    expect(publishMoment({ status: "scheduled", publishDay: "2026-12-20" }, NOW).publishAt?.toISOString()).toBe("2026-12-20T07:00:00.000Z");
    expect(publishMoment({ status: "published" }, NOW).publishAt).toEqual(NOW);
    expect(publishMoment({ status: "published", publishDay: "2026-12-30" }, NOW).publishAt).toEqual(NOW);
    expect(publishMoment({ status: "draft", publishDay: "2026-12-20" }, NOW).publishAt?.toISOString()).toBe("2026-12-20T07:00:00.000Z");
  });

  it("refuse de publier un article trop court ou une image sans description", () => {
    expect(publishProblem({ status: "published", body: words(120), imageUrl: null, imageAlt: null })).toMatch(/300 mots/);
    expect(publishProblem({ status: "scheduled", body: words(320), imageUrl: "https://x.test/a.webp", imageAlt: null })).toMatch(/texte alternatif/);
    expect(publishProblem({ status: "draft", body: "", imageUrl: null, imageAlt: null })).toBeNull();
  });

  it("place chaque blog sur son domaine", () => {
    expect(blogPath("cissp", "prix-cissp")).toBe("/blog/prix-cissp");
    expect(blogPath("cissp")).toBe("/blog");
  });

  it("refuse une description que Google couperait", () => {
    expect(postSchema.safeParse({ ...input(), description: "x".repeat(161) }).success).toBe(false);
  });
});

describe("blog : rendu sûr du Markdown", () => {
  it("rend les intertitres, listes et liens", () => {
    const html = renderArticle("## Le prix\n\n- 749 USD\n\n[ISC²](https://www.isc2.org) et [le scanner](/scanner)");
    expect(html).toContain("<h2>Le prix</h2>");
    expect(html).toContain("<li>749 USD</li>");
    expect(html).toContain('href="https://www.isc2.org" target="_blank" rel="noopener"');
    expect(html).toContain('href="/scanner"');
  });

  it("n'exécute jamais de HTML ni de lien javascript, et n'accepte que des images https", () => {
    const html = renderArticle('<script>alert(1)</script>\n\n[clic](javascript:alert(1))\n\n![x](http://x.test/a.png) ![ok](https://x.test/b.png)');
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("javascript:");
    expect(html).not.toContain('src="http://');
    expect(html).toContain('src="https://x.test/b.png"');
  });
});

describe("blog : règles de l'agent", () => {
  beforeEach(() => vi.clearAllMocks());

  it("laisse l'agent préparer un brouillon, jamais programmer ni publier", async () => {
    db.blogPost.findUnique.mockResolvedValue(null);
    db.blogPost.create.mockImplementation(async ({ data }) => ({ id: 7, createdAt: NOW, updatedAt: NOW, ...data }));
    const ok = await saveBlogPost(input({ status: "review", publishDay: "2026-12-20" }), { origin: "agent", now: NOW });
    expect(ok.ok).toBe(true);
    expect(db.blogPost.create.mock.calls[0][0].data).toMatchObject({ origin: "agent", status: "review", slug: "combien-coute-l-examen-cissp" });
    const refused = await saveBlogPost(input({ status: "published" }), { origin: "agent", now: NOW });
    expect(refused).toEqual({ ok: false, error: expect.stringMatching(/seul Ben/) });
  });

  it("refuse à l'agent de toucher un article en ligne, et garde son adresse quand Ben le modifie", async () => {
    const online = { id: 3, site: "cissp", slug: "ancienne-adresse", status: "published", publishAt: new Date("2026-12-01T07:00:00Z") };
    db.blogPost.findUnique.mockResolvedValue(online);
    const agent = await saveBlogPost(input({ status: "review" }), { id: 3, origin: "agent", now: NOW });
    expect(agent.ok).toBe(false);
    db.blogPost.update.mockImplementation(async ({ data }) => ({ ...online, ...data }));
    const ben = await saveBlogPost(input({ status: "published", title: "Un tout autre titre pour cet article" }), { id: 3, origin: "ben", now: NOW });
    expect(ben.ok).toBe(true);
    expect(db.blogPost.update.mock.calls[0][0].data.slug).toBe("ancienne-adresse");
  });

  it("trouve une adresse libre quand le titre est déjà pris", async () => {
    db.blogPost.findUnique.mockImplementation(async ({ where }) => (where.site_slug?.slug === "combien-coute-l-examen-cissp" ? { id: 99 } : null));
    db.blogPost.create.mockImplementation(async ({ data }) => ({ id: 8, ...data }));
    await saveBlogPost(input(), { origin: "ben", now: NOW });
    expect(db.blogPost.create.mock.calls[0][0].data.slug).toBe("combien-coute-l-examen-cissp-2");
  });
});

describe("blog dans le calendrier de communication", () => {
  it("montre les articles en ligne et ceux prévus, pas ceux sans jour", () => {
    const events = articleEvents(
      [
        { id: 1, title: "En ligne", status: "published", publishAt: new Date("2026-12-10T07:00:00Z"), site: "cissp" },
        { id: 2, title: "Programmé", status: "scheduled", publishAt: new Date("2026-12-15T07:00:00Z"), site: "cissp" },
        { id: 3, title: "Brouillon daté", status: "draft", publishAt: new Date("2026-12-18T07:00:00Z"), site: "cissp" },
        { id: 4, title: "Sans jour", status: "draft", publishAt: null, site: "cissp" },
      ],
      NOW,
    );
    expect(events.map((e) => [e.title, e.kind, e.day])).toEqual([
      ["En ligne", "blog_published", "2026-12-10"],
      ["Programmé", "blog_planned", "2026-12-15"],
      ["Brouillon daté", "blog_planned", "2026-12-18"],
    ]);
    expect(events[2].detail).toBe("Article brouillon");
    expect(events[0].href).toBe("/admin/blog/1");
  });
});
