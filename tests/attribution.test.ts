import { describe, expect, it } from "vitest";

import { MEDIA, MIN_POSTS, type PostResult, resultsBy, verdict } from "@/lib/marketing/attribution";

const post = (over: Partial<PostResult>): PostResult => ({ channel: "linkedin", format: "standard", pillar: "notions", media: null, published: true, visitors: 0, leads: 0, calls: 0, paid: 0, ...over });

describe("what brings prospects (Ben, 07/12)", () => {
  it("adds up each group and leaves out posts that never went out", () => {
    const rows = resultsBy([
      post({ media: "carousel", visitors: 30, leads: 3, calls: 1, paid: 1 }),
      post({ media: "carousel", visitors: 10, leads: 1 }),
      post({ media: "photo", visitors: 5 }),
      post({ media: "photo", published: false }),
      post({ media: null, published: false, visitors: 2, leads: 1 }),
    ], "media");
    expect(rows.find((r) => r.key === "carousel")).toMatchObject({ posts: 2, visitors: 40, leads: 4, calls: 1, paid: 1, perPost: 2 });
    expect(rows.find((r) => r.key === "photo")).toMatchObject({ posts: 1, leads: 0 });
    expect(rows.find((r) => r.key === "unknown")).toMatchObject({ posts: 1, leads: 1 });
  });

  it("puts groups with enough posts first, then the best rate", () => {
    const many = Array.from({ length: MIN_POSTS }, () => post({ media: "animation", leads: 1 }));
    const rows = resultsBy([...many, post({ media: "video", leads: 9 })], "media");
    expect(rows.map((r) => [r.key, r.solid])).toEqual([["animation", true], ["video", false]]);
  });

  it("groups by format, channel or pillar, a missing format counting as standard", () => {
    const posts = [post({ format: null, channel: "tiktok" }), post({ format: "cas", pillar: "carriere" })];
    expect(resultsBy(posts, "format").map((r) => r.key).sort()).toEqual(["cas", "standard"]);
    expect(resultsBy(posts, "channel").map((r) => r.key).sort()).toEqual(["linkedin", "tiktok"]);
    expect(resultsBy(posts, "pillar").map((r) => r.key).sort()).toEqual(["carriere", "notions"]);
  });

  it("says something only when two solid groups exist and the best beats the average", () => {
    const label = (k: string) => MEDIA[k as keyof typeof MEDIA] ?? k;
    const few = [post({ media: "carousel", leads: 5 }), post({ media: "photo" })];
    expect(verdict(few, "media", label, "analyses")).toBeNull();
    const posts = [
      ...Array.from({ length: 3 }, () => post({ media: "carousel", leads: 3 })),
      ...Array.from({ length: 3 }, () => post({ media: "photo", leads: 1 })),
    ];
    expect(verdict(posts, "media", label, "analyses")).toBe("Carrousel : 3 analyses par post, contre 2 en moyenne sur 6 posts.");
  });
});
