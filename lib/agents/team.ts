import { z } from "zod";

import { PILOT_EXCLUDED_TOOLS, agentCapSchema } from "@/lib/pilot/rules";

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

/** Site setting holding an internal agent's own settings. */
export const teamSettingKey = (id: string) => `agent-run:${id}`;
export const TEAM_MODES = ["off", "trial", "on"] as const;
export type TeamMode = (typeof TEAM_MODES)[number];
export const TEAM_MODE_LABEL: Record<TeamMode, string> = { off: "Arrêté", trial: "Essai (lecture seule)", on: "Actif" };

/** Tool calls per run at most, by default (Ben sets it per agent), and the run's AI line in the budget. */
export const TEAM_MAX_TOOL_CALLS = 12;
export const TEAM_FEATURE = { videographer: "agent_videographer", copywriter: "agent_copywriter", strategist: "agent_strategist", "seo-blogger": "agent_seo_blogger" } as const satisfies Record<TeamRunner, string>;

export const teamSettingsSchema = z.object({
  mode: z.enum(TEAM_MODES).default("off"),
  /** Ben's standing instructions for this agent. */
  brief: z.string().trim().max(1500).default(""),
  /** Strategist: its weekly note starts after this hour (UTC). The others are woken by their work. */
  hourUtc: z.coerce.number().int().min(0).max(23).default(9),
  /** Strategist: the day of its note (0 = Sunday, 1 = Monday…); none = Thursday, before EBOS prepares the plan on Friday. */
  weekday: z.preprocess((v) => (v === "" || v === undefined ? null : v), z.coerce.number().int().min(0).max(6).nullable()).default(null),
  /** SEO blogger: may it generate an article's image (MiniMax, billed)? Ben's choice, off by default. */
  paidImages: z.preprocess((v) => v === true || v === "on" || v === "true", z.boolean()).default(false),
  /** Tool calls per run (failed calls and refusals count). */
  maxToolCalls: agentCapSchema(TEAM_MAX_TOOL_CALLS),
});
export type TeamSettings = z.infer<typeof teamSettingsSchema>;

export function resolveTeamSettings(raw: unknown): TeamSettings {
  const parsed = teamSettingsSchema.safeParse(raw ?? {});
  return parsed.success ? parsed.data : { mode: "off", brief: "", hourUtc: 9, weekday: null, paidImages: false, maxToolCalls: TEAM_MAX_TOOL_CALLS };
}

/** Thursday: the note is in EBOS's hands before it prepares the next plan on Friday. */
export const NOTE_WEEKDAY = 4;
/** Whether the Strategist's weekly note is due: on or trial, its weekday, past its hour, not run yet today. Pure. */
export function teamRunDue(settings: TeamSettings, now: Date, ranToday: boolean): boolean {
  if (now.getUTCDay() !== (settings.weekday ?? NOTE_WEEKDAY)) return false;
  return settings.mode !== "off" && now.getUTCHours() >= settings.hourUtc && !ranToday;
}

export const WEEKDAY_LABEL = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"] as const;

/**
 * What each internal agent works with, named one by one (26/12/2026): what
 * its part needs, not the whole catalogue. The list is sent with every run,
 * so a short one is also most of what a run costs.
 */
export const TEAM_TOOLSETS: Record<TeamRunner, readonly string[]> = {
  copywriter: ["team_board", "submission_deliver", "submission_block", "video_order", "list_cohorts", "communication_calendar", "post_details", "seo_overview", "veille_topics", "search_leads", "get_lead", "list_requests", "get_request", "suggest_post_topics", "generate_posts", "edit_post", "draft_followup", "request_email"],
  "seo-blogger": ["team_board", "submission_deliver", "submission_block", "video_order", "blog_guide", "blog_posts", "blog_check", "blog_performance", "seo_overview", "seo_audit", "veille_topics", "blog_draft", "blog_image", "blog_update"],
  videographer: ["team_board", "submission_deliver", "submission_block", "post_details", "blog_posts", "list_cohorts", "veille_topics", "studio_produce", "animations", "long_videos", "brands"],
  strategist: ["strategist_note", "weekly_missions", "weekly_cycle", "funnel_report", "marketing_overview", "payments_overview", "ads_and_promos", "list_cohorts", "analyst_report", "blog_performance", "seo_overview", "communication_calendar"],
};

/** The tools an internal agent may call; in trial, the reading ones only. Pure. */
export function teamAllows(id: TeamRunner, tool: { name: string; level: "read" | "write" | "request" }, mode: TeamMode = "on"): boolean {
  if (PILOT_EXCLUDED_TOOLS.has(tool.name)) return false;
  if (!TEAM_TOOLSETS[id].includes(tool.name)) return false;
  // The studio's tools read too (get, list): their guard tells a reading from a production.
  return mode !== "trial" || tool.level === "read" || (id === "videographer" && AGENTS[id].tools.includes(tool.name));
}

const READ_ACTIONS = new Set(["get", "list", "images", "research", "mission_get", "missions"]);

/**
 * Why the Videographer may not make this call in this mode, or null. Since
 * mission 2 (piste 13, Ben 16/12), it spends without asking within each
 * brand's budget (2 $ a short video, 5 $ a long one, 25 $ a month by
 * default): the tools themselves refuse a spend above it. What it may never
 * do alone is publish: produce_and_schedule schedules a post. In trial,
 * reading only. Pure.
 */
export function videographerGuard(mode: TeamMode, tool: string, args: unknown): string | null {
  const a = (args && typeof args === "object" ? args : {}) as Record<string, unknown>;
  if (tool === "produce_and_schedule") return "produce_and_schedule programme une publication : la publication suit la validation de Ben. Préparez la vidéo, la demande de validation part seule quand elle est prête.";
  if (tool !== "animations" && tool !== "long_videos" && tool !== "studio_produce") return null;
  const action = String(a.action ?? "");
  if (mode === "trial" && !READ_ACTIONS.has(action)) return "Mode essai : lecture seule (get, list). Écrivez ce que vous auriez fait.";
  return null;
}

/** Copywriter calls that cost AI writing: how many a run may make. */
export const COPYWRITER_QUOTAS: Record<string, number> = { suggest_post_topics: 2, generate_posts: 4, edit_post: 4, draft_followup: 6, request_email: 6 };

/**
 * Why the Copywriter may not make this call, or null. It is the only writer
 * of posts: it has ChatGPT write (generate_posts, draft_followup…), asks
 * through the delegation (request_email), and corrects by itself only a post
 * the review sent back (`editable`). It never schedules or marks a
 * publication, never touches the editorial line, a testimonial, a setting
 * or MiniMax visuals; each writing call has a quota per run (`used` counts
 * the calls already made). In trial, reading only. Pure.
 */
export function copywriterGuard(mode: TeamMode, tool: string, args: unknown, used: Record<string, number> = {}, editable: readonly number[] = []): string | null {
  const a = (args && typeof args === "object" ? args : {}) as Record<string, unknown>;
  if (tool === "marketing_posts") return a.action === "results" ? null : `marketing_posts ${String(a.action ?? "")} : réservé à Ben ou au Videographer (visuels MiniMax). Lecture seule (results).`;
  if (tool === "schedule_post") return "Vous ne programmez pas : rendez le post (submission_deliver). Une fois relu et approuvé, il est programmé pour son jour.";
  if (tool === "edit_post" && !editable.includes(Number(a.postId))) return "edit_post corrige seulement un post que la relecture vous a renvoyé. Pour un autre, relancez generate_posts avec de meilleurs paramètres.";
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
export const SEO_BLOGGER_QUOTAS: Record<string, number> = { blog_draft: 2, blog_update: 3, blog_image: 1 };

/**
 * Why the SEO blogger may not make this call, or null. Its blog grants
 * (Admin › Prise MCP › Blog et SEO) are checked by the blog tools
 * themselves; it does not publish: the circuit does, once another agent has
 * approved the article (submissions-server.ts). Here: the article image is billed (MiniMax),
 * so it needs Ben's « images payantes » switch; unpublishing stays Ben's;
 * a quota per run on each writing call; in trial, reading only. Pure.
 */
export function seoBloggerGuard(mode: TeamMode, tool: string, used: Record<string, number> = {}, paidImages = false): string | null {
  if (tool === "blog_publish") return "Vous ne publiez pas : rendez l’article (submission_deliver). Une fois approuvé, il est mis en ligne à son jour si Ben a accordé la publication sur ce blog.";
  if (tool === "blog_unpublish") return "Retirer un article reste la décision de Ben : signalez-le dans votre rapport.";
  if (!(tool in SEO_BLOGGER_QUOTAS)) return null;
  if (mode === "trial") return "Mode essai : lecture seule. Écrivez ce que vous auriez fait.";
  if (tool === "blog_image" && !paidImages) return "L'image d'un article est payante (MiniMax) : Ben ne l'a pas autorisée pour l'agent interne. Dites la partie bloquée (submission_block) avec cette raison : Ben l'autorise dans Admin › Équipe.";
  if ((used[tool] ?? 0) >= SEO_BLOGGER_QUOTAS[tool]!) return `${tool} : quota du passage atteint (${SEO_BLOGGER_QUOTAS[tool]}). Gardez la suite pour demain.`;
  return null;
}

/** The guard of one run (a fresh one per run: the Copywriter's quotas count within it). */
export function teamGuard(id: TeamRunner, mode: TeamMode, settings?: { paidImages?: boolean; editable?: readonly number[] }): (tool: string, args: unknown) => string | null {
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
        const refused = copywriterGuard(mode, tool, args, used, settings?.editable);
        if (!refused) used[tool] = (used[tool] ?? 0) + 1;
        return refused;
      };
    }
  }
}

const COMMON_NOTE = [
  "MODE INTERNE : tu travailles dans la plateforme, seul, sans Ben en direct. Tu ne peux pas lui poser de question pendant le passage. Un outil refusé ne se contourne pas.",
];
const WORKER_NOTE = [
  "Ton travail est ton tableau, donné avec ce message : les parties qu'on t'a confiées, la plus proche d'abord. Tu ne fais rien d'autre. Une partie « à reprendre » passe avant une nouvelle.",
  "Chaque partie se termine de deux façons : submission_deliver (le livrable existe), ou submission_block (elle est impossible, avec la raison exacte). Rends-la dès qu'elle est prête, avant de passer à la suivante. Ne laisse jamais une partie sans l'un des deux, sauf si tu arrives à la limite du passage : elle reprendra demain.",
  "Un autre agent relit ton livrable point par point : faits exacts tirés des seules sources données ; ton d'expert, humain ; une illustration ; un appel à l'action avec un lien de la marque qui fonctionne ; adapté au réseau ; au service de l'objectif de la mission ; rien de déjà publié ne dit la même chose. Vérifie ces sept points avant de rendre.",
];
const REPORT_NOTE = "Fin du passage : réponds sans outil, par un rapport de quelques lignes, en français, en trois parties titrées « Fait », « En attente de vous » et « Pour demain ».";
const AGENT_NOTE: Record<TeamRunner, string[]> = {
  videographer: [
    "Dépenses : dans le budget de la marque (2 $ par vidéo courte, 5 $ par vidéo longue, 25 $ par mois, sauf réglage de sa charte), tu produis sans demander (plans et voix MiniMax, images, rendus). Au-delà, l'outil refuse : n'insiste pas et liste la dépense dans « En attente de vous », avec son coût. Tu ne publies jamais toi-même : la vidéo prête part en validation chez Ben.",
    "La vidéo d'un post se crée avec son postId, celle d'un article avec son blogPostId : elle part alors avec lui. Vérifie d'abord avec animations list (postId) qu'il n'en a pas déjà une. Rends la partie dès que le rendu est lancé : la relecture attend qu'elle soit prête.",
    "Fais relire chaque nouveau scénario par animations audit et applique la correction (apply: true) seulement sur un brouillon, jamais sur une vidéo déjà rendue.",
  ],
  strategist: [
    "Tu lis les résultats de la semaine et tu écris une note par marque (strategist_note), une pour cissp et une pour ia : ce qui a marché, ce qui n'a pas marché, les preuves chiffrées, une suggestion. Elle rejoint le compte rendu qu'EBOS lit avant de préparer le plan de vendredi. Tu ne fixes rien et tu n'exécutes rien : les objectifs et les missions viennent d'EBOS.",
    "Chaque chiffre vient d'un outil ; une donnée manquante est dite manquante.",
  ],
  "seo-blogger": [
    "Un article à la fois, celui de ta partie : son sujet et ses mots-clés viennent de la mission ; complète avec le référencement (seo_overview, seo_audit) et les articles déjà en ligne (blog_posts). blog_guide du blog, blog_draft, blog_image, blog_check jusqu'à zéro erreur, puis submission_deliver.",
    "Tu ne publies pas toi-même : l'article approuvé est mis en ligne à son jour. Une vidéo tirée de l'article se commande avec video_order.",
  ],
  copywriter: [
    "Tu es le seul à écrire les posts. Pour un post : list_cohorts pour la cohorte de la marque, puis generate_posts avec keep: 1, le canal demandé, le sujet de la mission et tout ce qu'il faut dans brief (faits, angle, appel à l'action). Relis le texte rendu ; s'il convient, submission_deliver avec son numéro. Pour un post à reprendre, corrige avec edit_post en gardant le lien suivi, puis rends-le.",
    "Si une vidéo sert mieux l'idée qu'une photo, commande-la avec video_order après avoir rendu le post. Une relance : le prospect d'abord (get_lead), draft_followup, request_email, puis submission_deliver (request, numéro de la demande).",
    "Tu ne programmes ni ne publies rien : le post approuvé est programmé pour son jour.",
  ],
};

/** What an internal agent is told beyond its skill: how it works here, and how it reports. */
export function internalNote(id: TeamRunner): string {
  return [...COMMON_NOTE, ...(id === "strategist" ? [] : WORKER_NOTE), ...AGENT_NOTE[id], REPORT_NOTE].join("\n");
}
/** The Videographer's, kept for reading. */
export const INTERNAL_NOTE = internalNote("videographer");

export const TRIAL_NOTE = "MODE ESSAI : tu n'as que la lecture. Ne fais rien : regarde ce qu'il faut et écris dans ton rapport, partie « Fait », ce que tu AURAIS fait (outil et effet), au conditionnel.";
