import { createHash } from "node:crypto";

import { describe, expect, it } from "vitest";

import { isDue } from "@/lib/marketing/schedule";
import { SpgError, contentSha256, idempotencyKey, maybeHeld, simulatedSpg, type PublishingContext, type SpgAccount } from "@/lib/publishing/spg";
import { cancelSpgMission, configFromContext, firstPageJpeg, handPostToSpg, mediaTokenOk, parseMediaRef, pickSpgAccounts, postMission, postOutcome, readSpgConfig, scheduleDecisionRef, spgPostConfig, spgPostMissionId, storedImageType } from "@/lib/publishing/spg-post";
import { spgLine, targetStates } from "@/lib/publishing/spg-post-state";

/** A scheduled post on a SPG-served account is handed to the SPG (18/12); nothing here reaches a network. */
const now = new Date("2026-12-18T09:00:00Z");
const env = { SPG_POLICY_ID: "pol-formations", SPG_POLICY_VERSION: "1.0.0", SPG_CAMPAIGNS: JSON.stringify({ cissp: "cmp-cissp-janvier", ia: "cmp-ia-janvier" }) };
const config = (spgPostConfig(env) as { ok: true; config: Parameters<typeof postMission>[0]["config"] }).config;
const accounts: SpgAccount[] = [
  { account_id: "acc-li-cissp", network: "linkedin", label: "LinkedIn (synthétique)", status: "active", mode: "delegated", brands: [{ brand_id: "cissp", formats: ["text", "image", "short_video", "document"] }] },
  { account_id: "acc-li-ia", network: "linkedin", label: "LinkedIn IA (synthétique)", status: "active", mode: "hybrid", brands: [{ brand_id: "ia", formats: ["text"] }] },
];
const post = { id: 42, text: "La cohorte CISSP de janvier ouvre (exemple synthétique).", scheduledFor: new Date("2026-12-19T08:00:00Z") };

describe("posts handed to the SPG", () => {
  it("needs the direction's policy and campaigns, never guessed", () => {
    expect(spgPostConfig({}).ok).toBe(false);
    expect(spgPostConfig({ ...env, SPG_CAMPAIGNS: "{cissp" }).ok).toBe(false);
    expect(config).toEqual({ policy: { id: "pol-formations", version: "1.0.0" }, campaigns: { cissp: "cmp-cissp-janvier", ia: "cmp-ia-janvier" } });
  });

  it("goes to every account EBOS holds for this brand on this network that takes the format", () => {
    const page = accounts[0]!;
    const three: SpgAccount[] = [page, { ...page, account_id: "acc-li-profil", label: "Profil" }, { ...page, account_id: "acc-li-texte", label: "Page texte", brands: [{ brand_id: "cissp", formats: ["text"] }] }, { ...page, account_id: "acc-li-pause", label: "En pause", status: "expired" }];
    const text = pickSpgAccounts(three, "linkedin", "cissp", ["text"]);
    expect(text.ok && text.accounts.map((a) => a.account_id)).toEqual(["acc-li-cissp", "acc-li-profil", "acc-li-texte"]);
    // One mission has one media: an account that does not take it is left out, and said so.
    const video = pickSpgAccounts(three, "linkedin", "cissp", ["short_video", "image"]);
    expect(video).toMatchObject({ ok: true, format: "short_video", accounts: [{ account_id: "acc-li-cissp" }, { account_id: "acc-li-profil" }], left: [{ label: "Page texte", why: expect.stringContaining("ne prend pas") }, { label: "En pause", why: expect.stringContaining("à reconnecter") }] });
  });

  it("falls to the next format when no account takes the first, and says why nothing fits", () => {
    const li: SpgAccount[] = [{ ...accounts[0]!, brands: [{ brand_id: "cissp", formats: ["text", "link", "image"] }] }];
    expect(pickSpgAccounts(li, "linkedin", "cissp", ["short_video", "image"])).toMatchObject({ ok: true, format: "image" });
    expect(pickSpgAccounts(accounts, "linkedin", "ia", ["short_video", "image"])).toEqual({ ok: false, error: expect.stringContaining("ne prend une vidéo courte ou une image") });
    expect(pickSpgAccounts(accounts, "facebook", "cissp", ["text"])).toEqual({ ok: false, error: expect.stringContaining("reliez-en un dans EBOS") });
    expect(pickSpgAccounts([{ ...li[0]!, mode: "disabled" }], "linkedin", "cissp", ["text"])).toEqual({ ok: false, error: expect.stringContaining("en pause ou à reconnecter") });
  });

  it("is a mission of its own brand, with the media served by this site and its fingerprint", () => {
    const sha = createHash("sha256").update("mp4").digest("hex");
    const m = postMission({ missionId: spgPostMissionId(42), post, brandId: "cissp", accountIds: ["acc-li-cissp", "acc-li-profil"], network: "linkedin", media: { kind: "video", ref: "formations:animation/7", sha256: sha, mediaType: "video/mp4", alt: null }, config, now });
    expect(m).toMatchObject({ mission_id: "pub-formations-post-42", issuing_brand: "cissp", owner_product: "formations", campaign_id: "cmp-cissp-janvier", source: { asset_ref: "formations:animation/7", asset_sha256: sha }, review_mode: "human_review", status: "awaiting_review" });
    expect(m.targets[0]).toMatchObject({ account_id: "acc-li-cissp", format: "short_video", scheduled_for: "2026-12-19T08:00:00Z", idempotency_key: idempotencyKey(m.mission_id, "tgt-1", "acc-li-cissp", contentSha256(m.content)) });
    expect(m.targets.map((t) => [t.target_id, t.account_id])).toEqual([["tgt-1", "acc-li-cissp"], ["tgt-2", "acc-li-profil"]]);
    expect(() => postMission({ missionId: "m", post, brandId: "examboot", accountIds: ["acc-li-cissp"], network: "linkedin", media: null, config, now })).toThrow(/campagne/);
  });

  it("is submitted, validated with Formations' scheduling decision, once", async () => {
    const spg = simulatedSpg(accounts);
    const input = { missionId: spgPostMissionId(42), post, brandId: "cissp", accountIds: ["acc-li-cissp"], network: "linkedin" as const, media: null, config, now };
    expect(await handPostToSpg(spg, input)).toEqual({ missionId: "pub-formations-post-42", status: "awaiting_authorization" });
    expect(spg.held.get("pub-formations-post-42")).toMatchObject({ status: "awaiting_authorization", validation: { status: "approved", decision_ref: scheduleDecisionRef(42) } });
    await expect(handPostToSpg(simulatedSpg(accounts), { ...input, brandId: "ia", accountIds: ["acc-li-ia"], media: { kind: "image", ref: "formations:image/3", sha256: "a".repeat(64), mediaType: "image/png", alt: "Visuel" } })).rejects.toThrow("image");
  });

  it("is withdrawn before it changes, and comes back under a new revision; once in EBOS's queue nothing changes", async () => {
    expect([spgPostMissionId(42), spgPostMissionId(42, 3)]).toEqual(["pub-formations-post-42", "pub-formations-post-42-r3"]);
    const spg = simulatedSpg(accounts);
    const input = { missionId: spgPostMissionId(42), post, brandId: "cissp", accountIds: ["acc-li-cissp"], network: "linkedin" as const, media: null, config, now };
    await handPostToSpg(spg, input);
    expect(await cancelSpgMission(spg, "pub-formations-post-42", "ref")).toEqual({ ok: true });
    // Already withdrawn, or never received: free to change as well.
    expect(await cancelSpgMission(spg, "pub-formations-post-42", "ref")).toEqual({ ok: true });
    expect(await cancelSpgMission(spg, "pub-formations-post-9", "ref")).toEqual({ ok: true });
    await handPostToSpg(spg, { ...input, missionId: spgPostMissionId(42, 1) });
    spg.held.get("pub-formations-post-42-r1")!.status = "queued";
    expect(await cancelSpgMission(spg, "pub-formations-post-42-r1", "ref")).toEqual({ ok: false, error: expect.stringContaining("déjà pris cette publication en charge") });
    const down = { ...spg, cancel: async () => { throw new SpgError(0, "délai dépassé"); } };
    expect(await cancelSpgMission(down, "pub-formations-post-42-r1", "ref")).toEqual({ ok: false, error: expect.stringContaining("rien n'a changé") });
  });

  it("follows each account: the last attempt counts, one published is enough for the post", () => {
    const targets = ["A", "B", "C"].map((label, i) => ({ id: `tgt-${i + 1}`, account: `acc-${label}`, label, state: "waiting" as const }));
    const result = (target_id: string, outcome: string, public_url: string | null = null) => ({ target_id, outcome, public_url, provider_post_ref: null });
    const results = [result("tgt-1", "failed_permanent"), result("tgt-1", "published", "https://x.test/a"), result("tgt-2", "failed_permanent")];
    expect(targetStates(targets, results, "dispatching").map((t) => t.state)).toEqual(["published", "failed", "waiting"]);
    expect(targetStates(targets, results, "partially_published").map((t) => t.state)).toEqual(["published", "failed", "failed"]);
    expect(postOutcome(results, "dispatching")).toEqual({ state: "published", ref: "https://x.test/a" });
    // One account refused, the other not tried yet: the post still waits.
    expect(postOutcome([result("tgt-2", "failed_permanent"), result("tgt-1", "uncertain")], "authorized")).toEqual({ state: "pending" });
    const line = { scheduledFor: now, publishedAt: now, publishError: null, spgMissionId: "m", spgState: { targets: targetStates(targets, results, "dispatching") } };
    expect(spgLine(line, "ebos")).toBe("EBOS : publié sur A ; à venir sur C ; pas publié sur B");
    expect(spgLine({ ...line, publishedAt: null, spgMissionId: null, spgState: { waiting: "EBOS ne répond pas." } }, "ebos")).toBe("EBOS : en attente. EBOS ne répond pas.");
    expect(spgLine({ ...line, publishedAt: null, spgMissionId: null, spgState: null }, "site")).toBeNull();
  });

  it("takes the first page of our own carousel PDF as an image, and nothing from another PDF", () => {
    const jpeg = Buffer.from([0xff, 0xd8, 1, 2, 0xff, 0xd9]);
    const pdf = Buffer.concat([Buffer.from(`%PDF-1.4\n3 0 obj\n<< /Type /XObject /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`, "latin1"), jpeg, Buffer.from("\nendstream")]);
    expect(Buffer.from(firstPageJpeg(pdf)!)).toEqual(jpeg);
    expect(firstPageJpeg(Buffer.from("%PDF-1.4 autre"))).toBeNull();
    expect([storedImageType("a/b.jpg"), storedImageType("a/b.png")]).toEqual(["image/jpeg", "image/png"]);
  });

  describe("the policy and campaign, read in EBOS", () => {
    const campaign = (id: string, brand: string, starts = "2026-12-01", ends: string | null = null) => ({ campaign_id: id, issuing_brand: brand, label: id, starts_on: starts, ends_on: ends });
    const context = (...campaigns: PublishingContext["campaigns"]): PublishingContext => ({ policy: { policy_id: "pol-ebos", version: "2.1.0" }, campaigns });

    it("takes the brand's one open campaign, whatever the environment says", async () => {
      const spg = simulatedSpg(accounts, {}, { context: context(campaign("cmp-cissp-ebos", "cissp"), campaign("cmp-ia-ebos", "ia")) });
      expect(await readSpgConfig(spg, "cissp", now, env)).toEqual({ ok: true, config: { policy: { id: "pol-ebos", version: "2.1.0" }, campaigns: { cissp: "cmp-cissp-ebos" } } });
      expect(await readSpgConfig(spg, "ia", now, {})).toMatchObject({ ok: true, config: { campaigns: { ia: "cmp-ia-ebos" } } });
    });

    it("ignores a campaign not open that day, and never guesses among several", () => {
      expect(configFromContext(context(campaign("cmp-a", "cissp", "2026-12-19"), campaign("cmp-b", "cissp", "2026-12-01", "2026-12-17")), "cissp", now, {})).toMatchObject({ ok: false, error: expect.stringContaining("Aucune campagne cissp") });
      const two = context(campaign("cmp-cissp-janvier", "cissp"), campaign("cmp-autre", "cissp"));
      expect(configFromContext(two, "cissp", now, {})).toMatchObject({ ok: false, error: expect.stringContaining("Plusieurs campagnes") });
      expect(configFromContext(two, "cissp", now, env)).toMatchObject({ ok: true, config: { campaigns: { cissp: "cmp-cissp-janvier" } } });
    });

    it("uses the environment only with an SPG that has no such route; any other failure is not hidden", async () => {
      expect(await readSpgConfig(simulatedSpg(accounts), "cissp", now, env)).toEqual({ ok: true, config });
      const down = { ...simulatedSpg(accounts), publishingContext: async () => { throw new SpgError(503, "SPG 503"); } };
      await expect(readSpgConfig(down, "cissp", now, env)).rejects.toThrow("503");
    });
  });

  it("keeps the mission's id when the submission gets no answer; a refusal stays a sure failure", async () => {
    const input = { missionId: spgPostMissionId(42), post, brandId: "cissp", accountIds: ["acc-li-cissp"], network: "linkedin" as const, media: null, config, now };
    const failing = (status: number) => ({ ...simulatedSpg(accounts), submit: async () => { throw new SpgError(status, `SPG ${status}`); } });
    for (const status of [0, 200, 500, 504]) expect(await handPostToSpg(failing(status), input)).toEqual({ missionId: "pub-formations-post-42", status: "awaiting_review", unanswered: `SPG ${status}` });
    for (const status of [401, 409, 422]) await expect(handPostToSpg(failing(status), input)).rejects.toThrow(`SPG ${status}`);
    expect(maybeHeld(new Error("Mission non conforme"))).toBe(false);
  });

  it("is published when the SPG says so, failed for good otherwise, and not scheduled twice", () => {
    expect(postOutcome([{ outcome: "published", public_url: "https://www.linkedin.com/feed/update/x", provider_post_ref: null }], "published")).toEqual({ state: "published", ref: "https://www.linkedin.com/feed/update/x" });
    expect(postOutcome([], "rejected")).toMatchObject({ state: "failed" });
    expect(postOutcome([{ outcome: "uncertain", public_url: null, provider_post_ref: null }], "reconciling")).toEqual({ state: "pending" });
    const refusal = { outcome: "failed_permanent", public_url: null, provider_post_ref: null };
    expect(postOutcome([refusal], "failed")).toMatchObject({ state: "failed" });
    // Relaunched in EBOS: the earlier attempt's refusal no longer counts.
    for (const status of ["queued", "dispatching", "reconciling"]) expect(postOutcome([refusal], status)).toEqual({ state: "pending" });
    expect(isDue({ scheduledFor: now, publishedAt: null, linkedinUrn: null, publishError: null, spgMissionId: "pub-formations-post-42" }, now)).toBe(false);
    expect(isDue({ scheduledFor: now, publishedAt: null, linkedinUrn: null, publishError: null, spgMissionId: null }, now)).toBe(true);
  });

  it("serves media to the SPG only with its token, and only our media references", () => {
    const token = "spg-media-synthetic";
    const sha = createHash("sha256").update(token).digest("hex");
    expect(mediaTokenOk(`Bearer ${token}`, sha)).toBe(true);
    expect(mediaTokenOk("Bearer autre", sha)).toBe(false);
    expect(mediaTokenOk(`Bearer ${token}`, undefined)).toBe(false);
    expect(mediaTokenOk(null, sha)).toBe(false);
    expect(parseMediaRef("formations:animation/7")).toEqual({ kind: "animation", id: 7 });
    expect(parseMediaRef("formations:animation/7/carousel")).toEqual({ kind: "carousel", id: 7 });
    expect(parseMediaRef("formations:image/3")).toEqual({ kind: "image", id: 3 });
    expect(parseMediaRef("formations:image/3/carousel")).toBeNull();
    expect(parseMediaRef("../etc/passwd")).toBeNull();
  });
});
