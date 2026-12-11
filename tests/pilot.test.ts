import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod/v4";

const db = vi.hoisted(() => ({
  siteSetting: { findUnique: vi.fn(async () => null as unknown), upsert: vi.fn(async () => ({})) },
  pilotRun: { updateMany: vi.fn(async () => ({ count: 0 })), count: vi.fn(async () => 0), findFirst: vi.fn(async () => null as unknown), create: vi.fn(async () => ({ id: 3 })), update: vi.fn(async () => ({})) },
  actionLog: { create: vi.fn(async () => ({})) },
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
      defineTool({ name: "look", title: "Lire", description: "Lit.", level: "read", input: z.object({}), run: async () => { calls.read++; return { cohortes: 2 }; } }),
      defineTool({ name: "act", title: "Agir", description: "Agit.", level: "write", input: z.object({ n: z.number() }), run: async () => { calls.act++; return { ok: true }; } }),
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
import { pilotAllows, pilotDue, resolvePilot, shortArgs } from "@/lib/pilot/rules";
import { runPilot } from "@/lib/pilot/server";

const now = new Date("2026-11-28T08:00:00Z");
const toolTurn = { stop_reason: "tool_use", content: [{ type: "tool_use", id: "t1", name: "look", input: {} }, { type: "tool_use", id: "t2", name: "act", input: { n: 1 } }] };
const reportTurn = { stop_reason: "end_turn", content: [{ type: "text", text: "Fait : rien de grave.\nEn attente de vous : rien.\nPour demain : la suite." }] };

describe("pilot rules", () => {
  it("is off by default; trial reads only; on may act; some tools never", () => {
    expect(resolvePilot(null)).toEqual({ mode: "off", brief: "" });
    expect(pilotAllows("trial", { name: "look", level: "read" })).toBe(true);
    expect(pilotAllows("trial", { name: "act", level: "write" })).toBe(false);
    expect(pilotAllows("trial", { name: "request_email", level: "request" })).toBe(false);
    expect(pilotAllows("on", { name: "request_email", level: "request" })).toBe(true);
    expect(pilotAllows("on", { name: "send_test_email", level: "write" })).toBe(false);
    expect(pilotAllows("on", { name: "record_call_outcome", level: "write" })).toBe(false);
    expect(pilotAllows("off", { name: "look", level: "read" })).toBe(false);
  });

  it("runs once a day, after its hour", () => {
    expect(pilotDue(new Date("2026-11-28T06:59:00Z"), null)).toBe(false);
    expect(pilotDue(now, null)).toBe(true);
    expect(pilotDue(now, new Date("2026-11-28T07:15:00Z"))).toBe(false);
    expect(pilotDue(now, new Date("2026-11-27T07:15:00Z"))).toBe(true);
    expect(shortArgs({ text: "x".repeat(500) }).length).toBeLessThanOrEqual(300);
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
    expect(r.actions).toEqual([{ tool: "look", ok: true, args: "{}" }, { tool: "act", ok: false, args: "{\"n\":1}" }]);
    expect(r.report).toContain("Pour demain");
    const first = model.create.mock.calls[0]![0] as { tools: Array<{ name: string }> };
    expect(first.tools.map((t) => t.name)).toEqual(["look"]);
  });

  it("in « actif », it acts through the tools, journaled as the pilot", async () => {
    model.create.mockResolvedValueOnce(toolTurn).mockResolvedValueOnce(reportTurn);
    const r = await runPilotAgent({ mode: "on", brief: "Priorité janvier", now });
    expect(calls.act).toBe(1);
    expect(r.actions.every((a) => a.ok)).toBe(true);
    expect(db.actionLog.create).toHaveBeenCalledWith({ data: { type: "mcp_call", payload: { tool: "act", ok: true, client: "Pilote automatique", clientId: "pilot" } } });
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
    expect(r.status).toBe("stopped");
  });
});

describe("runPilot", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    guard.value = { stopped: false, stoppedAt: null, off: [], aiBudgetUsd: 30, pressurePerWeek: 2 };
    model.create.mockReset();
  });

  it("does nothing when off, stopped, or already run today", async () => {
    expect((await runPilot({ now })).outcome).toBe("off");
    db.siteSetting.findUnique.mockResolvedValue({ key: "pilot", value: { mode: "trial", brief: "" } });
    guard.value = { ...guard.value, stopped: true };
    expect((await runPilot({ now })).outcome).toBe("stopped");
    guard.value = { ...guard.value, stopped: false, off: ["pilot"] };
    expect((await runPilot({ now })).outcome).toBe("stopped");
    guard.value = { ...guard.value, off: [] };
    db.pilotRun.findFirst.mockResolvedValueOnce({ startedAt: new Date("2026-11-28T07:20:00Z") });
    expect((await runPilot({ now })).outcome).toBe("not_due");
    expect(db.pilotRun.create).not.toHaveBeenCalled();
  });

  it("runs, stores the report and e-mails it to Ben", async () => {
    db.siteSetting.findUnique.mockResolvedValue({ key: "pilot", value: { mode: "trial", brief: "" } });
    model.create.mockResolvedValueOnce(reportTurn);
    expect(await runPilot({ now })).toEqual({ outcome: "done", runId: 3 });
    expect(db.pilotRun.update).toHaveBeenLastCalledWith(expect.objectContaining({ where: { id: 3 }, data: expect.objectContaining({ status: "done", report: expect.stringContaining("Fait") }) }));
    expect(mail.sendEmail).toHaveBeenCalledWith(expect.objectContaining({ subject: expect.stringContaining("essai") }));
  });
});
