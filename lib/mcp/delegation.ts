import { z } from "zod";

/**
 * The delegation zone (Ben, 28/11): for each kind of request an agent may
 * prepare, Ben chooses who decides.
 * - ben: Ben validates in Admin › Prise MCP › Demandes (the default);
 * - ben_chat (16/12, « Avec mon oui »): the agent asks for Ben's approval
 *   (request_approval) and gives him a link to an admin page; there Ben reads
 *   the requests from the database and types the 6-digit code of his
 *   authenticator app; the agent then gets a one-time receipt and runs them
 *   (approve_request). The code never goes through an agent. The general stop
 *   suspends it. Ben can still click « Valider » in Demandes;
 * - checked: the validator agent reviews it; approved, it runs at once;
 *   anything doubtful stays for Ben, with the validator's note;
 * - agent: it runs as soon as the agent prepares it, journaled.
 * Some kinds have a ceiling Ben cannot lift: money received and the
 * guardrails stay Ben's click (CLAUDE.md: `paid` only from a verified webhook
 * or Ben's own confirmation); prices and everything that contacts people
 * need at least his yes (docs/VALIDATION-CONVERSATION.md).
 * Pure, so the rules are tested.
 */

/** From the most watched to the most autonomous. */
export const LEVELS = ["ben", "ben_chat", "checked", "agent"] as const;
export type Level = (typeof LEVELS)[number];

export const LEVEL_LABEL: Record<Level, string> = {
  ben: "Moi seul",
  ben_chat: "Avec mon oui",
  checked: "Agent avec contrôle",
  agent: "Agent seul",
};

export const LEVEL_HINT: Record<Level, string> = {
  ben: "L’agent prépare, vous validez d’un clic dans Demandes.",
  ben_chat: "L’agent vous donne un lien vers une page de l’admin : vous y lisez la demande et tapez votre code à 6 chiffres, jamais dans la conversation. Vous pouvez aussi valider dans Demandes.",
  checked: "L’agent validateur relit ; s’il approuve, c’est fait, sinon la demande vous attend avec sa remarque.",
  agent: "Fait dès que l’agent le demande, et journalisé.",
};

export const RANK: Record<Level, number> = { ben: 0, ben_chat: 1, checked: 2, agent: 3 };

/** The more watched of two levels. */
export const stricter = (a: Level, b: Level): Level => (RANK[a] <= RANK[b] ? a : b);

export type Domain = "core" | "cohorts" | "offers" | "content" | "ops";
export const DOMAIN_LABEL: Record<Domain, string> = {
  core: "Prospects, paiements et cohortes",
  cohorts: "Formation : séances, calendriers, évaluations, replays",
  offers: "Offres, devis et témoignages",
  content: "Contenu : posts, site, gabarits, documents",
  ops: "Réglages : garde-fous, agenda, prix, administratif",
};

type Policy = { max: Level; why?: string };

const MONEY = "Argent reçu : toujours votre clic (CLAUDE.md : « payé » ne vient que du webhook ou de votre confirmation).";
const GUARD = "Garde-fous : l’agent ne desserre jamais seul ses propres limites.";
const PRICE = "Argent : au plus avec votre oui.";
const CONTACT = "Contacte des personnes : au plus avec votre oui.";
const IRREVERSIBLE = "Irréversible : au plus avec le contrôle du validateur.";
const PUBLIC = "Public : au plus avec le contrôle du validateur.";

/** The ceiling of every kind. A kind missing here stays with Ben (tested: every registered kind is listed). */
export const KIND_POLICY: Record<string, Policy> = {
  // Core (lib/mcp/requests.ts)
  payment: { max: "ben", why: MONEY },
  registration: { max: "ben", why: MONEY },
  diagnosis: { max: "ben_chat", why: CONTACT },
  email: { max: "ben_chat", why: CONTACT },
  catch_up: { max: "ben_chat", why: CONTACT },
  linkedin: { max: "ben_chat", why: "Post public : au plus avec votre oui." },
  cohort_send: { max: "ben_chat", why: CONTACT },
  price: { max: "ben_chat", why: PRICE },
  deletion: { max: "ben_chat", why: "Irréversible : au plus avec votre oui." },
  // Cohorts and training
  cohorts_session_send: { max: "ben_chat", why: CONTACT },
  cohorts_session_move: { max: "ben_chat", why: CONTACT },
  cohorts_session_resend: { max: "ben_chat", why: CONTACT },
  cohorts_session_reissue: { max: "ben_chat", why: CONTACT },
  cohorts_personal_invite: { max: "ben_chat", why: CONTACT },
  cohorts_personal_confirm: { max: "ben_chat", why: CONTACT },
  cohorts_personal_refuse: { max: "ben_chat", why: CONTACT },
  cohorts_evaluation_create: { max: "ben_chat", why: CONTACT },
  cohorts_evaluation_resend: { max: "ben_chat", why: CONTACT },
  cohorts_ia_day_invite: { max: "ben_chat", why: CONTACT },
  cohorts_ia_dates_open: { max: "checked", why: PUBLIC },
  cohorts_ia_day_update: { max: "checked", why: "Public : au plus avec le contrôle du validateur ; avec votre oui si la date a des inscrits et que son heure change ou qu’elle ferme." },
  cohorts_ia_day_delete: { max: "checked", why: IRREVERSIBLE },
  cohorts_replay_publish: { max: "ben_chat", why: CONTACT },
  cohorts_replay_reopen: { max: "ben_chat", why: CONTACT },
  cohorts_replay_refuse_reopen: { max: "ben_chat", why: CONTACT },
  cohorts_replay_delete: { max: "checked", why: IRREVERSIBLE },
  cohorts_replay_remove_video: { max: "checked", why: IRREVERSIBLE },
  cohorts_replay_remove_lab: { max: "checked", why: IRREVERSIBLE },
  cohorts_campaign_launch_price: { max: "ben_chat", why: PRICE },
  // Offers
  offers_service_update: { max: "ben_chat", why: PRICE },
  offers_promo_code: { max: "ben_chat", why: "Remise sur les prix : au plus avec votre oui." },
  offers_catalog_update: { max: "checked", why: PUBLIC },
  offers_deposit_confirm: { max: "ben", why: MONEY },
  offers_onboarding_send: { max: "ben_chat", why: CONTACT },
  offers_testimonial_save: { max: "checked", why: "Témoignage public : au plus avec le contrôle du validateur, qui vérifie qu’il vient d’un vrai participant." },
  offers_deletion: { max: "checked", why: IRREVERSIBLE },
  // Content
  content_post_delete: { max: "checked", why: IRREVERSIBLE },
  content_site_section: { max: "checked", why: PUBLIC },
  content_site_reset: { max: "checked", why: PUBLIC },
  content_template_update: { max: "checked", why: "Gabarits : chaque message envoyé en dépend ; au plus avec le contrôle du validateur." },
  content_document_delete: { max: "checked", why: IRREVERSIBLE },
  content_document_activate: { max: "agent" },
  content_brand_delivery: { max: "ben_chat", why: "Livrable remis à une autre marque : au plus avec votre oui." },
  content_spg_declare: { max: "ben_chat", why: "Vidéo remise à une autre marque par la SPG : au plus avec votre oui." },
  content_video_publish: { max: "ben", why: "Publication sur les réseaux : la validation de Ben est la publication (Ben, 16/12)." },
  // Prospecting (19/12/2026): an e-mail to someone who never wrote to us.
  prospect_email: { max: "ben_chat", why: CONTACT },
  // Operations
  ops_guardrails: { max: "ben", why: GUARD },
  ops_business: { max: "ben_chat", why: "Identité imprimée sur les reçus : au plus avec votre oui." },
  ops_deadline_delete: { max: "agent" },
  ops_retention_purge: { max: "ben", why: "Suppression de masse : toujours vous." },
  ops_tier_update: { max: "ben_chat", why: PRICE },
  ops_program_price_update: { max: "ben_chat", why: PRICE },
  ops_availability_add: { max: "agent" },
  ops_publishing_mode: { max: "ben_chat", why: "Qui publie au nom des marques sur les réseaux : au plus avec votre oui." },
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

/** Whether Ben's code can approve a request in the conversation right now (lib/mcp/approval.ts). */
export type ApprovalState = "on" | "off" | "locked";

/**
 * Who decides this request, now. `ceiling`: a stricter level this very
 * request calls for (an IA date with people on it). « Avec mon oui » needs
 * the code validation on and unlocked, else the request waits for Ben's
 * click. The general stop of the guardrails and today's quota suspend the
 * agent levels only: with « Avec mon oui », Ben decides.
 */
export function decider(kind: string, d: Delegation, state: { stopped: boolean; autoToday: number; approval?: ApprovalState; ceiling?: Level }): { level: Level; reason: string | null } {
  const level = state.ceiling ? stricter(chosenLevel(kind, d), state.ceiling) : chosenLevel(kind, d);
  if (level === "ben") return { level, reason: null };
  if (level === "ben_chat") {
    // Emergency stop (review of #198): the general stop suspends the code validation too.
    if (state.stopped) return { level: "ben", reason: "Arrêt général des garde-fous : la validation par code est suspendue, cette demande attend votre clic dans Demandes." };
    if (state.approval === "locked") return { level: "ben", reason: "Validation par code verrouillée après des codes faux : cette demande attend votre clic dans Demandes." };
    if (state.approval !== "on") return { level: "ben", reason: "Validation par code non activée (Délégation) : cette demande attend votre clic dans Demandes." };
    return { level, reason: null };
  }
  if (state.stopped) return { level: "ben", reason: "Arrêt général des garde-fous : la délégation est suspendue." };
  if (state.autoToday >= d.dailyCap) return { level: "ben", reason: `Plafond du jour atteint (${d.dailyCap} demandes sans vous) : celle-ci vous attend.` };
  return { level, reason: null };
}
