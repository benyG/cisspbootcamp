import { beforeEach, describe, expect, it, vi } from "vitest";

const post = vi.hoisted(() => ({ current: null as null | Record<string, unknown> }));
const db = vi.hoisted(() => ({
  marketingPost: {
    findUnique: vi.fn(async () => post.current),
    update: vi.fn(async ({ data }: { data: Record<string, unknown> }) => { post.current = { ...post.current, ...data }; return {}; }),
  },
  marketingAnimation: { findFirst: vi.fn(async () => null as unknown) },
  actionLog: { count: vi.fn(async () => 0), create: vi.fn(async () => ({})) },
}));
vi.mock("@/lib/db", () => ({ prisma: db }));
vi.mock("@/lib/env", () => ({ env: { NEXT_PUBLIC_APP_URL: "https://x.test", ADMIN_EMAIL: "ben@x.test" } }));
const settings = vi.hoisted(() => ({ value: { mode: "on", maxPerWeek: 3, cert: true, ia: true, voice: true } as Record<string, unknown> }));
const visual = vi.hoisted(() => ({ pickVisual: vi.fn(), loadPublishSettings: vi.fn(async () => settings.value), connectedChannels: vi.fn(async () => ({ linkedin: true, facebook: true, instagram: true }) as Record<string, boolean>) }));
vi.mock("@/lib/cycle/publish-server", () => visual);
vi.mock("@/lib/guardrails-server", () => ({ loadGuardrails: vi.fn(async () => ({ stopped: false, stoppedAt: null, off: [], aiBudgetUsd: 30, pressurePerWeek: 2 })) }));
const reviewer = vi.hoisted(() => ({ ensureReview: vi.fn(async (): Promise<unknown> => ({ ok: true, approved: true, reason: "Clair et exact." })) }));
vi.mock("@/lib/agents/review-server", () => reviewer);
const schedule = vi.hoisted(() => ({ planPost: vi.fn(async () => ({ ok: true, message: "ok" })) }));
vi.mock("@/lib/marketing/schedule", () => schedule);
const mail = vi.hoisted(() => ({ sendEmail: vi.fn(async () => ({ sent: true, id: null })) }));
vi.mock("@/lib/messaging/email", () => mail);

import { produceAndSchedule } from "@/lib/cycle/produce-server";

const now = new Date("2026-12-10T09:00:00Z");
const day = new Date("2026-12-12T00:00:00Z");
const photo = { ok: true, kind: "photo", pick: { media: "photo", why: "Une idée forte.", test: false }, imageId: 41 };

beforeEach(() => {
  vi.clearAllMocks();
  settings.value = { mode: "on", maxPerWeek: 3, cert: true, ia: true, voice: true };
  post.current = { id: 7, text: "Le réflexe du manager face au risque.\n\nhttps://x.test/r/abc", channel: "linkedin", visualBrief: "{}", publishedAt: null, linkedinUrn: null, scheduledFor: null, autoReview: null, cohort: { program: "cissp" } };
  db.marketingAnimation.findFirst.mockResolvedValue(null);
  db.actionLog.count.mockResolvedValue(0);
  visual.pickVisual.mockResolvedValue(photo);
});

describe("produce_and_schedule: one post from its text to its publication (10/12)", () => {
  it("within Ben's autonomy: it is reviewed, the photo is made, the post is scheduled with it, Ben is told", async () => {
    const r = await produceAndSchedule({ postId: 7, day, clientName: "mcp:Claude" }, now);
    expect(r).toMatchObject({ ok: true, state: "scheduled", media: "photo", imageId: 41 });
    expect(reviewer.ensureReview).toHaveBeenCalledWith("post", 7, { now });
    expect(schedule.planPost).toHaveBeenCalledWith(7, day, 41, null);
    expect(db.actionLog.create).toHaveBeenCalledWith({ data: expect.objectContaining({ type: "mcp_autopublish" }) });
    expect(mail.sendEmail).toHaveBeenCalledWith(expect.objectContaining({ subject: expect.stringContaining("Post programmé par un agent") }));
    expect(post.current).toMatchObject({ media: "photo", autoReview: expect.objectContaining({ decision: "scheduled" }) });
  });

  it("without it: the post is made complete but waits for Ben, and the review is not even asked", async () => {
    settings.value = { ...settings.value, mode: "off" };
    const r = await produceAndSchedule({ postId: 7, day, clientName: "mcp:Claude" }, now);
    expect(r).toMatchObject({ ok: true, state: "made", imageId: 41 });
    expect((r as { message: string }).message).toContain("Pilotage › Aujourd");
    expect(reviewer.ensureReview).not.toHaveBeenCalled();
    expect(schedule.planPost).not.toHaveBeenCalled();
  });

  it("respects the audiences and the week's quota", async () => {
    settings.value = { ...settings.value, cert: false };
    expect(await produceAndSchedule({ postId: 7, day, clientName: "a" }, now)).toMatchObject({ state: "made" });
    settings.value = { ...settings.value, cert: true };
    db.actionLog.count.mockResolvedValue(3);
    const r = await produceAndSchedule({ postId: 7, day, clientName: "a" }, now);
    expect(r).toMatchObject({ state: "made" });
    expect((r as { message: string }).message).toContain("quota");
    expect(schedule.planPost).not.toHaveBeenCalled();
  });

  it("makes a video in two calls: rendering first, then scheduled with it", async () => {
    visual.pickVisual.mockResolvedValueOnce({ ok: true, kind: "rendering", pick: { media: "animation", why: "Un raisonnement en étapes.", test: false }, animationId: 12 });
    const first = await produceAndSchedule({ postId: 7, day, media: "animation", clientName: "a" }, now);
    expect(first).toMatchObject({ ok: true, state: "rendering", animationId: 12 });
    expect(visual.pickVisual).toHaveBeenCalledWith(7, "{}", { audience: "cert", media: "animation" }, "linkedin", 0, expect.any(Map), { voice: true });
    visual.pickVisual.mockResolvedValueOnce({ ok: true, kind: "animation", pick: { media: "animation", why: "Vidéo déjà préparée pour ce post.", test: false }, animationId: 12 });
    const second = await produceAndSchedule({ postId: 7, day, media: "animation", clientName: "a" }, now);
    expect(second).toMatchObject({ ok: true, state: "scheduled", animationId: 12 });
    expect(schedule.planPost).toHaveBeenCalledWith(7, day, null, 12);
    // The second call finds the verdict already given for this exact text (lib/agents/review-server.ts).
    expect(reviewer.ensureReview).toHaveBeenCalledTimes(2);
  });

  it("waits for a render already under way rather than starting another", async () => {
    db.marketingAnimation.findFirst.mockResolvedValue({ id: 15 });
    expect(await produceAndSchedule({ postId: 7, day, clientName: "a" }, now)).toMatchObject({ state: "rendering", animationId: 15 });
    expect(visual.pickVisual).not.toHaveBeenCalled();
  });

  it("stops when the review does not approve, before spending on the visual", async () => {
    reviewer.ensureReview.mockResolvedValueOnce({ ok: true, approved: false, reason: "Promesse de réussite." });
    const r = await produceAndSchedule({ postId: 7, day, clientName: "a" }, now);
    expect(r).toMatchObject({ ok: false, error: expect.stringContaining("Promesse de réussite.") });
    expect(visual.pickVisual).not.toHaveBeenCalled();
  });

  it("never publishes WhatsApp alone, and never a post already out or scheduled", async () => {
    post.current = { ...post.current, channel: "whatsapp_status" };
    expect(await produceAndSchedule({ postId: 7, day, clientName: "a" }, now)).toMatchObject({ ok: true, state: "ready" });
    expect(schedule.planPost).not.toHaveBeenCalled();
    post.current = { ...post.current, channel: "linkedin", scheduledFor: day };
    expect(await produceAndSchedule({ postId: 7, day, clientName: "a" }, now)).toMatchObject({ ok: false });
  });
});
