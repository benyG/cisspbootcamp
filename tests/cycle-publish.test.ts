import { beforeEach, describe, expect, it, vi } from "vitest";

import { planDate, publishCandidates, resolvePublishSettings, screenPost } from "@/lib/cycle/publish";
import type { PlanItem } from "@/lib/cycle/rules";

const item = (over: Partial<PlanItem>): PlanItem => ({ id: "p1", day: 3, title: "Post", kind: "post", audience: "cert", channel: "linkedin", objectiveKeys: [], autonomy: "agent", priority: 2, details: "", topic: "Le risque", status: "drafted", postIds: [7], ...over });

describe("screenPost", () => {
  const ok = "Un manager CISSP ne commence pas par l’outil. Il commence par le risque métier.\n\nEt vous, par quoi commencez-vous ?";
  it("lets an ordinary post through", () => {
    expect(screenPost(ok, "cert")).toEqual([]);
    expect(screenPost("Automatiser une tâche, c’est d’abord la décrire. Bénéfice : une heure par jour.", "ia")).toEqual([]);
  });
  it("stops money, urgency, promises and official questions", () => {
    expect(screenPost(`${ok}\nTarif : 450 USD.`, "cert")).toHaveLength(1);
    expect(screenPost(`${ok}\nCode promo NOEL.`, "cert")).toHaveLength(1);
    expect(screenPost(`${ok}\nPlus que 3 places !`, "cert")).toHaveLength(1);
    expect(screenPost(`${ok}\nRéussite garantie.`, "cert")).toHaveLength(1);
    expect(screenPost(`${ok}\n92 % de réussite chez nos candidats`, "cert").length).toBeGreaterThan(0);
    expect(screenPost(`${ok}\nNos vraies questions d’examen.`, "cert")).toHaveLength(1);
  });
  it("keeps Ben's name off the Bâtisseur IA side only", () => {
    expect(screenPost("Ben vous montre comment automatiser.", "ia")).toHaveLength(1);
    expect(screenPost("Ben vous explique le domaine 1.", "cert")).toEqual([]);
    expect(screenPost("En partenariat avec Anthropic.", "ia")).toHaveLength(1);
  });
  it("checks LinkedIn's length and empty text", () => {
    expect(screenPost("a".repeat(3001), "cert")[0]).toContain("Trop long");
    expect(screenPost("  ", "cert")).toEqual(["Texte vide."]);
  });
});

describe("publishCandidates", () => {
  const on = resolvePublishSettings({ mode: "on", maxPerWeek: 2 });
  const plan = [item({}), item({ id: "p2", day: 1 }), item({ id: "p3", day: 4, priority: 1 }), item({ id: "p4", day: 5, audience: "ia" }), item({ id: "p5", day: 4, status: "planned" }), item({ id: "p6", day: 4, autonomy: "ben" }), item({ id: "p7", day: 4, channel: "whatsapp_status" }), item({ id: "p8", day: 4, postIds: [] })];

  it("defaults to off", () => {
    expect(resolvePublishSettings(undefined)).toEqual({ mode: "off", maxPerWeek: 3, cert: true, ia: true, voice: true });
    expect(publishCandidates(plan, 2, resolvePublishSettings({}), 0)).toEqual([]);
  });
  it("takes the system's written LinkedIn and WhatsApp posts due after today, earliest first, within the quota", () => {
    expect(publishCandidates([item({ id: "w", day: 4, channel: "whatsapp_group" })], 2, on, 0).map((p) => p.id)).toEqual(["w"]);
    expect(publishCandidates(plan, 2, on, 0).map((p) => p.id)).toEqual(["p1", "p3"]);
    expect(publishCandidates(plan, 2, on, 1).map((p) => p.id)).toEqual(["p1"]);
    expect(publishCandidates(plan, 2, on, 2)).toEqual([]);
  });
  it("respects the audiences Ben allowed", () => {
    expect(publishCandidates(plan, 4, resolvePublishSettings({ mode: "on", maxPerWeek: 5, ia: false }), 0)).toEqual([]);
    expect(publishCandidates(plan, 4, resolvePublishSettings({ mode: "on", maxPerWeek: 5, cert: false }), 0).map((p) => p.id)).toEqual(["p4"]);
  });
  it("dates a plan day", () => {
    expect(planDate("2026-12-07", 3).toISOString()).toBe("2026-12-10T00:00:00.000Z");
  });
});

// --- The run --------------------------------------------------------------------------

const store = vi.hoisted(() => ({ settings: {} as Record<string, unknown>, cycle: null as null | Record<string, unknown>, posts: {} as Record<number, Record<string, unknown>>, animations: {} as Record<number, { status: string; blobPathname: string | null; renderRequestedAt: Date | null }> }));
const db = vi.hoisted(() => ({
  siteSetting: { findUnique: vi.fn(async ({ where }: { where: { key: string } }) => (where.key === "cycle_publish" ? { value: store.settings } : null)), upsert: vi.fn(async () => ({})) },
  weeklyCycle: {
    findUnique: vi.fn(async () => (store.cycle ? { id: 1, status: "active", createdAt: new Date(), updatedAt: new Date(), ...store.cycle } : null)),
    update: vi.fn(async ({ data }: { data: Record<string, unknown> }) => { store.cycle = { ...store.cycle, ...data }; return {}; }),
  },
  marketingPost: {
    findUnique: vi.fn(async ({ where }: { where: { id: number } }) => store.posts[where.id] ?? null),
    findMany: vi.fn(async ({ where }: { where: { id: { in: number[] } } }) => where.id.in.map((id) => store.posts[id]).filter(Boolean)),
    update: vi.fn(async ({ where, data }: { where: { id: number }; data: Record<string, unknown> }) => { store.posts[where.id] = { ...store.posts[where.id], ...data }; return {}; }),
  },
  marketingImage: { findFirst: vi.fn(async () => ({ id: 41 }) as { id: number } | null) },
  marketingAnimation: {
    findFirst: vi.fn(async () => null as { id: number } | null),
    findUnique: vi.fn(async ({ where }: { where: { id: number } }) => store.animations[where.id] ?? null),
  },
  // The videos the Copywriter ordered for its posts, not finished yet.
  agentTask: { findMany: vi.fn(async () => [] as Array<{ parentId: number }>) },
  actionLog: { create: vi.fn(async () => ({})) },
}));
vi.mock("@/lib/db", () => ({ prisma: db }));
const linkedinStatus = vi.hoisted(() => vi.fn(async () => ({ state: "connected" as string, name: "Ben", expiresAt: new Date(), expiresSoon: false })));
vi.mock("@/lib/linkedin", () => ({ linkedinStatus }));
const metaStatus = vi.hoisted(() => vi.fn(async () => ({ state: "not_configured" }) as { state: string; page?: string; instagram?: string | null }));
vi.mock("@/lib/meta", () => ({ metaStatus }));
const generatePostVisual = vi.hoisted(() => vi.fn(async () => ({ ok: true as const, images: [{ id: 55, headline: "", createdAt: "" }] })));
vi.mock("@/lib/admin-ops/content", () => ({ generatePostVisual }));
const minimaxEnabled = vi.hoisted(() => vi.fn(() => true));
vi.mock("@/lib/minimax", () => ({ minimaxEnabled }));
vi.mock("@/lib/marketing/data", () => ({ postResults: vi.fn(async () => []) }));
const headlessRenderEnabled = vi.hoisted(() => vi.fn(() => false));
// « Produire la vidéo finale » (11/12): storyboard, shots, voice and render chained by the app.
const produceFinalVideo = vi.hoisted(() => vi.fn(async (input: { postId: number; voice?: boolean; footage?: boolean }) => { void input; store.animations[90] = { status: "rendering", blobPathname: null, renderRequestedAt: new Date("2026-12-08T06:10:00Z") }; return { ok: true as const, animation: { id: 90 }, state: "rendering" as const, message: "" }; }));
vi.mock("@/lib/marketing/motion/server", () => ({ RENDER_GIVE_UP_MINUTES: 30, produceFinalVideo, headlessRenderEnabled }));
const planPost = vi.hoisted(() => vi.fn(async (id: number, day: Date) => { store.posts[id] = { ...store.posts[id], scheduledFor: day }; return { ok: true as const, message: "ok" }; }));
vi.mock("@/lib/marketing/schedule", () => ({ planPost }));
const sendEmail = vi.hoisted(() => vi.fn(async () => ({ sent: true, id: "e" })));
vi.mock("@/lib/messaging/email", () => ({ sendEmail }));
const ensureReview = vi.hoisted(() => vi.fn(async (kind: string, id: number): Promise<unknown> => (void kind, void id, { ok: true, approved: true, reason: "Conforme." })));
vi.mock("@/lib/agents/review-server", () => ({ ensureReview }));
const publisher = vi.hoisted(() => ({ value: "site" }));
vi.mock("@/lib/publishing/publisher", () => ({ loadPublisher: vi.fn(async () => ({ publisher: publisher.value, hour: 9 })) }));

import { runAutoPublish } from "@/lib/cycle/publish-server";

// Tuesday 8 December 2026: day 1 of the week of Monday 7 December.
const NOW = new Date("2026-12-08T06:10:00Z");
const BRIEF = JSON.stringify({ format: "carré", scene: "Une responsable sécurité devant un tableau de risques, lumière du matin.", onScreenText: "Le risque d’abord", direction: "" });
const post = (id: number, text: string, channel = "linkedin") => ({ id, text, channel, publishedAt: null, linkedinUrn: null, scheduledFor: null, publishError: null, autoReview: null, visualBrief: BRIEF });

beforeEach(() => {
  vi.clearAllMocks();
  publisher.value = "site";
  ensureReview.mockImplementation(async () => ({ ok: true, approved: true, reason: "Conforme." }));
  minimaxEnabled.mockReturnValue(true);
  headlessRenderEnabled.mockReturnValue(false);
  db.marketingAnimation.findFirst.mockResolvedValue(null);
  store.animations = {};
  db.marketingImage.findFirst.mockResolvedValue({ id: 41 });
  linkedinStatus.mockResolvedValue({ state: "connected", name: "Ben", expiresAt: new Date(), expiresSoon: false });
  store.settings = { mode: "on", maxPerWeek: 3 };
  store.cycle = {
    weekKey: "2026-12-07", mode: "on", frame: {}, model: "m", measurements: {}, reviews: null, report: null,
    output: { summary: "", objectives: [], strategy: { diagnosis: "", priorities: [], channels: [], contentMix: "", budget: "", risks: [] }, communication: { keyMessage: "", themes: [] }, plan: [] },
    plan: [item({ id: "p1", day: 2, postIds: [7] }), item({ id: "p2", day: 3, postIds: [8] }), item({ id: "p3", day: 4, postIds: [9] }), item({ id: "p4", day: 1, postIds: [10] })],
  };
  store.posts = { 7: post(7, "Le réflexe du manager : le risque d’abord."), 8: post(8, "Dernières places pour janvier !"), 9: post(9, "Gouvernance : qui décide ?"), 10: post(10, "Aujourd’hui même.") };
});

describe("runAutoPublish", () => {
  it("schedules what passes, leaves the rest to Ben, notes the plan and e-mails him once", async () => {
    ensureReview.mockImplementation(async (_kind, id) => ({ ok: true, approved: id !== 9, reason: id === 9 ? "Ton trop vendeur." : "Conforme." }));
    const r = await runAutoPublish(NOW);
    expect(r).toEqual({ ok: true, scheduled: 1, ready: 0, producing: 0, escalated: 2 });
    expect(store.posts[7]!.media).toBe("photo");
    expect(planPost).toHaveBeenCalledTimes(1);
    expect(planPost).toHaveBeenCalledWith(7, new Date("2026-12-09T00:00:00Z"), 41, null);
    // The urgency post never reached the reviewer; today's post (p4) was not a candidate.
    expect([...new Set(ensureReview.mock.calls.map((c) => c[1]))]).toEqual([7, 9]);
    expect(store.posts[8]!.autoReview).toMatchObject({ decision: "escalated" });
    expect(store.posts[9]!.autoReview).toMatchObject({ decision: "escalated", reason: "Ton trop vendeur." });
    expect(store.posts[10]!.autoReview).toBeNull();
    const notes = (store.cycle!.plan as PlanItem[]).map((p) => p.note ?? "");
    expect(notes[0]).toContain("Programmé par le système");
    expect(notes[1]).toContain("Urgence");
    expect(sendEmail).toHaveBeenCalledTimes(1);
    // A second run looks at nothing again.
    ensureReview.mockClear();
    expect(await runAutoPublish(NOW)).toMatchObject({ scheduled: 0 });
    expect(ensureReview).not.toHaveBeenCalled();
  });

  it("makes the visual when there is none, and never sends a post without one", async () => {
    db.marketingImage.findFirst.mockResolvedValue(null);
    store.posts[8] = post(8, "Gouvernance : qui tranche ?");
    store.posts[9] = { ...post(9, "Le registre des risques."), visualBrief: "{}" };
    const r = await runAutoPublish(NOW);
    expect(generatePostVisual).toHaveBeenCalledWith(expect.objectContaining({ postId: 7, scene: expect.stringContaining("tableau de risques"), headline: "Le risque d’abord" }));
    expect(planPost).toHaveBeenCalledWith(7, new Date("2026-12-09T00:00:00Z"), 55, null);
    expect(store.posts[9]!.autoReview).toMatchObject({ decision: "escalated", reason: expect.stringContaining("jamais de post sans visuel") });
    expect(r).toMatchObject({ scheduled: 2, escalated: 1 });
    // No MiniMax: nothing goes out without its visual.
    minimaxEnabled.mockReturnValue(false);
    store.posts[7] = post(7, "Autre texte.");
    planPost.mockClear();
    await runAutoPublish(NOW);
    expect(planPost).not.toHaveBeenCalled();
  });

  it("prepares WhatsApp posts complete for Ben, and still does while LinkedIn is down", async () => {
    linkedinStatus.mockResolvedValue({ state: "expired", name: "Ben", expiresAt: new Date(), expiresSoon: false });
    store.cycle!.plan = [item({ id: "p1", day: 2, postIds: [7] }), item({ id: "w1", day: 3, channel: "whatsapp_status", postIds: [11] })];
    store.posts[11] = post(11, "Statut : le risque avant l’outil.", "whatsapp_status");
    const r = await runAutoPublish(NOW);
    expect(r).toMatchObject({ scheduled: 0, ready: 1 });
    expect(planPost).not.toHaveBeenCalled();
    expect(store.posts[11]!.autoReview).toMatchObject({ decision: "ready", media: "photo", day: "2026-12-10" });
    expect(store.posts[7]!.autoReview).toBeNull();
    expect((store.cycle!.plan as PlanItem[])[1]!.note).toContain("Prêt à publier par vous sur Statut WhatsApp");
    expect(sendEmail).toHaveBeenCalledWith(expect.objectContaining({ subject: "1 prêt(s) à publier par vous" }));
  });

  it("makes the video the plan chose, then schedules it once rendered", async () => {
    db.marketingImage.findFirst.mockResolvedValue(null);
    headlessRenderEnabled.mockReturnValue(true);
    store.cycle!.plan = [item({ id: "p1", day: 3, postIds: [7], media: "animation" })];
    const first = await runAutoPublish(NOW);
    expect(first).toMatchObject({ scheduled: 0, producing: 1 });
    // The same chain as « Produire la vidéo finale », with the voice-over.
    expect(produceFinalVideo).toHaveBeenCalledWith(expect.objectContaining({ postId: 7, format: "portrait", voice: true }));
    expect(store.posts[7]!.autoReview).toMatchObject({ decision: "producing", animationId: 90, media: "animation", mediaWhy: expect.stringContaining("Choix éditorial") });
    // Still rendering an hour later... no, 10 minutes later: it waits.
    expect(await runAutoPublish(new Date("2026-12-08T06:20:00Z"))).toMatchObject({ producing: 1, scheduled: 0 });
    // Rendered: it is scheduled with its video.
    store.animations[90] = { status: "ready", blobPathname: "motion/90.mp4", renderRequestedAt: null };
    const done = await runAutoPublish(new Date("2026-12-08T07:10:00Z"));
    expect(done).toMatchObject({ scheduled: 1, producing: 0 });
    expect(planPost).toHaveBeenCalledWith(7, new Date("2026-12-10T00:00:00Z"), null, 90);
    expect(store.posts[7]!.autoReview).toMatchObject({ decision: "scheduled", media: "animation" });
  });

  it("makes a LinkedIn carousel from the same render, and sends the video if the pages are missing", async () => {
    db.marketingImage.findFirst.mockResolvedValue(null);
    headlessRenderEnabled.mockReturnValue(true);
    store.cycle!.plan = [item({ id: "p1", day: 3, postIds: [7], media: "carousel" }), item({ id: "w1", day: 3, postIds: [11], channel: "whatsapp_group", media: "carousel" })];
    store.posts[11] = post(11, "Groupe : la méthode en quatre temps.", "whatsapp_group");
    await runAutoPublish(NOW);
    expect(store.posts[7]!.autoReview).toMatchObject({ decision: "producing", media: "carousel" });
    // No carousel outside LinkedIn: the WhatsApp post gets a video or a photo instead.
    expect((store.posts[11]!.autoReview as { media: string }).media).not.toBe("carousel");
    // A voice for the video only: the carousel is read, not heard.
    expect(produceFinalVideo.mock.calls.map((c) => c[0].voice).filter(Boolean)).toHaveLength(1);
    store.animations[90] = { status: "ready", blobPathname: "motion/90.mp4", renderRequestedAt: null, carouselPathname: "motion/90.pdf" } as never;
    await runAutoPublish(new Date("2026-12-08T07:10:00Z"));
    expect(store.posts[7]!).toMatchObject({ media: "carousel", autoReview: { decision: "scheduled", media: "carousel" } });
  });

  it("falls back to a photo when the video fails, never to text alone", async () => {
    db.marketingImage.findFirst.mockResolvedValue(null);
    headlessRenderEnabled.mockReturnValue(true);
    store.cycle!.plan = [item({ id: "p1", day: 3, postIds: [7], media: "animation" })];
    await runAutoPublish(NOW);
    store.animations[90] = { status: "failed", blobPathname: null, renderRequestedAt: null };
    const r = await runAutoPublish(new Date("2026-12-08T07:10:00Z"));
    expect(r).toMatchObject({ scheduled: 1 });
    expect(generatePostVisual).toHaveBeenCalled();
    expect(planPost).toHaveBeenCalledWith(7, new Date("2026-12-10T00:00:00Z"), 55, null);
    expect(store.posts[7]!.autoReview).toMatchObject({ decision: "scheduled", media: "photo", mediaWhy: expect.stringContaining("photo de marque à la place") });
  });

  it("schedules on Instagram once Facebook and Instagram are connected (lot 8)", async () => {
    store.cycle!.plan = [item({ id: "i1", day: 3, postIds: [12], channel: "instagram" })];
    store.posts[12] = post(12, "Le risque d’abord, avant l’outil.", "instagram");
    expect(await runAutoPublish(NOW)).toMatchObject({ scheduled: 0 });
    expect(store.posts[12]!.autoReview).toBeNull();
    metaStatus.mockResolvedValueOnce({ state: "connected", page: "CISSP Bootcamp", instagram: "cisspbootcamp" });
    expect(await runAutoPublish(NOW)).toMatchObject({ scheduled: 1 });
    expect(planPost).toHaveBeenCalledWith(12, new Date("2026-12-10T00:00:00Z"), 41, null);
  });

  it("while EBOS publishes, needs no connection of this site (26/12)", async () => {
    publisher.value = "ebos";
    linkedinStatus.mockResolvedValue({ state: "expired", name: "Ben", expiresAt: new Date(), expiresSoon: false });
    store.cycle!.plan = [item({ id: "p1", day: 2, postIds: [7] }), item({ id: "i1", day: 3, postIds: [12], channel: "instagram" })];
    store.posts[12] = post(12, "Le risque d’abord, avant l’outil.", "instagram");
    expect(await runAutoPublish(NOW)).toMatchObject({ scheduled: 2 });
    expect(linkedinStatus).not.toHaveBeenCalled();
    expect(metaStatus).not.toHaveBeenCalled();
  });

  it("waits for the video its author ordered, and reads again a post the reviewer could not answer for", async () => {
    store.cycle!.plan = [item({ id: "t12", day: 2, postIds: [7] })];
    db.agentTask.findMany.mockResolvedValueOnce([{ parentId: 12 }]);
    expect(await runAutoPublish(NOW)).toMatchObject({ scheduled: 0, escalated: 0 });
    ensureReview.mockResolvedValueOnce({ ok: false, error: "Budget IA atteint." });
    expect(await runAutoPublish(NOW)).toMatchObject({ scheduled: 0, escalated: 0 });
    expect(store.posts[7]!.autoReview).toBeNull();
    expect(await runAutoPublish(NOW)).toMatchObject({ scheduled: 1 });
  });

  it("does nothing when off or in trial", async () => {
    store.settings = { mode: "off" };
    expect(await runAutoPublish(NOW)).toMatchObject({ skipped: "Publication autonome arrêtée." });
    store.settings = { mode: "on" };
    store.cycle!.mode = "trial";
    expect(await runAutoPublish(NOW)).toMatchObject({ skipped: expect.stringContaining("essai") });
    expect(planPost).not.toHaveBeenCalled();
  });

  it("never touches a post Ben already scheduled or unscheduled", async () => {
    store.posts[7] = { ...store.posts[7]!, autoReview: { decision: "scheduled", reason: "x", at: "" }, scheduledFor: null };
    store.posts[9] = { ...store.posts[9]!, scheduledFor: new Date("2026-12-11T00:00:00Z") };
    await runAutoPublish(NOW);
    expect(planPost).not.toHaveBeenCalled();
  });
});
