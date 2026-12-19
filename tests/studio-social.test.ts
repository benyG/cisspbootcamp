import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { brandOfState, consentUrl, makeState, targets, tiktokPostBody, tiktokPrivacy, youtubeMetadata } from "@/lib/social/networks";
import { type Publication, pendingNetworks, publicationOutcome } from "@/lib/studio/publication";

/**
 * Direct publication (mission 2, piste 14): each brand connects its own
 * accounts; Ben's validation sends the video to each network, keeps each
 * result, and tries a failed network again without touching the others.
 */
const store = vi.hoisted(() => ({ publication: null as Publication | null, logs: [] as unknown[], account: null as unknown, stopped: null as string | null, brand: "cissp" }));
vi.mock("@/lib/publishing/connectors", () => ({ stoppedConnector: (network: string) => (store.stopped === network ? `Connecteur ${network} arrêté sur ce déploiement.` : null) }));
const social = vi.hoisted(() => ({ youtube: vi.fn(), tiktok: vi.fn(), instagram: vi.fn(), connected: ["youtube", "tiktok", "instagram"] as string[] }));

vi.mock("next/server", () => ({ after: (task: () => Promise<unknown>) => void task() }));
vi.mock("@/lib/db", () => ({
  prisma: {
    marketingAnimation: { findUnique: vi.fn(async () => ({ blobPathname: "motion/7.mp4" })), findMany: vi.fn(async () => [{ id: 7 }]) },
    longVideo: { findUnique: vi.fn(async () => null), findMany: vi.fn(async () => []) },
    actionLog: { create: vi.fn(async (a: unknown) => store.logs.push(a)) },
    // The brand connected its own accounts (Admin › Marques), Instagram included.
    socialConnection: { findUnique: vi.fn(async () => ({ id: 1 })) },
    // The registry as the explicit migration leaves it: each brand's own accounts; a test may set one account otherwise.
    publishingAccount: { findUnique: vi.fn(async ({ where }: { where: { ref: string } }) => ((store.account as { ref?: string } | null)?.ref === where.ref ? store.account : { ref: where.ref, network: where.ref.split(":")[0], owner: where.ref.split(":")[1], mode: "local", present: true, grants: [] })) },
  },
}));
vi.mock("@/lib/publishing/server", () => ({ syncRegistry: vi.fn(async () => undefined) }));
const later = vi.hoisted(() => ({ declareLater: vi.fn() }));
vi.mock("@/lib/production/declare-later", () => later);
vi.mock("@/lib/integration-alerts-server", () => ({ reportIntegrationError: vi.fn(async () => undefined) }));
vi.mock("@/lib/studio/publication-server", () => ({
  publicationOf: vi.fn(async () => (store.publication ? structuredClone(store.publication) : null)),
  savePublication: vi.fn(async (_t: unknown, p: Publication) => void (store.publication = structuredClone(p))),
  // As the database does it: written only if the publication is still the one read.
  claimPublication: vi.fn(async (_t: unknown, seen: Publication, next: Publication) => {
    if (store.publication?.state !== seen.state || (store.publication?.at ?? "") !== (seen.at ?? "")) return false;
    store.publication = structuredClone(next);
    return true;
  }),
  missionBound: vi.fn(async (t: { animationId?: number }) => t.animationId === 99),
  brandIdOf: vi.fn(async () => store.brand),
  LONG_VIDEO_ELSEWHERE: "Vidéo longue d'une autre marque : rien n'a été envoyé.",
}));
vi.mock("@/lib/social/server", () => ({
  SocialError: class SocialError extends Error {
    constructor(message: string, readonly definite: boolean) {
      super(message);
    }
  },
  brandConnections: vi.fn(async () => social.connected.map((network) => ({ network, account: "x", connectedAt: "" }))),
  publishOnYouTube: social.youtube,
  publishOnTikTok: social.tiktok,
  publishOnBrandInstagram: social.instagram,
}));

const final = { youtubeTitle: "Titre", youtube: "Description", instagram: "Légende", tiktok: "Court" };

describe("the networks, as data", () => {
  it("asks each network's consent with the brand in the state", () => {
    const state = makeState("ctffactory", "n".repeat(43));
    expect(brandOfState(state)).toBe("ctffactory");
    expect(brandOfState("../x.nonce")).toBeNull();
    const input = { appUrl: "https://app.test/", state, googleClientId: "g", tiktokClientKey: "t", metaAppId: "m", metaVersion: "v26.0" };
    const yt = new URL(consentUrl("youtube", input));
    expect(yt.searchParams.get("access_type")).toBe("offline");
    expect(yt.searchParams.get("redirect_uri")).toBe("https://app.test/api/social/youtube/callback");
    expect(yt.searchParams.get("scope")).toContain("youtube.upload");
    expect(new URL(consentUrl("tiktok", input)).searchParams.get("scope")).toBe("user.info.basic,video.publish");
    expect(consentUrl("instagram", input)).toContain("facebook.com/v26.0/dialog/oauth");
  });

  it("holds YouTube's limits, picks TikTok's most public privacy, posts from our link", () => {
    const m = youtubeMetadata({ title: "<b>" + "t".repeat(200), description: "é".repeat(4000), privacy: "public" });
    expect(m.snippet.title).toHaveLength(100);
    expect(m.snippet.title).not.toContain("<");
    expect(new TextEncoder().encode(m.snippet.description).length).toBeLessThanOrEqual(5000);
    expect(m.status.selfDeclaredMadeForKids).toBe(false);
    expect(tiktokPrivacy(["SELF_ONLY", "PUBLIC_TO_EVERYONE"])).toBe("PUBLIC_TO_EVERYONE");
    expect(tiktokPrivacy(["SELF_ONLY"])).toBe("SELF_ONLY");
    expect(tiktokPostBody({ caption: "c", videoUrl: "https://app.test/m/x.mp4", privacy: "SELF_ONLY" }).source_info).toEqual({ source: "PULL_FROM_URL", video_url: "https://app.test/m/x.mp4" });
    expect(targets(["youtube", "tiktok"], ["tiktok"])).toEqual({ go: ["tiktok"], missing: ["youtube"] });
  });

  it("never overwrites a success, and says published, partial or failed", () => {
    const prev = [{ network: "youtube" as const, ok: true, id: "a" }];
    expect(publicationOutcome(["youtube", "tiktok"], prev, [{ network: "youtube", ok: false, error: "x" }, { network: "tiktok", ok: true, id: "b" }])).toEqual({ results: [prev[0], { network: "tiktok", ok: true, id: "b" }], state: "published" });
    expect(publicationOutcome(["youtube", "tiktok"], [], [{ network: "youtube", ok: true }, { network: "tiktok", ok: false, error: "e" }]).state).toBe("partial");
    expect(publicationOutcome(["youtube"], [], [{ network: "youtube", ok: false }]).state).toBe("failed");
    expect(pendingNetworks({ networks: ["youtube", "tiktok"], results: prev })).toEqual(["tiktok"]);
  });
});

describe("validation = publication", () => {
  beforeEach(() => {
    store.logs = [];
    social.connected = ["youtube", "tiktok", "instagram"];
    social.youtube.mockReset().mockResolvedValue({ id: "yt1", url: "https://youtu.be/yt1" });
    social.tiktok.mockReset().mockResolvedValue({ id: "tk1" });
    social.instagram.mockReset().mockRejectedValue(new Error("Instagram refuse"));
    store.publication = { state: "awaiting", by: "mcp:Videographer", networks: ["youtube", "tiktok", "instagram"], final, texts: { youtube: { title: "Titre", description: "D" }, instagram: { caption: "L" }, tiktok: { caption: "C" }, hashtags: ["cyber"] } };
  });

  it("Ben's yes publishes on each network and keeps each result", async () => {
    const { publishVideo } = await import("@/lib/studio/publish-server");
    const r = await publishVideo({ animationId: 7 });
    expect(r.ok).toBe(true);
    expect(later.declareLater).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(store.publication?.state).toBe("partial"));
    expect(social.youtube).toHaveBeenCalledWith(expect.objectContaining({ brandId: "cissp", pathname: "motion/7.mp4", title: "Titre", tags: ["cyber"] }));
    expect(store.publication?.results).toEqual([
      { network: "youtube", ok: true, id: "yt1", url: "https://youtu.be/yt1" },
      { network: "tiktok", ok: true, id: "tk1" },
      { network: "instagram", ok: false, error: "Instagram refuse", uncertain: true },
    ]);
    expect(await publishVideo({ animationId: 7 })).toMatchObject({ ok: false });
  });

  it("the cron tries only the failed network again, three runs at most", async () => {
    const { deliverPublication, publishValidatedVideos } = await import("@/lib/studio/publish-server");
    store.publication = { ...store.publication!, state: "partial", attempts: 1, at: "2026-12-16T10:00:00.000Z", results: [{ network: "youtube", ok: true, id: "yt1" }, { network: "tiktok", ok: true, id: "tk1" }, { network: "instagram", ok: false, error: "x" }] };
    social.instagram.mockResolvedValue({ id: "ig1" });
    expect(await publishValidatedVideos()).toBe(1);
    expect(social.youtube).not.toHaveBeenCalled();
    expect(social.tiktok).not.toHaveBeenCalled();
    expect(store.publication?.state).toBe("published");
    store.publication = { ...store.publication!, state: "failed", attempts: 3, at: "2026-12-16T10:00:00.000Z" };
    await deliverPublication({ animationId: 7 });
    expect(store.publication?.state).toBe("failed");
  });

  it("a network the brand has not connected is a failure that says where to connect it", async () => {
    social.connected = ["youtube"];
    const { deliverPublication } = await import("@/lib/studio/publish-server");
    store.publication = { ...store.publication!, state: "validated", networks: ["youtube", "tiktok"], at: "2026-12-16T10:00:00.000Z" };
    await deliverPublication({ animationId: 7 });
    expect(store.publication?.state).toBe("partial");
    expect(store.publication?.results?.[1]).toMatchObject({ network: "tiktok", ok: false, error: expect.stringContaining("Admin › Marques") });
    expect(social.tiktok).not.toHaveBeenCalled();
  });
});

describe("the publishing port before each network (step 2)", () => {
  it("a network whose account Ben cut is a sure failure, never sent, the others go out", async () => {
    social.connected = ["youtube", "tiktok"];
    social.youtube.mockReset().mockResolvedValue({ id: "yt1", url: "https://youtu.be/yt1" });
    social.tiktok.mockReset();
    store.account = { ref: "tiktok:cissp", network: "tiktok", owner: "cissp", mode: "disabled", present: true, grants: [] };
    const { deliverPublication } = await import("@/lib/studio/publish-server");
    store.publication = { state: "validated", at: "2026-12-16T10:00:00.000Z", by: "admin", networks: ["youtube", "tiktok"], final, texts: { youtube: { title: "Titre", description: "D" }, instagram: { caption: "L" }, tiktok: { caption: "C" }, hashtags: [] } };
    await deliverPublication({ animationId: 7 });
    store.account = null;
    expect(social.tiktok).not.toHaveBeenCalled();
    expect(social.youtube).toHaveBeenCalledTimes(1);
    expect(store.publication?.results?.find((r) => r.network === "tiktok")).toEqual({ network: "tiktok", ok: false, error: expect.stringContaining("Rien n'a été envoyé sur tiktok") });
  });

  it("a connector stopped on this deployment never publishes locally (SPG directive 16/12), and an account confided to the SPG never falls back to local", async () => {
    social.connected = ["youtube", "tiktok"];
    social.youtube.mockReset().mockResolvedValue({ id: "yt1", url: "https://youtu.be/yt1" });
    social.tiktok.mockReset();
    store.stopped = "tiktok";
    const { deliverPublication } = await import("@/lib/studio/publish-server");
    store.publication = { state: "validated", at: "2026-12-16T10:00:00.000Z", by: "admin", networks: ["youtube", "tiktok"], final, texts: { youtube: { title: "Titre", description: "D" }, instagram: { caption: "L" }, tiktok: { caption: "C" }, hashtags: [] } };
    await deliverPublication({ animationId: 7 });
    store.stopped = null;
    expect(social.tiktok).not.toHaveBeenCalled();
    expect(store.publication?.results?.find((r) => r.network === "tiktok")).toMatchObject({ ok: false, error: expect.stringContaining("arrêté") });
    social.youtube.mockReset();
    store.account = { ref: "youtube:cissp", network: "youtube", owner: "cissp", mode: "delegated", present: true, grants: [] };
    store.publication = { ...store.publication!, state: "validated", networks: ["youtube"], results: [], at: "2026-12-16T11:00:00.000Z" };
    await deliverPublication({ animationId: 7 });
    store.account = null;
    expect(social.youtube).not.toHaveBeenCalled();
    expect(store.publication?.results?.[0]).toMatchObject({ network: "youtube", ok: false, error: expect.stringContaining("SPG") });
  });
});

describe("never published twice (recette 16/12)", () => {
  beforeEach(() => {
    social.connected = ["youtube", "tiktok", "instagram"];
    social.youtube.mockReset().mockResolvedValue({ id: "yt1", url: "https://youtu.be/yt1" });
    social.tiktok.mockReset().mockResolvedValue({ id: "tk1" });
    social.instagram.mockReset().mockResolvedValue({ id: "ig1" });
    store.publication = { state: "validated", at: "2026-12-16T10:00:00.000Z", by: "admin", networks: ["youtube", "tiktok", "instagram"], final, texts: { youtube: { title: "Titre", description: "D" }, instagram: { caption: "L" }, tiktok: { caption: "C" }, hashtags: [] } };
  });

  it("two runs at the same moment (the validation and the cron): one sends, the other stands back", async () => {
    const { deliverPublication } = await import("@/lib/studio/publish-server");
    await Promise.all([deliverPublication({ animationId: 7 }), deliverPublication({ animationId: 7 }), deliverPublication({ animationId: 7 })]);
    expect(social.youtube).toHaveBeenCalledTimes(1);
    expect(social.tiktok).toHaveBeenCalledTimes(1);
    expect(social.instagram).toHaveBeenCalledTimes(1);
    expect(store.publication?.state).toBe("published");
  });

  it("a send that may have gone out (timeout, cut run) is never sent again by itself; a refusal the network answered is", async () => {
    const { deliverPublication } = await import("@/lib/studio/publish-server");
    const { SocialError: Sure } = (await import("@/lib/social/server")) as unknown as { SocialError: new (m: string, d: boolean) => Error };
    social.youtube.mockRejectedValueOnce(new Error("The operation was aborted due to timeout"));
    social.tiktok.mockRejectedValueOnce(new Sure("Publication TikTok : 400 spam_risk", true));
    await deliverPublication({ animationId: 7 });
    expect(store.publication?.state).toBe("partial");
    expect(store.publication?.results?.find((r) => r.network === "youtube")).toMatchObject({ ok: false, uncertain: true });
    await deliverPublication({ animationId: 7 }, new Date("2026-12-16T12:00:00Z"));
    expect(social.youtube).toHaveBeenCalledTimes(1);
    expect(social.tiktok).toHaveBeenCalledTimes(2);
    expect(store.publication?.results?.find((r) => r.network === "tiktok")).toMatchObject({ ok: true });
  });

  it("a run cut while sending leaves that network uncertain, and sends only the ones not yet tried", async () => {
    const { deliverPublication } = await import("@/lib/studio/publish-server");
    store.publication = { ...store.publication!, state: "publishing", at: "2026-12-16T10:00:00.000Z", inflight: "tiktok", results: [{ network: "youtube", ok: true, id: "yt0" }] };
    await deliverPublication({ animationId: 7 }, new Date("2026-12-16T11:00:00Z"));
    expect(social.youtube).not.toHaveBeenCalled();
    expect(social.tiktok).not.toHaveBeenCalled();
    expect(social.instagram).toHaveBeenCalledTimes(1);
    expect(store.publication?.results?.find((r) => r.network === "tiktok")).toMatchObject({ uncertain: true, error: expect.stringContaining("vérifiez") });
    expect(store.publication?.state).toBe("partial");
  });

  it("a video of an EBOS mission is delivered, never published", async () => {
    const { publishVideo } = await import("@/lib/studio/publish-server");
    expect(await publishVideo({ animationId: 99 })).toMatchObject({ ok: false, error: expect.stringContaining("mission EBOS") });
  });
});

describe("a video of another product's brand (direction 19/12)", () => {
  const nothingSent = () => [social.youtube, social.tiktok, social.instagram].forEach((send) => expect(send).not.toHaveBeenCalled());

  beforeEach(() => {
    store.brand = "ctffactory";
    later.declareLater.mockClear();
    social.connected = ["youtube", "tiktok", "instagram"];
    for (const send of [social.youtube, social.tiktok, social.instagram]) send.mockReset().mockResolvedValue({ id: "x" });
    store.publication = { state: "awaiting", at: "2026-12-19T10:00:00.000Z", by: "admin", networks: ["youtube", "tiktok"], final };
  });
  afterEach(() => {
    store.brand = "cissp";
  });

  it("Ben's yes declares it to EBOS and posts nothing, even on connected accounts", async () => {
    const { publishVideo, publishValidatedVideos } = await import("@/lib/studio/publish-server");
    expect(await publishVideo({ animationId: 7 })).toMatchObject({ ok: true, message: expect.stringContaining("EBOS") });
    expect(store.publication?.state).toBe("handed");
    expect(later.declareLater).toHaveBeenCalledWith(7);
    await publishValidatedVideos();
    expect(store.publication?.state).toBe("handed");
    nothingSent();
  });

  it("one validated before, and not sent yet, is handed to EBOS by the cron", async () => {
    const { publishValidatedVideos } = await import("@/lib/studio/publish-server");
    store.publication = { ...store.publication!, state: "validated" };
    await publishValidatedVideos();
    expect(store.publication?.state).toBe("handed");
    expect(later.declareLater).toHaveBeenCalledWith(7);
    nothingSent();
  });

  it("one the studio already posted somewhere is neither finished here nor declared by itself", async () => {
    const { publishValidatedVideos } = await import("@/lib/studio/publish-server");
    store.publication = { ...store.publication!, state: "partial", attempts: 1, results: [{ network: "youtube", ok: true, id: "yt1" }, { network: "tiktok", ok: false, error: "x" }] };
    await publishValidatedVideos();
    expect(store.publication?.state).toBe("partial");
    store.publication = { ...store.publication!, state: "publishing", at: "2026-12-19T08:00:00.000Z", inflight: "tiktok", results: [] };
    await publishValidatedVideos(new Date("2026-12-19T10:00:00Z"));
    expect(store.publication).toMatchObject({ state: "failed", inflight: null });
    expect(store.publication?.results?.find((r) => r.network === "tiktok")).toMatchObject({ uncertain: true });
    expect(later.declareLater).not.toHaveBeenCalled();
    nothingSent();
  });

  it("a long video says that nothing can go out, and still waits", async () => {
    const { publishVideo } = await import("@/lib/studio/publish-server");
    expect(await publishVideo({ longVideoId: 3 })).toMatchObject({ ok: false, error: expect.stringContaining("Vidéo longue") });
    expect(store.publication?.state).toBe("awaiting");
    nothingSent();
  });
});
