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
  on: "Il est réveillé par les missions d’EBOS et par les parties rendues : il répartit, décide et rend compte. Chaque jour, il fait aussi le service courant.",
};

/** The run of the day starts after this hour (UTC), on the first cron tick. */
export const PILOT_HOUR_UTC = 7;
/** Tool calls per run at most, by default: the agent picks what matters most. Ben sets it (Admin › Équipe IA, 16/12). */
export const PILOT_MAX_TOOL_CALLS = 24;
/** The bounds of the ceiling Ben may set, for the pilot and the team's agents. */
export const AGENT_CAP_MIN = 5;
export const AGENT_CAP_MAX = 60;
/** The setting as it comes from a form (text) or the database (number). */
export const agentCapSchema = (fallback: number) => z.coerce.number().int().min(AGENT_CAP_MIN).max(AGENT_CAP_MAX).default(fallback);
/** Turns with the model per run at most (each may call several tools). */
export const PILOT_MAX_TURNS = 14;
/** A run still « running » after this long died with its function. */
export const PILOT_STALE_MINUTES = 15;

export const pilotSettingsSchema = z.object({
  mode: z.enum(PILOT_MODES).default("off"),
  /** Ben's standing instructions: priorities, what to avoid this month. */
  brief: z.string().trim().max(2000).default(""),
  /** Tool calls per run (failed calls and refusals count). */
  maxToolCalls: agentCapSchema(PILOT_MAX_TOOL_CALLS),
});
export type PilotSettings = z.infer<typeof pilotSettingsSchema>;
export const PILOT_KEY = "pilot";

export function resolvePilot(raw: unknown): PilotSettings {
  const parsed = pilotSettingsSchema.safeParse(raw ?? {});
  return parsed.success ? parsed.data : { mode: "off", brief: "", maxToolCalls: PILOT_MAX_TOOL_CALLS };
}

/**
 * Tools the pilot never calls, whatever the mode. Some record what only Ben
 * knows — how a call went, a follow-up sent by hand, an invitation sent
 * by Ben, a question Ben answered — and the first even e-mails the prospect;
 * an e-mail to Ben is not the pilot's job either.
 */
export const PILOT_EXCLUDED_TOOLS = new Set([
  // Ben's code is given in his own conversation, never to an in-process agent (VALIDATION-CONVERSATION §3).
  "request_approval",
  "approval_status",
  "approve_request",
  // Refusing other agents' requests is a right Ben grants to a connected application, not to the in-process pilot (16/12).
  "refuse_request",
  // Correcting a request is asked by Ben in his own conversation, to a connected application (23/12).
  "edit_request",
  "send_test_email",
  "record_call_outcome",
  "mark_followup_done",
  "consulting_session_outcome",
  "record_invite_to_book",
  "mark_question_answered",
]);

/**
 * What the Dispatcher works with (26/12/2026): it coordinates, so it reads,
 * splits, decides and reports. It writes no text and makes no picture; it
 * never switches a playbook on (Ben's), never schedules a post directly:
 * produce_and_schedule does it within Ben's autonomy, after the review of
 * that exact text. Named one by one: a new tool is not given by default.
 */
export const PILOT_TOOLS = new Set([
  "team_board", "weekly_missions", "weekly_cycle", "action_queue", "list_requests", "delegation_settings", "communication_calendar", "list_cohorts", "funnel_report", "search_leads", "get_lead", "post_details", "blog_posts", "seo_overview", "veille_topics", "health_check",
  "submission_assign", "submission_decide", "weekly_mission_finish", "cycle_plan", "produce_and_schedule", "request_catch_up",
]);

/** Trial: reading only. On: its own tools; requests stay decided by the delegation. */
export function pilotAllows(mode: PilotMode, tool: { name: string; level: "read" | "write" | "request" }): boolean {
  if (mode === "off" || PILOT_EXCLUDED_TOOLS.has(tool.name) || !PILOT_TOOLS.has(tool.name)) return false;
  return mode === "on" || tool.level === "read";
}

/** Tool calls of the day's run when no mission and no part waits: the daily service only. */
export const PILOT_SERVICE_TOOL_CALLS = 10;

/** Run statuses: incomplete = cut by the turn or tool-call limit (its report says so); stopped = budget or general stop. */
export const PILOT_RUN_STATUS = ["running", "done", "incomplete", "stopped", "failed"] as const;

export type TodayRun = { trigger: string; status: string; actions: number };

export type PilotPlan =
  | { kind: "none"; reason: string }
  | { kind: "new" | "resume" | "admin"; maxToolCalls: number };

/**
 * What the tick should do today (EBOS P0-1), pure. One run of the day
 * (« new »); if it died (failed: crash, timeout, service error) one
 * « resume », which only gets the tool calls the day has left, so the
 * daily ceiling holds; a run that finished, was cut at its limit or
 * stopped by the budget is not resumed (tomorrow's run takes over from the
 * plan). Ben's « Lancer maintenant » (admin) is a voluntary relaunch with
 * its own ceiling; it still never runs beside another run.
 */
export function pilotPlan(now: Date, today: TodayRun[], force = false, cap: number = PILOT_MAX_TOOL_CALLS): PilotPlan {
  if (force) return { kind: "admin", maxToolCalls: cap };
  if (now.getUTCHours() < PILOT_HOUR_UTC) return { kind: "none", reason: "before_hour" };
  if (!today.length) return { kind: "new", maxToolCalls: cap };
  const last = today[today.length - 1]!;
  if (last.status === "running") return { kind: "none", reason: "running" };
  if (last.status !== "failed") return { kind: "none", reason: `last_${last.status}` };
  if (today.some((r) => r.trigger === "resume")) return { kind: "none", reason: "resumed_once" };
  const left = cap - today.reduce((n, r) => n + r.actions, 0);
  return left > 0 ? { kind: "resume", maxToolCalls: left } : { kind: "none", reason: "ceiling_reached" };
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

/** How long a failure's reason is kept in the run's journal. */
export const ACTION_ERROR_MAX = 300;

/**
 * The report of a run cut by its ceiling when the model wrote none (16/12):
 * the ceiling, the calls used and failed, why each failed, and that the
 * plan's remaining steps were not listed. Pure.
 */
export function ceilingReport(input: { cap: number; actions: Array<{ tool: string; ok: boolean; error?: string }>; reason: string }): string {
  const failed = input.actions.filter((a) => !a.ok);
  return [
    `Passage arrêté : ${input.reason}`,
    `Plafond : ${input.cap} appels d'outils. Utilisés : ${input.actions.length} (${input.actions.length - failed.length} réussis, ${failed.length} en échec).`,
    ...(failed.length ? ["Appels en échec :", ...failed.map((a) => `- ${a.tool} : ${a.error ?? "raison non transmise"}`)] : []),
    "L'agent n'a pas écrit de rapport : les étapes prévues qui restent ne sont pas listées. Le passage suivant reprend à partir du plan.",
  ].join("\n");
}
