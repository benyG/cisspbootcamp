import { describe, expect, it } from "vitest";

import { AGENTS } from "@/lib/agents/registry";
import { COPYWRITER_QUOTAS, INTERNAL_NOTE, TEAM_RUNNERS, copywriterGuard, internalNote, seoBloggerGuard, strategistGuard, resolveTeamSettings, teamAllows, teamGuard, teamRunDue, videographerGuard } from "@/lib/agents/team";

/**
 * The internal agents besides the Dispatcher (Ben, 15/12): off by default,
 * one run a day after their hour, the read tools and their own only, and
 * for the Videographer no spending without Ben (« avant toute action qui
 * coûte de l'argent, demande-moi »).
 */
describe("internal agents", () => {
  it("are off by default and run once a day after their hour", () => {
    expect(TEAM_RUNNERS).toEqual(["videographer", "copywriter", "strategist", "seo-blogger"]);
    for (const id of TEAM_RUNNERS) expect(AGENTS[id].internal).toBe(true);
    expect(AGENTS.dispatcher.internal).toBe(true);
    const s = resolveTeamSettings(null);
    expect(s).toEqual({ mode: "off", brief: "", hourUtc: 9, weekday: null, paidImages: false });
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
    expect(INTERNAL_NOTE).toContain("blogPostId");
    expect(INTERNAL_NOTE).toContain("animations audit");
    expect(INTERNAL_NOTE).toContain("En attente de vous");
  });

  it("the Copywriter has ChatGPT write and asks through the delegation, never schedules, publishes or rewrites itself", () => {
    const on = (tool: string, args: unknown = {}) => copywriterGuard("on", tool, args);
    expect(on("generate_posts", { cohortId: 1 })).toBeNull();
    expect(on("draft_followup", { leadId: 1 })).toBeNull();
    expect(on("request_email", { leadId: 1 })).toBeNull();
    expect(on("request_linkedin_publish", { postId: 1 })).toBeNull();
    expect(on("marketing_posts", { action: "results" })).toBeNull();
    expect(on("schedule_post", { postId: 1, day: "2026-12-20" })).toContain("Ben relit et programme");
    expect(on("edit_post", { postId: 1, text: "x".repeat(20) })).toContain("écrits par ChatGPT");
    expect(on("editorial_line", { action: "save" })).toContain("ligne éditoriale");
    expect(on("testimonial_draft", {})).toContain("vraie personne");
    for (const action of ["mark_published", "set_media", "set_test_threshold", "generate_visual", "generate_video"]) expect(on("marketing_posts", { action }), action).toContain("réservé");
    expect(teamAllows("copywriter", { name: "animations", level: "write" })).toBe(false);
    expect(teamAllows("copywriter", { name: "blog_draft", level: "write" })).toBe(false);
    expect(copywriterGuard("trial", "generate_posts", {})).toContain("lecture seule");
  });

  it("the Copywriter's writing calls have a quota per run, counted afresh each run", () => {
    const guard = teamGuard("copywriter", "on");
    for (let i = 0; i < COPYWRITER_QUOTAS.generate_posts!; i++) expect(guard("generate_posts", {})).toBeNull();
    expect(guard("generate_posts", {})).toContain("quota du passage");
    expect(guard("draft_followup", {})).toBeNull();
    // A refused call does not use the quota; a new run starts from zero.
    expect(teamGuard("copywriter", "on")("generate_posts", {})).toBeNull();
  });

  it("each agent gets its own note, with the shared ones", () => {
    expect(internalNote("copywriter")).toContain("ne programmes ni ne publies");
    expect(internalNote("copywriter")).toContain("list_requests");
    expect(internalNote("copywriter")).not.toContain("animations list");
    expect(internalNote("videographer")).toContain("animations list");
  });

  it("the Strategist reads and recommends, and may run on one day of the week", () => {
    expect(strategistGuard("funnel_report")).toBeNull();
    expect(strategistGuard("analyst")).toContain("décision de Ben");
    expect(teamAllows("strategist", { name: "analyst_report", level: "read" })).toBe(true);
    expect(teamAllows("strategist", { name: "generate_posts", level: "write" })).toBe(false);
    expect(teamAllows("strategist", { name: "cycle_plan", level: "write" })).toBe(false);
    expect(internalNote("strategist")).toContain("au plus trois ajustements");
    const monday = resolveTeamSettings({ mode: "on", hourUtc: 6, weekday: "1" });
    expect(monday.weekday).toBe(1);
    expect(teamRunDue(monday, new Date("2026-12-21T07:00:00Z"), false)).toBe(true);
    expect(teamRunDue(monday, new Date("2026-12-22T07:00:00Z"), false)).toBe(false);
    expect(resolveTeamSettings({ mode: "on", weekday: "" }).weekday).toBeNull();
  });

  it("the SEO blogger drafts and checks, publishes only within Ben's grants, and needs his switch for a billed image", () => {
    const on = (tool: string, paid = false) => seoBloggerGuard("on", tool, {}, paid);
    expect(on("blog_draft")).toBeNull();
    expect(on("blog_check")).toBeNull();
    expect(on("blog_publish")).toBeNull();
    expect(on("blog_image")).toContain("payante");
    expect(on("blog_image", true)).toBeNull();
    expect(on("blog_unpublish")).toContain("décision de Ben");
    expect(seoBloggerGuard("trial", "blog_draft")).toContain("lecture seule");
    expect(seoBloggerGuard("trial", "seo_audit")).toBeNull();
    expect(teamAllows("seo-blogger", { name: "blog_draft", level: "write" })).toBe(true);
    expect(teamAllows("seo-blogger", { name: "generate_posts", level: "write" })).toBe(false);
    const guard = teamGuard("seo-blogger", "on", { paidImages: true });
    expect(guard("blog_image", {})).toBeNull();
    expect(guard("blog_image", {})).toContain("quota du passage");
    expect(guard("blog_publish", {})).toBeNull();
    expect(guard("blog_publish", {})).toContain("quota du passage");
    expect(resolveTeamSettings({ mode: "on", paidImages: "on" }).paidImages).toBe(true);
    expect(internalNote("seo-blogger")).toContain("blog:publish");
  });
});
