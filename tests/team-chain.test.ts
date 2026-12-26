import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * One team that chains by itself (26/12/2026): what wakes whom, the review
 * and its two returns, the ceilings, and the general stop. The same chain on
 * a real database: tests/agent-delegation.db.test.ts.
 */

const s = vi.hoisted(() => ({
  guardrails: { stopped: false, off: [] as string[] },
  missions: [] as unknown[], subs: [] as unknown[], spent: 0, board: {} as Record<string, unknown>,
  modes: { dispatcher: "on", copywriter: "on", "seo-blogger": "on", videographer: "on" } as Record<string, string>,
  runs: [] as unknown[], reviews: { reviewed: 0, waiting: 0 }, order: [] as string[],
}));
vi.mock("@/lib/db", () => ({
  prisma: {
    pilotRun: { findMany: vi.fn(async () => s.runs) },
    actionLog: { findMany: vi.fn(async () => []) },
    productionMission: { findMany: vi.fn(async () => []) },
    agentTask: { count: vi.fn(async () => 0) },
  },
}));
vi.mock("@/lib/cycle/server", () => ({ syncCyclePlan: vi.fn(async () => 0) }));
vi.mock("@/lib/guardrails-server", () => ({ loadGuardrails: vi.fn(async () => s.guardrails) }));
vi.mock("@/lib/leases", () => ({ acquireLease: vi.fn(async () => ({ ok: true })), releaseLease: vi.fn(async () => undefined) }));
const reviewSubmitted = vi.hoisted(() => vi.fn(async () => s.reviews));
vi.mock("@/lib/agents/submissions-server", async () => ({
  chainState: vi.fn(async () => ({ missions: s.missions, subs: s.subs })),
  loadBoardSettings: vi.fn(async () => (await vi.importActual<typeof import("@/lib/agents/submissions")>("@/lib/agents/submissions")).resolveBoardSettings(s.board)),
  teamSpentToday: vi.fn(async () => s.spent),
  reviewSubmitted,
}));
const runPilot = vi.hoisted(() => vi.fn(async () => { s.order.push("dispatcher"); return { outcome: "done" }; }));
vi.mock("@/lib/pilot/server", () => ({ loadPilot: vi.fn(async () => ({ mode: s.modes.dispatcher })), runPilot }));
const runTeamAgent = vi.hoisted(() => vi.fn(async (id: string) => { if (id !== "strategist") s.order.push(id); return { outcome: id === "strategist" ? "not_due" : "done" }; }));
vi.mock("@/lib/agents/team-server", () => ({ loadTeamSettings: vi.fn(async (id: string) => ({ mode: s.modes[id] })), runTeamAgent }));

import { BUDGET_REASON, type MissionRow, REVIEW_POINT_KEYS, type SubRow, afterReview, coordinatorWork, heldReason, overruleProblem, resolveBoardSettings, verdictOf, wakeDue, workerWork } from "@/lib/agents/submissions";
import { wakeTeam } from "@/lib/agents/wake-server";

const NOW = new Date("2026-12-28T10:00:00Z");
const ago = (minutes: number) => new Date(NOW.getTime() - minutes * 60_000);
const mission = (over: Partial<MissionRow> = {}): MissionRow => ({ id: 3, actionId: "act-1", status: "received", updatedAt: ago(5), title: "Mission", ...over });
const sub = (over: Partial<SubRow> = {}): SubRow => ({ id: 12, parentId: null, brandId: "cissp", ebosActionId: 3, assignee: "copywriter", status: "assigned", statusAt: ago(5), createdAt: ago(60), returns: 0, title: "Post", ...over });

beforeEach(() => {
  vi.clearAllMocks();
  Object.assign(s, { guardrails: { stopped: false, off: [] }, missions: [], subs: [], spent: 0, board: {}, runs: [], reviews: { reviewed: 0, waiting: 0 }, order: [], modes: { dispatcher: "on", copywriter: "on", "seo-blogger": "on", videographer: "on" } });
});

describe("who must act", () => {
  it("wakes the Dispatcher for a mission to split, one whose parts are over, a part blocked or left to it", () => {
    expect(coordinatorWork([mission()], []).map((w) => w.why)).toEqual(["mission à répartir : act-1"]);
    expect(coordinatorWork([mission({ status: "started" })], [sub()])).toEqual([]);
    expect(coordinatorWork([mission({ status: "started" })], [sub({ status: "done" })])[0]!.why).toContain("mission à rendre");
    expect(coordinatorWork([mission({ status: "started" })], [sub({ status: "blocked" })])[0]!.why).toContain("partie bloquée");
    expect(coordinatorWork([mission({ status: "started" })], [sub({ status: "submitted", review: { verdict: "pending" } })])).toEqual([]);
    expect(coordinatorWork([mission({ status: "started" })], [sub({ status: "submitted", review: { verdict: "escalated" } })])[0]!.why).toContain("à trancher");
  });

  it("wakes an author for a part given or sent back, not for one in review", () => {
    expect(workerWork("copywriter", [sub(), sub({ id: 13, status: "returned" }), sub({ id: 14, status: "submitted" }), sub({ id: 15, assignee: "videographer" })])).toHaveLength(2);
  });

  it("wakes once for one thing, again the next day if it is still open, and at once when an agent is switched on", () => {
    const work = [{ since: ago(5), why: "x" }];
    expect(wakeDue(work, null, NOW)).toBeTruthy();
    expect(wakeDue(work, ago(3), NOW)).toBeNull();
    expect(wakeDue(work, ago(10), NOW)).toBeTruthy();
    expect(wakeDue([{ since: ago(3000), why: "x" }], ago(21 * 60), NOW)).toBeTruthy();
    expect(wakeDue([{ since: ago(3000), why: "x" }], ago(21 * 60), NOW, true)).toBeNull();
  });
});

describe("the review", () => {
  const all = (no: string[] = []) => REVIEW_POINT_KEYS.map((key) => ({ key, ok: !no.includes(key), why: no.includes(key) ? "manque" : "vu" }));
  it("approves only with every point answered yes", () => {
    expect(verdictOf(all())).toMatchObject({ approved: true });
    expect(verdictOf(all(["tone"]))).toMatchObject({ approved: false, reason: expect.stringContaining("manque") });
    expect(verdictOf(all().slice(1)).approved).toBe(false);
  });
  it("sends back twice at most, then leaves it to the Dispatcher, who cannot pass a false fact or a dead link", () => {
    expect([0, 1, 2].map((n) => afterReview(false, n))).toEqual(["returned", "returned", "escalated"]);
    expect(afterReview(true, 2)).toBe("done");
    expect(overruleProblem(verdictOf(all(["facts"])))).toContain("Impossible");
    expect(overruleProblem(verdictOf(all(["tone"])))).toBeNull();
  });
});

describe("the ceilings", () => {
  const settings = resolveBoardSettings({});
  const base = { settings, now: NOW, spentTodayUsd: 0, runsToday: 0, lastRunAt: null };
  it("say why, and resume the next day", () => {
    expect(heldReason(base)).toBeNull();
    expect(heldReason({ ...base, spentTodayUsd: settings.dailyBudgetUsd })).toBe(BUDGET_REASON);
    expect(BUDGET_REASON).toContain("reprend demain");
    expect(heldReason({ ...base, runsToday: settings.maxRunsPerDay })).toContain("reprend demain");
    expect(heldReason({ ...base, now: new Date("2026-12-28T23:00:00Z") })).toContain("Hors des heures");
    expect(heldReason({ ...base, lastRunAt: ago(10) })).toContain("minutes");
  });
  it("keep a month under the 25 USD Ben set", () => {
    expect(settings.dailyBudgetUsd * 31 + 5 * 0.35 + 5.76).toBeLessThan(25);
  });
});

describe("one pass", () => {
  it("a mission received wakes the Dispatcher; nobody else runs in the same pass", async () => {
    s.missions = [mission()];
    s.subs = [sub({ id: 20, ebosActionId: null })];
    expect(await wakeTeam(NOW)).toMatchObject({ state: "ran", woken: "dispatcher", again: true });
    expect(s.order).toEqual(["dispatcher"]);
    expect(runPilot).toHaveBeenCalledWith({ now: NOW, trigger: "wake" });
  });

  it("a part given wakes its author", async () => {
    s.missions = [mission({ status: "started" })];
    s.subs = [sub({ assignee: "seo-blogger" })];
    await wakeTeam(NOW);
    expect(s.order).toEqual(["seo-blogger"]);
  });

  it("an agent switched off keeps its work and holds nobody else", async () => {
    s.missions = [mission({ status: "started" })];
    s.modes.copywriter = "off";
    s.subs = [sub(), sub({ id: 13, assignee: "videographer" })];
    const r = await wakeTeam(NOW);
    expect(r.held?.copywriter).toContain("arrêté");
    expect(s.order).toEqual(["videographer"]);
  });

  it("past the day's budget, nothing is reviewed nor run, and it says so", async () => {
    s.missions = [mission()];
    s.spent = 0.6;
    const r = await wakeTeam(NOW);
    expect(r).toMatchObject({ held: { dispatcher: BUDGET_REASON }, again: false });
    expect(reviewSubmitted).not.toHaveBeenCalled();
    expect(s.order).toEqual([]);
  });

  it("the general stop holds every path: reviews, wake-ups and the Strategist", async () => {
    s.missions = [mission()];
    s.subs = [sub()];
    s.guardrails = { stopped: true, off: [] };
    expect(await wakeTeam(NOW)).toEqual({ state: "stopped", again: false });
    expect(runTeamAgent).not.toHaveBeenCalled();
    expect(runPilot).not.toHaveBeenCalled();
    expect(reviewSubmitted).not.toHaveBeenCalled();
  });
});
