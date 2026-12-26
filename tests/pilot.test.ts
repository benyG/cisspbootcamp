import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod/v4";

// site_settings in memory, with its primary key: a second create of a key fails as MySQL would (P2002).
const store = vi.hoisted(() => ({ rows: new Map<string, { key: string; value: unknown; updatedAt: Date }>(), pilot: null as unknown }));
const db = vi.hoisted(() => ({
  siteSetting: {
    findUnique: vi.fn(async ({ where }: { where: { key: string } }) => (where.key === "pilot" ? (store.pilot ? { key: "pilot", value: store.pilot } : null) : store.rows.get(where.key) ?? null) as unknown),
    upsert: vi.fn(async () => ({})),
    create: vi.fn(async ({ data }: { data: { key: string; value: unknown } }) => {
      await new Promise((r) => setTimeout(r, 0));
      if (store.rows.has(data.key)) throw Object.assign(new Error("Unique constraint"), { code: "P2002" });
      const row = { ...data, updatedAt: new Date() };
      store.rows.set(data.key, row);
      return row;
    }),
    updateMany: vi.fn(async ({ where, data }: { where: { key: string; updatedAt: Date }; data: { value: unknown } }) => {
      const row = store.rows.get(where.key);
      if (!row || row.updatedAt !== where.updatedAt) return { count: 0 };
      store.rows.set(where.key, { ...row, value: data.value, updatedAt: new Date(row.updatedAt.getTime() + 1) });
      return { count: 1 };
    }),
    deleteMany: vi.fn(async ({ where }: { where: { key: string } }) => ({ count: store.rows.delete(where.key) ? 1 : 0 })),
  },
  pilotRun: { updateMany: vi.fn(async () => ({ count: 0 })), findMany: vi.fn(async () => [] as unknown[]), create: vi.fn(async () => ({ id: 3 })), update: vi.fn(async () => ({})) },
  actionLog: { create: vi.fn(async () => ({})), findMany: vi.fn(async () => [] as unknown[]) },
}));
vi.mock("@/lib/db", () => ({ prisma: db }));
vi.mock("@/lib/ai-usage-server", () => ({ aiBudgetGate: vi.fn(async () => ({ ok: true })), recordAiUsage: vi.fn(async () => undefined) }));
const mail = vi.hoisted(() => ({ sendEmail: vi.fn(async () => true) }));
vi.mock("@/lib/messaging/email", () => mail);
const guard = vi.hoisted(() => ({ value: { stopped: false, stoppedAt: null, off: [] as string[], aiBudgetUsd: 30, pressurePerWeek: 2 } }));
vi.mock("@/lib/guardrails-server", () => ({ loadGuardrails: vi.fn(async () => guard.value) }));

// Two fake tools stand for the catalogue: one to read, one that acts.
const calls = vi.hoisted(() => ({ read: 0, act: 0 }));
vi.mock("@/lib/mcp/catalog", async () => {
  const { defineTool } = await import("@/lib/mcp/protocol");
  return {
    ALL_TOOLS: [
      defineTool({ name: "weekly_cycle", title: "Lire", description: "Lit.", level: "read", input: z.object({}), run: async () => { calls.read++; return { cohortes: 2 }; } }),
      defineTool({ name: "cycle_plan", title: "Agir", description: "Agit.", level: "write", input: z.object({ n: z.number() }), run: async () => { calls.act++; return { ok: true }; } }),
    ],
  };
});
// The model: first it calls both tools, then it writes its report.
const model = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock("@anthropic-ai/sdk", () => {
  class APIError extends Error { status = 500; }
  class Anthropic { beta = { messages: { create: model.create } }; static APIError = APIError; }
  return { default: Anthropic };
});

process.env.ANTHROPIC_API_KEY ??= "test-key";

import { runPilotAgent } from "@/lib/pilot/agent";
import { ACTION_ERROR_MAX, AGENT_CAP_MAX, AGENT_CAP_MIN, PILOT_MAX_TOOL_CALLS, ceilingReport, pilotAllows, pilotDue, pilotPlan, pilotSettingsSchema, resolvePilot, shortArgs } from "@/lib/pilot/rules";
import { runPilot } from "@/lib/pilot/server";

const now = new Date("2026-11-28T08:00:00Z");
const toolTurn = { stop_reason: "tool_use", content: [{ type: "tool_use", id: "t1", name: "weekly_cycle", input: {} }, { type: "tool_use", id: "t2", name: "cycle_plan", input: { n: 1 } }] };
const reportTurn = { stop_reason: "end_turn", content: [{ type: "text", text: "Fait : rien de grave.\nEn attente de vous : rien.\nPour demain : la suite." }] };

describe("pilot rules", () => {
  it("is off by default; trial reads only; on may act; some tools never", () => {
    expect(resolvePilot(null)).toEqual({ mode: "off", brief: "", maxToolCalls: PILOT_MAX_TOOL_CALLS });
    expect(pilotAllows("trial", { name: "weekly_cycle", level: "read" })).toBe(true);
    expect(pilotAllows("trial", { name: "cycle_plan", level: "write" })).toBe(false);
    expect(pilotAllows("trial", { name: "request_email", level: "request" })).toBe(false);
    // The Dispatcher coordinates: it writes no text, schedules nothing unreviewed and switches no playbook on (26/12).
    for (const name of ["request_email", "generate_posts", "schedule_post", "set_playbook_mode"]) expect(pilotAllows("on", { name, level: "write" }), name).toBe(false);
    for (const name of ["submission_assign", "submission_decide", "weekly_mission_finish", "produce_and_schedule"]) expect(pilotAllows("on", { name, level: "write" }), name).toBe(true);
    expect(pilotAllows("on", { name: "send_test_email", level: "write" })).toBe(false);
    expect(pilotAllows("on", { name: "record_call_outcome", level: "write" })).toBe(false);
    expect(pilotAllows("off", { name: "weekly_cycle", level: "read" })).toBe(false);
  });

  it("runs once a day, after its hour", () => {
    expect(pilotDue(new Date("2026-11-28T06:59:00Z"), null)).toBe(false);
    expect(pilotDue(now, null)).toBe(true);
    expect(pilotDue(now, new Date("2026-11-28T07:15:00Z"))).toBe(false);
    expect(pilotDue(now, new Date("2026-11-27T07:15:00Z"))).toBe(true);
    expect(shortArgs({ text: "x".repeat(500) }).length).toBeLessThanOrEqual(300);
  });
});

describe("the same loop for another agent of the team", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    calls.read = 0;
    calls.act = 0;
  });

  it("runs with its identity, its tools, its budget line and its guard", async () => {
    const { recordAiUsage, aiBudgetGate } = await import("@/lib/ai-usage-server");
    model.create.mockResolvedValueOnce(toolTurn).mockResolvedValueOnce(reportTurn);
    const r = await runPilotAgent({
      mode: "on", brief: "", now, instructions: "Consignes du Videographer.",
      as: { clientId: "agent:videographer", clientName: "Videographer", feature: "agent_videographer", allow: () => true, guard: (tool) => (tool === "cycle_plan" ? "Dépense à faire valider par Ben." : null), maxToolCalls: 5 },
    });
    expect(calls.read).toBe(1);
    // Refused by its guard before the tool runs.
    expect(calls.act).toBe(0);
    // A refusal keeps its reason in the journal (16/12).
    expect(r.actions).toEqual([{ tool: "weekly_cycle", ok: true, args: "{}" }, { tool: "cycle_plan", ok: false, args: "{\"n\":1}", error: "Dépense à faire valider par Ben." }]);
    expect(db.actionLog.create).toHaveBeenCalledWith({ data: { type: "mcp_call", payload: { tool: "weekly_cycle", ok: true, client: "Videographer", clientId: "agent:videographer" } } });
    expect(aiBudgetGate).toHaveBeenCalledWith("agent_videographer");
    expect(recordAiUsage).toHaveBeenCalledWith("agent_videographer", expect.anything());
    const second = model.create.mock.calls[1]![0] as { messages: Array<{ content: unknown }> };
    expect(JSON.stringify(second.messages)).toContain("Dépense à faire valider par Ben.");
    const first = model.create.mock.calls[0]![0] as { system: Array<{ text: string }> };
    expect(first.system[0]!.text).toBe("Consignes du Videographer.");
  });
});

describe("pilot agent", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    calls.read = 0;
    calls.act = 0;
  });

  it("in trial, only reading tools exist: an action is refused, the report comes back", async () => {
    model.create.mockResolvedValueOnce(toolTurn).mockResolvedValueOnce(reportTurn);
    const r = await runPilotAgent({ mode: "trial", brief: "", now });
    expect(r.status).toBe("done");
    expect(calls.read).toBe(1);
    expect(calls.act).toBe(0);
    // A failed call keeps the tool's message as its reason (16/12).
    expect(r.actions).toEqual([{ tool: "weekly_cycle", ok: true, args: "{}" }, { tool: "cycle_plan", ok: false, args: "{\"n\":1}", error: expect.stringMatching(/.+/) }]);
    expect(r.actions[1]!.error!.length).toBeLessThanOrEqual(ACTION_ERROR_MAX);
    expect(r.report).toContain("Pour demain");
    const first = model.create.mock.calls[0]![0] as { tools: Array<{ name: string }> };
    expect(first.tools.map((t) => t.name)).toEqual(["weekly_cycle", "team_board"]);
  });

  it("in « actif », it acts through the tools, journaled as the pilot", async () => {
    model.create.mockResolvedValueOnce(toolTurn).mockResolvedValueOnce(reportTurn);
    const r = await runPilotAgent({ mode: "on", brief: "Priorité janvier", now });
    expect(calls.act).toBe(1);
    expect(r.actions.every((a) => a.ok)).toBe(true);
    expect(db.actionLog.create).toHaveBeenCalledWith({ data: { type: "mcp_call", payload: { tool: "cycle_plan", ok: true, client: "Pilote automatique", clientId: "pilot" } } });
    const first = model.create.mock.calls[0]![0] as { messages: Array<{ content: string }>; system: Array<{ text: string }> };
    expect(first.messages[0]!.content).toContain("Priorité janvier");
    // Lot 4c: the week's plan is the pilot's roadmap, and it reports on each item.
    expect(first.system[0]!.text).toContain("weekly_cycle");
    expect(first.system[0]!.text).toContain("cycle_plan update");
  });

  it("stops at the action limit and asks for the report without tools", async () => {
    model.create.mockResolvedValue(toolTurn);
    model.create.mockImplementation(async (args: { tool_choice: { type: string } }) => (args.tool_choice.type === "none" ? reportTurn : toolTurn));
    const r = await runPilotAgent({ mode: "on", brief: "", now });
    expect(r.actions.length).toBeLessThanOrEqual(24);
    expect(r.report).toContain("Fait");
    // Cut by the ceiling: incomplete, even though the report reads as finished (EBOS P0-1).
    expect(r.status).toBe("incomplete");
    expect(r.error).toContain("Plafond");
    // The last turn asks for the report and the steps left undone.
    const lastCall = model.create.mock.calls.at(-1)![0] as { messages: unknown[] };
    expect(JSON.stringify(lastCall.messages)).toContain("étapes prévues que tu n'as pas faites");
  });

  it("never leaves an empty report at the ceiling: one is written from the journal", async () => {
    model.create.mockImplementation(async (args: { tool_choice: { type: string } }) => (args.tool_choice.type === "none" ? { ...reportTurn, content: [] } : toolTurn));
    const r = await runPilotAgent({ mode: "on", brief: "", now, maxToolCalls: 4 });
    expect(r.status).toBe("incomplete");
    expect(r.report).not.toBe("(rapport vide)");
    expect(r.report).toContain("Plafond : 4 appels d'outils");
    expect(r.report).toContain("Utilisés : 4");
  });

  it("a resumed run only gets the calls the day has left, and reads what was already done", async () => {
    model.create.mockImplementation(async (args: { tool_choice: { type: string } }) => (args.tool_choice.type === "none" ? reportTurn : toolTurn));
    const r = await runPilotAgent({ mode: "on", brief: "", now, maxToolCalls: 3, resume: "REPRISE : déjà fait : cycle_plan" });
    expect(r.actions.length).toBeLessThanOrEqual(3);
    expect(r.status).toBe("incomplete");
    const first = model.create.mock.calls[0]![0] as { messages: Array<{ content: string }> };
    expect(first.messages[0]!.content).toContain("Reprise du passage du jour");
    expect(first.messages[0]!.content).toContain("REPRISE : déjà fait : cycle_plan");
  });
});

describe("pilotPlan (EBOS P0-1)", () => {
  const run = (status: string, actions = 0, trigger = "cron") => ({ trigger, status, actions });
  it("one run a day after its hour; one resume after a crash, within the day's ceiling", () => {
    expect(pilotPlan(new Date("2026-11-28T06:59:00Z"), [])).toEqual({ kind: "none", reason: "before_hour" });
    expect(pilotPlan(now, [])).toEqual({ kind: "new", maxToolCalls: PILOT_MAX_TOOL_CALLS });
    for (const status of ["done", "incomplete", "stopped"]) expect(pilotPlan(now, [run(status, 5)]).kind).toBe("none");
    expect(pilotPlan(now, [run("running", 2)])).toEqual({ kind: "none", reason: "running" });
    expect(pilotPlan(now, [run("failed", 10)])).toEqual({ kind: "resume", maxToolCalls: PILOT_MAX_TOOL_CALLS - 10 });
    expect(pilotPlan(now, [run("failed", 10), run("failed", 4, "resume")])).toEqual({ kind: "none", reason: "resumed_once" });
    expect(pilotPlan(now, [run("failed", PILOT_MAX_TOOL_CALLS)])).toEqual({ kind: "none", reason: "ceiling_reached" });
    // Ben's run of the day counts as the day's run; his « Lancer maintenant » is a voluntary relaunch.
    expect(pilotPlan(now, [run("done", 3, "admin")]).kind).toBe("none");
    expect(pilotPlan(now, [run("done", 3)], true)).toEqual({ kind: "admin", maxToolCalls: PILOT_MAX_TOOL_CALLS });
  });

  it("uses the ceiling Ben set (16/12), for the day's run, a resume and his relaunch", () => {
    expect(pilotPlan(now, [], false, 40)).toEqual({ kind: "new", maxToolCalls: 40 });
    expect(pilotPlan(now, [run("failed", 10)], false, 40)).toEqual({ kind: "resume", maxToolCalls: 30 });
    expect(pilotPlan(now, [run("done", 3)], true, 8)).toEqual({ kind: "admin", maxToolCalls: 8 });
  });
});

describe("the ceiling and the reasons of failures (16/12)", () => {
  it("is set by Ben within bounds, 24 by default", () => {
    expect(resolvePilot(null).maxToolCalls).toBe(PILOT_MAX_TOOL_CALLS);
    expect(resolvePilot({ mode: "on", brief: "", maxToolCalls: "40" }).maxToolCalls).toBe(40);
    expect(pilotSettingsSchema.safeParse({ maxToolCalls: AGENT_CAP_MIN - 1 }).success).toBe(false);
    expect(pilotSettingsSchema.safeParse({ maxToolCalls: AGENT_CAP_MAX + 1 }).success).toBe(false);
  });

  it("writes the report of a cut run: ceiling, calls used and failed, each failure's reason", () => {
    const report = ceilingReport({ cap: 3, reason: "Plafond d'actions du jour atteint avant la fin du plan.", actions: [{ tool: "weekly_cycle", ok: true }, { tool: "cycle_plan", ok: false, error: "Refusé par la délégation." }, { tool: "cycle_plan", ok: false }] });
    expect(report).toContain("Plafond : 3 appels d'outils. Utilisés : 3 (1 réussis, 2 en échec).");
    expect(report).toContain("- cycle_plan : Refusé par la délégation.");
    expect(report).toContain("- cycle_plan : raison non transmise");
    expect(report).toContain("ne sont pas listées");
  });
});

describe("runPilot", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    store.rows.clear();
    store.pilot = null;
    calls.act = 0;
    guard.value = { stopped: false, stoppedAt: null, off: [], aiBudgetUsd: 30, pressurePerWeek: 2 };
    model.create.mockReset();
    db.pilotRun.findMany.mockResolvedValue([]);
  });

  it("does nothing when off, stopped, or already run today", async () => {
    expect((await runPilot({ now })).outcome).toBe("off");
    store.pilot = { mode: "trial", brief: "" };
    guard.value = { ...guard.value, stopped: true };
    expect((await runPilot({ now })).outcome).toBe("stopped");
    guard.value = { ...guard.value, stopped: false, off: ["pilot"] };
    expect((await runPilot({ now })).outcome).toBe("stopped");
    guard.value = { ...guard.value, off: [] };
    db.pilotRun.findMany.mockResolvedValueOnce([{ id: 1, trigger: "cron", status: "done", actions: [], error: null }]);
    expect((await runPilot({ now })).outcome).toBe("not_due");
    expect(db.pilotRun.create).not.toHaveBeenCalled();
  });

  it("runs, stores the report and e-mails it to Ben", async () => {
    store.pilot = { mode: "trial", brief: "" };
    model.create.mockResolvedValueOnce(reportTurn);
    expect(await runPilot({ now })).toEqual({ outcome: "done", runId: 3 });
    expect(db.pilotRun.update).toHaveBeenLastCalledWith(expect.objectContaining({ where: { id: 3 }, data: expect.objectContaining({ status: "done", report: expect.stringContaining("Fait") }) }));
    expect(mail.sendEmail).toHaveBeenCalledWith(expect.objectContaining({ subject: expect.stringContaining("essai") }));
    // The lease is given back: the next tick is not blocked.
    expect([...store.rows.keys()].some((k) => k === "lease:pilot:run")).toBe(false);
  });

  it("two simultaneous ticks start one run only", async () => {
    store.pilot = { mode: "on", brief: "" };
    model.create.mockResolvedValue(reportTurn);
    const [a, b] = await Promise.all([runPilot({ now }), runPilot({ now })]);
    expect([a.outcome, b.outcome].sort()).toEqual(["done", "running"]);
    expect(db.pilotRun.create).toHaveBeenCalledTimes(1);
  });

  it("the day's run starts once even when the lease was freed between two ticks", async () => {
    store.pilot = { mode: "on", brief: "" };
    model.create.mockResolvedValue(reportTurn);
    await runPilot({ now });
    // The second tick read an empty day before the first run was stored: the day's mark still stops it.
    expect((await runPilot({ now })).outcome).toBe("not_due");
    expect(db.pilotRun.create).toHaveBeenCalledTimes(1);
  });

  it("resumes a crashed run once, with what it already did and only the calls left; says so", async () => {
    store.pilot = { mode: "on", brief: "" };
    db.pilotRun.findMany.mockResolvedValue([{ id: 1, trigger: "cron", status: "failed", error: "Interrompu (délai dépassé).", actions: Array.from({ length: 20 }, () => ({ tool: "cycle_plan", ok: true, args: "{\"n\":1}" })) }]);
    model.create.mockImplementation(async (args: { tool_choice: { type: string } }) => (args.tool_choice.type === "none" ? reportTurn : toolTurn));
    expect((await runPilot({ now })).outcome).toBe("incomplete");
    expect(db.pilotRun.create).toHaveBeenCalledWith({ data: expect.objectContaining({ trigger: "resume" }) });
    const first = model.create.mock.calls[0]![0] as { messages: Array<{ content: string }> };
    expect(first.messages[0]!.content).toContain("Interrompu (délai dépassé)");
    expect(first.messages[0]!.content).toContain("cycle_plan {\"n\":1}");
    // 24 a day: 20 used before the crash, 4 left.
    const stored = (db.pilotRun.update.mock.calls.at(-1) as unknown as [{ data: { actions: unknown[]; status: string } }])[0];
    expect(stored.data.actions.length).toBeLessThanOrEqual(4);
    expect(mail.sendEmail).toHaveBeenCalledWith(expect.objectContaining({ subject: expect.stringContaining("reprise · la suite reprend demain"), text: expect.stringContaining("reprend au prochain passage") }));
    // The resume happens once.
    expect((await runPilot({ now })).outcome).toBe("not_due");
  });

  it("a wake of the chain does not replace the day's run (26/12)", async () => {
    store.pilot = { mode: "on", brief: "" };
    db.pilotRun.findMany.mockResolvedValue([{ id: 1, trigger: "wake", status: "done", actions: [], error: null }]);
    model.create.mockResolvedValue(reportTurn);
    expect((await runPilot({ now })).outcome).toBe("done");
    expect(db.pilotRun.create).toHaveBeenCalledWith({ data: expect.objectContaining({ trigger: "cron" }) });
  });

  it("stops when the team's budget of the day is spent, keeps what waits for tomorrow, and says so", async () => {
    store.pilot = { mode: "on", brief: "" };
    db.actionLog.findMany.mockResolvedValue([{ payload: { feature: "pilot", usd: 0.6 } }]);
    model.create.mockImplementation(async (args: { tool_choice: { type: string } }) => (args.tool_choice.type === "none" ? reportTurn : toolTurn));
    const r = await runPilot({ now, trigger: "wake" });
    expect(r.outcome).toBe("incomplete");
    // The turn already paid for is used, then the run closes with its report.
    expect(calls.act).toBe(1);
    // A wake writes no e-mail: the board shows it.
    expect(mail.sendEmail).not.toHaveBeenCalled();
    db.actionLog.findMany.mockResolvedValue([]);
  });

  it("a held lease (another run, even Ben's) keeps the tick out", async () => {
    store.pilot = { mode: "on", brief: "" };
    store.rows.set("lease:pilot:run", { key: "lease:pilot:run", value: { holder: "admin:1", expiresAt: new Date(now.getTime() + 60_000).toISOString() }, updatedAt: new Date() });
    expect((await runPilot({ now })).outcome).toBe("running");
    expect(db.pilotRun.create).not.toHaveBeenCalled();
  });
});
