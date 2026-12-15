import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

import manifest from "@/skills/agents/dist/manifest.json";

import { AGENT_IDS, type AgentId } from "./registry";

/**
 * The ZIP of an agent's skill (skills/agents/dist, built by
 * scripts/package-agent-skills.mjs), for Ben to import into Claude or
 * ChatGPT. Admin only; refused when the file is not the one in the
 * manifest.
 */
const privateHeaders = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" };

export type SkillEntry = { agent: string; version: string; file: string; sha256: string; bytes: number };
export const SKILLS = manifest as SkillEntry[];

export function skillOf(id: AgentId): SkillEntry | null {
  return SKILLS.find((s) => s.agent === id) ?? null;
}

export async function downloadAgentSkill(rawId: string, isAdmin: () => Promise<boolean>): Promise<Response> {
  const id = (AGENT_IDS as readonly string[]).includes(rawId) ? (rawId as AgentId) : null;
  const skill = id ? skillOf(id) : null;
  if (!skill || !(await isAdmin())) return new Response("Ressource introuvable.", { status: 404, headers: privateHeaders });
  const archive = await readFile(join(process.cwd(), "skills/agents/dist", skill.file)).catch(() => null);
  if (!archive || archive.length !== skill.bytes || createHash("sha256").update(archive).digest("hex") !== skill.sha256) {
    return new Response("Archive temporairement indisponible.", { status: 503, headers: privateHeaders });
  }
  return new Response(new Uint8Array(archive), {
    headers: { ...privateHeaders, "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="${skill.file}"`, "X-Content-Type-Options": "nosniff" },
  });
}
