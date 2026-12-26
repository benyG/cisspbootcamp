import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * EBOS publishes (Ben, 26/12/2026): a scheduled post is handed to its
 * gateway at once, for every account EBOS holds for the brand; changed, it
 * is withdrawn and handed again under a new revision; when EBOS does not
 * answer it waits, never published from here. The database, the storage and
 * the SPG are in memory; the local connectors would be seen.
 */
type Row = Record<string, unknown> & { id: number };
const db = vi.hoisted(() => ({ posts: [] as Row[], images: [] as Row[], animations: [] as Row[], logs: [] as { type: string; payload: Record<string, unknown> }[], settings: {} as Record<string, unknown>, files: {} as Record<string, Uint8Array> }));

vi.mock("@/lib/db", async () => {
  const { Prisma } = await import("@prisma/client");
  const fits = (row: Row, where: Record<string, unknown> = {}): boolean =>
    Object.entries(where).every(([k, v]) => {
      const got = row[k] ?? null;
      if (v === null || typeof v !== "object" || v instanceof Date) return got === v;
      const c = v as { not?: unknown; in?: unknown[]; gte?: Date; equals?: unknown; path?: string };
      if (c.path) return (got as { open?: boolean } | null)?.open === c.equals;
      if ("not" in c) return got !== c.not;
      if (c.in) return c.in.includes(got);
      if (c.gte) return got !== null && (got as Date) >= c.gte;
      return "equals" in c ? got === c.equals : true;
    });
  const write = (row: Row, data: Record<string, unknown>) => {
    for (const [k, v] of Object.entries(data)) {
      if (v && typeof v === "object" && "increment" in v) row[k] = (row[k] as number) + (v as { increment: number }).increment;
      else row[k] = v === Prisma.DbNull ? null : v;
    }
  };
  const table = (rows: () => Row[]) => ({
    findUnique: vi.fn(async ({ where }: { where: { id: number } }) => structuredClone(rows().find((r) => r.id === where.id) ?? null)),
    findFirst: vi.fn(async ({ where }: { where: Record<string, unknown> }) => structuredClone(rows().find((r) => fits(r, where)) ?? null)),
    findMany: vi.fn(async ({ where }: { where: Record<string, unknown> }) => structuredClone(rows().filter((r) => fits(r, where)))),
    update: vi.fn(async ({ where, data }: { where: { id: number }; data: Record<string, unknown> }) => write(rows().find((r) => r.id === where.id)!, data)),
    updateMany: vi.fn(async ({ where, data }: { where: Record<string, unknown>; data: Record<string, unknown> }) => {
      const hit = rows().filter((r) => fits(r, where));
      hit.forEach((r) => write(r, data));
      return { count: hit.length };
    }),
    create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
      const row = { id: 100 + rows().length, ...data } as Row;
      rows().push(row);
      return row;
    }),
    delete: vi.fn(async ({ where }: { where: { id: number } }) => void rows().splice(rows().findIndex((r) => r.id === where.id), 1)),
  });
  return {
    prisma: {
      marketingPost: table(() => db.posts),
      marketingImage: table(() => db.images),
      marketingAnimation: table(() => db.animations),
      cohort: { findUnique: vi.fn(async () => ({ program: "cissp" })) },
      siteSetting: { findUnique: vi.fn(async ({ where }: { where: { key: string } }) => (db.settings[where.key] === undefined ? null : { value: db.settings[where.key] })) },
      publishingAccount: { findUnique: vi.fn(async ({ where }: { where: { ref: string } }) => ({ ref: where.ref, network: where.ref.split(":")[0], owner: "platform", mode: (db.settings.cut as string[] | undefined)?.includes(where.ref) ? "disabled" : "local", present: true, grants: [{ brandId: "cissp", state: "granted" }] })) },
      socialConnection: { findUnique: vi.fn(async () => null) },
      actionLog: { create: vi.fn(async ({ data }: { data: { type: string; payload: Record<string, unknown> } }) => void db.logs.push(data)), findMany: vi.fn(async ({ where }: { where: { type: string } }) => db.logs.filter((l) => l.type === where.type)) },
    },
  };
});
const local = vi.hoisted(() => ({ linkedin: vi.fn(async () => ({ urn: "urn:li:share:1", url: "https://linkedin.test/1" })), facebook: vi.fn(async () => ({ id: "fb" })), instagram: vi.fn(async () => ({ id: "ig" })) }));
vi.mock("@/lib/linkedin", () => ({ publishOnLinkedin: local.linkedin }));
vi.mock("@/lib/meta", () => ({ publishOnFacebook: local.facebook, publishOnInstagram: local.instagram }));
vi.mock("@/lib/publishing/server", () => ({ syncRegistry: vi.fn(async () => undefined) }));
vi.mock("@/lib/publishing/connectors", () => ({ stoppedConnector: () => null }));
vi.mock("@/lib/minimax", () => ({ readBytes: vi.fn(async (p: string) => db.files[p] ?? null) }));
vi.mock("@vercel/blob", () => ({ put: vi.fn(async (pathname: string, body: Uint8Array) => { db.files[pathname] = body; return { pathname }; }), del: vi.fn(), get: vi.fn() }));
const mail = vi.hoisted(() => ({ sendEmail: vi.fn<(i: { to: string; subject: string; text: string }) => Promise<{ sent: boolean; id: null }>>(async () => ({ sent: true, id: null })) }));
vi.mock("@/lib/messaging/email", () => mail);
vi.mock("@/lib/env", () => ({ env: { NEXT_PUBLIC_APP_URL: "https://x.test", ADMIN_EMAIL: "ben@x.test" } }));
const spgState = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("@/lib/publishing/spg", async (orig) => ({ ...(await orig<typeof import("@/lib/publishing/spg")>()), spgClient: () => spgState.client }));

import { deletePostCore, setPostPublished } from "@/lib/admin-ops/content";
import { planPost, publishDuePosts, publishNowByEbos, rewritePost, syncSpgPosts } from "@/lib/marketing/schedule";
import { type PublishingContext, type SpgAccount, SpgError, type SpgFormat, simulatedSpg } from "@/lib/publishing/spg";

const now = new Date("2026-12-27T14:00:00Z");
const day = (d: string) => new Date(`${d}T00:00:00Z`);
const account = (id: string, network: SpgAccount["network"], formats: SpgFormat[], over: Partial<SpgAccount> = {}): SpgAccount => ({ account_id: `acc-${id}`, network, label: id, status: "active", mode: "delegated", brands: [{ brand_id: "cissp", formats }], ...over });
const LINKEDIN = [account("page-a", "linkedin", ["text", "link", "image"]), account("profil", "linkedin", ["text", "link", "image"]), account("page-b", "linkedin", ["text", "link", "image", "short_video"])];
const context: PublishingContext = { policy: { policy_id: "pol-ebos", version: "1.0.0" }, campaigns: [{ campaign_id: "cmp-cissp", issuing_brand: "cissp", label: "CISSP", starts_on: "2026-01-01", ends_on: null }] };
const post = (over: Partial<Row> = {}): Row => ({ id: 4, cohortId: null, pillar: null, channel: "linkedin", media: null, text: "Le budget sécurité en une question.", scheduledFor: null, scheduledImageId: null, scheduledAnimationId: null, publishedAt: null, linkedinUrn: null, publishError: null, autoDraft: false, spgMissionId: null, spgRevision: 0, spgState: null, ...over });
const p = (id = 4) => db.posts.find((x) => x.id === id)!;
const state = (id = 4) => p(id).spgState as Record<string, unknown>;

let sim: ReturnType<typeof simulatedSpg>;
beforeEach(() => {
  vi.clearAllMocks();
  Object.assign(db, { posts: [post()], images: [{ id: 9, postId: 4, imagePathname: "marketing-images/9.png", headline: "Budget", model: "scene", scene: "" }], animations: [], logs: [], settings: {}, files: { "marketing-images/9.png": new Uint8Array([1]) } });
  sim = simulatedSpg([...LINKEDIN, account("page-fb", "facebook", ["text", "image"])], {}, { context });
  spgState.client = sim;
});

describe("a post is handed to EBOS when it is planned", () => {
  it("days ahead, once, on every account of the brand, with its hour in Montréal", async () => {
    const r = await planPost(4, day("2026-12-31"), 9, null, now);
    expect(r).toMatchObject({ ok: true, message: expect.stringContaining("Remis à EBOS") });
    const m = sim.held.get("pub-formations-post-4")!;
    expect(m).toMatchObject({ status: "awaiting_authorization", campaign_id: "cmp-cissp", source: { asset_ref: "formations:image/9", media_type: "image/png" } });
    expect(m.targets.map((t) => [t.account_id, t.format, t.scheduled_for])).toEqual(["page-a", "profil", "page-b"].map((a) => [`acc-${a}`, "image", "2026-12-31T17:00:00Z"]));
    expect(p()).toMatchObject({ spgMissionId: "pub-formations-post-4", publishError: null });
    expect(state()).toMatchObject({ status: "awaiting_authorization", targets: [{ label: "page-a", state: "waiting" }, { label: "profil" }, { label: "page-b" }] });
    // The same plan again, then a pass of the cron: the mission stays the one EBOS holds.
    await planPost(4, day("2026-12-31"), 9, null, now);
    await publishDuePosts(now);
    expect([...sim.held.keys()]).toEqual(["pub-formations-post-4"]);
    expect(local.linkedin).not.toHaveBeenCalled();
  });

  it("a new day, text or visual withdraws the mission and hands a new revision; unplanned, it is only withdrawn", async () => {
    await planPost(4, day("2026-12-31"), 9, null, now);
    await planPost(4, day("2027-01-02"), 9, null, now);
    expect(await rewritePost(4, "Le même budget, dit autrement.", now)).toMatchObject({ ok: true });
    await planPost(4, day("2027-01-02"), null, null, now);
    expect([...sim.held.values()].map((m) => [m.mission_id, m.status])).toEqual([["pub-formations-post-4", "cancelled"], ["pub-formations-post-4-r1", "cancelled"], ["pub-formations-post-4-r2", "cancelled"], ["pub-formations-post-4-r3", "awaiting_authorization"]]);
    expect([...sim.held.values()].at(-1)).toMatchObject({ content: { text: "Le même budget, dit autrement." }, source: { asset_ref: null } });
    await planPost(4, null, null, null, now);
    expect([...sim.held.values()].every((m) => m.status === "cancelled")).toBe(true);
    expect(p()).toMatchObject({ scheduledFor: null, spgMissionId: null, spgState: null });
  });

  it("nothing changes here once EBOS has queued it, or when it cannot withdraw it", async () => {
    await planPost(4, day("2026-12-31"), 9, null, now);
    sim.held.get("pub-formations-post-4")!.status = "queued";
    const before = structuredClone(p());
    for (const r of [await planPost(4, day("2027-01-02"), 9, null, now), await rewritePost(4, "Autre texte du post.", now), await planPost(4, null, null, null, now), await setPostPublished(4, true), await deletePostCore(4)]) expect(r).toEqual({ ok: false, error: expect.stringContaining("retirez-la d'abord dans EBOS") });
    expect(p()).toEqual(before);
    spgState.client = { ...sim, cancel: async () => { throw new SpgError(0, "délai dépassé"); } };
    expect(await rewritePost(4, "Autre texte du post.", now)).toEqual({ ok: false, error: expect.stringContaining("rien n'a changé") });
    expect(p()).toEqual(before);
  });

  it("marked published by hand, or deleted, it is withdrawn from EBOS first", async () => {
    await planPost(4, day("2026-12-31"), 9, null, now);
    expect(await setPostPublished(4, true)).toMatchObject({ ok: true });
    expect(sim.held.get("pub-formations-post-4")!.status).toBe("cancelled");
    db.posts.push(post({ id: 5 }));
    await planPost(5, day("2026-12-31"), null, null, now);
    expect(await deletePostCore(5)).toMatchObject({ ok: true });
    expect(sim.held.get("pub-formations-post-5")!.status).toBe("cancelled");
  });

  it("« publier maintenant » asks no hour of EBOS", async () => {
    expect(await publishNowByEbos(4, 9, now)).toMatchObject({ ok: true, message: expect.stringContaining("attend votre autorisation") });
    expect(sim.held.get("pub-formations-post-4")).toMatchObject({ targets: [{ scheduled_for: null }, {}, {}] });
    expect(local.linkedin).not.toHaveBeenCalled();
  });
});

describe("the visual EBOS takes", () => {
  const jpeg = Buffer.from([0xff, 0xd8, 7, 7, 0xff, 0xd9]);
  const pdf = Buffer.concat([Buffer.from(`%PDF-1.4\n3 0 obj\n<< /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`, "latin1"), jpeg, Buffer.from("\nendstream")]);
  beforeEach(() => {
    db.animations = [{ id: 12, postId: 4, title: "Le budget", status: "ready", blobPathname: "motion/12.mp4", carouselPathname: "motion/12.pdf" }];
    Object.assign(db.files, { "motion/12.mp4": new Uint8Array([2]), "motion/12.pdf": pdf });
  });

  it("a carousel goes as its video where an account takes it, and says which accounts are left out", async () => {
    await planPost(4, day("2026-12-31"), null, 12, now);
    expect(sim.held.get("pub-formations-post-4")).toMatchObject({ source: { asset_ref: "formations:animation/12", media_type: "video/mp4" }, targets: [{ account_id: "acc-page-b", format: "short_video" }] });
    expect(state().left).toEqual([{ label: "page-a", why: expect.stringContaining("une vidéo courte") }, { label: "profil", why: expect.any(String) }]);
  });

  it("otherwise as its first page, made once, never as a PDF", async () => {
    sim = simulatedSpg(LINKEDIN.slice(0, 2), {}, { context });
    spgState.client = sim;
    await planPost(4, day("2026-12-31"), null, 12, now);
    const cover = db.images.find((i) => i.model === "carousel")!;
    expect(sim.held.get("pub-formations-post-4")).toMatchObject({ source: { asset_ref: `formations:image/${cover.id}`, media_type: "image/jpeg" }, targets: [{ format: "image" }, { format: "image" }] });
    expect(Buffer.from(db.files[cover.imagePathname as string]!)).toEqual(jpeg);
    await planPost(4, day("2027-01-02"), null, 12, now);
    expect(db.images.filter((i) => i.model === "carousel")).toHaveLength(1);
  });

  it("nothing fits: the post waits with a clear reason", async () => {
    spgState.client = simulatedSpg([account("page-a", "linkedin", ["text"])], {}, { context });
    expect(await planPost(4, day("2026-12-31"), 9, null, now)).toMatchObject({ ok: true, message: expect.stringContaining("ne prend une image") });
    expect(p()).toMatchObject({ spgMissionId: null, publishError: null });
    expect(state().waiting).toContain("ouvrez ce format dans EBOS");
  });
});

describe("the cron, while EBOS publishes", () => {
  it("hands the posts planned before this version, a few per pass", async () => {
    db.posts = Array.from({ length: 8 }, (_, i) => post({ id: i + 1, scheduledFor: day("2026-12-30") }));
    expect(await publishDuePosts(now)).toBe(5);
    expect(await publishDuePosts(now)).toBe(3);
    expect(sim.held.size).toBe(8);
    expect(await publishDuePosts(now)).toBe(0);
  });

  it("a post more than a day late is never sent: it is to be planned again, with one e-mail for all", async () => {
    db.posts = [post({ id: 1, scheduledFor: day("2026-12-20") }), post({ id: 2, scheduledFor: day("2026-12-22"), channel: "facebook" }), post({ id: 3, scheduledFor: day("2026-12-27") })];
    expect(await publishDuePosts(now)).toBe(1);
    expect([...sim.held.keys()]).toEqual(["pub-formations-post-3"]);
    for (const id of [1, 2]) expect(p(id).publishError).toMatch(/^À reprogrammer/);
    expect(mail.sendEmail).toHaveBeenCalledTimes(1);
    expect(mail.sendEmail.mock.calls[0]![0].subject).toBe("2 publications à reprogrammer");
    // Planned again, it goes.
    await planPost(1, day("2026-12-30"), null, null, now);
    expect(p(1)).toMatchObject({ publishError: null, spgMissionId: expect.stringMatching(/^pub-formations-post-1/) });
  });

  it("EBOS does not answer: the posts wait and say why, nothing goes out from here, then they are handed", async () => {
    db.posts = [post({ id: 1, scheduledFor: day("2026-12-27") }), post({ id: 2, scheduledFor: day("2026-12-28") })];
    const accounts = vi.fn(async () => { throw new SpgError(503, "indisponible"); });
    spgState.client = { ...sim, accounts };
    expect(await publishDuePosts(now)).toBe(0);
    expect(accounts).toHaveBeenCalledTimes(1);
    expect(state(1).waiting).toContain("indisponible");
    expect(p(1).publishError).toBeNull();
    spgState.client = null;
    expect(await publishDuePosts(now)).toBe(0);
    for (const f of [local.linkedin, local.facebook, local.instagram]) expect(f).not.toHaveBeenCalled();
    spgState.client = sim;
    expect(await publishDuePosts(now)).toBe(2);
    expect(state(1).waiting).toBeUndefined();
  });

  it("an answer lost: the mission is followed; not at EBOS after ten minutes, it is sent again under the same id", async () => {
    db.posts = [post({ scheduledFor: day("2026-12-30") })];
    spgState.client = { ...sim, submit: async () => { throw new SpgError(0, "délai dépassé"); } };
    await publishDuePosts(now);
    expect(p()).toMatchObject({ spgMissionId: "pub-formations-post-4", publishError: null });
    expect(state().unanswered).toBe(true);
    spgState.client = sim;
    await publishDuePosts(new Date(now.getTime() + 5 * 60_000));
    expect(p().spgMissionId).toBe("pub-formations-post-4");
    await publishDuePosts(new Date(now.getTime() + 15 * 60_000));
    expect(p().spgMissionId).toBeNull();
    await publishDuePosts(new Date(now.getTime() + 30 * 60_000));
    expect([...sim.held.keys()]).toEqual(["pub-formations-post-4"]);
    expect(mail.sendEmail).not.toHaveBeenCalled();
  });

  it("the general stop holds: planning keeps the day, nothing is handed over", async () => {
    db.settings.guardrails = { stopped: true };
    expect(await planPost(4, day("2026-12-31"), 9, null, now)).toMatchObject({ ok: true, message: expect.stringContaining("arrêt général") });
    expect(p().scheduledFor).toEqual(day("2026-12-31"));
    expect(await publishNowByEbos(4, 9, now)).toMatchObject({ message: expect.stringContaining("arrêt général") });
    expect(sim.held.size).toBe(0);
  });

  it("a cut account waits, whoever publishes", async () => {
    db.settings.cut = ["linkedin:platform"];
    await planPost(4, day("2026-12-31"), 9, null, now);
    expect(state().waiting).toBe("Compte coupé.");
    expect(sim.held.size).toBe(0);
  });
});

describe("what EBOS answers, account by account", () => {
  const result = (target_id: string, outcome: string, public_url: string | null = null) => ({ target_id, outcome, public_url, provider_post_ref: null });
  it("published as soon as one account is, the others read until they answer", async () => {
    await planPost(4, day("2026-12-31"), 9, null, now);
    const mission = (status: string) => ({ ...sim.held.get("pub-formations-post-4")!, status });
    spgState.client = { ...sim, mission: async () => mission("dispatching"), results: async () => [result("tgt-2", "published", "https://linkedin.test/profil")] };
    expect(await syncSpgPosts(now)).toBe(1);
    expect(p()).toMatchObject({ publishedAt: now, linkedinUrn: "https://linkedin.test/profil", media: "photo" });
    expect(state()).toMatchObject({ open: true, targets: [{ state: "waiting" }, { state: "published" }, { state: "waiting" }] });
    spgState.client = { ...sim, mission: async () => mission("partially_published"), results: async () => [result("tgt-2", "published", "https://linkedin.test/profil"), result("tgt-1", "published", "https://linkedin.test/a"), result("tgt-3", "failed_permanent")] };
    expect(await syncSpgPosts(new Date(now.getTime() + 900_000))).toBe(0);
    expect(p().publishedAt).toEqual(now);
    expect(state()).toMatchObject({ open: false, targets: [{ state: "published" }, { state: "published" }, { state: "failed" }] });
  });
});

describe("switching to this site and back", () => {
  it("what EBOS holds is never published here as well; the others go out from here", async () => {
    await planPost(4, day("2026-12-27"), null, null, now);
    db.posts.push(post({ id: 5, scheduledFor: day("2026-12-27") }), post({ id: 6, scheduledFor: day("2026-12-31") }));
    db.settings["publishing-publisher"] = { publisher: "site" };
    // Local loop's own filter is on scheduledFor: the in-memory table keeps it wide, isDue decides.
    expect(await publishDuePosts(now)).toBe(1);
    expect(local.linkedin).toHaveBeenCalledTimes(1);
    expect(p(5).publishedAt).not.toBeNull();
    expect(p(4)).toMatchObject({ publishedAt: null, spgMissionId: "pub-formations-post-4" });
    db.settings["publishing-publisher"] = { publisher: "ebos" };
    expect(await publishDuePosts(now)).toBe(1);
    expect(p(6).spgMissionId).toBe("pub-formations-post-6");
    expect(local.linkedin).toHaveBeenCalledTimes(1);
  });
});
