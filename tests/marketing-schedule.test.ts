import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  marketingPost: { findMany: vi.fn<(a?: unknown) => Promise<unknown[]>>(async () => []), update: vi.fn(async () => ({})), updateMany: vi.fn(async () => ({ count: 1 })), count: vi.fn(async () => 0), findFirst: vi.fn(async () => null as unknown), create: vi.fn(async () => ({})) },
  marketingImage: { findFirst: vi.fn(async () => null as unknown) },
  marketingAnimation: { findFirst: vi.fn(async () => null as unknown) },
  cohort: { findMany: vi.fn<(a?: unknown) => Promise<unknown[]>>(async () => []) },
  siteSetting: { findUnique: vi.fn(async () => null as unknown) },
  actionLog: { create: vi.fn(async () => ({})), findMany: vi.fn<(a?: unknown) => Promise<unknown[]>>(async () => []) },
  // The registry as the explicit migration leaves it: the platform's accounts, with CISSP's and Bâtisseur IA's legacy uses proposed.
  publishingAccount: { findUnique: vi.fn(async ({ where }: { where: { ref: string } }) => ({ ref: where.ref, network: where.ref.split(":")[0], owner: "platform", mode: "local", present: true, grants: [{ brandId: "cissp", state: "proposed" }, { brandId: "ia", state: "proposed" }] }) as unknown) },
  socialConnection: { findUnique: vi.fn(async () => null as unknown) },
}));
vi.mock("@/lib/db", () => ({ prisma: db }));
vi.mock("@/lib/publishing/server", () => ({ syncRegistry: vi.fn(async () => undefined) }));
const li = vi.hoisted(() => ({ publishOnLinkedin: vi.fn(async () => ({ urn: "urn:li:share:1", url: "https://linkedin.test/1" })) }));
vi.mock("@/lib/linkedin", () => li);
const meta = vi.hoisted(() => ({ publishOnFacebook: vi.fn(async () => ({ id: "fb_1" })), publishOnInstagram: vi.fn(async () => ({ id: "ig_1" })) }));
vi.mock("@/lib/meta", () => meta);
vi.mock("@/lib/minimax", () => ({ readBytes: vi.fn(async () => new Uint8Array([1])) }));
const mail = vi.hoisted(() => ({ sendEmail: vi.fn<(i: { to: string; subject: string; text: string }) => Promise<{ sent: boolean; id: null }>>(async () => ({ sent: true, id: null })) }));
vi.mock("@/lib/messaging/email", () => mail);
vi.mock("@/lib/env", () => ({ env: { NEXT_PUBLIC_APP_URL: "https://x.test", ADMIN_EMAIL: "ben@x.test", LINKEDIN_CLIENT_ID: "li-app", META_APP_ID: "meta-app" } }));
const rhythm = vi.hoisted(() => ({ generateRhythmDrafts: vi.fn(async () => ({ ok: true as const, count: 3, topic: "Le temps perdu dans WhatsApp" })), RHYTHM_EVERY_DAYS: 6, RHYTHM_POSTS_PER_WEEK: 3 }));
vi.mock("@/lib/marketing/rhythm", () => rhythm);

const spgState = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("@/lib/publishing/spg", async (orig) => ({ ...(await orig<typeof import("@/lib/publishing/spg")>()), spgClient: () => spgState.client }));

import { SpgError, simulatedSpg } from "@/lib/publishing/spg";
import { isDue, publishDuePosts, scheduleDay, syncSpgPosts } from "@/lib/marketing/schedule";
import { planContent, runContent } from "@/lib/playbooks/content";

const now = new Date("2026-11-12T05:30:00Z");
const post = (over: Record<string, unknown> = {}) => ({ id: 4, cohortId: 3, channel: "linkedin", media: null, scheduledAnimationId: null, text: "Mini-cas : le budget sécurité\n\nhttps://x.test/?utm_content=li-abc123", scheduledFor: new Date("2026-11-12T00:00:00Z"), scheduledImageId: null, publishedAt: null, linkedinUrn: null, publishError: null, ...over });

describe("planned LinkedIn publication (lot 7)", () => {
  beforeEach(() => vi.clearAllMocks());

  it("accepts today or a later day, never a past one", () => {
    expect(scheduleDay("2026-11-12", now)?.toISOString()).toBe("2026-11-12T00:00:00.000Z");
    expect(scheduleDay("2026-11-11", now)).toBeNull();
    expect(scheduleDay("12/11/2026", now)).toBeNull();
    expect(isDue(post(), now)).toBe(true);
    expect(isDue(post({ scheduledFor: new Date("2026-11-13T00:00:00Z") }), now)).toBe(false);
    expect(isDue(post({ publishError: "refus" }), now)).toBe(false);
  });

  it("publishes the posts whose day has come, with their image", async () => {
    db.marketingPost.findMany.mockResolvedValue([post({ scheduledImageId: 9 })]);
    db.marketingImage.findFirst.mockResolvedValue({ id: 9, postId: 4, imagePathname: "x.png", headline: "Budget" });
    expect(await publishDuePosts(now)).toBe(1);
    expect(li.publishOnLinkedin).toHaveBeenCalledWith(expect.objectContaining({ image: expect.objectContaining({ alt: "Budget" }) }));
    expect(db.marketingPost.update).toHaveBeenCalledWith({ where: { id: 4 }, data: expect.objectContaining({ publishError: null, linkedinUrn: "urn:li:share:1", autoDraft: false }) });
  });

  it("claims a post before publishing: another tick that took it first means no second publication (EBOS P0-1)", async () => {
    db.marketingPost.findMany.mockResolvedValue([post({ scheduledImageId: 9 })]);
    db.marketingImage.findFirst.mockResolvedValue({ id: 9, postId: 4, imagePathname: "x.png", headline: "Budget" });
    db.marketingPost.updateMany.mockResolvedValueOnce({ count: 0 });
    expect(await publishDuePosts(now)).toBe(0);
    expect(li.publishOnLinkedin).not.toHaveBeenCalled();
    // The claim leaves an « unknown outcome » note if the function dies, so nothing is retried blindly.
    expect(db.marketingPost.updateMany).toHaveBeenCalledWith({ where: { id: 4, publishedAt: null, linkedinUrn: null, publishError: null, spgMissionId: null }, data: { publishError: expect.stringContaining("Issue incertaine") } });
  });

  it("does not send a post whose brand Ben refused on the account, and keeps the refusal as a sure failure (publishing port, step 2)", async () => {
    db.marketingPost.findMany.mockResolvedValue([post({ cohortId: null })]);
    db.publishingAccount.findUnique.mockResolvedValueOnce({ ref: "linkedin:platform", network: "linkedin", owner: "platform", mode: "local", present: true, grants: [{ brandId: "cissp", state: "refused" }] });
    expect(await publishDuePosts(now)).toBe(0);
    expect(li.publishOnLinkedin).not.toHaveBeenCalled();
    expect(db.marketingPost.update).toHaveBeenCalledWith({ where: { id: 4 }, data: { publishError: expect.stringContaining("Rien n'a été envoyé sur linkedin") } });
    expect(db.marketingPost.update).not.toHaveBeenCalledWith({ where: { id: 4 }, data: { publishError: expect.stringContaining("Issue incertaine") } });
  });

  it("notes the exact file of a post handed to the SPG, for the removal order that follows", async () => {
    vi.stubEnv("SPG_POLICY_ID", "pol-formations");
    vi.stubEnv("SPG_POLICY_VERSION", "1.0.0");
    vi.stubEnv("SPG_CAMPAIGNS", JSON.stringify({ cissp: "cmp-cissp-essai" }));
    spgState.client = simulatedSpg([{ account_id: "acc-li-cissp", network: "linkedin", label: "LinkedIn (synthétique)", status: "active", mode: "delegated", brands: [{ brand_id: "cissp", formats: ["image"] }] }]);
    db.marketingPost.findMany.mockResolvedValueOnce([post({ cohortId: null, scheduledImageId: 9 })]).mockResolvedValueOnce([]);
    db.marketingImage.findFirst.mockResolvedValue({ id: 9, postId: 4, imagePathname: "x.png", headline: "Budget" });
    db.publishingAccount.findUnique.mockResolvedValueOnce({ ref: "linkedin:platform", network: "linkedin", owner: "platform", mode: "delegated", present: true, grants: [{ brandId: "cissp", state: "granted" }] });
    expect(await publishDuePosts(now)).toBe(1);
    expect(db.marketingPost.update).toHaveBeenCalledWith({ where: { id: 4 }, data: { publishError: null, spgMissionId: "pub-formations-post-4" } });
    expect(db.actionLog.create).toHaveBeenCalledWith({ data: { type: "spg_media_handed", payload: { assetRef: "formations:image/9", pathname: "x.png" } } });
    spgState.client = null;
    vi.unstubAllEnvs();
  });

  it("publishes on Facebook and Instagram too, with the image or the video (lot 8)", async () => {
    db.marketingPost.findMany.mockResolvedValue([post({ id: 5, channel: "facebook", scheduledImageId: 9 }), post({ id: 6, channel: "instagram", scheduledAnimationId: 12, media: "animation" })]);
    db.marketingImage.findFirst.mockResolvedValue({ id: 9, postId: 5, imagePathname: "x.png", headline: "Budget" });
    db.marketingAnimation.findFirst.mockResolvedValue({ title: "Le risque", blobPathname: "marketing/animations/12-a.mp4", carouselPathname: null });
    expect(await publishDuePosts(now)).toBe(2);
    expect(meta.publishOnFacebook).toHaveBeenCalledWith({ text: expect.any(String), media: { kind: "image", bytes: expect.any(Uint8Array) } }, now);
    expect(meta.publishOnInstagram).toHaveBeenCalledWith({ text: expect.any(String), media: { kind: "video", pathname: "marketing/animations/12-a.mp4" } }, now);
    expect(li.publishOnLinkedin).not.toHaveBeenCalled();
    expect(db.marketingPost.update).toHaveBeenCalledWith({ where: { id: 6 }, data: expect.objectContaining({ linkedinUrn: null, media: "animation" }) });
  });

  it("keeps a refusal on the post and tells Ben once", async () => {
    db.marketingPost.findMany.mockResolvedValue([post()]);
    li.publishOnLinkedin.mockRejectedValueOnce(new Error("Jeton LinkedIn expiré"));
    expect(await publishDuePosts(now)).toBe(0);
    expect(db.marketingPost.update).toHaveBeenCalledWith({ where: { id: 4 }, data: { publishError: "Jeton LinkedIn expiré" } });
    expect(mail.sendEmail.mock.calls[0]![0].text).toContain("https://x.test/admin/marketing?cohorte=3");
  });
});

describe("a post the SPG failed, then relaunched in EBOS", () => {
  const refusal = { outcome: "failed_permanent", public_url: null, provider_post_ref: null };
  const says = (status: string, results: unknown[]) => { spgState.client = { submit: vi.fn(), mission: vi.fn(async () => ({ status })), results: vi.fn(async () => results) }; };
  const held = (publishError: string | null) => ({ id: 4, spgMissionId: "pub-formations-post-4", publishError });
  beforeEach(() => { vi.clearAllMocks(); db.marketingPost.findMany.mockReset().mockResolvedValue([]); db.actionLog.findMany.mockResolvedValue([]); });
  afterEach(() => { spgState.client = null; db.actionLog.findMany.mockResolvedValue([]); });

  it("notes the failure, so the post is read for 7 days more", async () => {
    db.marketingPost.findMany.mockResolvedValueOnce([held(null)]);
    says("failed", [refusal]);
    expect(await syncSpgPosts(now)).toBe(1);
    expect(db.actionLog.create).toHaveBeenCalledWith({ data: { type: "spg_post_failed", payload: { postId: 4 } } });
    expect(db.actionLog.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { type: "spg_post_failed", createdAt: { gte: new Date(now.getTime() - 7 * 86_400_000) } } }));
  });

  it("waits again while it is sent, is published with its address, and changes nothing while still failed", async () => {
    const read = () => { db.actionLog.findMany.mockResolvedValueOnce([{ payload: { postId: 4 } }, { payload: { postId: 4 } }]); db.marketingPost.findMany.mockResolvedValueOnce([]).mockResolvedValueOnce([held("échec")]); };
    read();
    says("failed", [refusal]);
    expect(await syncSpgPosts(now)).toBe(0);
    expect(db.marketingPost.update).not.toHaveBeenCalled();
    read();
    says("queued", [refusal]);
    expect(await syncSpgPosts(now)).toBe(1);
    expect(db.marketingPost.update).toHaveBeenLastCalledWith({ where: { id: 4 }, data: { publishError: null } });
    read();
    says("published", [refusal, { outcome: "published", public_url: "https://instagram.com/p/abc", provider_post_ref: "abc" }]);
    expect(await syncSpgPosts(now)).toBe(1);
    expect(db.marketingPost.update).toHaveBeenLastCalledWith({ where: { id: 4 }, data: { publishedAt: now, linkedinUrn: "https://instagram.com/p/abc", publishError: null } });
  });
});

describe("a post EBOS did not answer for", () => {
  const held = { id: 4, spgMissionId: "pub-formations-post-4", publishError: null, channel: "linkedin", text: "Mini-cas", cohortId: null };
  beforeEach(() => { vi.clearAllMocks(); db.marketingPost.findMany.mockReset().mockResolvedValue([]); db.actionLog.findMany.mockResolvedValue([]); });
  afterEach(() => { spgState.client = null; vi.unstubAllEnvs(); });

  it("follows its mission instead of failing, and is not read in the same pass", async () => {
    vi.stubEnv("SPG_POLICY_ID", "pol-formations");
    vi.stubEnv("SPG_POLICY_VERSION", "1.0.0");
    vi.stubEnv("SPG_CAMPAIGNS", JSON.stringify({ cissp: "cmp-cissp-essai" }));
    const sim = simulatedSpg([{ account_id: "acc-li-cissp", network: "linkedin", label: "LinkedIn (synthétique)", status: "active", mode: "delegated", brands: [{ brand_id: "cissp", formats: ["text"] }] }]);
    const mission = vi.fn(async () => { throw new SpgError(404, "introuvable"); });
    spgState.client = { ...sim, submit: async () => { throw new SpgError(0, "SPG injoignable : délai dépassé"); }, mission };
    db.marketingPost.findMany.mockResolvedValueOnce([post({ cohortId: null })]).mockResolvedValueOnce([held]);
    db.publishingAccount.findUnique.mockResolvedValueOnce({ ref: "linkedin:platform", network: "linkedin", owner: "platform", mode: "delegated", present: true, grants: [{ brandId: "cissp", state: "granted" }] });
    expect(await publishDuePosts(now)).toBe(1);
    expect(db.marketingPost.update).toHaveBeenCalledTimes(1);
    expect(db.marketingPost.update).toHaveBeenCalledWith({ where: { id: 4 }, data: { publishError: null, spgMissionId: "pub-formations-post-4" } });
    expect(mission).not.toHaveBeenCalled();
    expect(mail.sendEmail).not.toHaveBeenCalled();
    expect(li.publishOnLinkedin).not.toHaveBeenCalled();
  });

  it("says so, and can be scheduled again, when EBOS never received it", async () => {
    db.marketingPost.findMany.mockResolvedValueOnce([held]);
    spgState.client = { mission: vi.fn(async () => { throw new SpgError(404, "introuvable"); }), results: vi.fn(async () => { throw new SpgError(404, "introuvable"); }) };
    expect(await syncSpgPosts(now)).toBe(1);
    expect(db.marketingPost.update).toHaveBeenCalledWith({ where: { id: 4 }, data: { publishError: expect.stringContaining("n'a pas reçu"), spgMissionId: null } });
    expect(mail.sendEmail).toHaveBeenCalledTimes(1);
  });

  it("keeps waiting while EBOS cannot be read", async () => {
    db.marketingPost.findMany.mockResolvedValueOnce([held]);
    spgState.client = { mission: vi.fn(async () => { throw new SpgError(503, "indisponible"); }), results: vi.fn(async () => []) };
    expect(await syncSpgPosts(now)).toBe(0);
    expect(db.marketingPost.update).not.toHaveBeenCalled();
  });
});

describe("content rhythm playbook (lot 7)", () => {
  const cohort = (over: Record<string, unknown> = {}) => ({ id: 3, program: "cissp", name: "Cohorte de décembre", startsAt: new Date("2026-12-14T00:00:00Z"), capacity: 10, targetSeats: null, campaign: { channels: { linkedin: true } }, registrations: [], ...over });
  beforeEach(() => { vi.clearAllMocks(); db.marketingPost.count.mockResolvedValue(1); db.marketingPost.findFirst.mockResolvedValue(null); });

  it("plans drafts for a cohort in campaign on LinkedIn with fewer than 3 posts this week", async () => {
    db.cohort.findMany.mockResolvedValue([cohort(), cohort({ id: 4, campaign: { channels: { linkedin: false } } }), cohort({ id: 5, startsAt: new Date("2027-04-01T00:00:00Z") })]);
    const steps = await planContent(now);
    expect(steps.map((s) => s.generate?.cohortId)).toEqual([3]);
    expect(steps[0]!.email.text).toContain("https://x.test/admin/marketing?cohorte=3");
  });

  it("waits a week between two series, and stops at 3 posts", async () => {
    db.cohort.findMany.mockResolvedValue([cohort()]);
    db.marketingPost.findFirst.mockResolvedValue({ createdAt: new Date(now.getTime() - 2 * 86_400_000) });
    expect(await planContent(now)).toEqual([]);
    db.marketingPost.findFirst.mockResolvedValue(null);
    db.marketingPost.count.mockResolvedValue(3);
    expect(await planContent(now)).toEqual([]);
  });

  it("stands aside while the cycle drafts the week's posts itself (audit, 10/12)", async () => {
    db.cohort.findMany.mockResolvedValue([cohort()]);
    db.siteSetting.findUnique.mockImplementation((async ({ where }: { where: { key: string } }) => (where.key === "cycle" ? { value: { mode: "on" } } : null)) as never);
    expect(await planContent(now)).toEqual([]);
    expect(await runContent(now, "on")).toBe("nothing");
    expect(rhythm.generateRhythmDrafts).not.toHaveBeenCalled();
    // The cycle switched off in the guardrails: the rhythm is back as the fallback.
    db.siteSetting.findUnique.mockImplementation((async ({ where }: { where: { key: string } }) => (where.key === "cycle" ? { value: { mode: "on" } } : where.key === "guardrails" ? { value: { off: ["cycle"] } } : null)) as never);
    expect((await planContent(now)).map((s) => s.generate?.cohortId)).toEqual([3]);
    db.siteSetting.findUnique.mockReset();
    db.siteSetting.findUnique.mockResolvedValue(null);
  });

  it("generates only when on: trial calls no AI", async () => {
    db.cohort.findMany.mockResolvedValue([cohort()]);
    expect(await runContent(now)).toBe("trial");
    expect(rhythm.generateRhythmDrafts).not.toHaveBeenCalled();
    expect(await runContent(now, "on")).toBe("done");
    expect(rhythm.generateRhythmDrafts).toHaveBeenCalledWith(3, now);
    expect(db.actionLog.create).toHaveBeenCalledWith({ data: expect.objectContaining({ type: "playbook_content", payload: expect.objectContaining({ cohortId: 3, drafts: 3 }) }) });
  });
});
