import { describe, expect, it } from "vitest";

import { AGENTS } from "@/lib/agents/registry";
import { INTERNAL_NOTE, TEAM_RUNNERS, resolveTeamSettings, teamAllows, teamRunDue, videographerGuard } from "@/lib/agents/team";

/**
 * The internal agents besides the Dispatcher (Ben, 15/12): off by default,
 * one run a day after their hour, the read tools and their own only, and
 * for the Videographer no spending without Ben (« avant toute action qui
 * coûte de l'argent, demande-moi »).
 */
describe("internal agents", () => {
  it("are off by default and run once a day after their hour", () => {
    expect(TEAM_RUNNERS).toEqual(["videographer"]);
    expect(AGENTS.videographer.internal).toBe(true);
    const s = resolveTeamSettings(null);
    expect(s).toEqual({ mode: "off", brief: "", hourUtc: 9 });
    expect(teamRunDue(s, new Date("2026-12-16T10:00:00Z"), false)).toBe(false);
    const on = { ...s, mode: "on" as const };
    expect(teamRunDue(on, new Date("2026-12-16T08:59:00Z"), false)).toBe(false);
    expect(teamRunDue(on, new Date("2026-12-16T09:00:00Z"), false)).toBe(true);
    expect(teamRunDue(on, new Date("2026-12-16T15:00:00Z"), true)).toBe(false);
    expect(resolveTeamSettings({ mode: "loud" }).mode).toBe("off");
  });

  it("call the read tools and their own tools only, never another agent's nor the excluded ones", () => {
    expect(teamAllows("videographer", { name: "communication_calendar", level: "read" })).toBe(true);
    expect(teamAllows("videographer", { name: "animations", level: "write" })).toBe(true);
    expect(teamAllows("videographer", { name: "generate_posts", level: "write" })).toBe(false);
    expect(teamAllows("videographer", { name: "blog_publish", level: "write" })).toBe(false);
    expect(teamAllows("videographer", { name: "request_email", level: "request" })).toBe(false);
    expect(teamAllows("videographer", { name: "send_test_email", level: "write" })).toBe(false);
  });

  it("the Videographer prepares for free and leaves every spending to Ben", () => {
    const on = (tool: string, args: unknown) => videographerGuard("on", tool, args);
    expect(on("animations", { action: "create", postId: 3 })).toBeNull();
    expect(on("animations", { action: "edit", id: 3, title: "x" })).toBeNull();
    expect(on("animations", { action: "restyle", id: 3 })).toBeNull();
    for (const action of ["shots", "voice", "render"]) expect(on("animations", { action, id: 3 }), action).toContain("Dépense à faire valider par Ben");
    expect(on("animations", { action: "create", postId: 3, render: true })).toContain("Dépense");
    expect(on("animations", { action: "create", postId: 3, footage: true })).toContain("Dépense");
    expect(on("animations", { action: "create", postId: 3, voice: true })).toContain("Dépense");
    expect(on("animations", { action: "mission_render", missionId: "m-1" })).toBeNull();
    expect(on("animations", { action: "mission_render", missionId: "m-1", accept_cost: true })).toContain("Dépense");
    expect(on("produce_and_schedule", { postId: 3 })).toContain("étapes payantes");
    expect(on("communication_calendar", {})).toBeNull();
  });

  it("in trial, reads only", () => {
    const trial = (tool: string, args: unknown) => videographerGuard("trial", tool, args);
    expect(trial("animations", { action: "list" })).toBeNull();
    expect(trial("animations", { action: "get", id: 1 })).toBeNull();
    expect(trial("animations", { action: "create", postId: 3 })).toContain("lecture seule");
    expect(trial("animations", { action: "edit", id: 3 })).toContain("lecture seule");
  });

  it("are told they work alone, list spending for Ben, and avoid the Dispatcher's duplicates", () => {
    expect(INTERNAL_NOTE).toContain("ne la lance pas");
    expect(INTERNAL_NOTE).toContain("animations list");
    expect(INTERNAL_NOTE).toContain("En attente de vous");
  });
});
