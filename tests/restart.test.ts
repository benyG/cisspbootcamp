import { beforeEach, describe, expect, it, vi } from "vitest";

/** Lifting the general stop (26/12/2026): what fell due meanwhile is set aside, never sent in a burst. */

const NOW = new Date("2026-12-28T10:00:00Z");
const STOPPED = "2026-12-20T08:00:00.000Z";
type Row = Record<string, unknown>;
const s = vi.hoisted(() => ({ settings: new Map<string, unknown>(), posts: [] as Array<Record<string, unknown>>, logs: [] as Array<Record<string, unknown>>, order: [] as string[] }));
const db = vi.hoisted(() => ({
  siteSetting: {
    findUnique: vi.fn(async ({ where }: { where: { key: string } }) => (s.settings.has(where.key) ? { value: s.settings.get(where.key) } : null)),
    upsert: vi.fn(async ({ where, update }: { where: { key: string }; update: { value: unknown } }) => { s.order.push(where.key); s.settings.set(where.key, update.value); return {}; }),
    deleteMany: vi.fn(async ({ where }: { where: { key: string } }) => ({ count: s.settings.delete(where.key) ? 1 : 0 })),
  },
  marketingPost: {
    findMany: vi.fn(async () => s.posts),
    updateMany: vi.fn(async ({ where, data }: { where: { id: number }; data: Record<string, unknown> }) => { Object.assign(s.posts.find((p) => p.id === where.id)!, data); return { count: 1 }; }),
  },
  booking: { findMany: vi.fn(async () => [] as Row[]), update: vi.fn(async () => ({})) },
  registration: { findMany: vi.fn(async () => [] as Row[]), updateMany: vi.fn(async () => ({ count: 1 })) },
  evaluation: { findMany: vi.fn(async () => [] as Row[]), update: vi.fn(async () => ({})) },
  iaSeat: { update: vi.fn(async () => ({})) },
  actionLog: { create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => { s.logs.push(data); return {}; }) },
}));
vi.mock("@/lib/db", () => ({ prisma: db }));
const dueResultReminders = vi.hoisted(() => vi.fn(async () => [] as unknown[]));
vi.mock("@/lib/followups-auto", () => ({ dueResultReminders }));
vi.mock("@/lib/ia-plan-server", () => ({ dueIaReminders: vi.fn(async () => []) }));
vi.mock("@/lib/marketing/schedule", () => ({ SCHEDULABLE_CHANNELS: ["linkedin"] }));
const playbooks = vi.hoisted(() => ({ loadModes: vi.fn(), planAll: vi.fn() }));
vi.mock("@/lib/playbooks/server", () => playbooks);

import { setAsideOverdue } from "@/lib/restart-server";
import { fellDuringStop, sentOrHeld } from "@/lib/restart";
import { PLAYBOOK_IDS } from "@/lib/playbooks/rules";

const step = (leadId: number | null, type: string) => ({ log: { type, leadId, payload: { step: 1 } }, summary: `Prospect ${leadId}` });

beforeEach(() => {
  vi.clearAllMocks();
  s.settings.clear();
  s.posts = [];
  s.logs = [];
  s.order = [];
  const none = Object.fromEntries(PLAYBOOK_IDS.map((id) => [id, [] as unknown[]]));
  playbooks.planAll.mockResolvedValue({ ...none, [PLAYBOOK_IDS[0]]: [step(4, "playbook_a"), step(null, "playbook_for_ben")], [PLAYBOOK_IDS[1]!]: [step(5, "playbook_b")] });
  playbooks.loadModes.mockResolvedValue({ ...Object.fromEntries(PLAYBOOK_IDS.map((id) => [id, "off"])), [PLAYBOOK_IDS[0]]: "on" });
});

describe("what fell due during the stop", () => {
  it("is marked and listed, and the senders read it as already handled", async () => {
    s.posts = [{ id: 7, text: "Le risque d’abord\nsuite", scheduledFor: new Date("2026-12-22T00:00:00Z") }];
    dueResultReminders.mockResolvedValueOnce([{ lead: { id: 9, firstName: "Awa" } }, { lead: { id: 9, firstName: "Awa" } }]);
    db.booking.findMany.mockResolvedValueOnce([
      { id: 1, startsAt: new Date("2026-12-29T08:00:00Z"), leadId: 2, lead: { firstName: "Paul" } },
    ]);
    const items = await setAsideOverdue(new Date(STOPPED), NOW);
    expect(items.map((i) => i.kind)).toEqual(["posts", "bookings", "results", "playbooks"]);
    expect(s.posts[0]!.publishError).toMatch(/^À reprogrammer/);
    // One mark per message: the prospect's playbook in « on », not the one off, nor the e-mail to Ben.
    expect(s.logs).toEqual([{ type: "result_reminder_held", leadId: 9, payload: {} }, { type: "playbook_a_held", leadId: 4, payload: { step: 1 } }]);
    expect(sentOrHeld("playbook_a")).toEqual({ in: ["playbook_a", "playbook_a_held"] });
  });

  it("leaves what falls due after the stop to go out normally", () => {
    const from = new Date(STOPPED);
    expect(fellDuringStop(new Date("2026-12-27T10:00:00Z"), from, NOW)).toBe(true);
    expect(fellDuringStop(new Date("2026-12-28T11:00:00Z"), from, NOW)).toBe(false);
    expect(fellDuringStop(new Date("2026-12-10T10:00:00Z"), from, NOW)).toBe(false);
  });
});

describe("lifting the stop", () => {
  it("sets aside first, then lifts; the stop stays if that fails", async () => {
    const { setGuardrailsStopped } = await import("@/lib/admin-ops/ops");
    s.settings.set("guardrails", { stopped: true, stoppedAt: STOPPED });
    playbooks.planAll.mockRejectedValueOnce(new Error("base"));
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await setGuardrailsStopped(false, NOW)).toMatchObject({ ok: false, error: expect.stringContaining("reste en place") });
    expect(s.settings.get("guardrails")).toMatchObject({ stopped: true });
    error.mockRestore();

    expect(await setGuardrailsStopped(false, NOW)).toMatchObject({ ok: true, message: expect.stringContaining("1 envoi(s) en retard mis de côté") });
    expect(s.order).toEqual(["restart-review", "guardrails"]);
    expect(s.settings.get("guardrails")).toMatchObject({ stopped: false });
    expect(s.settings.get("restart-review")).toMatchObject({ stoppedAt: STOPPED, items: [{ kind: "playbooks" }] });
  });
});
