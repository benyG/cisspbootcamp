import { createHash } from "node:crypto";

import { describe, expect, it } from "vitest";

import { isDue } from "@/lib/marketing/schedule";
import { contentSha256, idempotencyKey, type PublishingContext, simulatedSpg, type SpgAccount, type SpgClient, SpgError } from "@/lib/publishing/spg";
import { handPostToSpg, mediaTokenOk, parseMediaRef, pickSpgAccount, postConfig, postMission, postOutcome, spgPostConfig } from "@/lib/publishing/spg-post";

/** A scheduled post on a SPG-served account is handed to the SPG (18/12); nothing here reaches a network. */
const now = new Date("2026-12-18T09:00:00Z");
const env = { SPG_POLICY_ID: "pol-formations", SPG_POLICY_VERSION: "1.0.0", SPG_CAMPAIGNS: JSON.stringify({ cissp: "cmp-cissp-janvier", ia: "cmp-ia-janvier" }) };
const context: PublishingContext = { policy: { policy_id: "pol-ebos", version: "2.1.0" }, campaigns: [{ campaign_id: "cmp-cissp-janvier", issuing_brand: "cissp", label: "Janvier", starts_on: "2026-12-01", ends_on: "2027-01-31" }, { campaign_id: "cmp-ia-ancienne", issuing_brand: "ia", label: "Close", starts_on: "2026-10-01", ends_on: "2026-11-30" }] };
const config = (spgPostConfig(env) as { ok: true; config: Parameters<typeof postMission>[0]["config"] }).config;
const accounts: SpgAccount[] = [
  { account_id: "acc-li-cissp", network: "linkedin", label: "LinkedIn (synthétique)", status: "active", mode: "delegated", brands: [{ brand_id: "cissp", formats: ["text", "image", "short_video", "document"] }] },
  { account_id: "acc-li-ia", network: "linkedin", label: "LinkedIn IA (synthétique)", status: "active", mode: "hybrid", brands: [{ brand_id: "ia", formats: ["text"] }] },
];
const post = { id: 42, text: "La cohorte CISSP de janvier ouvre (exemple synthétique).", scheduledFor: new Date("2026-12-19T08:00:00Z") };

describe("posts handed to the SPG", () => {
  it("still reads the settings an older SPG needed from the environment", () => {
    expect(spgPostConfig({}).ok).toBe(false);
    expect(spgPostConfig({ ...env, SPG_CAMPAIGNS: "{cissp" }).ok).toBe(false);
    expect(config).toEqual({ policy: { id: "pol-formations", version: "1.0.0" }, campaigns: { cissp: "cmp-cissp-janvier", ia: "cmp-ia-janvier" } });
  });

  it("goes to the one account the SPG authorises for this brand, network and format", () => {
    expect(pickSpgAccount(accounts, "linkedin", "cissp", "text")).toMatchObject({ ok: true, account: { account_id: "acc-li-cissp" } });
    expect(pickSpgAccount(accounts, "linkedin", "ia", "image")).toMatchObject({ ok: false });
    expect(pickSpgAccount([...accounts, { ...accounts[0]!, account_id: "acc-li-autre" }], "linkedin", "cissp", "text")).toMatchObject({ ok: false, error: expect.stringContaining("Plusieurs") });
  });

  it("is a mission of its own brand, with the media served by this site and its fingerprint", () => {
    const sha = createHash("sha256").update("mp4").digest("hex");
    const m = postMission({ post, brandId: "cissp", accountId: "acc-li-cissp", network: "linkedin", media: { kind: "video", ref: "formations:animation/7", sha256: sha, mediaType: "video/mp4", alt: null }, config, now });
    expect(m).toMatchObject({ mission_id: "pub-formations-post-42", issuing_brand: "cissp", owner_product: "formations", campaign_id: "cmp-cissp-janvier", source: { asset_ref: "formations:animation/7", asset_sha256: sha }, review_mode: "human_review", status: "awaiting_review" });
    expect(m.targets[0]).toMatchObject({ account_id: "acc-li-cissp", format: "short_video", scheduled_for: "2026-12-19T08:00:00Z", idempotency_key: idempotencyKey(m.mission_id, "tgt-1", "acc-li-cissp", contentSha256(m.content)) });
    expect(() => postMission({ post, brandId: "examboot", accountId: "acc-li-cissp", network: "linkedin", media: null, config, now })).toThrow(/campagne/);
  });

  it("is submitted once with the policy and campaign the SPG gives, then waits for the direction in EBOS", async () => {
    const spg = simulatedSpg(accounts, {}, context);
    const r = await handPostToSpg(spg, { post, brandId: "cissp", network: "linkedin", media: null, now });
    expect(r).toEqual({ ok: true, missionId: "pub-formations-post-42" });
    expect(spg.held.get("pub-formations-post-42")).toMatchObject({ status: "awaiting_authorization", campaign_id: "cmp-cissp-janvier", authorization: { policy_id: "pol-ebos", policy_version: "2.1.0" }, validation: { status: "pending" } });
    expect(await handPostToSpg(spg, { post, brandId: "cissp", network: "linkedin", media: null, now })).toEqual(r);
    expect(spg.held.size).toBe(1);
    expect(await handPostToSpg(simulatedSpg(accounts, {}, context), { post, brandId: "ia", network: "linkedin", media: { kind: "image", ref: "formations:image/3", sha256: "a".repeat(64), mediaType: "image/png", alt: "Visuel" }, now })).toMatchObject({ ok: false, uncertain: false });
  });

  it("takes the one open campaign of the brand, never a guessed one", () => {
    expect(postConfig(context, "cissp", now)).toEqual({ ok: true, config: { policy: { id: "pol-ebos", version: "2.1.0" }, campaigns: { cissp: "cmp-cissp-janvier" } } });
    expect(postConfig(context, "ia", now)).toMatchObject({ ok: false, error: expect.stringContaining("Aucune campagne ia ouverte") });
    const two = { ...context, campaigns: [...context.campaigns, { campaign_id: "cmp-cissp-fevrier", issuing_brand: "cissp", label: "Février", starts_on: "2026-12-10", ends_on: null }] };
    expect(postConfig(two, "cissp", now)).toMatchObject({ ok: false, error: expect.stringContaining("Plusieurs") });
    expect(postConfig(two, "cissp", now, env)).toMatchObject({ ok: true, config: { campaigns: { cissp: "cmp-cissp-janvier" } } });
  });

  it("follows the mission when the submission gets no answer, and never sends it another way", async () => {
    const spg = simulatedSpg(accounts, {}, context);
    const lost: SpgClient = { ...spg, submit: async (m) => { await spg.submit(m); throw new SpgError(0, "SPG injoignable (POST /v1/missions) : délai dépassé"); } };
    expect(await handPostToSpg(lost, { post, brandId: "cissp", network: "linkedin", media: null, now })).toEqual({ ok: false, uncertain: true, missionId: "pub-formations-post-42", error: expect.stringContaining("injoignable") });
    // Before the submission, a failure is certain: nothing was handed over.
    const down: SpgClient = { ...spg, publishingContext: async () => { throw new SpgError(0, "SPG injoignable (GET /v1/publishing-context)"); } };
    expect(await handPostToSpg(down, { post: { ...post, id: 43 }, brandId: "cissp", network: "linkedin", media: null, now })).toMatchObject({ ok: false, uncertain: false });
    const refused: SpgClient = { ...spg, submit: async () => { throw new SpgError(422, "SPG 422 : unknown_campaign"); } };
    expect(await handPostToSpg(refused, { post: { ...post, id: 44 }, brandId: "cissp", network: "linkedin", media: null, now })).toMatchObject({ ok: false, uncertain: false });
  });

  it("is published when the SPG says so, failed for good otherwise, and not scheduled twice", () => {
    expect(postOutcome([{ outcome: "published", public_url: "https://www.linkedin.com/feed/update/x", provider_post_ref: null }], "published")).toEqual({ state: "published", ref: "https://www.linkedin.com/feed/update/x" });
    expect(postOutcome([], "rejected")).toMatchObject({ state: "failed" });
    expect(postOutcome([{ outcome: "uncertain", public_url: null, provider_post_ref: null }], "reconciling")).toEqual({ state: "pending" });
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
