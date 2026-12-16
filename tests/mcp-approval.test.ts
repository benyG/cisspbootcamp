import { beforeEach, describe, expect, it, vi } from "vitest";

// An in-memory site_settings row, with the compare-and-set on updatedAt.
const store = vi.hoisted(() => ({ row: null as null | { key: string; value: unknown; updatedAt: Date }, tick: 0, logs: [] as { type: string; payload: unknown }[] }));
const db = vi.hoisted(() => ({
  siteSetting: {
    findUnique: vi.fn(async () => (store.row ? { ...store.row } : null)),
    create: vi.fn(async ({ data }: { data: { key: string; value: unknown } }) => {
      if (store.row) throw new Error("duplicate");
      store.row = { ...data, updatedAt: new Date(++store.tick) };
      return store.row;
    }),
    updateMany: vi.fn(async ({ where, data }: { where: { updatedAt: Date }; data: { value: unknown } }) => {
      if (!store.row || store.row.updatedAt.getTime() !== where.updatedAt.getTime()) return { count: 0 };
      store.row = { ...store.row, value: data.value, updatedAt: new Date(++store.tick) };
      return { count: 1 };
    }),
    deleteMany: vi.fn(async () => {
      store.row = null;
      return { count: 1 };
    }),
  },
  actionLog: { create: vi.fn(async ({ data }: { data: { type: string; payload: unknown } }) => (store.logs.push(data), data)) },
}));
vi.mock("@/lib/db", () => ({ prisma: db }));
vi.mock("@/lib/env", () => ({ env: { GOOGLE_TOKEN_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString("base64") } }));

import { approvalState, approvalStatus, confirmEnrollment, consumeApprovalCode, disableApproval, startEnrollment, withFailure } from "@/lib/mcp/approval";
import { base32Decode, codeAt, stepAt } from "@/lib/totp";

const t0 = new Date("2026-12-16T10:00:00Z");
const plus = (s: number) => new Date(t0.getTime() + s * 1000);
const code = (secret: string, now: Date, back = 0) => codeAt(base32Decode(secret), stepAt(now) - back);

async function enroll(now = t0) {
  const { secret } = await startEnrollment("Ben");
  expect(await confirmEnrollment(code(secret, now), now)).toEqual({ ok: true });
  return secret;
}

describe("approval code (pure)", () => {
  it("is off without a confirmed secret, locked until the lock ends", () => {
    expect(approvalState(null, t0)).toBe("off");
    expect(approvalState({ pending: "x" }, t0)).toBe("off");
    expect(approvalState({ sealed: "x" }, t0)).toBe("on");
    expect(approvalState({ sealed: "x", lockedUntil: plus(60).toISOString() }, t0)).toBe("locked");
    expect(approvalState({ sealed: "x", lockedUntil: plus(-1).toISOString() }, t0)).toBe("on");
  });

  it("locks at the fifth wrong code within fifteen minutes", () => {
    let v = { sealed: "x", failures: [plus(-16 * 60).toISOString()] } as Parameters<typeof withFailure>[0];
    for (let i = 0; i < 4; i++) {
      const r = withFailure(v, t0);
      expect(r.locked).toBe(false);
      v = r.value;
    }
    // The old failure fell out of the window: four in it.
    expect(v.failures).toHaveLength(4);
    const r = withFailure(v, t0);
    expect(r.locked).toBe(true);
    expect(r.value.lockedUntil).toBe(plus(30 * 60).toISOString());
  });
});

describe("approval code (stored)", () => {
  beforeEach(() => {
    store.row = null;
    store.logs = [];
    vi.clearAllMocks();
  });

  it("enrolls only once a first code is typed, and never stores or journals the secret in clear", async () => {
    const { secret, uri } = await startEnrollment("Ben");
    expect(uri).toContain(secret);
    expect((await approvalStatus(t0)).state).toBe("off");
    expect((await approvalStatus(t0)).enrolling).toBe(true);
    expect(await confirmEnrollment("000000", t0)).toMatchObject({ ok: false });
    expect(await confirmEnrollment(code(secret, t0), t0)).toEqual({ ok: true });
    expect(await approvalStatus(t0)).toMatchObject({ state: "on", enabledAt: t0.toISOString(), enrolling: false });
    expect(JSON.stringify(store.row)).not.toContain(secret);
    expect(JSON.stringify(store.logs)).not.toContain(secret);
    expect(JSON.stringify(await approvalStatus(t0))).not.toContain(secret);
    expect(store.logs.map((l) => l.type)).toEqual(["mcp_approval_enabled"]);
  });

  it("keeps the current secret until the new one is confirmed (Réinitialiser)", async () => {
    const old = await enroll();
    const { secret: fresh } = await startEnrollment("Ben");
    expect(await consumeApprovalCode(code(old, plus(60)), plus(60))).toMatchObject({ ok: true });
    expect(await confirmEnrollment(code(fresh, plus(90)), plus(90))).toEqual({ ok: true });
    expect(await consumeApprovalCode(code(old, plus(120)), plus(120))).toMatchObject({ ok: false });
    expect(await consumeApprovalCode(code(fresh, plus(150)), plus(150))).toMatchObject({ ok: true });
  });

  it("a code serves once, and the previous step still counts", async () => {
    const secret = await enroll();
    const now = plus(65);
    expect(await consumeApprovalCode(code(secret, now, 1), now)).toMatchObject({ ok: true, step: stepAt(now) - 1 });
    expect(await consumeApprovalCode(code(secret, now, 1), now)).toEqual({ ok: false, error: expect.stringContaining("déjà servi") });
    expect(await consumeApprovalCode(code(secret, now), now)).toMatchObject({ ok: true, step: stepAt(now) });
    expect(await consumeApprovalCode(code(secret, now), now)).toMatchObject({ ok: false });
  });

  it("two calls with one code: only one passes", async () => {
    const secret = await enroll();
    const now = plus(65);
    const c = code(secret, now);
    const out = await Promise.all([consumeApprovalCode(c, now), consumeApprovalCode(c, now)]);
    expect(out.filter((o) => o.ok)).toHaveLength(1);
  });

  it("five wrong codes lock it for thirty minutes, journaled; the right code then fails too", async () => {
    const secret = await enroll();
    for (let i = 0; i < 4; i++) expect(await consumeApprovalCode("123456", plus(60 + i))).toMatchObject({ ok: false, error: expect.stringContaining("incorrect") });
    expect(await consumeApprovalCode("123456", plus(70))).toMatchObject({ ok: false, locked: true });
    expect(store.logs.map((l) => l.type)).toContain("mcp_approval_locked");
    expect((await approvalStatus(plus(80))).state).toBe("locked");
    expect(await consumeApprovalCode(code(secret, plus(100)), plus(100))).toMatchObject({ ok: false, locked: true });
    expect(await consumeApprovalCode(code(secret, plus(70 + 30 * 60 + 30)), plus(70 + 30 * 60 + 30))).toMatchObject({ ok: true });
  });

  it("off: refused; Désactiver removes it, journaled", async () => {
    expect(await consumeApprovalCode("123456", t0)).toMatchObject({ ok: false, error: expect.stringContaining("pas activée") });
    await enroll();
    await disableApproval(plus(10));
    expect((await approvalStatus(plus(10))).state).toBe("off");
    expect(store.logs.map((l) => l.type)).toContain("mcp_approval_disabled");
  });
});
