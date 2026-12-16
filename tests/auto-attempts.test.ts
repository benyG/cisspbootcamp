import { beforeEach, describe, expect, it, vi } from "vitest";

const rows = vi.hoisted(() => new Map<string, unknown>());
const db = vi.hoisted(() => ({
  siteSetting: {
    findUnique: vi.fn(async ({ where }: { where: { key: string } }) => (rows.has(where.key) ? { key: where.key, value: rows.get(where.key) } : null)),
    upsert: vi.fn(async ({ where, update }: { where: { key: string }; update: { value: unknown } }) => { rows.set(where.key, update.value); return {}; }),
    deleteMany: vi.fn(async ({ where }: { where: { key: string } }) => ({ count: rows.delete(where.key) ? 1 : 0 })),
  },
  actionLog: { create: vi.fn(async () => ({})) },
}));
vi.mock("@/lib/db", () => ({ prisma: db }));

import { AUTO_FAILURE_LIMIT, afterFailure, autoAttemptAllowed, autoKey, clearAutoFailures, pausedMessage, recordAutoFailure, resolveAutoFailures } from "@/lib/auto-attempts";

const NOW = new Date("2026-12-14T20:00:00Z");

beforeEach(() => {
  vi.clearAllMocks();
  rows.clear();
});

describe("a ceiling on automatic paid AI attempts (EBOS #188, 14/12)", () => {
  it("reads any stored value safely", () => {
    expect(resolveAutoFailures(undefined)).toEqual({ failures: 0, lastAt: null, paused: false });
    expect(resolveAutoFailures({ failures: "3" })).toEqual({ failures: 0, lastAt: null, paused: false });
    expect(resolveAutoFailures({ failures: 3, lastAt: "x" })).toMatchObject({ failures: 3, paused: true });
    expect(afterFailure({ failures: 2, lastAt: null, paused: false }, NOW)).toEqual({ failures: 3, lastAt: NOW.toISOString(), paused: true });
    expect(autoKey("cycle_report", "2026-12-14").length).toBeLessThanOrEqual(64);
  });

  it("lets a job fail three times a period, then pauses it and says so once in the journal", async () => {
    expect(AUTO_FAILURE_LIMIT).toBe(3);
    for (let i = 1; i <= AUTO_FAILURE_LIMIT; i++) {
      expect(await autoAttemptAllowed("cycle", "2026-12-14")).toBe(true);
      expect((await recordAutoFailure("cycle", "2026-12-14", NOW)).failures).toBe(i);
    }
    expect(await autoAttemptAllowed("cycle", "2026-12-14")).toBe(false);
    await recordAutoFailure("cycle", "2026-12-14", NOW);
    expect(db.actionLog.create).toHaveBeenCalledTimes(1);
    expect(db.actionLog.create).toHaveBeenCalledWith({ data: { type: "ai_retries_paused", payload: { job: "cycle", period: "2026-12-14", failures: 3 } } });
    expect(pausedMessage("cycle")).toContain("relancez à la main");
  });

  it("counts each job and each period apart", async () => {
    for (let i = 0; i < AUTO_FAILURE_LIMIT; i++) await recordAutoFailure("content", "2026-12-14", NOW);
    expect(await autoAttemptAllowed("content", "2026-12-14")).toBe(false);
    expect(await autoAttemptAllowed("content", "2026-12-15")).toBe(true);
    expect(await autoAttemptAllowed("watch", "2026-12-14")).toBe(true);
  });

  it("starts again from zero after a success", async () => {
    for (let i = 0; i < AUTO_FAILURE_LIMIT; i++) await recordAutoFailure("cycle_review", "2026-12-14", NOW);
    await clearAutoFailures("cycle_review", "2026-12-14");
    expect(await autoAttemptAllowed("cycle_review", "2026-12-14")).toBe(true);
  });

  it("never throws: a database error lets the job run and records nothing", async () => {
    db.siteSetting.findUnique.mockRejectedValueOnce(new Error("db down"));
    expect(await autoAttemptAllowed("cycle", "2026-12-14")).toBe(true);
    db.siteSetting.findUnique.mockRejectedValueOnce(new Error("db down"));
    await expect(recordAutoFailure("cycle", "2026-12-14", NOW)).resolves.toMatchObject({ failures: 0 });
    db.siteSetting.deleteMany.mockRejectedValueOnce(new Error("db down"));
    await expect(clearAutoFailures("cycle", "2026-12-14")).resolves.toBeUndefined();
  });
});
