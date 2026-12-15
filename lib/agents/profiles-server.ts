import { del, get, put } from "@vercel/blob";

import { prisma } from "@/lib/db";

import { PROFILE_PREFIX, type StoredProfile, agentNameSchema, portraitProblem, portraitType, profileKey, storedProfileSchema } from "./profiles";
import { AGENT_IDS, type AgentId, displayName } from "./registry";

/**
 * Storage of the agents' profiles: one site setting per agent
 * (`agent-profile:<id>`, no migration), the portrait in private Blob storage
 * (never on disk, never public), served to the admin by
 * app/admin/equipe/portrait/[id]/route.ts.
 */

export type AgentProfile = { name: string | null; shown: string; portrait: boolean };

async function stored(id: AgentId): Promise<StoredProfile> {
  const row = await prisma.siteSetting.findUnique({ where: { key: profileKey(id) } });
  const parsed = storedProfileSchema.safeParse(row?.value);
  return parsed.success ? parsed.data : {};
}

async function save(id: AgentId, value: StoredProfile) {
  await prisma.siteSetting.upsert({ where: { key: profileKey(id) }, create: { key: profileKey(id), value }, update: { value } });
}

/** Every agent's profile, for the screens. */
export async function loadProfiles(): Promise<Record<AgentId, AgentProfile>> {
  const rows = await prisma.siteSetting.findMany({ where: { key: { startsWith: PROFILE_PREFIX } } });
  const byId = new Map(rows.map((r) => [r.key.slice(PROFILE_PREFIX.length), storedProfileSchema.safeParse(r.value)]));
  return Object.fromEntries(
    AGENT_IDS.map((id) => {
      const p = byId.get(id);
      const data = p?.success ? p.data : {};
      return [id, { name: data.name || null, shown: displayName(id, data.name), portrait: Boolean(data.portrait) }];
    }),
  ) as Record<AgentId, AgentProfile>;
}

/** Saves the first name (empty = back to the system name). Throws with a message for Ben. */
export async function saveAgentName(id: AgentId, raw: string): Promise<string | null> {
  const name = agentNameSchema.safeParse(raw);
  if (!name.success) throw new Error(name.error.issues[0]?.message ?? "Prénom refusé.");
  const current = await stored(id);
  await save(id, { ...current, name: name.data || undefined });
  await prisma.actionLog.create({ data: { type: "agent_profile_saved", payload: { agent: id, name: name.data || null, by: "ben" } } });
  return name.data || null;
}

/** Saves a portrait (PNG or JPEG, 2 MB at most); the previous one is deleted. Throws with a message for Ben. */
export async function saveAgentPortrait(id: AgentId, bytes: Uint8Array): Promise<void> {
  const problem = portraitProblem(bytes);
  if (problem) throw new Error(problem);
  const type = portraitType(bytes)!;
  const blob = await put(`agents/portraits/${id}.${type === "image/png" ? "png" : "jpg"}`, Buffer.from(bytes), { access: "private", contentType: type, addRandomSuffix: true });
  const current = await stored(id);
  await save(id, { ...current, portrait: blob.pathname, portraitType: type });
  if (current.portrait) await del(current.portrait).catch(() => undefined);
  await prisma.actionLog.create({ data: { type: "agent_profile_saved", payload: { agent: id, portrait: true, by: "ben" } } });
}

/** Removes the portrait. */
export async function removeAgentPortrait(id: AgentId): Promise<void> {
  const current = await stored(id);
  if (!current.portrait) return;
  await save(id, { name: current.name });
  await del(current.portrait).catch(() => undefined);
}

/** The portrait's bytes and type, or null. */
export async function readAgentPortrait(id: AgentId): Promise<{ bytes: Uint8Array; type: string } | null> {
  const current = await stored(id);
  if (!current.portrait || !current.portraitType) return null;
  try {
    const result = await get(current.portrait, { access: "private" });
    if (!result || result.statusCode !== 200) return null;
    const bytes = new Uint8Array(await new Response(result.stream).arrayBuffer());
    return portraitType(bytes) === current.portraitType ? { bytes, type: current.portraitType } : null;
  } catch {
    return null;
  }
}
