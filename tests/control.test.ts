import { describe, expect, it } from "vitest";

import { activityOf, autonomyScore, isLevel } from "@/lib/control";

describe("activityOf", () => {
  it("reads the journal as what the system did on its own", () => {
    const a = activityOf([
      { type: "cycle_written", payload: {} },
      { type: "cycle_adjusted", payload: { applied: 2, proposed: 1 } },
      { type: "cycle_adjusted", payload: { applied: 1, proposed: 0 } },
      { type: "cycle_autopublish", payload: { decision: "scheduled" } },
      { type: "cycle_autopublish", payload: { decision: "ready" } },
      { type: "cycle_autopublish", payload: { decision: "escalated" } },
      { type: "cycle_content", payload: { drafted: 4 } },
      { type: "pilot_run", payload: null },
      { type: "cycle_closed", payload: {} },
      { type: "something_else", payload: { applied: 9 } },
    ]);
    expect(a).toEqual({ written: 1, adjusted: 3, proposed: 1, scheduled: 1, ready: 1, escalated: 1, drafted: 4, pilotRuns: 1, reports: 1 });
  });
});

describe("autonomy", () => {
  it("checks levels per domain", () => {
    expect(isLevel("adjust", "auto")).toBe(true);
    expect(isLevel("publish", "auto")).toBe(false);
  });
  it("scores the share of domains at their highest level", () => {
    expect(autonomyScore({ content: "on", adjust: "auto", publish: "on", pilot: "on" })).toBe(100);
    expect(autonomyScore({ content: "on", adjust: "propose", publish: "off", pilot: "trial" })).toBe(25);
  });
});
