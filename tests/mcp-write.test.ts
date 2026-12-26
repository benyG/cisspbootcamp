import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  lead: { findUnique: vi.fn(async () => null as unknown), update: vi.fn(async () => ({})) },
  registration: { count: vi.fn(async () => 0), findUnique: vi.fn(async () => null as unknown) },
  actionLog: { create: vi.fn(async () => ({})) },
  booking: { findUnique: vi.fn(async () => null as unknown), update: vi.fn(async () => ({})) },
  marketingPost: { findUnique: vi.fn(async () => null as unknown), updateMany: vi.fn(async () => ({ count: 1 })), update: vi.fn(async () => ({})), create: vi.fn(async () => ({ id: 77 })) },
  marketingImage: { findFirst: vi.fn(async () => null as unknown) },
  promoCode: { findUnique: vi.fn(async () => null as unknown), update: vi.fn(async () => ({})), create: vi.fn(async () => ({})) },
  cohort: { findUnique: vi.fn(async () => null as unknown), update: vi.fn(async () => ({})), create: vi.fn(async () => ({ id: 5 })) },
  analystReport: { findUnique: vi.fn(async () => null as unknown), update: vi.fn(async () => ({})) },
  seatHold: { findUnique: vi.fn(async () => null as unknown) },
  marketingVideo: { findMany: vi.fn(async () => [] as unknown[]) },
  marketingAnimation: { findFirst: vi.fn(async () => null as unknown), findUnique: vi.fn(async () => null as unknown), update: vi.fn(async (a: { data: object }) => ({ ...ANIM, ...a.data })), findMany: vi.fn(async () => []), updateMany: vi.fn(async () => ({ count: 0 })) },
  $transaction: vi.fn(async (ops: unknown) => ops),
}));
vi.mock("@/lib/db", () => ({ prisma: db }));
const mail = vi.hoisted(() => ({ sendAfterCallEmail: vi.fn(async () => true) }));
vi.mock("@/lib/followups-auto", () => mail);
vi.mock("next/cache", () => ({ revalidateTag: vi.fn(), revalidatePath: vi.fn(), unstable_cache: (fn: unknown) => fn }));

const ANIM = vi.hoisted(() => ({
  id: 4, postId: null, kind: "cert", format: "vertical", title: "Test", status: "ready", error: null, blobPathname: "marketing/animations/4-1.mp4", renderRequestedAt: null, renderedAt: new Date(), createdBy: "admin", createdAt: new Date(), updatedAt: new Date(),
  storyboard: JSON.stringify({ scenes: [
    { type: "hook", seconds: 3, text: "Une accroche", keyword: "" },
    { type: "figure", seconds: 3, value: "8 domaines", label: "à relier" },
    { type: "cta", seconds: 3, text: "Faites l'analyse", button: "Je commence", url: "cisspbootcamp.online/scanner" },
  ] }),
}));

const review = vi.hoisted(() => ({ ensureReview: vi.fn(async (): Promise<unknown> => ({ ok: true, approved: true, reason: "Conforme.", points: [], by: "reviewer", fresh: false })) }));
vi.mock("@/lib/agents/review-server", () => review);

import { WRITE_TOOLS } from "@/lib/mcp/tools-write";
import { renderToken, verifyRenderToken } from "@/lib/marketing/motion/server";
import { handleMessage, toolListing } from "@/lib/mcp/protocol";

const now = new Date("2026-11-09T10:00:00Z");
const ctx = { clientId: "mcp_x", clientName: "Claude", now };
const call = async (name: string, args: object) => {
  const res = await handleMessage({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }, ctx, WRITE_TOOLS);
  const r = res?.result as { content: Array<{ text: string }>; isError?: boolean };
  return { error: !!r.isError, text: r.content[0]!.text };
};

/** A LinkedIn post not planned yet, nothing of it at EBOS. */
const FREE = { channel: "linkedin", linkedinUrn: null, publishedAt: null, publishError: null, spgMissionId: null, spgRevision: 0, scheduledFor: null, scheduledImageId: null, scheduledAnimationId: null };

describe("MCP write tools", () => {
  beforeEach(() => vi.clearAllMocks());

  it("is lot 2: write level, object schemas without top-level unions", () => {
    expect(WRITE_TOOLS.length).toBe(23);
    expect(WRITE_TOOLS.every((t) => t.level === "write")).toBe(true);
    for (const t of toolListing(WRITE_TOOLS)) {
      expect(t.inputSchema.type).toBe("object");
      expect(t.inputSchema).not.toHaveProperty("oneOf");
      expect(t.annotations.readOnlyHint).toBe(false);
    }
  });

  it("update_lead adds a dated note and marks lost through the shared code", async () => {
    db.lead.findUnique.mockResolvedValue({ id: 3, notes: "Ancienne note" });
    const r = await call("update_lead", { leadId: 3, addNote: "Rappeler jeudi", status: "lost" });
    expect(r.error).toBe(false);
    expect(db.lead.update).toHaveBeenCalledWith({ where: { id: 3 }, data: { notes: "Ancienne note\n[2026-11-09] Rappeler jeudi" } });
    expect(db.actionLog.create).toHaveBeenCalledWith({ data: { leadId: 3, type: "marked_lost" } });
  });

  it("update_lead refuses an empty change and an unknown lead", async () => {
    expect((await call("update_lead", { leadId: 3 })).error).toBe(true);
    db.lead.findUnique.mockResolvedValue(null);
    expect((await call("update_lead", { leadId: 9, addNote: "x" })).text).toBe("Aucun prospect n°9.");
  });

  it("update_lead never makes someone registered without a paid seat", async () => {
    db.lead.findUnique.mockResolvedValue({ id: 3 });
    const r = await call("update_lead", { leadId: 3, status: "registered" });
    expect(r.text).toContain("aucune place payée");
    expect(db.lead.update).toHaveBeenCalledWith({ where: { id: 3 }, data: {} });
  });

  it("record_call_outcome sends the after-call e-mail only where the admin does", async () => {
    db.booking.findUnique.mockResolvedValue({ id: 4, leadId: 3, kind: "discovery" });
    expect((await call("record_call_outcome", { bookingId: 4, outcome: "not_now" })).error).toBe(false);
    expect(mail.sendAfterCallEmail).not.toHaveBeenCalled();
    await call("record_call_outcome", { bookingId: 4, outcome: "to_follow_up" });
    expect(mail.sendAfterCallEmail).toHaveBeenCalledWith(3, "to_follow_up");
  });

  it("edit_post keeps the tracked link and leaves published posts alone", async () => {
    db.marketingPost.findUnique.mockResolvedValueOnce({ code: "li-abc123", publishedAt: null, linkedinUrn: null });
    expect((await call("edit_post", { postId: 1, text: "Nouveau texte sans le lien" })).text).toContain("li-abc123");
    db.marketingPost.findUnique.mockResolvedValueOnce({ code: "li-abc123", publishedAt: now, linkedinUrn: null });
    expect((await call("edit_post", { postId: 1, text: "Texte avec li-abc123 dedans" })).error).toBe(true);
    db.marketingPost.findUnique.mockResolvedValueOnce({ code: "li-abc123", publishedAt: null, linkedinUrn: null }).mockResolvedValueOnce({ publishedAt: null, linkedinUrn: null, spgMissionId: null, spgRevision: 0, scheduledFor: null });
    expect((await call("edit_post", { postId: 1, text: "Texte avec li-abc123 dedans" })).error).toBe(false);
  });

  it("schedule_post sends the post with its visual, and the carousel only on LinkedIn with its PDF (10/12)", async () => {
    expect((await call("schedule_post", { postId: 1, day: "2026-11-12", carousel: true })).text).toContain("animationId");
    db.marketingPost.findUnique.mockResolvedValueOnce({ channel: "facebook" });
    db.marketingAnimation.findFirst.mockResolvedValueOnce({ carouselPathname: "c.pdf" });
    expect((await call("schedule_post", { postId: 1, day: "2026-11-12", animationId: 4, carousel: true })).text).toContain("document LinkedIn");
    db.marketingPost.findUnique.mockResolvedValueOnce({ channel: "linkedin" }).mockResolvedValueOnce(FREE).mockResolvedValueOnce(FREE);
    db.marketingAnimation.findFirst.mockResolvedValueOnce({ carouselPathname: "c.pdf" }).mockResolvedValueOnce({ id: 4 });
    expect((await call("schedule_post", { postId: 1, day: "2026-11-12", animationId: 4, carousel: true })).error).toBe(false);
    expect(db.marketingPost.updateMany).toHaveBeenCalledWith({ where: expect.objectContaining({ id: 1 }), data: expect.objectContaining({ scheduledAnimationId: 4, scheduledImageId: null }) });
    expect(db.marketingPost.update).toHaveBeenCalledWith({ where: { id: 1 }, data: { media: "carousel" } });
  });

  it("schedule_post refuses a past day and plans a LinkedIn post", async () => {
    expect((await call("schedule_post", { postId: 1, day: "2026-11-01" })).text).toBe("Date passée ou invalide.");
    db.marketingPost.findUnique.mockResolvedValueOnce(FREE).mockResolvedValueOnce(FREE);
    expect((await call("schedule_post", { postId: 1, day: "2026-11-12" })).error).toBe(false);
    expect(db.marketingPost.updateMany).toHaveBeenCalledWith({ where: expect.objectContaining({ id: 1, publishedAt: null }), data: { scheduledFor: new Date("2026-11-12T00:00:00Z"), scheduledImageId: null, scheduledAnimationId: null, publishError: null, autoDraft: false } });
  });

  it("schedule_post asks the review of that exact text, and schedules nothing it does not approve (26/12)", async () => {
    review.ensureReview.mockResolvedValueOnce({ ok: true, approved: false, reason: "Le chiffre n'est dans aucune source.", points: [], by: "reviewer", fresh: true });
    expect((await call("schedule_post", { postId: 1, day: "2026-11-12" })).text).toContain("Le chiffre n'est dans aucune source.");
    review.ensureReview.mockResolvedValueOnce({ ok: false, error: "La relecture n'a pas pu se faire." });
    expect((await call("schedule_post", { postId: 1, day: "2026-11-12" })).error).toBe(true);
    expect(db.marketingPost.updateMany).not.toHaveBeenCalled();
    expect(review.ensureReview).toHaveBeenCalledWith("post", 1, { now });
  });

  it("edit_post on a planned post puts it back on its day only once the new text is approved (26/12)", async () => {
    const planned = { ...FREE, code: "li-abc123", scheduledFor: new Date("2026-11-12T00:00:00Z") };
    db.marketingPost.findUnique.mockResolvedValue(planned);
    review.ensureReview.mockResolvedValueOnce({ ok: true, approved: false, reason: "Ton trop vendeur.", points: [], by: "reviewer", fresh: true });
    const r = await call("edit_post", { postId: 1, text: "Texte avec li-abc123 dedans" });
    expect(r.text).toContain("retiré du planning : Ton trop vendeur.");
    const days = () => (db.marketingPost.updateMany.mock.calls as unknown as Array<[{ data: { scheduledFor?: Date | null } }]>).flatMap(([c]) => ("scheduledFor" in c.data ? [c.data.scheduledFor] : []));
    expect(days()).toEqual([null]);
    await call("edit_post", { postId: 1, text: "Texte avec li-abc123 dedans" });
    expect(days()).toEqual([null, null, planned.scheduledFor]);
    db.marketingPost.findUnique.mockReset();
    db.marketingPost.findUnique.mockResolvedValue(null);
  });

  it("promo_codes only switches a code off; creating or activating one is a request for Ben", async () => {
    expect((await call("promo_codes", { action: "create_partner", code: "partner10", label: "P", percent: 10 })).error).toBe(true);
    expect((await call("promo_codes", { action: "activate", code: "partner10" })).error).toBe(true);
    db.promoCode.findUnique.mockResolvedValueOnce({ id: 2, code: "PARTNER10", active: true });
    expect((await call("promo_codes", { action: "deactivate", code: "partner10" })).text).toContain("désactivé");
    expect(db.promoCode.update).toHaveBeenCalledWith({ where: { id: 2 }, data: { active: false } });
  });

  it("cohorts: a started cohort only changes its name", async () => {
    db.cohort.findUnique.mockResolvedValue({ id: 5, program: "cc", name: "Janvier", startsAt: new Date("2026-11-01T00:00:00Z"), endsAt: new Date("2026-12-01T00:00:00Z"), capacity: 10, targetSeats: null, status: "running", _count: { registrations: 4, sessions: 2 } });
    const r = await call("cohorts", { action: "update", cohortId: 5, name: "Janvier (soir)", capacity: 12 });
    expect(r.error).toBe(false);
    expect(db.cohort.update).toHaveBeenCalledWith({ where: { id: 5 }, data: { name: "Janvier (soir)" } });
  });

  it("analyst decisions need a rank that exists", async () => {
    db.analystReport.findUnique.mockResolvedValue({ decisions: {}, output: { bets: [{}, {}] } });
    expect((await call("analyst", { action: "keep", week: "2026-11-09", rank: 3 })).text).toContain("2 orientations");
    expect((await call("analyst", { action: "keep", week: "2026-11-09", rank: 1 })).error).toBe(false);
    expect(db.analystReport.update).toHaveBeenCalledWith({ where: { weekKey: "2026-11-09" }, data: { decisions: { "1": { status: "kept", at: now.toISOString() } } } });
  });

  it("mark_followup_done asks for what it needs", async () => {
    expect((await call("mark_followup_done", { leadId: 3 })).error).toBe(true);
  });

  it("animations edits one scene, checks the storyboard and sends the video back to draft", async () => {
    db.marketingAnimation.findUnique.mockResolvedValue(ANIM);
    const r = await call("animations", { action: "edit", id: 4, sceneIndex: 1, sceneFields: { value: "15 jours" } });
    expect(r.error).toBe(false);
    const data = (db.marketingAnimation.update.mock.calls.at(-1) as unknown as [{ data: { storyboard: string; status: string; blobPathname: null } }])[0].data;
    expect(JSON.parse(data.storyboard).scenes[1].value).toBe("15 jours");
    expect(data.status).toBe("draft");
    expect(data.blobPathname).toBeNull();
    const bad = await call("animations", { action: "edit", id: 4, sceneIndex: 2, sceneFields: { type: "hook", text: "plus de cta" } });
    expect(bad.error).toBe(true);
    expect(bad.text).toContain("appel à l'action");
  });

  it("animations render explains what to set up when the headless render is not configured", async () => {
    db.marketingAnimation.findUnique.mockResolvedValue({ ...ANIM, status: "draft" });
    const r = await call("animations", { action: "render", id: 4 });
    expect(r.error).toBe(true);
    expect(r.text).toContain("GITHUB_RENDER_TOKEN");
  });

  it("a render token opens one animation, for a limited time", () => {
    const token = renderToken(4, now);
    expect(verifyRenderToken(4, token, now)).toBe(true);
    expect(verifyRenderToken(5, token, now)).toBe(false);
    expect(verifyRenderToken(4, token, new Date(now.getTime() + 46 * 60_000))).toBe(false);
    expect(verifyRenderToken(4, "123.abc", now)).toBe(false);
    expect(verifyRenderToken(4, null, now)).toBe(false);
  });

  it("animations shots needs MiniMax, and a render waits for the scenes' clips", async () => {
    const withClip = { ...ANIM, status: "draft", storyboard: JSON.stringify({ scenes: [
      { type: "hook", seconds: 3, text: "Une accroche", keyword: "", clip: 31, shot: "Slow push in on a security manager" },
      { type: "figure", seconds: 3, value: "8 domaines", label: "à relier" },
      { type: "cta", seconds: 3, text: "Faites l'analyse", button: "Je commence", url: "cisspbootcamp.online/scanner" },
    ] }) };
    db.marketingAnimation.findUnique.mockResolvedValue(withClip);
    const shots = await call("animations", { action: "shots", id: 4 });
    expect(shots.error).toBe(true);
    expect(shots.text).toContain("MINIMAX_API_KEY");
    db.marketingVideo.findMany.mockResolvedValue([{ id: 31, status: "processing", error: null, blobPathname: null, prompt: "x" }]);
    const render = await call("animations", { action: "render", id: 4 });
    expect(render.error).toBe(true);
    expect(render.text).toContain("pas encore prêts");
    db.marketingVideo.findMany.mockResolvedValue([]);
  });

  it("animations sets the music without touching the scenes", async () => {
    db.marketingAnimation.findUnique.mockResolvedValue(ANIM);
    const r = await call("animations", { action: "edit", id: 4, music: "dynamique" });
    expect(r.error).toBe(false);
    const data = (db.marketingAnimation.update.mock.calls.at(-1) as unknown as [{ data: { storyboard: string } }])[0].data;
    const story = JSON.parse(data.storyboard);
    expect(story.music).toBe("dynamique");
    expect(story.scenes).toHaveLength(3);
    expect((await call("animations", { action: "edit", id: 4, music: "rock" })).error).toBe(true);
  });
});
