import { createHash } from "node:crypto";

import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The media the SPG fetches (app/api/spg/media): served as a stream, never
 * held whole in memory, because a Vercel function answers 4.5 MB at most in
 * one piece and a short video weighs far more (video n° 10: 19.5 MB, 23/12).
 */

const SIZE = 6 * 1024 * 1024;
const bytes = new Uint8Array(SIZE).map((_, i) => i % 251);
const { read } = vi.hoisted(() => ({ read: vi.fn() }));

vi.mock("@/lib/db", () => ({
  prisma: {
    marketingAnimation: { findUnique: vi.fn(async ({ where }: { where: { id: number } }) => (where.id === 10 ? { blobPathname: "marketing/animations/10.mp4", carouselPathname: null } : null)) },
    longVideo: { findUnique: vi.fn(async () => null) },
    marketingImage: { findUnique: vi.fn(async () => null) },
  },
}));
vi.mock("@/lib/minimax", () => ({
  readStoredSized: read,
  readBytes: vi.fn(() => {
    throw new Error("the route must not read the whole file");
  }),
}));

vi.mock("@/lib/publishing/spg-media-server", () => ({ removeHandedMedia: vi.fn() }));

import { GET } from "@/app/api/spg/media/route";

const TOKEN = "spg-read-token-for-tests";
const ask = (ref: string, token: string | null = TOKEN) =>
  GET(new NextRequest(`https://www.cisspbootcamp.online/api/spg/media?ref=${encodeURIComponent(ref)}`, { headers: token ? { authorization: `Bearer ${token}` } : {} }));

beforeEach(() => {
  vi.stubEnv("SPG_MEDIA_TOKEN_SHA256", createHash("sha256").update(TOKEN).digest("hex"));
  read.mockReset();
  read.mockImplementation(async () => ({ stream: new Response(bytes).body!, size: SIZE }));
});
afterEach(() => vi.unstubAllEnvs());

describe("SPG media route", () => {
  it("streams a video larger than 4.5 MB, with its size and type", async () => {
    const res = await ask("formations:animation/10");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("video/mp4");
    expect(res.headers.get("content-length")).toBe(String(SIZE));
    expect(read).toHaveBeenCalledWith("marketing/animations/10.mp4");
    const got = new Uint8Array(await res.arrayBuffer());
    expect(got.length).toBe(SIZE);
    expect(createHash("sha256").update(got).digest("hex")).toBe(createHash("sha256").update(bytes).digest("hex"));
  });

  it("omits the size when the store does not give it", async () => {
    read.mockImplementation(async () => ({ stream: new Response(bytes).body!, size: null }));
    const res = await ask("formations:animation/10");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-length")).toBeNull();
  });

  it("refuses without the SPG's read token, and never says whether the file exists", async () => {
    expect((await ask("formations:animation/10", null)).status).toBe(401);
    expect((await ask("formations:animation/10", "wrong")).status).toBe(401);
    expect(read).not.toHaveBeenCalled();
  });

  it("answers 404 for an unknown reference or a missing file", async () => {
    expect((await ask("formations:animation/11")).status).toBe(404);
    expect((await ask("not-a-ref")).status).toBe(404);
    read.mockImplementation(async () => null);
    expect((await ask("formations:animation/10")).status).toBe(404);
  });
});
