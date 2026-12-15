import { z } from "zod";

import { PILOT_EXCLUDED_TOOLS } from "@/lib/pilot/rules";

import { AGENTS, type AgentId } from "./registry";

/**
 * The internal agents of the team besides the Dispatcher (Ben, 15/12: the
 * internal mode of CTFFactory): each runs inside the platform with its
 * skill, only its tools and the read tools, a ceiling of calls, its hour,
 * and the same delegation as every agent. Off by default. Pure.
 */

/** The agents that can run inside the platform today (the Dispatcher runs as the pilot). */
export const TEAM_RUNNERS = ["videographer"] as const satisfies readonly AgentId[];
export type TeamRunner = (typeof TEAM_RUNNERS)[number];
export const isTeamRunner = (id: string): id is TeamRunner => (TEAM_RUNNERS as readonly string[]).includes(id);

export const TEAM_MODES = ["off", "trial", "on"] as const;
export type TeamMode = (typeof TEAM_MODES)[number];
export const TEAM_MODE_LABEL: Record<TeamMode, string> = { off: "Arrêté", trial: "Essai (lecture seule)", on: "Actif" };

/** Tool calls per run at most, and the run's AI line in the budget. */
export const TEAM_MAX_TOOL_CALLS = 12;
export const TEAM_FEATURE = { videographer: "agent_videographer" } as const satisfies Record<TeamRunner, string>;

export const teamSettingsSchema = z.object({
  mode: z.enum(TEAM_MODES).default("off"),
  /** Ben's standing instructions for this agent. */
  brief: z.string().trim().max(1500).default(""),
  /** The day's run starts after this hour (UTC). */
  hourUtc: z.coerce.number().int().min(0).max(23).default(9),
});
export type TeamSettings = z.infer<typeof teamSettingsSchema>;

export function resolveTeamSettings(raw: unknown): TeamSettings {
  const parsed = teamSettingsSchema.safeParse(raw ?? {});
  return parsed.success ? parsed.data : { mode: "off", brief: "", hourUtc: 9 };
}

/** Whether the day's run is due: on or trial, past its hour, not run yet today. Pure. */
export function teamRunDue(settings: TeamSettings, now: Date, ranToday: boolean): boolean {
  return settings.mode !== "off" && now.getUTCHours() >= settings.hourUtc && !ranToday;
}

/** The tools an internal agent may call: the read tools, and its own tools (a guard narrows them by mode). Pure. */
export function teamAllows(id: TeamRunner, tool: { name: string; level: "read" | "write" | "request" }): boolean {
  if (PILOT_EXCLUDED_TOOLS.has(tool.name)) return false;
  return tool.level === "read" || AGENTS[id].tools.includes(tool.name);
}

const READ_ACTIONS = new Set(["get", "list", "mission_get", "missions"]);
/** Videographer actions that spend money (MiniMax plans or voice, renders): Ben agrees to the cost first. */
const PAID_ACTIONS = new Set(["shots", "voice", "render"]);

/**
 * Why the Videographer may not make this call in this mode, or null. Ben's
 * rule (« avant toute action qui coûte de l'argent, demande-moi ») holds for
 * the internal agent: no MiniMax plan or voice, no render, no chained
 * production, no cost accepted for a mission; in trial, reading only. Pure.
 */
export function videographerGuard(mode: TeamMode, tool: string, args: unknown): string | null {
  const a = (args && typeof args === "object" ? args : {}) as Record<string, unknown>;
  const ask = "Dépense à faire valider par Ben : ne la lancez pas, listez-la dans « En attente de vous » avec ce qu'elle coûterait.";
  if (tool === "produce_and_schedule") return `produce_and_schedule enchaîne des étapes payantes. ${ask}`;
  if (tool !== "animations") return null;
  const action = String(a.action ?? "");
  if (mode === "trial" && !READ_ACTIONS.has(action)) return "Mode essai : lecture seule (get, list). Écrivez ce que vous auriez fait.";
  if (PAID_ACTIONS.has(action)) return `animations ${action}. ${ask}`;
  if (action === "create" && (a.render === true || a.footage === true || a.voice === true)) return `animations create avec rendu, plans ou voix. Créez le scénario seul (sans render, footage ni voice). ${ask}`;
  if (action === "mission_render" && a.accept_cost === true) return `Accepter le coût d'un rendu de mission. ${ask}`;
  return null;
}

export function teamGuard(id: TeamRunner, mode: TeamMode): (tool: string, args: unknown) => string | null {
  switch (id) {
    case "videographer":
      return (tool, args) => videographerGuard(mode, tool, args);
  }
}

/** What an internal agent is told beyond its skill: how it works here, and how it reports. */
export const INTERNAL_NOTE = [
  "MODE INTERNE : tu travailles dans la plateforme, seul, sans Ben en direct. Tu ne peux pas lui poser de question pendant le passage.",
  "Toute dépense (plans ou voix MiniMax, rendu) : ne la lance pas. Prépare ce qui est gratuit et liste la dépense dans « En attente de vous », avec son coût s'il est connu.",
  "Avant de créer une vidéo pour un post, vérifie avec animations list (postId) qu'il n'en a pas déjà une : le Dispatcher en crée aussi.",
  "Fin du passage : réponds sans outil, par ton rapport à Ben, en français, court et concret, en trois parties titrées « Fait », « En attente de vous » et « Pour demain ».",
].join("\n");

export const TRIAL_NOTE = "MODE ESSAI : tu n'as que la lecture. Ne fais rien : regarde ce qu'il faut et écris dans ton rapport, partie « Fait », ce que tu AURAIS fait (outil et effet), au conditionnel.";
