import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  marketingAnimation: { findUnique: vi.fn(async () => ({ kind: "cert", postId: null }) as unknown) },
  marketingVideo: { findMany: vi.fn(async () => [] as unknown[]) },
}));
vi.mock("@/lib/db", () => ({ prisma: db }));
vi.mock("@vercel/blob", () => ({ put: vi.fn() }));
vi.mock("@/lib/minimax", () => ({ minimaxEnabled: () => false, startVideo: vi.fn(), syncVideo: vi.fn(), generateSpeech: vi.fn() }));
vi.mock("@/lib/marketing/editorial", () => ({ loadEditorial: vi.fn(async () => ({})), editorialForModel: () => "LIGNE" }));
vi.mock("@/lib/ai/writer", async (original) => ({ ...(await original<typeof import("@/lib/ai/writer")>()), writeText: vi.fn() }));

import { userContent, writeText } from "@/lib/ai/writer";
import { auditAnimation, validStills } from "@/lib/marketing/motion/server";

/**
 * Rapport studio vidéo, piste 8 : the audit looks at the pictures, not only
 * at the words: one small image per plan, drawn by the editor.
 */
const JPEG = `data:image/jpeg;base64,${"A".repeat(400)}`;
const board = { seed: 2, scenes: [
  { type: "hook", seconds: 3, text: "Une accroche", keyword: "" },
  { type: "statement", seconds: 3, text: "Une idée", keyword: "" },
  { type: "cta", seconds: 3, text: "Go", button: "Go", url: "x.test" },
] };
const ANSWER = JSON.stringify({ before: 6, after: 6, verdict: "Lisible.", groups: [], scenes: [] });

beforeEach(() => vi.clearAllMocks());

describe("images for the model", () => {
  it("are sent after the prompt, at low detail; a prompt alone stays a string", () => {
    expect(userContent("Relis.")).toBe("Relis.");
    expect(userContent("Relis.", [JPEG])).toEqual([{ type: "text", text: "Relis." }, { type: "image_url", image_url: { url: JPEG, detail: "low" } }]);
  });

  it("are only small JPEG or PNG data URLs, one per plan at most", () => {
    expect(validStills([JPEG, JPEG, JPEG, JPEG], 3)).toHaveLength(3);
    expect(validStills(["https://x.test/a.jpg", "data:text/html;base64,AAAA", `data:image/png;base64,${"A".repeat(500_000)}`, 42], 3)).toEqual([]);
    expect(validStills("nope", 3)).toEqual([]);
  });
});

describe("the audit with the pictures", () => {
  it("looks at one image per plan, and says so to the model", async () => {
    vi.mocked(writeText).mockResolvedValue({ ok: true, text: ANSWER, provider: "openai", model: "t" });
    const r = await auditAnimation(4, board, [JPEG, JPEG, JPEG]);
    expect(r.ok).toBe(true);
    const call = vi.mocked(writeText).mock.calls[0]![0];
    expect(call.images).toHaveLength(3);
    expect(call.system).toContain("Tu vois aussi l'image de chaque plan");
    expect(call.prompt).toContain("Les images des plans suivent");
  });

  it("reads the words alone when the pictures do not match the plans", async () => {
    vi.mocked(writeText).mockResolvedValue({ ok: true, text: ANSWER, provider: "openai", model: "t" });
    await auditAnimation(4, board, [JPEG]);
    const call = vi.mocked(writeText).mock.calls[0]![0];
    expect(call.images).toBeUndefined();
    expect(call.system).not.toContain("Tu vois aussi l'image");
  });
});
