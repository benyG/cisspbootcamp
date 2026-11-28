import { z } from "zod";

/**
 * The automatic pilot (Ben, 28/11): once a day, an AI agent moves the
 * campaigns forward with the MCP plug's tools — the same ones Ben's own
 * agent uses — within the delegation Ben set. Pure: modes, limits, which
 * tools each mode may call, when a run is due. Constants are Ben's.
 */

export const PILOT_MODES = ["off", "trial", "on"] as const;
export type PilotMode = (typeof PILOT_MODES)[number];

export const PILOT_MODE_LABEL: Record<PilotMode, string> = { off: "Arrêté", trial: "Essai", on: "Actif" };
export const PILOT_MODE_HINT: Record<PilotMode, string> = {
  off: "Rien ne tourne.",
  trial: "Chaque jour, il lit tout et vous écrit ce qu’il ferait, sans rien faire.",
  on: "Chaque jour, il agit : brouillons et actions réversibles tout de suite ; le reste passe par des demandes, que la Délégation décide.",
};

/** The run of the day starts after this hour (UTC), on the first cron tick. */
export const PILOT_HOUR_UTC = 7;
/** Tool calls per run at most: the agent picks what matters most. */
export const PILOT_MAX_TOOL_CALLS = 16;
/** Turns with the model per run at most (each may call several tools). */
export const PILOT_MAX_TURNS = 10;
/** A run still « running » after this long died with its function. */
export const PILOT_STALE_MINUTES = 15;

export const pilotSettingsSchema = z.object({
  mode: z.enum(PILOT_MODES).default("off"),
  /** Ben's standing instructions: priorities, what to avoid this month. */
  brief: z.string().trim().max(2000).default(""),
});
export type PilotSettings = z.infer<typeof pilotSettingsSchema>;
export const PILOT_KEY = "pilot";

export function resolvePilot(raw: unknown): PilotSettings {
  const parsed = pilotSettingsSchema.safeParse(raw ?? {});
  return parsed.success ? parsed.data : { mode: "off", brief: "" };
}

/**
 * Tools the pilot never calls, whatever the mode. Some record what only Ben
 * knows — how a call went, a follow-up sent by hand, an invitation sent
 * by Ben, a question Ben answered — and the first even e-mails the prospect;
 * an e-mail to Ben is not the pilot's job either.
 */
export const PILOT_EXCLUDED_TOOLS = new Set([
  "send_test_email",
  "record_call_outcome",
  "mark_followup_done",
  "consulting_session_outcome",
  "record_invite_to_book",
  "mark_question_answered",
]);

/** Trial: reading only. On: reading, reversible actions, and requests (the delegation decides those). */
export function pilotAllows(mode: PilotMode, tool: { name: string; level: "read" | "write" | "request" }): boolean {
  if (mode === "off" || PILOT_EXCLUDED_TOOLS.has(tool.name)) return false;
  return mode === "on" || tool.level === "read";
}

/** A run is due once a day, after PILOT_HOUR_UTC, when none started today (UTC). */
export function pilotDue(now: Date, lastStartedAt: Date | null): boolean {
  if (now.getUTCHours() < PILOT_HOUR_UTC) return false;
  if (!lastStartedAt) return true;
  return lastStartedAt.toISOString().slice(0, 10) !== now.toISOString().slice(0, 10);
}

/** Tool arguments as kept in the run's journal: short, so a long text does not swell it. */
export function shortArgs(args: unknown, max = 300): string {
  const text = JSON.stringify(args ?? {});
  return text.length <= max ? text : `${text.slice(0, max - 1)}…`;
}
