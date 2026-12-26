import type { AiFeature } from "@/lib/ai-usage";

/**
 * The AI team that runs the platform for Ben (Ben, 15/12/2026: « tel type de
 * tâche est géré par telle personne… mais cette personne est un agent IA »).
 * Five agents, each with its system name, its job, its tools and its limits.
 * Pure data, tested against the MCP catalogue.
 *
 * The system name (`id`, `system`) never changes: it is what the skills,
 * the journal and the tests call the agent. What Ben chooses is how it is
 * shown on the admin screens, a first name and a portrait
 * (lib/agents/profiles-server.ts). Never shown to prospects or participants:
 * nobody outside the admin is told they deal with a person.
 */

export const AGENT_IDS = ["dispatcher", "strategist", "copywriter", "seo-blogger", "videographer"] as const;
export type AgentId = (typeof AGENT_IDS)[number];

export type AgentDef = {
  id: AgentId;
  /** The system name, in English, fixed. */
  system: string;
  /** The job, in a few words (admin, French). */
  role: string;
  /** What it does for Ben, one sentence. */
  mission: string;
  /** The model that does its work (Ben, 08/12: communications by ChatGPT, strategic analysis by Claude). */
  engine: string;
  /** The MCP tools it owns: its calls are counted for it (journal mcp_call). */
  tools: readonly string[];
  /** The AI usage lines billed to it (journal ai_usage, by feature). */
  features: readonly AiFeature[];
  /** What it never does on its own. */
  limits: readonly string[];
  /** Whether it already runs inside the platform with its skill (the others work from Claude or ChatGPT for now). */
  internal: boolean;
  /** Where Ben follows its work in the admin. */
  links: ReadonlyArray<{ href: string; label: string }>;
};

export const AGENTS: Record<AgentId, AgentDef> = {
  dispatcher: {
    id: "dispatcher",
    system: "Dispatcher",
    role: "Coordination",
    mission: "Reçoit les missions d’EBOS, les découpe et confie chaque partie au bon agent, tranche ce qui bloque, puis rend la mission à EBOS et te rend compte.",
    engine: "Claude (pilote automatique)",
    tools: ["pilot_overview", "action_queue", "pilot_runs", "weekly_cycle", "cycle_plan", "list_requests", "delegation_settings", "request_catch_up", "communication_calendar", "health_check", "journal", "weekly_missions", "weekly_mission_deliver", "team_board", "submission_assign", "submission_decide", "weekly_mission_finish", "produce_and_schedule"],
    features: ["pilot", "validator", "team_review"],
    limits: ["Ne décide rien hors de la délégation que tu as réglée.", "N'écrit pas lui-même les textes : il les fait écrire par Copywriter.", "Ne programme qu’un post dont la relecture a approuvé le texte exact.", "Ne paie, ne supprime, ne change aucun prix et n’allume aucun automatisme."],
    internal: true,
    links: [{ href: "/admin/equipe#pilote", label: "Ses consignes et ses passages" }, { href: "/admin/cycle", label: "Plan de la semaine" }],
  },
  strategist: {
    id: "strategist",
    system: "Strategist",
    role: "Analyse stratégique",
    mission: "Mesure les résultats et écrit chaque jeudi une note par marque (ce qui a marché ou non, les preuves, une suggestion), lue par EBOS avant le plan du vendredi.",
    engine: "Claude",
    tools: ["analyst", "analyst_report", "funnel_report", "marketing_overview", "payments_overview", "ads_and_promos", "list_cohorts", "topics", "veille_topics", "prospects", "strategist_note"],
    features: ["cycle", "analyst", "news", "watch", "agent_strategist"],
    limits: ["Analyse et suggère : ne fixe aucun objectif et n'exécute rien.", "N'invente aucun chiffre : seulement ceux mesurés par l'application."],
    internal: true,
    links: [{ href: "/admin/cycle", label: "Cycle de la semaine" }, { href: "/admin/tunnel", label: "Tunnel" }],
  },
  copywriter: {
    id: "copywriter",
    system: "Copywriter",
    role: "Posts et relances",
    mission: "Fait écrire par ChatGPT les posts, les idées de sujets, les relances et les brouillons de témoignage, dans la ligne éditoriale.",
    engine: "ChatGPT",
    tools: ["suggest_post_topics", "generate_posts", "edit_post", "marketing_posts", "editorial_line", "schedule_post", "submission_deliver", "submission_block", "video_order", "draft_followup", "request_email", "request_linkedin_publish", "catch_up_drafts", "testimonial_draft", "request_prospect_email"],
    features: ["studio", "followup", "ideas", "scanner", "agent_copywriter"],
    limits: ["Rien n'est envoyé ni publié sans ta validation ou ta délégation.", "Aucun chiffre, témoignage ou promesse inventés.", "Écrit seulement aux personnes qui ont donné leur accord."],
    internal: true,
    links: [{ href: "/admin/marketing", label: "Marketing" }, { href: "/admin/marketing/calendrier", label: "Calendrier de communication" }],
  },
  "seo-blogger": {
    id: "seo-blogger",
    system: "SEO blogger",
    role: "Blog et SEO",
    mission: "Choisit les sujets d'après le référencement, rédige et illustre les articles des deux blogs et les contrôle. Un article relu et approuvé est mis en ligne à son jour si tu le lui as accordé.",
    engine: "Agent connecté (Claude) ; contrôle de l'application",
    tools: ["blog_guide", "blog_posts", "blog_check", "blog_draft", "blog_image", "blog_publish", "blog_update", "blog_unpublish", "blog_performance", "seo_overview", "seo_audit"],
    features: ["agent_seo_blogger"],
    limits: ["Publie seulement sur les blogs où tu le lui as accordé, au rythme fixé.", "Un article ne part qu'avec un contrôle sans erreur.", "Le Bâtisseur IA ne nomme jamais Ben."],
    internal: true,
    links: [{ href: "/admin/blog", label: "Blog" }, { href: "/admin/mcp/blog", label: "Droits du blog" }],
  },
  videographer: {
    id: "videographer",
    system: "Videographer",
    role: "Vidéo et images",
    mission: "Réalise les vidéos animées, les plans et la voix off, les carrousels et les visuels, pour nos marques et pour les missions des autres marques.",
    engine: "ChatGPT (scénario) ; MiniMax (plans, voix)",
    tools: ["studio_produce", "animations", "long_videos", "brands"],
    features: ["motion", "agent_videographer"],
    limits: ["Dépense seul dans le budget de chaque marque (2 $ par vidéo courte, 5 $ par longue, 25 $ par mois) ; au-delà, te demande.", "Ne publie rien : chaque vidéo prête attend ta validation, qui la publie.", "Respecte la charte de chaque marque."],
    internal: true,
    links: [{ href: "/admin/marketing/animations", label: "Studio vidéo" }],
  },
};

/** The agent that owns an MCP tool, or null (a tool nobody owns stays « autres »). Pure. */
export function agentOfTool(tool: string): AgentId | null {
  return AGENT_IDS.find((id) => AGENTS[id].tools.includes(tool)) ?? null;
}

/** The agent an AI usage line is billed to, or null. Pure. */
export function agentOfFeature(feature: string): AgentId | null {
  return AGENT_IDS.find((id) => (AGENTS[id].features as readonly string[]).includes(feature)) ?? null;
}

/** How an agent is shown: « Nadia (Videographer) » once named, its system name otherwise. Pure. */
export function displayName(id: AgentId, chosen?: string | null): string {
  const name = chosen?.trim();
  return name ? `${name} (${AGENTS[id].system})` : AGENTS[id].system;
}

/**
 * The work of each agent over a period, from the journal: the MCP calls of
 * its tools (ok and failed) and the AI spending billed to it. Pure.
 */
export function teamActivity(calls: Array<{ tool?: unknown; ok?: unknown }>, usage: Array<{ feature?: unknown; usd?: unknown }>): Record<AgentId, { calls: number; failed: number; usd: number }> {
  const out = Object.fromEntries(AGENT_IDS.map((id) => [id, { calls: 0, failed: 0, usd: 0 }])) as Record<AgentId, { calls: number; failed: number; usd: number }>;
  for (const c of calls) {
    const id = typeof c.tool === "string" ? agentOfTool(c.tool) : null;
    if (!id) continue;
    out[id].calls++;
    if (c.ok === false) out[id].failed++;
  }
  for (const u of usage) {
    const id = typeof u.feature === "string" ? agentOfFeature(u.feature) : null;
    if (id && typeof u.usd === "number" && Number.isFinite(u.usd)) out[id].usd += u.usd;
  }
  for (const id of AGENT_IDS) out[id].usd = Math.round(out[id].usd * 10_000) / 10_000;
  return out;
}
