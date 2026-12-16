import { beforeEach, describe, expect, it, vi } from "vitest";

import { brandOfState, consentUrl, makeState, targets, tiktokPostBody, tiktokPrivacy, youtubeMetadata } from "@/lib/social/networks";
import { type Publication, pendingNetworks, publicationOutcome } from "@/lib/studio/publication";

/**
 * Direct publication (mission 2, piste 14): each brand connects its own
 * accounts; Ben's validation sends the video to each network, keeps each
 * result, and tries a failed network again without touching the others.
 */
const store = vi.hoisted(() => ({ publication: null as Publication | null, logs: [] as unknown[] }));
const social = vi.hoisted(() => ({ youtube: vi.fn(), tiktok: vi.fn(), instagram: vi.fn(), connected: ["youtube", "tiktok", "instagram"] as string[] }));

vi.mock("next/server", () => ({ after: (task: () => Promise<unknown>) => void task() }));
vi.mock("@/lib/db", () => ({
  prisma: {
    marketingAnimation: { findUnique: vi.fn(async () => ({ blobPathname: "motion/7.mp4" })), findMany: vi.fn(async () => [{ id: 7 }]) },
    longVideo: { findUnique: vi.fn(async () => null), findMany: vi.fn(async () => []) },
    actionLog: { create: vi.fn(async (a: unknown) => store.logs.push(a)) },
  },
}));
vi.mock("@/lib/integration-alerts-server", () => ({ reportIntegrationError: vi.fn(async () => undefined) }));
vi.mock("@/lib/studio/publication-server", () => ({
  publicationOf: vi.fn(async () => store.publication),
  savePublication: vi.fn(async (_t: unknown, p: Publication) => void (store.publication = p)),
  brandIdOf: vi.fn(async () => "ctffactory"),
}));
vi.mock("@/lib/social/server", () => ({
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
    await vi.waitFor(() => expect(store.publication?.state).toBe("partial"));
    expect(social.youtube).toHaveBeenCalledWith(expect.objectContaining({ brandId: "ctffactory", pathname: "motion/7.mp4", title: "Titre", tags: ["cyber"] }));
    expect(store.publication?.results).toEqual([
      { network: "youtube", ok: true, id: "yt1", url: "https://youtu.be/yt1" },
      { network: "tiktok", ok: true, id: "tk1" },
      { network: "instagram", ok: false, error: "Instagram refuse" },
    ]);
    expect(await publishVideo({ animationId: 7 })).toMatchObject({ ok: false });
  });

  it("the cron tries only the failed network again, three runs at most", async () => {
    const { deliverPublication, publishValidatedVideos } = await import("@/lib/studio/publish-server");
    store.publication = { ...store.publication!, state: "partial", attempts: 1, results: [{ network: "youtube", ok: true, id: "yt1" }, { network: "tiktok", ok: true, id: "tk1" }, { network: "instagram", ok: false, error: "x" }] };
    social.instagram.mockResolvedValue({ id: "ig1" });
    expect(await publishValidatedVideos()).toBe(1);
    expect(social.youtube).not.toHaveBeenCalled();
    expect(social.tiktok).not.toHaveBeenCalled();
    expect(store.publication?.state).toBe("published");
    store.publication = { ...store.publication!, state: "failed", attempts: 3 };
    await deliverPublication({ animationId: 7 });
    expect(store.publication?.state).toBe("failed");
  });

  it("a network the brand has not connected is a failure that says where to connect it", async () => {
    social.connected = ["youtube"];
    const { deliverPublication } = await import("@/lib/studio/publish-server");
    store.publication = { ...store.publication!, state: "validated", networks: ["youtube", "tiktok"] };
    await deliverPublication({ animationId: 7 });
    expect(store.publication?.state).toBe("partial");
    expect(store.publication?.results?.[1]).toMatchObject({ network: "tiktok", ok: false, error: expect.stringContaining("Admin › Marques") });
    expect(social.tiktok).not.toHaveBeenCalled();
  });
});
