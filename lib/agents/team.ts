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
export const TEAM_RUNNERS = ["videographer", "copywriter", "strategist", "seo-blogger"] as const satisfies readonly AgentId[];
export type TeamRunner = (typeof TEAM_RUNNERS)[number];
export const isTeamRunner = (id: string): id is TeamRunner => (TEAM_RUNNERS as readonly string[]).includes(id);

export const TEAM_MODES = ["off", "trial", "on"] as const;
export type TeamMode = (typeof TEAM_MODES)[number];
export const TEAM_MODE_LABEL: Record<TeamMode, string> = { off: "Arrêté", trial: "Essai (lecture seule)", on: "Actif" };

/** Tool calls per run at most, and the run's AI line in the budget. */
export const TEAM_MAX_TOOL_CALLS = 12;
export const TEAM_FEATURE = { videographer: "agent_videographer", copywriter: "agent_copywriter", strategist: "agent_strategist", "seo-blogger": "agent_seo_blogger" } as const satisfies Record<TeamRunner, string>;

export const teamSettingsSchema = z.object({
  mode: z.enum(TEAM_MODES).default("off"),
  /** Ben's standing instructions for this agent. */
  brief: z.string().trim().max(1500).default(""),
  /** The day's run starts after this hour (UTC). */
  hourUtc: z.coerce.number().int().min(0).max(23).default(9),
  /** Only on this day of the week (0 = Sunday, 1 = Monday…), or every day. */
  weekday: z.preprocess((v) => (v === "" || v === undefined ? null : v), z.coerce.number().int().min(0).max(6).nullable()).default(null),
  /** SEO blogger: may it generate an article's image (MiniMax, billed)? Ben's choice, off by default. */
  paidImages: z.preprocess((v) => v === true || v === "on" || v === "true", z.boolean()).default(false),
});
export type TeamSettings = z.infer<typeof teamSettingsSchema>;

export function resolveTeamSettings(raw: unknown): TeamSettings {
  const parsed = teamSettingsSchema.safeParse(raw ?? {});
  return parsed.success ? parsed.data : { mode: "off", brief: "", hourUtc: 9, weekday: null, paidImages: false };
}

/** Whether the day's run is due: on or trial, on its weekday if it has one, past its hour, not run yet today. Pure. */
export function teamRunDue(settings: TeamSettings, now: Date, ranToday: boolean): boolean {
  if (settings.weekday !== null && now.getUTCDay() !== settings.weekday) return false;
  return settings.mode !== "off" && now.getUTCHours() >= settings.hourUtc && !ranToday;
}

export const WEEKDAY_LABEL = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"] as const;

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
  if (tool === "long_videos") {
    const a2 = String(a.action ?? "");
    if (mode === "trial" && a2 !== "get" && a2 !== "list") return "Mode essai : lecture seule (get, list). Écrivez ce que vous auriez fait.";
    return a2 === "render" && a.accept_cost === true ? `Accepter le coût d'une vidéo longue. ${ask}` : null;
  }
  if (tool !== "animations") return null;
  const action = String(a.action ?? "");
  if (mode === "trial" && !READ_ACTIONS.has(action)) return "Mode essai : lecture seule (get, list). Écrivez ce que vous auriez fait.";
  if (PAID_ACTIONS.has(action)) return `animations ${action}. ${ask}`;
  if (action === "create" && (a.render === true || a.footage === true || a.voice === true)) return `animations create avec rendu, plans ou voix. Créez le scénario seul (sans render, footage ni voice). ${ask}`;
  if (action === "mission_render" && a.accept_cost === true) return `Accepter le coût d'un rendu de mission. ${ask}`;
  return null;
}

/** Copywriter calls that cost AI writing: how many a run may make. */
export const COPYWRITER_QUOTAS: Record<string, number> = { suggest_post_topics: 2, generate_posts: 2, catch_up_drafts: 1, draft_followup: 6, request_email: 6, request_linkedin_publish: 2 };

/**
 * Why the Copywriter may not make this call, or null. It has ChatGPT write
 * (generate_posts, draft_followup…) and asks through the delegation
 * (request_email, request_linkedin_publish); it never schedules or marks a
 * publication, never rewrites a text itself, never touches the editorial
 * line, a testimonial, a setting or MiniMax visuals; each writing call has
 * a quota per run (`used` counts the calls already made). In trial,
 * reading only. Pure.
 */
export function copywriterGuard(mode: TeamMode, tool: string, args: unknown, used: Record<string, number> = {}): string | null {
  const a = (args && typeof args === "object" ? args : {}) as Record<string, unknown>;
  if (tool === "marketing_posts") return a.action === "results" ? null : `marketing_posts ${String(a.action ?? "")} : réservé à Ben ou au Videographer (visuels MiniMax). Lecture seule (results).`;
  if (tool === "schedule_post") return "Programmer un post le publiera ce jour-là : Ben relit et programme lui-même. Listez le post prêt dans « En attente de vous ».";
  if (tool === "edit_post") return "Les textes sont écrits par ChatGPT : ne réécrivez pas un post vous-même. Relancez generate_posts avec de meilleurs paramètres ou signalez-le à Ben.";
  if (tool === "editorial_line") return "La ligne éditoriale est celle de Ben : proposez un changement dans votre rapport.";
  if (tool === "testimonial_draft") return "Un témoignage vient d'une vraie personne : seul Ben l'enregistre.";
  if (!(tool in COPYWRITER_QUOTAS)) return null;
  if (mode === "trial") return "Mode essai : lecture seule. Écrivez ce que vous auriez fait.";
  if ((used[tool] ?? 0) >= COPYWRITER_QUOTAS[tool]!) return `${tool} : quota du passage atteint (${COPYWRITER_QUOTAS[tool]}). Gardez la suite pour demain.`;
  return null;
}

/**
 * Why the Strategist may not make this call, or null: it reads, measures and
 * recommends; keeping or dropping an orientation is Ben's decision. Pure.
 */
export function strategistGuard(tool: string): string | null {
  if (tool === "analyst") return "Retenir ou écarter une orientation est la décision de Ben : recommandez-la dans votre rapport.";
  return null;
}

/** SEO blogger calls that write: how many a run may make. */
export const SEO_BLOGGER_QUOTAS: Record<string, number> = { blog_draft: 2, blog_update: 3, blog_image: 1, blog_publish: 1 };

/**
 * Why the SEO blogger may not make this call, or null. Its blog grants
 * (Admin › Prise MCP › Blog et SEO) and the publication pace are checked by
 * the blog tools themselves; here: the article image is billed (MiniMax),
 * so it needs Ben's « images payantes » switch; unpublishing stays Ben's;
 * a quota per run on each writing call; in trial, reading only. Pure.
 */
export function seoBloggerGuard(mode: TeamMode, tool: string, used: Record<string, number> = {}, paidImages = false): string | null {
  if (tool === "blog_unpublish") return "Retirer un article reste la décision de Ben : signalez-le dans votre rapport.";
  if (!(tool in SEO_BLOGGER_QUOTAS)) return null;
  if (mode === "trial") return "Mode essai : lecture seule. Écrivez ce que vous auriez fait.";
  if (tool === "blog_image" && !paidImages) return "L'image d'un article est payante (MiniMax) : Ben ne l'a pas autorisée pour l'agent interne. Laissez l'article prêt et listez l'image à faire dans « En attente de vous ».";
  if ((used[tool] ?? 0) >= SEO_BLOGGER_QUOTAS[tool]!) return `${tool} : quota du passage atteint (${SEO_BLOGGER_QUOTAS[tool]}). Gardez la suite pour demain.`;
  return null;
}

/** The guard of one run (a fresh one per run: the Copywriter's quotas count within it). */
export function teamGuard(id: TeamRunner, mode: TeamMode, settings?: { paidImages?: boolean }): (tool: string, args: unknown) => string | null {
  switch (id) {
    case "videographer":
      return (tool, args) => videographerGuard(mode, tool, args);
    case "strategist":
      return (tool) => strategistGuard(tool);
    case "seo-blogger": {
      const used: Record<string, number> = {};
      return (tool) => {
        const refused = seoBloggerGuard(mode, tool, used, settings?.paidImages ?? false);
        if (!refused && tool in SEO_BLOGGER_QUOTAS) used[tool] = (used[tool] ?? 0) + 1;
        return refused;
      };
    }
    case "copywriter": {
      const used: Record<string, number> = {};
      return (tool, args) => {
        const refused = copywriterGuard(mode, tool, args, used);
        if (!refused) used[tool] = (used[tool] ?? 0) + 1;
        return refused;
      };
    }
  }
}

const COMMON_NOTE = [
  "MODE INTERNE : tu travailles dans la plateforme, seul, sans Ben en direct. Tu ne peux pas lui poser de question pendant le passage. Un outil refusé ne se contourne pas : note-le pour Ben.",
  "Le plan du cycle de la semaine est exécuté par le Dispatcher : lis list_requests et ne refais pas ce qui attend déjà Ben.",
];
const REPORT_NOTE = "Fin du passage : réponds sans outil, par ton rapport à Ben, en français, court et concret, en trois parties titrées « Fait », « En attente de vous » et « Pour demain ».";
const AGENT_NOTE: Record<TeamRunner, string[]> = {
  videographer: [
    "Toute dépense (plans ou voix MiniMax, rendu) : ne la lance pas. Prépare ce qui est gratuit et liste la dépense dans « En attente de vous », avec son coût s'il est connu.",
    "Avant de créer une vidéo pour un post, vérifie avec animations list (postId) qu'il n'en a pas déjà une : le Dispatcher en crée aussi.",
    "Pour un article de blog publié, le short se crée avec animations create (blogPostId). Fais relire chaque nouveau scénario par animations audit et applique la correction (apply: true) seulement sur un brouillon, jamais sur une vidéo déjà rendue.",
  ],
  strategist: [
    "Tu lis, mesures et recommandes : tu n'exécutes rien. Ton rapport est l'analyse : où en est chaque cohorte ouverte par rapport à son objectif, ce qui marche, ce qui bloque, et au plus trois ajustements, chacun avec le constat chiffré, l'action, l'agent qui l'exécute et comment on saura que ça a marché.",
    "Chaque chiffre vient d'un outil ; une donnée manquante est dite manquante.",
  ],
  "seo-blogger": [
    "Un article à la fois, choisi d'après le référencement (seo_overview, seo_audit) et les articles déjà en ligne (blog_posts) : blog_guide du blog, blog_draft, blog_check jusqu'à zéro erreur.",
    "Tu publies seulement si Ben t'a accordé blog:publish sur ce blog (Prise MCP › Blog et SEO) ; sinon l'article reste prêt et va dans « En attente de vous ». Un article ne part jamais sans image : si tu ne peux pas la générer, liste-la pour Ben.",
  ],
  copywriter: [
    "Ton passage complète le plan du Dispatcher : des idées de sujets, des brouillons pour les jours du calendrier de communication encore vides, des relances aux prospects qui ont donné leur accord et qui n'ont pas déjà une relance en attente.",
    "Tu ne programmes ni ne publies rien : un post prêt va dans « En attente de vous », avec son numéro.",
  ],
};

/** What an internal agent is told beyond its skill: how it works here, and how it reports. */
export function internalNote(id: TeamRunner): string {
  return [...COMMON_NOTE, ...AGENT_NOTE[id], REPORT_NOTE].join("\n");
}
/** The Videographer's, kept for reading. */
export const INTERNAL_NOTE = internalNote("videographer");

export const TRIAL_NOTE = "MODE ESSAI : tu n'as que la lecture. Ne fais rien : regarde ce qu'il faut et écris dans ton rapport, partie « Fait », ce que tu AURAIS fait (outil et effet), au conditionnel.";
