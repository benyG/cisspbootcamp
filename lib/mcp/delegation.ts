import { z } from "zod";

/**
 * The delegation zone (Ben, 28/11): for each kind of request an agent may
 * prepare, Ben chooses who decides.
 * - ben: Ben validates in Admin › Prise MCP › Demandes (the default);
 * - checked: the validator agent reviews it; approved, it runs at once;
 *   anything doubtful stays for Ben, with the validator's note;
 * - agent: it runs as soon as the agent prepares it, journaled.
 * Some kinds have a ceiling Ben cannot lift: money and the guardrails stay
 * Ben's (CLAUDE.md: `paid` only from a verified webhook or Ben's own
 * confirmation), irreversible or public actions are at most « checked ».
 * Pure, so the rules are tested.
 */

export const LEVELS = ["ben", "checked", "agent"] as const;
export type Level = (typeof LEVELS)[number];

export const LEVEL_LABEL: Record<Level, string> = {
  ben: "Moi seul",
  checked: "Agent avec contrôle",
  agent: "Agent seul",
};

export const LEVEL_HINT: Record<Level, string> = {
  ben: "L’agent prépare, vous validez dans Demandes.",
  checked: "L’agent validateur relit ; s’il approuve, c’est fait, sinon la demande vous attend avec sa remarque.",
  agent: "Fait dès que l’agent le demande, et journalisé.",
};

const RANK: Record<Level, number> = { ben: 0, checked: 1, agent: 2 };

export type Domain = "core" | "cohorts" | "offers" | "content" | "ops";
export const DOMAIN_LABEL: Record<Domain, string> = {
  core: "Prospects, paiements et cohortes",
  cohorts: "Formation : séances, calendriers, évaluations, replays",
  offers: "Offres, devis et témoignages",
  content: "Contenu : posts, site, gabarits, documents",
  ops: "Réglages : garde-fous, agenda, prix, administratif",
};

type Policy = { max: Level; why?: string };

const MONEY = "Argent : toujours vous (CLAUDE.md : « payé » ne vient que du webhook ou de votre confirmation).";
const GUARD = "Garde-fous : l’agent ne desserre jamais seul ses propres limites.";
const IRREVERSIBLE = "Irréversible : au plus avec le contrôle du validateur.";
const PUBLIC = "Public ou prix : au plus avec le contrôle du validateur.";

/** The ceiling of every kind. A kind missing here stays with Ben (tested: every registered kind is listed). */
export const KIND_POLICY: Record<string, Policy> = {
  // Core (lib/mcp/requests.ts)
  payment: { max: "ben", why: MONEY },
  registration: { max: "ben", why: MONEY },
  diagnosis: { max: "agent" },
  email: { max: "agent" },
  catch_up: { max: "agent" },
  linkedin: { max: "checked", why: PUBLIC },
  cohort_send: { max: "agent" },
  price: { max: "checked", why: PUBLIC },
  deletion: { max: "checked", why: IRREVERSIBLE },
  // Cohorts and training
  cohorts_session_send: { max: "agent" },
  cohorts_session_move: { max: "agent" },
  cohorts_session_resend: { max: "agent" },
  cohorts_session_reissue: { max: "agent" },
  cohorts_personal_invite: { max: "agent" },
  cohorts_personal_confirm: { max: "agent" },
  cohorts_personal_refuse: { max: "agent" },
  cohorts_evaluation_create: { max: "agent" },
  cohorts_evaluation_resend: { max: "agent" },
  cohorts_ia_day_invite: { max: "agent" },
  cohorts_ia_dates_open: { max: "checked", why: PUBLIC },
  cohorts_ia_day_update: { max: "checked", why: PUBLIC },
  cohorts_ia_day_delete: { max: "checked", why: IRREVERSIBLE },
  cohorts_replay_publish: { max: "agent" },
  cohorts_replay_reopen: { max: "agent" },
  cohorts_replay_refuse_reopen: { max: "agent" },
  cohorts_replay_delete: { max: "checked", why: IRREVERSIBLE },
  cohorts_replay_remove_video: { max: "checked", why: IRREVERSIBLE },
  cohorts_replay_remove_lab: { max: "checked", why: IRREVERSIBLE },
  cohorts_campaign_launch_price: { max: "checked", why: PUBLIC },
  // Offers
  offers_service_update: { max: "checked", why: PUBLIC },
  offers_catalog_update: { max: "checked", why: PUBLIC },
  offers_deposit_confirm: { max: "ben", why: MONEY },
  offers_onboarding_send: { max: "agent" },
  offers_testimonial_save: { max: "checked", why: "Témoignage public : au plus avec le contrôle du validateur, qui vérifie qu’il vient d’un vrai participant." },
  offers_deletion: { max: "checked", why: IRREVERSIBLE },
  // Content
  content_post_delete: { max: "checked", why: IRREVERSIBLE },
  content_site_section: { max: "checked", why: PUBLIC },
  content_site_reset: { max: "checked", why: PUBLIC },
  content_template_update: { max: "checked", why: "Gabarits : chaque message envoyé en dépend ; au plus avec le contrôle du validateur." },
  content_document_delete: { max: "checked", why: IRREVERSIBLE },
  content_document_activate: { max: "agent" },
  content_brand_delivery: { max: "checked", why: "Livrable remis à une autre marque : au plus avec le contrôle du validateur." },
  content_video_publish: { max: "ben", why: "Publication sur les réseaux : la validation de Ben est la publication (Ben, 16/12)." },
  // Operations
  ops_guardrails: { max: "ben", why: GUARD },
  ops_business: { max: "checked", why: "Identité imprimée sur les reçus : au plus avec le contrôle du validateur." },
  ops_deadline_delete: { max: "agent" },
  ops_retention_purge: { max: "ben", why: "Suppression de masse : toujours vous." },
  ops_tier_update: { max: "checked", why: PUBLIC },
  ops_program_price_update: { max: "checked", why: PUBLIC },
  ops_availability_add: { max: "agent" },
  ops_calendar_update: { max: "checked", why: "L’agenda lu décide de ce que les prospects peuvent réserver : au plus avec le contrôle du validateur." },
};

export function policyOf(kind: string): Policy {
  return KIND_POLICY[kind] ?? { max: "ben", why: "Type inconnu : toujours vous." };
}

export function domainOf(kind: string): Domain {
  const prefix = kind.split("_")[0];
  return prefix === "cohorts" || prefix === "offers" || prefix === "content" || prefix === "ops" ? prefix : "core";
}

/** At most this many requests a day run without Ben, whatever the levels (a runaway agent stops there). */
export const DEFAULT_DAILY_CAP = 20;
export const MAX_DAILY_CAP = 200;

export const delegationSchema = z.object({
  levels: z.record(z.string(), z.enum(LEVELS)).default({}),
  dailyCap: z.number().int().min(0).max(MAX_DAILY_CAP).default(DEFAULT_DAILY_CAP),
});
export type Delegation = z.infer<typeof delegationSchema>;

export const DELEGATION_KEY = "mcp-delegation";

/** Stored value → settings; anything unreadable falls back to « Moi seul » everywhere. */
export function resolveDelegation(raw: unknown): Delegation {
  const parsed = delegationSchema.safeParse(raw ?? {});
  return parsed.success ? parsed.data : { levels: {}, dailyCap: DEFAULT_DAILY_CAP };
}

/** The level Ben chose, capped by the kind's ceiling. */
export function chosenLevel(kind: string, d: Delegation): Level {
  const wanted = d.levels[kind] ?? "ben";
  const max = policyOf(kind).max;
  return RANK[wanted] <= RANK[max] ? wanted : max;
}

export const allowedLevels = (kind: string): Level[] => LEVELS.filter((l) => RANK[l] <= RANK[policyOf(kind).max]);

/**
 * Who decides this request, now. Back to Ben when the general stop of the
 * guardrails is on, or when today's quota of requests decided without Ben
 * is used up.
 */
export function decider(kind: string, d: Delegation, state: { stopped: boolean; autoToday: number }): { level: Level; reason: string | null } {
  const level = chosenLevel(kind, d);
  if (level === "ben") return { level, reason: null };
  if (state.stopped) return { level: "ben", reason: "Arrêt général des garde-fous : la délégation est suspendue." };
  if (state.autoToday >= d.dailyCap) return { level: "ben", reason: `Plafond du jour atteint (${d.dailyCap} demandes sans vous) : celle-ci vous attend.` };
  return { level, reason: null };
}
