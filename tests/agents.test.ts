import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { AGENT_IDS, AGENTS, agentOfFeature, agentOfTool, displayName, teamActivity } from "@/lib/agents/registry";
import { agentNameSchema, portraitProblem, portraitType } from "@/lib/agents/profiles";
import { SKILLS } from "@/lib/agents/skill-download";
import { AI_FEATURES } from "@/lib/ai-usage";
import { ALL_TOOLS } from "@/lib/mcp/catalog";
import { TEAM_TOOLS } from "@/lib/mcp/tools-team";

import { buildAll } from "../scripts/package-agent-skills.mjs";

/**
 * The AI team (Ben, 15/12): five agents with fixed English system names,
 * tools that exist in the MCP catalogue and belong to one agent only, a
 * skill per agent whose committed ZIP is built from its sources, and a first
 * name and portrait that stay on the admin screens.
 */
const TOOL_NAMES = new Set(ALL_TOOLS.map((t) => t.name));
/** How the agents work together: inside the platform only, several agents may hold the same one. */
const TEAM_NAMES = new Set(TEAM_TOOLS.map((t) => t.name));

describe("registry", () => {
  it("has the five system names Ben validated, never CTFFactory's", () => {
    expect(AGENT_IDS.map((id) => AGENTS[id].system)).toEqual(["Dispatcher", "Strategist", "Copywriter", "SEO blogger", "Videographer"]);
    for (const id of AGENT_IDS) expect(["Copilote", "Éclaireur", "Plume", "Voix", "Sentinelle SEO"]).not.toContain(AGENTS[id].system);
  });

  it("gives every agent tools of the catalogue, each tool to one agent only, and real AI features", () => {
    const seen = new Map<string, string>();
    for (const id of AGENT_IDS) {
      for (const tool of AGENTS[id].tools) {
        if (TEAM_NAMES.has(tool)) {
          expect(TOOL_NAMES.has(tool), `${tool} is reachable from outside`).toBe(false);
          continue;
        }
        expect(TOOL_NAMES.has(tool), `${id}: ${tool}`).toBe(true);
        expect(seen.get(tool), `${tool} owned twice`).toBeUndefined();
        seen.set(tool, id);
      }
      for (const f of AGENTS[id].features) expect(Object.keys(AI_FEATURES)).toContain(f);
      expect(AGENTS[id].limits.length).toBeGreaterThan(0);
    }
    expect(agentOfTool("animations")).toBe("videographer");
    expect(agentOfTool("blog_publish")).toBe("seo-blogger");
    expect(agentOfTool("draft_followup")).toBe("copywriter");
    expect(agentOfTool("unknown_tool")).toBeNull();
    expect(agentOfFeature("motion")).toBe("videographer");
    expect(agentOfFeature("cycle")).toBe("strategist");
    expect(agentOfFeature("invoice")).toBeNull();
  });

  it("counts each agent's calls and AI spending from the journal", () => {
    const a = teamActivity(
      [{ tool: "animations", ok: true }, { tool: "animations", ok: false }, { tool: "blog_draft", ok: true }, { tool: "nope" }, { tool: 3 }],
      [{ feature: "motion", usd: 0.012 }, { feature: "followup", usd: 0.003 }, { feature: "invoice", usd: 1 }, { feature: "cycle", usd: "x" }],
    );
    expect(a.videographer).toEqual({ calls: 2, failed: 1, usd: 0.012 });
    expect(a["seo-blogger"]).toEqual({ calls: 1, failed: 0, usd: 0 });
    expect(a.copywriter).toEqual({ calls: 0, failed: 0, usd: 0.003 });
    expect(a.strategist.usd).toBe(0);
  });

  it("shows the first name with the system name, or the system name alone", () => {
    expect(displayName("videographer", "Nadia")).toBe("Nadia (Videographer)");
    expect(displayName("videographer", "  ")).toBe("Videographer");
    expect(displayName("dispatcher")).toBe("Dispatcher");
  });
});

describe("profiles", () => {
  it("accepts a first name, refuses markup, controls and long names", () => {
    expect(agentNameSchema.safeParse("Nadia").success).toBe(true);
    expect(agentNameSchema.safeParse("Jean-Noël O’Brien").success).toBe(true);
    expect(agentNameSchema.safeParse("").success).toBe(true);
    expect(agentNameSchema.safeParse("<script>").success).toBe(false);
    expect(agentNameSchema.safeParse("Nadia\u0000").success).toBe(false);
    expect(agentNameSchema.safeParse("x".repeat(41)).success).toBe(false);
  });

  it("keeps a PNG or a JPEG of 2 MB at most, by its bytes", () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]);
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0]);
    expect(portraitType(png)).toBe("image/png");
    expect(portraitType(jpeg)).toBe("image/jpeg");
    expect(portraitProblem(png)).toBeNull();
    expect(portraitProblem(new TextEncoder().encode("<svg onload=alert(1)>"))).toContain("PNG ou JPEG");
    expect(portraitProblem(new Uint8Array())).toContain("vide");
    const big = new Uint8Array(2 * 1024 * 1024 + 1);
    big.set(png);
    expect(portraitProblem(big)).toContain("trop lourde");
  });
});

describe("skills", () => {
  it("has one skill per agent, named after it, whose committed ZIP is built from its sources", async () => {
    const built = (await buildAll()) as Array<{ agent: string; file: string; sha256: string; bytes: number; data: Uint8Array }>;
    expect(SKILLS.map((s) => s.agent)).toEqual([...AGENT_IDS]);
    for (const b of built) {
      const entry = SKILLS.find((s) => s.agent === b.agent)!;
      expect(entry, `${b.agent}: run node scripts/package-agent-skills.mjs`).toMatchObject({ file: b.file, sha256: b.sha256, bytes: b.bytes });
      const committed = readFileSync(`skills/agents/dist/${b.file}`);
      expect(createHash("sha256").update(committed).digest("hex")).toBe(entry.sha256);
    }
  });

  it("describes each agent in a SKILL.md with a valid name, its tools only from the catalogue, and the shared rules", () => {
    const shared = readFileSync("skills/agents/_shared/regles-communes.md", "utf8");
    expect(shared).toContain("ne nomme jamais Ben");
    expect(shared).toContain("ChatGPT");
    for (const id of AGENT_IDS) {
      const md = readFileSync(`skills/agents/${id}/SKILL.md`, "utf8");
      const front = /^---\nname: ([a-z0-9-]+)\ndescription: (.+)\n---\n/.exec(md);
      expect(front?.[1], id).toBe(`cisspbootcamp-${id}`);
      expect(front![2]!.length).toBeLessThanOrEqual(1024);
      // The Dispatcher's skill is the pilot's instructions word for word; the others point to the shared rules (in every ZIP).
      if (id !== "dispatcher") expect(md).toContain("references/regles-communes.md");
      // Every tool named in backquotes exists (actions of a tool, like `animations` get, are words after it).
      for (const m of md.matchAll(/`([a-z][a-z0-9_]+)`/g)) {
        const word = m[1]!;
        if (word.includes("_") || TOOL_NAMES.has(word)) expect(TOOL_NAMES.has(word) || TEAM_NAMES.has(word) || ["accept_cost", "mission_render", "mission_get", "replaces", "idempotency_key", "brand_kit"].includes(word), `${id}: ${word}`).toBe(true);
      }
    }
  });
});
