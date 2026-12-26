import { describe, expect, it } from "vitest";

import { activityOf, autonomyScore, effectiveLevels, isLevel } from "@/lib/control";

describe("activityOf", () => {
  it("reads the journal as what the system did on its own", () => {
    const a = activityOf([
      { type: "cycle_written", payload: {} },
      { type: "agent_task_moved", payload: { to: "submitted" } },
      { type: "agent_task_moved", payload: { to: "done" } },
      { type: "cycle_autopublish", payload: { decision: "scheduled" } },
      { type: "cycle_autopublish", payload: { decision: "ready" } },
      { type: "cycle_autopublish", payload: { decision: "escalated" } },
      { type: "pilot_run", payload: null },
      { type: "cycle_closed", payload: {} },
      { type: "something_else", payload: { applied: 9 } },
    ]);
    expect(a).toEqual({ written: 1, parts: 1, scheduled: 1, ready: 1, escalated: 1, pilotRuns: 1, reports: 1 });
  });
});

describe("autonomy", () => {
  it("checks levels per domain", () => {
    expect(isLevel("pilot", "trial")).toBe(true);
    expect(isLevel("publish", "auto")).toBe(false);
  });
  it("scores the share of domains at their highest level", () => {
    expect(autonomyScore({ content: "on", publish: "on", pilot: "on", rhythm: "off" })).toBe(100);
    expect(autonomyScore({ content: "on", publish: "off", pilot: "trial", rhythm: "on" })).toBe(33);
  });
  it("shows a domain off when its guardrail switch is off (audit, 10/12)", () => {
    const modes = { content: "on", publish: "on", pilot: "on", rhythm: "trial" };
    expect(effectiveLevels(modes, [])).toEqual(modes);
    expect(effectiveLevels(modes, ["pilot", "content"])).toMatchObject({ pilot: "off", rhythm: "off", content: "on" });
    expect(effectiveLevels(modes, ["cycle"])).toMatchObject({ content: "off", publish: "on" });
  });
});
