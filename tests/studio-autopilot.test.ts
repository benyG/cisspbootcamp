import { beforeEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_BUDGET } from "@/lib/brands/charter";
import { policyOf } from "@/lib/mcp/delegation";
import { REQUEST_REGISTRY } from "@/lib/mcp/requests";
import { isAgent, speechCost, spendVerdict } from "@/lib/studio/budget";
import { checkTexts, finalTexts, qualityChecks } from "@/lib/studio/publication";
import { storyboardSchema } from "@/lib/marketing/motion/storyboard";

/**
 * Autonomous production (mission 2, piste 13): an agent spends within the
 * brand's budget without asking; the studio chains everything and asks
 * Ben's validation once, which is the publication.
 */
describe("the budget", () => {
  const base = { budget: { ...DEFAULT_BUDGET }, kind: "short" as const, videoSpent: 0, monthSpent: 0 };
  it("lets an agent spend within the brand's ceilings, refuses above, never caps Ben", () => {
    expect(DEFAULT_BUDGET).toEqual({ short_usd: 2, long_usd: 5, month_usd: 25 });
    expect(spendVerdict({ ...base, cost: 1.12, by: "mcp:Videographer" })).toEqual({ ok: true });
    expect(spendVerdict({ ...base, cost: 1.12, videoSpent: 1.5, by: "mcp:Videographer" })).toMatchObject({ ok: false, reason: expect.stringContaining("par vidéo (2 $") });
    expect(spendVerdict({ ...base, kind: "long", cost: 4, videoSpent: 0.5, by: "team:videographer" })).toEqual({ ok: true });
    expect(spendVerdict({ ...base, cost: 1, monthSpent: 24.5, by: "auto:studio" })).toMatchObject({ ok: false, reason: expect.stringContaining("du mois (25 $") });
    expect(spendVerdict({ ...base, cost: 50, videoSpent: 30, monthSpent: 99, by: "admin" })).toEqual({ ok: true });
    expect(isAgent("cron")).toBe(true);
    expect(isAgent("admin")).toBe(false);
    expect(speechCost("x".repeat(10_000))).toBe(1);
  });
});

describe("the publication", () => {
  it("texts are held to each network, hashtags cleaned, credits and chapters added", () => {
    const texts = checkTexts({ youtube_title: "Le hameçonnage des PME en 3 réflexes", youtube_description: "Trois réflexes simples.", instagram_caption: "Un clic suffit.", tiktok_caption: "Un clic.", hashtags: ["#cyber", "sécurité!", "cyber", "x"] });
    expect(texts?.hashtags).toEqual(["cyber", "sécurité"]);
    const final = finalTexts(texts!, { credits: ["« Racks », Jane, CC0 1.0, via Openverse"], chapters: "00:00 Accroche\n01:20 Fin" });
    expect(final.youtube).toContain("Chapitres :\n00:00 Accroche");
    expect(final.youtube).toContain("Crédits images : « Racks »");
    expect(final.instagram).toContain("#cyber #sécurité");
    expect(final.youtubeTitle).toBe("Le hameçonnage des PME en 3 réflexes");
    expect(checkTexts({})).toBeNull();
  });

  it("free checks fix what they can and stop what would publish badly", () => {
    const board = storyboardSchema.parse({ scenes: [{ type: "hook", seconds: 3, text: "a", keyword: "" }, { type: "free", seconds: 3, text: "b", keyword: "" }, { type: "cta", seconds: 3, text: "c", button: "d", url: "x" }] });
    const ok = qualityChecks(board, "vertical", { voiceExpected: false });
    expect(ok.storyboard.subtitles).toBe(true);
    expect(ok.fixed).toHaveLength(1);
    expect(ok.notes[0]).toContain("scène(s) libre(s)");
    expect(ok.blocking).toEqual([]);
    expect(qualityChecks(board, "vertical", { voiceExpected: true }).blocking).toContain("La voix off attendue manque.");
  });

  it("is validated by Ben alone, in the request circuit", () => {
    expect(REQUEST_REGISTRY.content_video_publish).toBeDefined();
    expect(policyOf("content_video_publish").max).toBe("ben");
    expect(REQUEST_REGISTRY.content_video_publish!.payload.safeParse({ animationId: 4 }).success).toBe(true);
    expect(REQUEST_REGISTRY.content_video_publish!.payload.safeParse({ longVideoId: 4 }).success).toBe(true);
    expect(REQUEST_REGISTRY.content_video_publish!.payload.safeParse({ animationId: 4, extra: 1 }).success).toBe(false);
  });
});

/* The whole chain, over mocks. */
const store = vi.hoisted(() => ({ anim: null as Record<string, unknown> | null }));
vi.mock("@/lib/db", () => ({ prisma: { marketingAnimation: { findUnique: vi.fn(async () => store.anim), update: vi.fn(async ({ data }: { data: Record<string, unknown> }) => Object.assign(store.anim!, data)) } } }));
vi.mock("@/lib/minimax", () => ({ minimaxEnabled: () => true }));
vi.mock("@/lib/brands/server", () => ({ activeCharter: vi.fn(async () => null) }));
const pub = vi.hoisted(() => ({ preparePublication: vi.fn(async () => ({ ok: true })) }));
vi.mock("@/lib/studio/publication-server", () => pub);
vi.mock("@/lib/marketing/motion/free-code-server", () => ({ ensureFreeCode: vi.fn(async () => ({ coded: 1, failed: [] })) }));
vi.mock("@/lib/marketing/motion/long-server", () => ({ planLongVideo: vi.fn(), renderLongVideo: vi.fn(), writeLongChapters: vi.fn() }));
const motion = vi.hoisted(() => ({
  createFromRequest: vi.fn(),
  generateShots: vi.fn(async () => ({ ok: true, message: "2 plans MiniMax lancés." })),
  addVoiceover: vi.fn(async () => ({ ok: true, seconds: 21.5 })),
  advanceFinalVideo: vi.fn(async () => ({ state: "rendering", message: "Montage final lancé." })),
  failRender: vi.fn(),
  getAnimation: vi.fn(async () => ({ id: 9 })),
}));
vi.mock("@/lib/marketing/motion/server", () => motion);

import { onAutopilotRendered, produceVideo } from "@/lib/marketing/motion/autopilot";

const scenes = [{ type: "hook", seconds: 3, text: "a", keyword: "" }, { type: "statement", seconds: 3, text: "b", keyword: "" }, { type: "cta", seconds: 3, text: "c", button: "d", url: "x" }];

beforeEach(() => {
  vi.clearAllMocks();
  store.anim = { id: 9, format: "vertical", storyboard: JSON.stringify({ scenes, voice: { pathname: "", seconds: 9, lines: [] } }), longVideoId: null, publication: null };
  motion.createFromRequest.mockResolvedValue({ ok: true, animation: { id: 9 }, research: { notes: [{}, {}] } });
});

describe("one instruction, one video", () => {
  it("chains research, free code, filmed plans and voice within the agent's budget, the checks, then the render", async () => {
    const r = await produceVideo({ request: "Le hameçonnage des PME", footage: true, by: "mcp:Videographer" });
    expect(r).toMatchObject({ ok: true });
    expect(motion.generateShots).toHaveBeenCalledWith(9, undefined, "mcp:Videographer");
    expect(motion.addVoiceover).toHaveBeenCalledWith(9, "mcp:Videographer");
    expect(store.anim).toMatchObject({ autoRender: "voice", publication: { state: "producing", by: "mcp:Videographer", networks: ["youtube", "tiktok", "instagram"] } });
    expect(JSON.parse(String(store.anim!.storyboard)).subtitles).toBe(true);
    expect(motion.advanceFinalVideo).toHaveBeenCalledWith(9, expect.any(Date));
  });

  it("asks Ben's validation once the MP4 is there, and only for a video in production", async () => {
    store.anim!.publication = { state: "producing", by: "mcp:Videographer", networks: ["youtube"] };
    await onAutopilotRendered(9);
    expect(pub.preparePublication).toHaveBeenCalledWith({ animationId: 9 }, { by: "mcp:Videographer" }, expect.any(Date));
    vi.clearAllMocks();
    store.anim!.publication = { state: "awaiting", by: "x", networks: [] };
    await onAutopilotRendered(9);
    expect(pub.preparePublication).not.toHaveBeenCalled();
  });

  it("starts the publication again on a new MP4 when it failed outright, never when something went out", async () => {
    store.anim!.publication = { state: "failed", by: "mcp:Claude", networks: ["youtube", "tiktok"], attempts: 3, results: [{ network: "youtube", ok: false, error: "MP4 introuvable." }, { network: "tiktok", ok: false, error: "MP4 introuvable." }] };
    await onAutopilotRendered(9);
    expect(store.anim!.publication).toEqual({ state: "producing", by: "mcp:Claude", networks: ["youtube", "tiktok"] });
    expect(pub.preparePublication).toHaveBeenCalledWith({ animationId: 9 }, { by: "mcp:Claude" }, expect.any(Date));
    vi.clearAllMocks();
    for (const sent of [{ ok: true }, { ok: false, uncertain: true }, { ok: false, spg: { missionId: "m", pending: false } }]) {
      store.anim!.publication = { state: "failed", by: "x", networks: ["youtube"], results: [{ network: "youtube", ...sent }] };
      await onAutopilotRendered(9);
    }
    expect(pub.preparePublication).not.toHaveBeenCalled();
  });

  it("stops on a blocking check, and says why", async () => {
    store.anim!.storyboard = JSON.stringify({ scenes: [...scenes.slice(0, 2), { type: "shot", seconds: 3, caption: "" }, scenes[2]] });
    const r = await produceVideo({ request: "Un sujet", by: "mcp:x" });
    expect(r).toMatchObject({ ok: false, error: expect.stringContaining("plan filmé sans image") });
    expect(motion.advanceFinalVideo).not.toHaveBeenCalled();
  });
});
