import { beforeEach, describe, expect, it, vi } from "vitest";

import { type SpgAccount, type SpgClient, SpgError, missionFingerprintProblems, simulatedSpg } from "@/lib/publishing/spg";
import { parseMediaRef } from "@/lib/publishing/spg-post";
import { type NetworkResult, type Publication, pendingNetworks, publicationOutcome } from "@/lib/studio/publication";
import { followSpgResult, handVideoToSpg, spgFollowed, videoAssetRef, videoDecisionRef, videoMission } from "@/lib/studio/spg-video";

/**
 * A studio video on the EBOS SPG (Ben, 23/12): a video of one of this
 * product's brands goes to the networks the SPG serves for it, one mission
 * per network, validated with Ben's decision, then followed until the SPG
 * publishes; a video made for another brand is only declared, never
 * submitted (the SPG takes a mission only from the brand's own product).
 */

const SHA = "a".repeat(64);
const CONFIG = { policy: { id: "pol-spg-reel", version: "1.0.0" }, campaigns: { cissp: "cmp-cissp-2027", ia: "cmp-ia-2027" } };
const FINAL = { youtubeTitle: "Le domaine 1 du CISSP en 60 secondes", youtube: "Description YouTube #CISSP", instagram: "Légende Instagram #CISSP", tiktok: "Légende TikTok #CISSP" } as NonNullable<Publication["final"]>;
const NOW = new Date("2026-12-23T10:00:00Z");

const ACCOUNTS: SpgAccount[] = [
  { account_id: "acc-yt-services-examboot", network: "youtube", label: "YouTube Services ExamBoot", status: "active", mode: "delegated", brands: [{ brand_id: "cissp", formats: ["short_video", "long_video"] }] },
  { account_id: "acc-ig-services-examboot", network: "instagram", label: "Instagram Services ExamBoot", status: "active", mode: "delegated", brands: [{ brand_id: "cissp", formats: ["image", "carousel", "short_video"] }] },
  { account_id: "acc-tt-pilote", network: "tiktok", label: "TikTok pilote", status: "pending_connection", mode: "delegated", brands: [] },
];

describe("a studio video as a publication mission (pure)", () => {
  it("one mission per network, with that network's text, the MP4 by reference and fingerprint, fingerprints as the SPG recomputes them", () => {
    const yt = videoMission({ target: { animationId: 42 }, network: "youtube", brandId: "cissp", accountIds: ["acc-yt-services-examboot"], final: FINAL, language: "en", media: { sha256: SHA }, config: CONFIG, now: NOW });
    expect(yt.mission_id).toBe("pub-formations-anim-42-youtube");
    expect(yt.issuing_brand).toBe("cissp");
    expect(yt.owner_product).toBe("formations");
    expect(yt.campaign_id).toBe("cmp-cissp-2027");
    expect(yt.source).toEqual({ production_mission_id: null, asset_ref: "formations:animation/42", asset_sha256: SHA, media_type: "video/mp4", brand_kit_version: null, brand_kit_sha256: null });
    expect(yt.content).toMatchObject({ language: "en", text: FINAL.youtube, title: FINAL.youtubeTitle, hashtags: [] });
    expect(yt.targets).toHaveLength(1);
    expect(yt.targets[0]).toMatchObject({ account_id: "acc-yt-services-examboot", network: "youtube", format: "short_video", scheduled_for: null });
    expect(yt.review_mode).toBe("human_review");
    expect(missionFingerprintProblems(yt)).toEqual([]);
    const tt = videoMission({ target: { animationId: 42 }, network: "tiktok", brandId: "cissp", accountIds: ["acc-tt-pilote"], final: FINAL, language: "fr", media: { sha256: SHA }, config: CONFIG, now: NOW });
    expect(tt.content).toMatchObject({ text: FINAL.tiktok, title: null });
  });

  it("a long video is a long_video read by its own reference", () => {
    const m = videoMission({ target: { longVideoId: 7 }, network: "youtube", brandId: "ia", accountIds: ["acc-yt-services-examboot"], final: FINAL, language: "fr", media: { sha256: SHA }, config: CONFIG, now: NOW });
    expect(m.mission_id).toBe("pub-formations-long-7-youtube");
    expect(m.source.asset_ref).toBe("formations:long/7");
    expect(m.targets[0]!.format).toBe("long_video");
    expect(parseMediaRef(videoAssetRef({ longVideoId: 7 }))).toEqual({ kind: "long", id: 7 });
    expect(parseMediaRef("formations:long/7/carousel")).toBeNull();
    expect(videoDecisionRef({ longVideoId: 7 })).toBe("formations:video/long-7/validated");
  });

  it("refuses a brand without an SPG campaign, and keeps an invalid language out of the contract", () => {
    expect(() => videoMission({ target: { animationId: 1 }, network: "youtube", brandId: "examboot", accountIds: ["acc-yt-services-examboot"], final: FINAL, language: "en", media: { sha256: SHA }, config: CONFIG, now: NOW })).toThrow(/Pas de campagne SPG pour examboot/);
    expect(videoMission({ target: { animationId: 1 }, network: "youtube", brandId: "cissp", accountIds: ["acc-yt-services-examboot"], final: FINAL, language: "english", media: { sha256: SHA }, config: CONFIG, now: NOW }).content.language).toBe("fr");
  });
});

describe("handing a video to the (simulated) SPG", () => {
  it("submits, validates with Ben's decision, and keeps the network pending with the SPG", async () => {
    const spg = simulatedSpg(ACCOUNTS);
    const r = await handVideoToSpg(spg, ACCOUNTS, { target: { animationId: 42 }, network: "youtube", brandId: "cissp", final: FINAL, language: "fr", media: { sha256: SHA }, config: CONFIG, now: NOW });
    expect(r).toMatchObject({ network: "youtube", ok: false, spg: { missionId: "pub-formations-anim-42-youtube", pending: true } });
    const held = spg.held.get("pub-formations-anim-42-youtube")!;
    expect(held.status).toBe("awaiting_authorization");
    expect(held.validation).toMatchObject({ status: "approved", decision_ref: "formations:video/anim-42/validated", validated_content_sha256: held.content_sha256 });
  });

  it("says why when the SPG authorises no account for the brand, network and format", async () => {
    const spg = simulatedSpg(ACCOUNTS);
    expect(await handVideoToSpg(spg, ACCOUNTS, { target: { animationId: 42 }, network: "tiktok", brandId: "cissp", final: FINAL, language: "fr", media: { sha256: SHA }, config: CONFIG, now: NOW })).toEqual({ network: "tiktok", ok: false, error: "EBOS n'a pas de compte TikTok pour cissp : reliez-en un dans EBOS." });
    expect((await handVideoToSpg(spg, ACCOUNTS, { target: { longVideoId: 3 }, network: "instagram", brandId: "cissp", final: FINAL, language: "fr", media: { sha256: SHA }, config: CONFIG, now: NOW })).error).toMatch(/Instagram.*vidéo longue/);
    expect(spg.held.size).toBe(0);
  });

  it("a refusal from the SPG is a sure failure with its reason, never pending", async () => {
    const spg = simulatedSpg(ACCOUNTS, {}, { brands: ["ia"] });
    const r = await handVideoToSpg(spg, ACCOUNTS, { target: { animationId: 42 }, network: "youtube", brandId: "cissp", final: FINAL, language: "fr", media: { sha256: SHA }, config: CONFIG, now: NOW });
    expect(r.ok).toBe(false);
    expect(r.spg).toBeUndefined();
    expect(r.error).toMatch(/propriétaire de sa marque émettrice/);
  });

  it("follows a pending network until the SPG publishes it or fails it", async () => {
    const pending: NetworkResult = { network: "youtube", ok: false, spg: { missionId: "pub-formations-anim-42-youtube", pending: true } };
    const client = (status: string, results: Array<Record<string, unknown>>) => ({ mission: vi.fn(async () => ({ status })), results: vi.fn(async () => results) }) as unknown as SpgClient;
    expect(await followSpgResult(client("awaiting_authorization", []), pending, NOW)).toBe(pending);
    expect(await followSpgResult(client("published", [{ outcome: "published", public_url: "https://youtube.com/shorts/abc", provider_post_ref: "abc" }]), pending, NOW)).toEqual({ network: "youtube", ok: true, id: "https://youtube.com/shorts/abc", url: "https://youtube.com/shorts/abc", spg: { missionId: "pub-formations-anim-42-youtube", pending: false } });
    expect(await followSpgResult(client("cancelled", []), pending, NOW)).toEqual({ network: "youtube", ok: false, error: "Mission SPG cancelled : rien n'a été publié.", spg: { missionId: "pub-formations-anim-42-youtube", pending: false, failedAt: NOW.toISOString() } });
  });

  it("a failed network relaunched in EBOS waits again, whatever its earlier refusal, then is published", async () => {
    const failed: NetworkResult = { network: "instagram", ok: false, error: "La SPG n'a pas pu publier (échec définitif).", spg: { missionId: "m-ig", pending: false, failedAt: NOW.toISOString() } };
    const refusal = { outcome: "failed_permanent", public_url: null, provider_post_ref: null };
    const client = (status: string, results: unknown[]) => ({ mission: vi.fn(async () => ({ status })), results: vi.fn(async () => results) }) as unknown as SpgClient;
    expect(await followSpgResult(client("failed", [refusal]), failed, NOW)).toBe(failed);
    for (const status of ["queued", "dispatching", "reconciling"]) {
      const again = await followSpgResult(client(status, [refusal]), failed, NOW);
      expect(again).toMatchObject({ ok: false, spg: { missionId: "m-ig", pending: true } });
      expect(again.spg!.failedAt).toBeUndefined();
      // And it keeps waiting at the next reading.
      expect(await followSpgResult(client(status, [refusal]), again, NOW)).toBe(again);
    }
    expect(await followSpgResult(client("published", [refusal, { outcome: "published", public_url: "https://instagram.com/p/abc", provider_post_ref: "abc" }]), failed, NOW)).toMatchObject({ ok: true, url: "https://instagram.com/p/abc", spg: { pending: false } });
  });

  it("reads a failure for 7 days, from its own date or else the publication's, and never one the SPG does not hold", () => {
    const failed = (failedAt?: string): NetworkResult => ({ network: "instagram", ok: false, spg: { missionId: "m", pending: false, ...(failedAt ? { failedAt } : {}) } });
    const after = (days: number) => new Date(NOW.getTime() + days * 86_400_000);
    const at = NOW.toISOString();
    expect(spgFollowed(failed(at), undefined, after(6.9))).toBe(true);
    expect(spgFollowed(failed(at), after(7).toISOString(), after(7))).toBe(false);
    expect(spgFollowed(failed(), at, after(6.9))).toBe(true);
    expect(spgFollowed(failed(), at, after(7))).toBe(false);
    expect(spgFollowed(failed(), undefined, NOW)).toBe(false);
    expect(spgFollowed({ network: "instagram", ok: false, spg: { missionId: "m", pending: true } }, at, after(30))).toBe(true);
    expect(spgFollowed({ network: "instagram", ok: true, spg: { missionId: "m", pending: false } }, at, NOW)).toBe(false);
    expect(spgFollowed({ network: "tiktok", ok: false, error: "aucun compte" }, at, NOW)).toBe(false);
  });

  it("declares a video made for another brand, but never submits a mission for it", async () => {
    const spg = simulatedSpg(ACCOUNTS);
    await expect(spg.declareProduction({ asset_ref: "formations:animation/9", asset_sha256: SHA, media_type: "video/mp4", brand_id: "examboot", title: "ExamBoot en 30 secondes", description: null, production_mission_id: null, view_url: "https://www.cisspbootcamp.online/admin/marketing/animations/9" })).resolves.toMatchObject({ asset_ref: "formations:animation/9", brand_id: "examboot" });
    await expect(spg.declareProduction({ asset_ref: "examboot:video/1", asset_sha256: SHA, media_type: "video/mp4", brand_id: "examboot", title: "x", description: null, production_mission_id: null, view_url: null })).rejects.toThrow();
    const m = videoMission({ target: { animationId: 9 }, network: "youtube", brandId: "examboot", accountIds: ["acc-yt-services-examboot"], final: FINAL, language: "en", media: { sha256: SHA }, config: { ...CONFIG, campaigns: { examboot: "cmp-examboot-2027" } }, now: NOW });
    await expect(spg.submit(m)).rejects.toThrow(/propriétaire de sa marque émettrice/);
  });
});

describe("a publication handed to the SPG (pure)", () => {
  const handed = (n: "youtube" | "instagram" | "tiktok"): NetworkResult => ({ network: n, ok: false, spg: { missionId: `m-${n}`, pending: true } });

  it("is « handed » while every network is published or with the SPG, and never handed again", () => {
    expect(publicationOutcome(["youtube", "instagram"], [], [handed("youtube"), handed("instagram")]).state).toBe("handed");
    expect(publicationOutcome(["youtube", "instagram"], [], [{ network: "youtube", ok: true }, handed("instagram")]).state).toBe("handed");
    expect(pendingNetworks({ networks: ["youtube", "instagram", "tiktok"], results: [handed("youtube"), { network: "instagram", ok: false, error: "x" }] })).toEqual(["instagram", "tiktok"]);
  });

  it("is partial when a network failed besides the SPG's, published when the SPG published everything", () => {
    expect(publicationOutcome(["youtube", "tiktok"], [], [handed("youtube"), { network: "tiktok", ok: false, error: "aucun compte" }]).state).toBe("partial");
    expect(publicationOutcome(["youtube"], [{ network: "youtube", ok: true, spg: { missionId: "m", pending: false } }], []).state).toBe("published");
    expect(publicationOutcome(["youtube"], [{ network: "youtube", ok: false, error: "annulée", spg: { missionId: "m", pending: false } }], []).state).toBe("failed");
  });
});

// ---------------------------------------------------------------------------
// The publication run, end to end with the database and the networks mocked

const store = vi.hoisted(() => ({ publication: null as Publication | null, logs: [] as unknown[], brand: "cissp", connected: [] as string[], declared: [] as unknown[], stopped: false }));
const spgState = vi.hoisted(() => ({ client: null as unknown }));

vi.mock("next/server", () => ({ after: (task: () => Promise<unknown>) => void task() }));
vi.mock("@/lib/db", () => ({
  prisma: {
    marketingAnimation: { findUnique: vi.fn(async () => ({ blobPathname: "motion/42.mp4", title: "Le domaine 1 du CISSP" })), findMany: vi.fn(async () => [{ id: 42 }]) },
    longVideo: { findUnique: vi.fn(async () => null), findMany: vi.fn(async () => []) },
    siteSetting: { findUnique: vi.fn(async ({ where }: { where: { key: string } }) => (where.key === "guardrails" ? { value: { stopped: store.stopped } } : null)) },
    productionMission: { findFirst: vi.fn(async () => null), findMany: vi.fn(async (_a?: unknown) => [] as Array<{ animationId: number | null }>) },
    actionLog: { create: vi.fn(async (a: unknown) => void store.logs.push(a)), findMany: vi.fn(async () => [] as Array<{ payload: unknown }>) },
  },
}));
vi.mock("@/lib/minimax", () => ({ readBytes: vi.fn(async () => new Uint8Array([1, 2, 3])) }));
vi.mock("@/lib/brands/server", () => ({ activeCharter: vi.fn(async () => ({ kit: { voice: { languages: ["en"] } } })) }));
vi.mock("@/lib/integration-alerts-server", () => ({ reportIntegrationError: vi.fn(async () => undefined) }));
vi.mock("@/lib/publishing/gate", () => ({ publishingRoute: vi.fn(async () => ({ route: "delegated", why: "EBOS publie.", ref: "youtube:cissp", message: "EBOS publie." })) }));
vi.mock("@/lib/publishing/spg", async (orig) => ({ ...(await orig<typeof import("@/lib/publishing/spg")>()), spgClient: () => spgState.client }));
vi.mock("@/lib/studio/publication-server", () => ({
  publicationOf: vi.fn(async () => (store.publication ? structuredClone(store.publication) : null)),
  savePublication: vi.fn(async (_t: unknown, p: Publication) => void (store.publication = structuredClone(p))),
  claimPublication: vi.fn(async (_t: unknown, seen: Publication, next: Publication) => {
    if (store.publication?.state !== seen.state || (store.publication?.at ?? "") !== (seen.at ?? "")) return false;
    store.publication = structuredClone(next);
    return true;
  }),
  missionBound: vi.fn(async () => false),
  brandIdOf: vi.fn(async () => store.brand),
}));
vi.mock("@/lib/social/server", () => ({
  SocialError: class SocialError extends Error {},
  brandConnections: vi.fn(async () => store.connected.map((network) => ({ network, account: "x", connectedAt: "" }))),
  publishOnYouTube: vi.fn(async () => ({ id: "local", url: "https://youtube.com/local" })),
  publishOnTikTok: vi.fn(async () => ({ id: "local" })),
  publishOnBrandInstagram: vi.fn(async () => ({ id: "local" })),
}));

const { deliverPublication, declareDeliveredVideos, declareVideoToSpg, publishVideo, syncSpgVideos } = await import("@/lib/studio/publish-server");
const social = await import("@/lib/social/server");

describe("the publication run with the SPG", () => {
  beforeEach(() => {
    process.env.SPG_POLICY_ID = "pol-spg-reel";
    process.env.SPG_POLICY_VERSION = "1.0.0";
    process.env.SPG_CAMPAIGNS = JSON.stringify({ cissp: "cmp-cissp-2027" });
    store.publication = { state: "awaiting", by: "admin", networks: ["youtube", "instagram", "tiktok"], final: FINAL, at: "2026-12-23T09:00:00.000Z" };
    store.logs = [];
    store.brand = "cissp";
    store.connected = [];
    spgState.client = simulatedSpg(ACCOUNTS);
    vi.mocked(social.publishOnYouTube).mockClear();
  });

  it("while EBOS publishes, Ben's validation hands each network to it, and nothing goes out locally even with an account connected", async () => {
    store.connected = ["youtube", "instagram", "tiktok"];
    expect((await publishVideo({ animationId: 42 }, NOW)).ok).toBe(true);
    await new Promise((r) => setTimeout(r, 0));
    const p = store.publication!;
    expect(p.state).toBe("partial");
    expect(p.results!.map((r) => [r.network, r.spg?.pending ?? false])).toEqual([["youtube", true], ["instagram", true], ["tiktok", false]]);
    expect(p.results!.find((r) => r.network === "tiktok")!.error).toBe("EBOS n'a pas de compte TikTok pour cissp : reliez-en un dans EBOS.");
    expect(social.publishOnYouTube).not.toHaveBeenCalled();
    const held = (spgState.client as ReturnType<typeof simulatedSpg>).held;
    expect([...held.keys()].sort()).toEqual(["pub-formations-anim-42-instagram", "pub-formations-anim-42-youtube"]);
    expect(held.get("pub-formations-anim-42-youtube")!.content.language).toBe("en");
    // Once for the file, whatever the number of networks: what the SPG's removal order will delete.
    expect(store.logs.filter((l) => JSON.stringify(l).includes("spg_media_handed"))).toEqual([{ data: { type: "spg_media_handed", payload: { assetRef: "formations:animation/42", pathname: "motion/42.mp4" } } }]);
  });

  it("a retry never hands a network the SPG holds again", async () => {
    await publishVideo({ animationId: 42 }, NOW);
    await new Promise((r) => setTimeout(r, 0));
    const before = (spgState.client as ReturnType<typeof simulatedSpg>).held.size;
    await deliverPublication({ animationId: 42 }, new Date("2026-12-23T11:00:00Z"));
    expect((spgState.client as ReturnType<typeof simulatedSpg>).held.size).toBe(before);
    expect(store.publication!.results!.filter((r) => r.spg?.pending).map((r) => r.network)).toEqual(["youtube", "instagram"]);
  });

  it("this site as the backup: the local connector, and never EBOS for a network not connected here", async () => {
    store.connected = ["youtube"];
    const gate = await import("@/lib/publishing/gate");
    vi.mocked(gate.publishingRoute).mockImplementation(async ({ network }) => (network === "youtube" ? { route: "local", why: "Compte de la marque.", ref: "youtube:cissp", message: null } : { route: "refused", why: "absent", ref: `${network}:cissp`, message: "refusé" }));
    await publishVideo({ animationId: 42 }, NOW);
    await new Promise((r) => setTimeout(r, 0));
    expect(social.publishOnYouTube).toHaveBeenCalledTimes(1);
    expect(store.publication!.results!.find((r) => r.network === "youtube")).toMatchObject({ ok: true, url: "https://youtube.com/local" });
    expect((spgState.client as ReturnType<typeof simulatedSpg>).held.size).toBe(0);
    vi.mocked(gate.publishingRoute).mockImplementation(async () => ({ route: "delegated", why: "EBOS publie.", ref: "x", message: "EBOS publie." }));
  });

  it("goes to every account EBOS holds for the brand; published on one, it is published, and the others are read until they answer", async () => {
    const yt = ACCOUNTS[0]!;
    const sim = simulatedSpg([yt, { ...yt, account_id: "acc-yt-cissp", label: "Chaîne CISSP" }]);
    spgState.client = sim;
    store.publication = { ...store.publication!, networks: ["youtube"] };
    await publishVideo({ animationId: 42 }, NOW);
    await new Promise((r) => setTimeout(r, 0));
    expect(sim.held.get("pub-formations-anim-42-youtube")!.targets.map((t) => t.account_id)).toEqual(["acc-yt-services-examboot", "acc-yt-cissp"]);
    const one = { target_id: "tgt-1", outcome: "published", public_url: "https://example.test/1", provider_post_ref: "1" };
    spgState.client = { ...sim, mission: vi.fn(async () => ({ status: "dispatching" })), results: vi.fn(async () => [one]) };
    expect(await syncSpgVideos(new Date("2026-12-23T12:00:00Z"))).toBe(1);
    expect(store.publication).toMatchObject({ state: "published", open: true, results: [{ ok: true, spg: { pending: true, accounts: [{ state: "published" }, { state: "waiting" }] } }] });
    spgState.client = { ...sim, mission: vi.fn(async () => ({ status: "partially_published" })), results: vi.fn(async () => [one, { ...one, target_id: "tgt-2", outcome: "failed_permanent", public_url: null }]) };
    expect(await syncSpgVideos(new Date("2026-12-23T13:00:00Z"))).toBe(1);
    expect(store.publication).toMatchObject({ state: "published", open: false, results: [{ ok: true, spg: { pending: false, accounts: [{ state: "published" }, { label: "Chaîne CISSP", state: "failed" }] } }] });
  });

  it("waits, without counting an attempt nor an alert, while the general stop is on or EBOS does not answer", async () => {
    const { reportIntegrationError } = await import("@/lib/integration-alerts-server");
    vi.mocked(reportIntegrationError).mockClear();
    const sim = spgState.client as ReturnType<typeof simulatedSpg>;
    store.publication = { ...store.publication!, state: "validated", networks: ["youtube"] };
    store.stopped = true;
    await deliverPublication({ animationId: 42 }, NOW);
    expect(store.publication).toMatchObject({ state: "validated", results: [{ waiting: true, error: expect.stringContaining("arrêt général") }] });
    store.stopped = false;
    spgState.client = { ...sim, accounts: async () => { throw new SpgError(503, "indisponible"); } };
    for (const n of [1, 2, 3, 4]) await deliverPublication({ animationId: 42 }, new Date(NOW.getTime() + n * 900_000));
    expect(store.publication).toMatchObject({ state: "validated", results: [{ waiting: true, error: expect.stringContaining("EBOS ne répond pas") }] });
    expect(store.publication!.attempts).toBeUndefined();
    expect(reportIntegrationError).not.toHaveBeenCalled();
    expect(sim.held.size).toBe(0);
    spgState.client = sim;
    await deliverPublication({ animationId: 42 }, new Date(NOW.getTime() + 3_600_000 * 2));
    expect(store.publication).toMatchObject({ state: "handed" });
    expect(sim.held.size).toBe(1);
  });

  it("another brand's video, once validated, is declared to EBOS and never sent to a network from here, even with an account connected", async () => {
    store.brand = "examboot";
    store.connected = ["youtube"];
    const gate = await import("@/lib/publishing/gate");
    vi.mocked(gate.publishingRoute).mockImplementation(async ({ network }) => ({ route: "local", why: "Compte de la marque.", ref: `${network}:examboot`, message: null }));
    expect(await publishVideo({ animationId: 42 }, NOW)).toMatchObject({ ok: true, message: expect.stringContaining("examboot la publie") });
    await new Promise((r) => setTimeout(r, 0));
    const sim = spgState.client as ReturnType<typeof simulatedSpg>;
    expect(sim.held.size).toBe(0);
    expect(sim.productions.get("formations:animation/42")).toMatchObject({ brand_id: "examboot" });
    expect(social.publishOnYouTube).not.toHaveBeenCalled();
    expect(store.publication!.state).toBe("handed");
    vi.mocked(gate.publishingRoute).mockImplementation(async () => ({ route: "delegated", why: "EBOS publie.", ref: "x", message: "EBOS publie." }));
  });

  it("another brand's video the studio had already sent somewhere is not declared by itself", async () => {
    store.brand = "examboot";
    store.publication = { ...store.publication!, state: "partial", attempts: 1, results: [{ network: "youtube", ok: true, url: "https://youtube.com/x" }, { network: "tiktok", ok: false, error: "x" }] };
    await deliverPublication({ animationId: 42 }, NOW);
    expect((spgState.client as ReturnType<typeof simulatedSpg>).productions.size).toBe(0);
    expect(store.publication!.results!.find((r) => r.network === "tiktok")!.error).toContain("déjà partie d'ici");
  });

  it("a video EBOS did not answer for is followed; never received, it is sent again under the same mission", async () => {
    store.publication = { ...store.publication!, networks: ["youtube"] };
    const sim = spgState.client as ReturnType<typeof simulatedSpg>;
    spgState.client = { ...sim, submit: vi.fn(async () => { throw new SpgError(0, "délai dépassé"); }) };
    await publishVideo({ animationId: 42 }, NOW);
    await new Promise((r) => setTimeout(r, 0));
    expect(store.publication!).toMatchObject({ state: "handed", results: [{ network: "youtube", ok: false, spg: { missionId: "pub-formations-anim-42-youtube", pending: true } }] });
    const sentAt = Date.parse(store.publication!.results![0]!.spg!.unansweredAt!);
    // EBOS is given ten minutes to show it.
    spgState.client = sim;
    expect(await syncSpgVideos(new Date(sentAt + 5 * 60_000))).toBe(0);
    expect(await syncSpgVideos(new Date(sentAt + 15 * 60_000))).toBe(1);
    expect(store.publication!.state).toBe("failed");
    expect(store.publication!.results![0]!.spg).toBeUndefined();
    await deliverPublication({ animationId: 42 }, new Date(sentAt + 30 * 60_000));
    expect([...sim.held.keys()]).toEqual(["pub-formations-anim-42-youtube"]);
    expect(store.publication!.state).toBe("handed");
  });

  it("the cron declares the delivered videos EBOS does not know, and leaves the others", async () => {
    store.brand = "ctffactory";
    const { prisma } = await import("@/lib/db");
    vi.mocked(prisma.actionLog.findMany).mockResolvedValueOnce([{ payload: { animationId: 11 } }, { payload: { longVideoId: 3 } }] as never);
    vi.mocked(prisma.productionMission.findMany).mockResolvedValueOnce([{ animationId: 42 }] as never);
    expect(await declareDeliveredVideos(NOW)).toBe(1);
    expect(prisma.productionMission.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { status: "delivered", targetBrand: { notIn: ["cissp", "ia"] }, animation: { is: { id: { notIn: [11] }, status: "ready", blobPathname: { not: null } } } } }));
    expect((spgState.client as ReturnType<typeof simulatedSpg>).productions.get("formations:animation/42")).toMatchObject({ brand_id: "ctffactory" });
    spgState.client = null;
    expect(await declareDeliveredVideos(NOW)).toBe(0);
  });

  it("the cron takes the SPG's answer: published with its address", async () => {
    await publishVideo({ animationId: 42 }, NOW);
    await new Promise((r) => setTimeout(r, 0));
    const sim = spgState.client as ReturnType<typeof simulatedSpg>;
    spgState.client = { ...sim, mission: vi.fn(async () => ({ status: "published" })), results: vi.fn(async (id: string) => [{ outcome: "published", public_url: `https://example.test/${id}`, provider_post_ref: id }]) };
    expect(await syncSpgVideos(new Date("2026-12-23T12:00:00Z"))).toBe(1);
    const p = store.publication!;
    expect(p.results!.filter((r) => r.ok).map((r) => r.network)).toEqual(["youtube", "instagram"]);
    expect(p.results!.find((r) => r.network === "youtube")!.url).toBe("https://example.test/pub-formations-anim-42-youtube");
  });

  describe("a send the SPG failed", () => {
    const refusal = { outcome: "failed_permanent", public_url: null, provider_post_ref: null };
    const target = { animationId: 42 };
    /** The SPG as it answers for this mission; submitting or validating again would be seen. */
    const spgSays = (status: string, results: unknown[]) => {
      const c = { accounts: vi.fn(async () => ACCOUNTS), submit: vi.fn(), validate: vi.fn(), mission: vi.fn(async () => ({ status })), results: vi.fn(async () => results) };
      spgState.client = c;
      return c;
    };
    const day = (n: number) => new Date(NOW.getTime() + n * 86_400_000);
    beforeEach(async () => {
      vi.mocked((await import("@/lib/integration-alerts-server")).reportIntegrationError).mockClear();
      store.publication = { state: "handed", by: "admin", networks: ["instagram"], final: FINAL, at: NOW.toISOString(), attempts: 1, results: [{ network: "instagram", ok: false, spg: { missionId: "pub-formations-anim-42-instagram", pending: true } }] };
      spgSays("failed", [refusal]);
      expect(await syncSpgVideos(NOW)).toBe(1);
      expect(store.publication!.state).toBe("failed");
    });

    it("is shown published once relaunched in EBOS, without a second submission nor a second alert", async () => {
      const { reportIntegrationError } = await import("@/lib/integration-alerts-server");
      expect(reportIntegrationError).toHaveBeenCalledTimes(1);
      const sending = spgSays("queued", [refusal]);
      expect(await syncSpgVideos(day(1))).toBe(1);
      expect(store.publication!.state).toBe("handed");
      await deliverPublication(target, day(1));
      const sent = spgSays("published", [refusal, { outcome: "published", public_url: "https://instagram.com/p/abc", provider_post_ref: "abc" }]);
      expect(await syncSpgVideos(day(2))).toBe(1);
      expect(store.publication!).toMatchObject({ state: "published", results: [{ network: "instagram", ok: true, url: "https://instagram.com/p/abc" }] });
      for (const c of [sending, sent]) for (const f of [c.submit, c.validate]) expect(f).not.toHaveBeenCalled();
      expect(reportIntegrationError).toHaveBeenCalledTimes(1);
    });

    it("a lasting failure stays failed, is read for 7 days, then no more", async () => {
      const spg = spgSays("failed", [refusal]);
      const before = structuredClone(store.publication);
      expect(await syncSpgVideos(day(6))).toBe(0);
      expect(spg.mission).toHaveBeenCalledTimes(1);
      expect(await syncSpgVideos(day(7))).toBe(0);
      expect(spg.mission).toHaveBeenCalledTimes(1);
      expect(store.publication).toEqual(before);
    });

    it("is never submitted a second time by the publication run", async () => {
      expect(pendingNetworks(store.publication!)).toEqual([]);
      const spg = spgSays("failed", [refusal]);
      for (const n of [1, 2, 3]) await deliverPublication(target, day(n));
      expect(spg.submit).not.toHaveBeenCalled();
      expect(spg.validate).not.toHaveBeenCalled();
      expect(store.publication!.results![0]!.spg!.failedAt).toBe(NOW.toISOString());
    });
  });

  it("declares another brand's video to the SPG by reference and fingerprint, and refuses one of this product's brands", async () => {
    store.brand = "examboot";
    const r = await declareVideoToSpg({ animationId: 42 }, NOW);
    expect(r.ok).toBe(true);
    const row = (spgState.client as ReturnType<typeof simulatedSpg>).productions.get("formations:animation/42")!;
    expect(row).toMatchObject({ brand_id: "examboot", media_type: "video/mp4", title: "Le domaine 1 du CISSP" });
    expect(row.asset_sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(store.logs).toContainEqual({ data: { type: "spg_media_handed", payload: { assetRef: "formations:animation/42", pathname: "motion/42.mp4" } } });
    store.brand = "cissp";
    expect(await declareVideoToSpg({ animationId: 42 }, NOW)).toEqual({ ok: false, error: "Vidéo d'une marque de Formations : elle se publie par la validation (Demandes), pas par une déclaration." });
    spgState.client = null;
    expect((await declareVideoToSpg({ animationId: 42 }, NOW)).ok).toBe(false);
  });
});
