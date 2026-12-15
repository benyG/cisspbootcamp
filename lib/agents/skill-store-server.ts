import { z } from "zod";

import { prisma } from "@/lib/db";

import type { AgentId } from "./registry";
import { type Skill, bundledSkill, readSkillZip, skillSha256 } from "./skills";

/**
 * The imported skills: one site setting per agent (`agent-skill:<id>`, no
 * migration) with the files, where they came from, when and by whom. An
 * agent without one runs with the repository's version.
 */

const KEY = (id: AgentId) => `agent-skill:${id}`;
const storedSchema = z.object({ files: z.record(z.string(), z.string()), sha256: z.string().length(64), importedAt: z.string(), source: z.string().max(200), by: z.string().max(80) });

export type EffectiveSkill = Skill & { origin: "repository" } | Skill & { origin: "imported"; importedAt: string; source: string };

/** The skill an agent runs with now: the imported one, else the repository's (also when the stored one is unreadable). */
export async function effectiveSkill(id: AgentId): Promise<EffectiveSkill> {
  let row: { value: unknown } | null = null;
  try {
    row = await prisma.siteSetting.findUnique({ where: { key: KEY(id) } });
  } catch {
    row = null;
  }
  const stored = storedSchema.safeParse(row?.value);
  if (stored.success && skillSha256(stored.data.files) === stored.data.sha256) {
    return { files: stored.data.files, version: "importée", sha256: stored.data.sha256, origin: "imported", importedAt: stored.data.importedAt, source: stored.data.source };
  }
  return { ...bundledSkill(id), origin: "repository" };
}

/** Imports a skill ZIP for an agent (checked by readSkillZip), traced. */
export async function importAgentSkill(id: AgentId, zip: Uint8Array, source: string, now = new Date()): Promise<{ sha256: string }> {
  const files = readSkillZip(id, zip);
  const sha256 = skillSha256(files);
  const value = { files, sha256, importedAt: now.toISOString(), source: source.slice(0, 200), by: "ben" };
  await prisma.siteSetting.upsert({ where: { key: KEY(id) }, create: { key: KEY(id), value }, update: { value } });
  await prisma.actionLog.create({ data: { type: "agent_skill_imported", payload: { agent: id, sha256, source: value.source, files: Object.keys(files).length, by: "ben" } } });
  return { sha256 };
}

/** Back to the repository's version, traced. */
export async function restoreAgentSkill(id: AgentId): Promise<void> {
  await prisma.siteSetting.deleteMany({ where: { key: KEY(id) } });
  await prisma.actionLog.create({ data: { type: "agent_skill_restored", payload: { agent: id, by: "ben" } } });
}
