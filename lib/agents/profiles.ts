import { z } from "zod";

import { AGENT_IDS, type AgentId } from "./registry";

/**
 * The first name and the portrait Ben gives each agent, for the admin
 * screens only. Pure checks; storage in profiles-server.ts. The system name
 * never changes (registry.ts).
 */

export const NAME_MAX = 40;
export const PORTRAIT_MAX_BYTES = 2 * 1024 * 1024;
export const PROFILE_PREFIX = "agent-profile:";
export const profileKey = (id: AgentId) => `${PROFILE_PREFIX}${id}`;

export const agentIdSchema = z.enum(AGENT_IDS);

/** A first name: letters, spaces, apostrophes and hyphens, 40 characters at most; empty = the system name. */
export const agentNameSchema = z
  .string()
  .trim()
  .max(NAME_MAX, `${NAME_MAX} caractères au plus.`)
  .regex(/^[\p{L}][\p{L}\p{M} '’.-]*$|^$/u, "Lettres, espaces, apostrophes et tirets seulement.");

export const storedProfileSchema = z.object({ name: z.string().max(NAME_MAX).optional(), portrait: z.string().max(300).optional(), portraitType: z.enum(["image/png", "image/jpeg"]).optional() });
export type StoredProfile = z.infer<typeof storedProfileSchema>;

/** What the first bytes say the picture is: a PNG, a JPEG, or neither (refused). Pure. */
export function portraitType(bytes: Uint8Array): "image/png" | "image/jpeg" | null {
  if (bytes.length >= 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((b, i) => bytes[i] === b)) return "image/png";
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  return null;
}

/** Why a portrait is refused, or null. Pure. */
export function portraitProblem(bytes: Uint8Array): string | null {
  if (!bytes.length) return "Image vide.";
  if (bytes.length > PORTRAIT_MAX_BYTES) return "Image trop lourde (2 Mo au plus).";
  if (!portraitType(bytes)) return "PNG ou JPEG seulement.";
  return null;
}
