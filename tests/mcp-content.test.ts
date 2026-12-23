import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  marketingPost: { findUnique: vi.fn(async () => null as unknown), findMany: vi.fn(async () => [] as unknown[]), update: vi.fn(async () => ({})), delete: vi.fn(async () => ({})) },
  marketingImage: { findMany: vi.fn(async () => [] as unknown[]), findFirst: vi.fn(async () => null as unknown), create: vi.fn(async () => ({})) },
  marketingVideo: { findMany: vi.fn(async () => [] as unknown[]) },
  siteSetting: { findUnique: vi.fn(async () => null as unknown), create: vi.fn(async () => ({})), update: vi.fn(async () => ({})), upsert: vi.fn(async () => ({})), deleteMany: vi.fn(async () => ({})), delete: vi.fn(async () => ({})) },
  messageTemplate: { findUnique: vi.fn(async () => null as unknown), findMany: vi.fn(async () => [] as unknown[]), update: vi.fn(async () => ({})) },
  document: { findUnique: vi.fn(async () => null as unknown), findMany: vi.fn(async () => [] as unknown[]), update: vi.fn(async () => ({})), delete: vi.fn(async () => ({})) },
  mcpRequest: {
    create: vi.fn(async () => ({ id: 12, expiresAt: new Date("2026-11-16T10:00:00Z") })),
    updateMany: vi.fn(async () => ({ count: 1 })),
    findUnique: vi.fn(async () => null as unknown),
    update: vi.fn(async () => ({})),
  },
  actionLog: { create: vi.fn(async () => ({})) },
  $transaction: vi.fn(async (fn: unknown): Promise<unknown> => (typeof fn === "function" ? (fn as (tx: unknown) => unknown)(db) : fn)),
}));
vi.mock("@/lib/db", () => ({ prisma: db }));
// Delegation is tested in tests/mcp-delegation.test.ts: here every request waits for Ben.
vi.mock("@/lib/mcp/delegation-server", () => ({ applyDelegation: vi.fn(async () => ({ by: "ben", note: null })) }));
vi.mock("next/cache", () => ({ revalidateTag: vi.fn(), revalidatePath: vi.fn(), unstable_cache: (fn: unknown) => fn }));
const blob = vi.hoisted(() => ({ put: vi.fn(async (path: string) => ({ pathname: path })), del: vi.fn(async () => undefined), get: vi.fn(), head: vi.fn() }));
vi.mock("@vercel/blob", () => blob);
const minimax = vi.hoisted(() => ({
  generatePhoto: vi.fn(async () => ({ ok: true, bytes: new Uint8Array([0xff, 0xd8]), type: "image/jpeg", prompt: "p", model: "image-01" }) as unknown),
  startVideo: vi.fn(async () => ({ ok: true, id: 3 }) as unknown),
  syncVideo: vi.fn(async () => undefined),
  readBytes: vi.fn(async () => null as unknown),
}));
vi.mock("@/lib/minimax", () => minimax);
vi.mock("@/lib/marketing/compose-templates", () => ({ composeTemplate: vi.fn(async () => new Uint8Array([1])) }));
vi.mock("@/lib/mcp/request-kinds", async () => ({ DOMAIN_KINDS: (await import("@/lib/mcp/request-kinds/content")).CONTENT_KINDS }));

import { fingerprint } from "@/lib/admin-ops/content";
import { DEFAULT_EDITORIAL } from "@/lib/marketing/editorial";
import { handleMessage, toolListing } from "@/lib/mcp/protocol";
import { CONTENT_KINDS } from "@/lib/mcp/request-kinds/content";
import { decideRequest } from "@/lib/mcp/requests";
import { CONTENT_TOOLS } from "@/lib/mcp/tools-content";
import { SITE_DEFAULTS } from "@/lib/site-settings";

const now = new Date("2026-11-28T10:00:00Z");
const ctx = { clientId: "mcp_x", clientName: "Claude", now };
const call = async (name: string, args: object) => {
  const res = await handleMessage({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }, ctx, CONTENT_TOOLS);
  const r = res?.result as { content: Array<{ text: string }>; isError?: boolean };
  return { error: !!r.isError, text: r.content[0]!.text };
};
const savedRequest = () => (db.mcpRequest.create.mock.calls[0] as unknown as [{ data: { kind: string; summary: string; payload: Record<string, unknown> } }])[0].data;

describe("MCP content tools", () => {
  beforeEach(() => vi.clearAllMocks());

  it("lists object schemas, unique names, request tools prefixed, one level per tool", () => {
    const names = CONTENT_TOOLS.map((t) => t.name);
    expect(new Set(names).size).toBe(names.length);
    for (const t of toolListing(CONTENT_TOOLS)) {
      expect(t.inputSchema.type).toBe("object");
      expect(t.inputSchema).not.toHaveProperty("oneOf");
    }
    const level = Object.fromEntries(CONTENT_TOOLS.map((t) => [t.name, t.level]));
    expect(level).toEqual({
      site_content: "read", post_details: "read", marketing_posts: "write", editorial_line: "write", participant_documents: "write",
      request_post_deletion: "request", request_site_copy_change: "request", request_template_update: "request", request_document_deletion: "request", request_document_activation: "request",
    });
    for (const t of CONTENT_TOOLS) if (t.level === "request") expect(t.name.startsWith("request_")).toBe(true);
    expect(Object.keys(CONTENT_KINDS).every((k) => k.startsWith("content_"))).toBe(true);
  });

  it("post_details gives a post whole with its tracked link, or a cohort's posts, read only", async () => {
    const post = {
      id: 55, cohortId: 7, channel: "linkedin", destination: "scanner", code: "li-a1b2c3", topic: "Arbitrage", pillar: null, format: "standard",
      text: "Accroche.\n\nCorps du post.\n\nhttps://www.cisspbootcamp.online/scanner?utm_content=li-a1b2c3", autoDraft: false, createdAt: now,
      scheduledFor: new Date("2026-12-22T13:00:00Z"), publishedAt: null, publishError: null, linkedinUrn: null, media: "photo", scheduledImageId: 91, scheduledAnimationId: null,
    };
    db.marketingPost.findUnique.mockResolvedValueOnce(post);
    db.marketingImage.findMany.mockResolvedValueOnce([{ id: 91, postId: 55, headline: "Titre" }]);
    const one = await call("post_details", { postId: 55 });
    expect(one.error).toBe(false);
    const d = JSON.parse(one.text);
    expect(d.texte).toContain("Corps du post.");
    expect(d.lienSuivi).toBe("https://www.cisspbootcamp.online/scanner?utm_content=li-a1b2c3");
    expect(d.visuel.imageId).toBe(91);
    expect(db.marketingPost.update).not.toHaveBeenCalled();

    const draft = { ...post, id: 56, code: "li-d4e5f6", scheduledFor: null, text: "Brouillon https://www.cisspbootcamp.online/scanner?utm_content=li-d4e5f6" };
    db.marketingPost.findMany.mockResolvedValueOnce([draft, post]);
    const list = JSON.parse((await call("post_details", { cohortId: 7, limit: 5 })).text);
    expect(list.posts.map((p: { postId: number }) => p.postId)).toEqual([55, 56]);
    expect((db.marketingPost.findMany.mock.calls[0] as unknown as [{ where: object; take: number }])[0]).toMatchObject({ where: { cohortId: 7, publishedAt: null, linkedinUrn: null }, take: 6 });
    expect(list.plus).toBeNull();

    expect((await call("post_details", {})).text).toBe("postId ou cohortId requis.");
    expect((await call("post_details", { postId: 9 })).text).toBe("Aucun post n°9.");
  });

  it("site_content reads a post's media with admin links, and refuses an unknown post", async () => {
    db.marketingPost.findUnique.mockResolvedValueOnce({ id: 4, channel: "tiktok" });
    db.marketingImage.findMany.mockResolvedValueOnce([{ id: 8, headline: "Titre", createdAt: now }]);
    db.marketingVideo.findMany.mockResolvedValueOnce([{ id: 2, status: "done", error: null, prompt: "x", blobPathname: "v.mp4", createdAt: now }]);
    const r = await call("site_content", { what: "post_media", postId: 4 });
    expect(r.error).toBe(false);
    expect(r.text).toContain("/admin/marketing/images/8");
    expect(r.text).toContain("/admin/marketing/videos/2");
    expect((await call("site_content", { what: "post_media", postId: 9 })).text).toBe("Aucun post n°9.");
    expect((await call("site_content", { what: "post_media" })).error).toBe(true);
  });

  it("site_content reads the landing copy past the cache, defaults when unset", async () => {
    const r = await call("site_content", { what: "site_copy", section: "hero" });
    expect(JSON.parse(r.text).hero).toEqual(SITE_DEFAULTS.hero);
  });

  it("marketing_posts marks a post published without publishing it, and won't unmark a scheduled one", async () => {
    db.marketingPost.findUnique.mockResolvedValueOnce({ publishedAt: null });
    expect((await call("marketing_posts", { action: "mark_published", postId: 4 })).error).toBe(false);
    expect(db.marketingPost.update).toHaveBeenCalledWith({ where: { id: 4 }, data: { publishedAt: now } });
    db.marketingPost.findUnique.mockResolvedValueOnce({ scheduledFor: now, linkedinUrn: null });
    const r = await call("marketing_posts", { action: "mark_unpublished", postId: 4 });
    expect(r.error).toBe(true);
    expect(r.text).toContain("programmé");
    expect(db.marketingPost.update).toHaveBeenCalledTimes(1);
  });

  it("marketing_posts sets the test threshold and refuses one out of range", async () => {
    expect((await call("marketing_posts", { action: "set_test_threshold", threshold: 70 })).error).toBe(false);
    expect(db.siteSetting.upsert).toHaveBeenCalledWith({ where: { key: "marketing" }, create: { key: "marketing", value: { testThreshold: 70 } }, update: { value: { testThreshold: 70 } } });
    expect((await call("marketing_posts", { action: "set_test_threshold", threshold: 5 })).error).toBe(true);
  });

  it("marketing_posts generates a private visual through the shared code; refuses an unknown post before billing", async () => {
    db.marketingPost.findUnique.mockResolvedValueOnce({ id: 4, channel: "linkedin", cohort: { program: "cissp" } });
    db.marketingImage.findMany.mockResolvedValueOnce([{ id: 8, headline: "Le CISSP", createdAt: now }]);
    const r = await call("marketing_posts", { action: "generate_visual", postId: 4, scene: "Une ingénieure devant ses écrans à Dakar", headline: "Le CISSP", keyword: "CISSP" });
    expect(r.error).toBe(false);
    expect(blob.put).toHaveBeenCalledTimes(2);
    expect(blob.put.mock.calls.every((c) => (c as unknown as [string, unknown, { access: string }])[2].access === "private")).toBe(true);
    expect(db.marketingImage.create).toHaveBeenCalled();
    vi.clearAllMocks();
    expect((await call("marketing_posts", { action: "generate_visual", postId: 9, scene: "Une scène assez longue ici", headline: "x", keyword: "" })).text).toBe("Post introuvable.");
    expect(minimax.generatePhoto).not.toHaveBeenCalled();
  });

  it("marketing_posts starts a clip and refreshes pending ones", async () => {
    db.marketingPost.findUnique.mockResolvedValueOnce({ id: 4, cohort: { program: "ia" } });
    expect((await call("marketing_posts", { action: "generate_video", postId: 4, prompt: "A craftsman in Abidjan opens his laptop in his workshop" })).error).toBe(false);
    expect(minimax.startVideo).toHaveBeenCalledWith({ postId: 4 }, "A craftsman in Abidjan opens his laptop in his workshop", null, "ia");
    expect((await call("marketing_posts", { action: "generate_video", postId: 4, prompt: "court" })).error).toBe(true);
    db.marketingPost.findUnique.mockResolvedValueOnce({ id: 4 });
    db.marketingVideo.findMany.mockResolvedValueOnce([{ id: 3 }]).mockResolvedValueOnce([]);
    expect((await call("marketing_posts", { action: "refresh_videos", postId: 4 })).error).toBe(false);
    expect(minimax.syncVideo).toHaveBeenCalledWith(3);
  });

  it("editorial_line saves a change, keeps the replaced version, and restores it", async () => {
    // No saved line yet: the defaults are in force.
    const r = await call("editorial_line", { action: "save", kind: "cert", tone: "Un ton plus direct, toujours bienveillant." });
    expect(r.error).toBe(false);
    const saved = (db.siteSetting.upsert.mock.calls[0] as unknown as [{ where: { key: string }; update: { value: { tone: string } } }])[0];
    expect(saved.where.key).toBe("editorial-line:cert");
    expect(saved.update.value.tone).toBe("Un ton plus direct, toujours bienveillant.");
    const backup = (db.siteSetting.upsert.mock.calls[1] as unknown as [{ where: { key: string }; update: { value: { before: unknown } } }])[0];
    expect(backup.where.key).toBe("editorial-line-previous:cert");
    expect(backup.update.value.before).toBeNull();

    // Restore: current is what the MCP saved, so the defaults come back.
    const after = { ...DEFAULT_EDITORIAL.cert, tone: "Un ton plus direct, toujours bienveillant." };
    db.siteSetting.findUnique.mockImplementation((async (a: { where: { key: string } }) => (a.where.key === "editorial-line-previous:cert" ? { value: { before: null, after } } : a.where.key === "editorial-line:cert" ? { value: after } : null)) as never);
    expect((await call("editorial_line", { action: "restore_previous", kind: "cert" })).error).toBe(false);
    expect(db.siteSetting.deleteMany).toHaveBeenCalledWith({ where: { key: "editorial-line:cert" } });
    db.siteSetting.findUnique.mockImplementation(async () => null);
  });

  it("editorial_line refuses an unknown pillar, an empty change, and a restore after Ben edited it", async () => {
    expect((await call("editorial_line", { action: "save", kind: "cert", pillars: { inconnu: { weight: 3 } } })).text).toContain("Piliers inconnus");
    expect((await call("editorial_line", { action: "save", kind: "ia" })).error).toBe(true);
    db.siteSetting.findUnique.mockImplementation((async (a: { where: { key: string } }) => (a.where.key === "editorial-line-previous:cert" ? { value: { before: null, after: DEFAULT_EDITORIAL.cert } } : a.where.key === "editorial-line:cert" ? { value: { ...DEFAULT_EDITORIAL.cert, tone: "Changé par Ben dans l'admin." } } : null)) as never);
    expect((await call("editorial_line", { action: "restore_previous", kind: "cert" })).text).toContain("a changé depuis");
    expect(db.siteSetting.upsert).not.toHaveBeenCalled();
    db.siteSetting.findUnique.mockImplementation(async () => null);
  });

  it("participant_documents switches a document off and refuses an unknown one", async () => {
    db.document.findUnique.mockResolvedValueOnce({ active: true });
    expect((await call("participant_documents", { documentId: 2, active: false })).error).toBe(false);
    expect(db.document.update).toHaveBeenCalledWith({ where: { id: 2 }, data: { active: false } });
    expect((await call("participant_documents", { documentId: 9, active: true })).error).toBe(true);
    db.document.findUnique.mockResolvedValueOnce(null);
    expect((await call("participant_documents", { documentId: 9, active: false })).text).toBe("Aucun document n°9.");
  });

  it("request_post_deletion only prepares; Ben's validation deletes through the shared code", async () => {
    db.marketingPost.findUnique.mockResolvedValueOnce({ id: 4, channel: "linkedin", topic: "La GIA", publishedAt: null, scheduledFor: null, text: "Texte du post", _count: { images: 1, videos: 0 } });
    const r = await call("request_post_deletion", { postId: 4 });
    expect(r.error).toBe(false);
    expect(savedRequest().kind).toBe("content_post_delete");
    expect(db.marketingPost.delete).not.toHaveBeenCalled();
    db.mcpRequest.findUnique.mockResolvedValueOnce({ kind: "content_post_delete", payload: { postId: 4 } });
    db.marketingPost.findUnique.mockResolvedValueOnce({ id: 4 });
    expect(await decideRequest(12, true, now)).toMatchObject({ ok: true });
    expect(db.marketingPost.delete).toHaveBeenCalledWith({ where: { id: 4 } });
    expect((await call("request_post_deletion", { postId: 9 })).text).toBe("Aucun post n°9.");
  });

  it("request_site_copy_change validates like the admin, and fails if the section changed before validation", async () => {
    const r = await call("request_site_copy_change", { action: "save", section: "hero", fields: { title: "Réussir le CISSP {{du premier coup.}}" } });
    expect(r.error).toBe(false);
    const req = savedRequest();
    expect(req.kind).toBe("content_site_section");
    expect(req.summary).toContain("Champs changés : title");
    expect(db.siteSetting.upsert).not.toHaveBeenCalled();

    expect((await call("request_site_copy_change", { action: "save", section: "hero", fields: { title: "x".repeat(200) } })).text).toContain("title");
    expect((await call("request_site_copy_change", { action: "save", section: "faq", fields: { q: "x" } })).text).toContain("value");

    db.mcpRequest.findUnique.mockResolvedValueOnce({ kind: req.kind, payload: req.payload });
    db.siteSetting.findUnique.mockResolvedValueOnce({ value: { ...SITE_DEFAULTS.hero, lead: "Changé entre-temps" } });
    expect(await decideRequest(12, true, now)).toMatchObject({ ok: false, error: expect.stringContaining("a changé depuis") });
    db.mcpRequest.findUnique.mockResolvedValueOnce({ kind: req.kind, payload: req.payload });
    expect(await decideRequest(12, true, now)).toMatchObject({ ok: true });
    expect(db.siteSetting.upsert).toHaveBeenCalledWith(expect.objectContaining({ where: { key: "hero" } }));
  });

  it("request_site_copy_change prepares a full reset of the copy", async () => {
    expect((await call("request_site_copy_change", { action: "reset_all_copy" })).error).toBe(false);
    expect(savedRequest().payload).toEqual({ target: "all_copy" });
    expect((await call("request_site_copy_change", { action: "reset" })).text).toBe("section requise.");
  });

  it("request_template_update keeps the subject when omitted and checks the template is unchanged", async () => {
    const current = { subject: "Votre résultat", body: "Bonjour {{prenom}}", channel: "email" };
    db.messageTemplate.findUnique.mockResolvedValueOnce(current);
    expect((await call("request_template_update", { key: "scanner_result", body: "Bonjour {{prenom}}, voici votre résultat." })).error).toBe(false);
    const req = savedRequest();
    expect(req.payload).toMatchObject({ key: "scanner_result", subject: "Votre résultat", baseSha: fingerprint({ subject: "Votre résultat", body: "Bonjour {{prenom}}" }) });
    db.mcpRequest.findUnique.mockResolvedValueOnce({ kind: req.kind, payload: req.payload });
    db.messageTemplate.findUnique.mockResolvedValueOnce({ subject: "Votre résultat", body: "Bonjour {{prenom}}" }).mockResolvedValueOnce({ key: "scanner_result" });
    expect(await decideRequest(12, true, now)).toMatchObject({ ok: true });
    expect(db.messageTemplate.update).toHaveBeenCalledWith({ where: { key: "scanner_result" }, data: { subject: "Votre résultat", body: "Bonjour {{prenom}}, voici votre résultat." } });
    expect((await call("request_template_update", { key: "nope", body: "x" })).text).toContain("Aucun gabarit");
  });

  it("request_document_deletion prepares, then deletes record and file on validation", async () => {
    db.document.findUnique.mockResolvedValueOnce({ name: "Guide", program: "cissp", filename: "guide.pdf", audience: "participants", active: true });
    expect((await call("request_document_deletion", { documentId: 2 })).error).toBe(false);
    expect(savedRequest().summary).toContain("guide.pdf");
    expect(db.document.delete).not.toHaveBeenCalled();
    db.mcpRequest.findUnique.mockResolvedValueOnce({ kind: "content_document_delete", payload: { documentId: 2 } });
    db.document.findUnique.mockResolvedValueOnce({ name: "Guide", blobPathname: "documents/guide.pdf" });
    expect(await decideRequest(12, true, now)).toMatchObject({ ok: true });
    expect(blob.del).toHaveBeenCalledWith("documents/guide.pdf");
    expect(db.document.delete).toHaveBeenCalledWith({ where: { id: 2 } });
    expect((await call("request_document_deletion", { documentId: 9 })).text).toBe("Aucun document n°9.");
  });
});
