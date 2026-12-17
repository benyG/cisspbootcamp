import { describe, expect, it } from "vitest";

import { stoppedConnector } from "@/lib/publishing/connectors";
import { idempotencyKey, simulatedSpg, spgClient } from "@/lib/publishing/spg";

/**
 * Consumer side of the central SPG (direction 16/12): the SPG holds the
 * delegated accounts and their brand authorisations and executes; this
 * product chooses among the destinations it authorises and hands each target
 * once. Simulated only: no SPG, no network, no token.
 */
const content = { text: "Une vidéo « test » — été", media: { kind: "video" as const, url: "https://x.test/v.mp4", sha256: "a".repeat(64) } };
const submission = { missionId: "m-1", issuingBrand: "cissp", targetId: "t-1", accountId: "acc-1", network: "linkedin" as const, content, reviewMode: "human_review" as const };

describe("SPG consumer", () => {
  it("is not activated: no live client until the SPG contracts are pinned", () => {
    expect(spgClient()).toBeNull();
  });

  it("computes EBOS's idempotency key (contracts/publication/README.md), the same as Python on the same target", () => {
    // Python: sha256("publication-idem.v1\nm-1\nt-1\nacc-1\n" + sha256(json.dumps(content, sort_keys=True, separators=(",", ":"), ensure_ascii=False)))
    expect(idempotencyKey(submission)).toBe("6427eb9ecd2a9641100c8de6c7ad09df456b555d87fc8f2aff5ccba93ddc88da");
    expect(idempotencyKey({ ...submission, content: { ...content, text: "autre" } })).not.toBe(idempotencyKey(submission));
  });

  it("reads the destinations the SPG authorises for a brand; the SPG decides, nothing is stored here", async () => {
    const spg = simulatedSpg([
      { accountId: "acc-1", network: "linkedin", displayName: "Profil", authorizedBrands: ["cissp", "ia"] },
      { accountId: "acc-2", network: "tiktok", displayName: "TikTok pilote", authorizedBrands: ["examboot"] },
    ]);
    expect((await spg.destinations("cissp")).map((d) => d.accountId)).toEqual(["acc-1"]);
    expect((await spg.destinations("examboot")).map((d) => d.accountId)).toEqual(["acc-2"]);
  });

  it("hands a target once: the same key again is a duplicate, never a second publication", async () => {
    const spg = simulatedSpg([{ accountId: "acc-1", network: "linkedin", displayName: "Profil", authorizedBrands: ["cissp"] }]);
    expect(await spg.submit(submission)).toMatchObject({ outcome: "accepted" });
    expect(await spg.submit(submission)).toMatchObject({ outcome: "skipped_duplicate" });
    expect(spg.submitted).toHaveLength(1);
  });

  it("is refused by the SPG for a brand it does not authorise on the account, or an unknown account", async () => {
    const spg = simulatedSpg([{ accountId: "acc-1", network: "linkedin", displayName: "Profil", authorizedBrands: ["ia"] }]);
    expect(await spg.submit(submission)).toMatchObject({ outcome: "refused", reason: expect.stringContaining("non autorisée") });
    expect(await spg.submit({ ...submission, accountId: "acc-9" })).toMatchObject({ outcome: "refused" });
    expect(spg.submitted).toEqual([]);
  });

  it("carries no token or secret in what it hands over", () => {
    expect(JSON.stringify(submission)).not.toMatch(/token|secret|sealed|password/i);
  });
});

describe("stopped connectors (no active local mode for them)", () => {
  it("are the ones this deployment has no application key for", () => {
    const all = { LINKEDIN_CLIENT_ID: "x", META_APP_ID: "x", AUTH_GOOGLE_ID: "x", TIKTOK_CLIENT_KEY: "x" };
    for (const n of ["linkedin", "facebook", "instagram", "youtube", "tiktok"] as const) expect(stoppedConnector(n, all)).toBeNull();
    expect(stoppedConnector("tiktok", { ...all, TIKTOK_CLIENT_KEY: "" })).toContain("TIKTOK_CLIENT_KEY absent");
    expect(stoppedConnector("instagram", { ...all, META_APP_ID: "" })).toContain("Meta");
    expect(stoppedConnector("facebook", { ...all, META_APP_ID: "" })).toContain("Meta");
    expect(stoppedConnector("youtube", { ...all, AUTH_GOOGLE_ID: "" })).toContain("YouTube");
    expect(stoppedConnector("linkedin", { ...all, LINKEDIN_CLIENT_ID: "" })).toContain("LinkedIn");
  });
});
