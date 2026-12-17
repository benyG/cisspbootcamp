import type { BlogSite } from "@/lib/blog";
import { PILOT_CLIENT_ID, SEO_BLOGGER_CLIENT_ID, type Grants, can } from "@/lib/blog-permissions";
import type { PublishSettings } from "@/lib/cycle/publish";
import { type Guardrails, type AutomationKey, automationRuns } from "@/lib/guardrails";
import { type Delegation, chosenLevel } from "@/lib/mcp/delegation";

/**
 * EBOS lot 1, P0-2 (docs/enterprise-integration/audit-p0-2-p0-3.md): the
 * prerequisites of every automation that writes to someone, publishes or
 * takes money. For each one: is it able to run at all, and if not, what is
 * missing and where Ben fixes it. Pure: the caller loads the settings with
 * the existing loaders (loadGuardrails, loadPublishSettings, loadPilot,
 * loadDelegation, loadGrants, emailSupervisors, linkedinStatus, metaStatus)
 * and passes only the PRESENCE of environment variables, never their values.
 *
 * It complements lib/loop-health.ts (is the loop alive?) and
 * lib/health/checks.ts (do the providers answer?): this one says whether
 * the configuration even allows the automation. Not wired into any page yet.
 */

/** Environment variables read by these automations: names only. */
export const PREREQUISITE_ENV = [
  "CRON_SECRET",
  "ANTHROPIC_API_KEY",
  "OPENAI_API_KEY",
  "RESEND_API_KEY",
  "EMAIL_FROM",
  "GOOGLE_TOKEN_ENCRYPTION_KEY",
  "LINKEDIN_CLIENT_ID",
  "LINKEDIN_CLIENT_SECRET",
  "META_APP_ID",
  "META_APP_SECRET",
  "MINIMAX_API_KEY",
  "GITHUB_RENDER_TOKEN",
  "BLOB_READ_WRITE_TOKEN",
  "STRIPE_SECRET_KEY",
  "STRIPE_WEBHOOK_SECRET",
  "NETTICKET_API_KEY",
  "NETTICKET_WEBHOOK_SECRET",
] as const;
export type PrerequisiteEnv = (typeof PREREQUISITE_ENV)[number];

type Mode = "off" | "trial" | "on";

export type PrerequisiteInput = {
  /** Which variables are set (true) — never their values. Missing keys count as unset. */
  env: Partial<Record<PrerequisiteEnv, boolean>>;
  guardrails: Guardrails;
  cycle: { mode: Mode };
  publish: Pick<PublishSettings, "mode" | "maxPerWeek" | "cert" | "ia">;
  pilot: { mode: Mode };
  delegation: Delegation;
  /** linkedinStatus().state */
  linkedin: "not_configured" | "disconnected" | "expired" | "connected";
  /** metaStatus(): state, and whether an Instagram account is linked to the Page. */
  meta: { state: "not_configured" | "disconnected" | "connected"; instagram: boolean };
  /** headlessRenderEnabled(): a render token and a repository (GITHUB_RENDER_TOKEN + repo). */
  videoRender: boolean;
  /** Google Calendar connected in Paramètres (the booking page reads Ben's real agenda). */
  googleCalendar: boolean;
  blogGrants: Grants;
  /** MCP clients Ben authorized (Prise MCP), with their access. */
  mcpClients: ReadonlyArray<{ clientId: string; readOnly: boolean }>;
  /** emailSupervisors(): client ids allowed to use get_pending_email / edit_pending_email. */
  emailSupervisors: readonly string[];
  /** lib/payments/netticket.ts MOBILE_MONEY_ENABLED (a code constant, off since 16/11/2026). */
  mobileMoneyEnabled: boolean;
};

export type Missing = { code: string; label: string; fix: string };
export type AutomationId =
  | "cron_wake"
  | "weekly_cycle"
  | "auto_publish_linkedin"
  | "auto_publish_facebook"
  | "auto_publish_instagram"
  | "whatsapp_ready"
  | "scheduled_posts"
  | "pilot"
  | "delegated_email"
  | "email_supervision"
  | "blog_agent_cissp"
  | "blog_agent_ia"
  | "transactional_email"
  | "booking_calendar"
  | "card_payment"
  | "mobile_money";

export type Prerequisite = {
  id: AutomationId;
  label: string;
  /** Everything it needs is in place (it may still be idle: nothing due, quota used…). */
  ready: boolean;
  missing: Missing[];
  /** Always manual (no API), or limited by design: said, not counted as missing. */
  note?: string;
};

const ENV_FIX = (name: PrerequisiteEnv) => `Variable ${name} à définir sur Vercel (Production), puis redéployer.`;
const env = (i: PrerequisiteInput, name: PrerequisiteEnv, label: string): Missing[] => (i.env[name] ? [] : [{ code: `env:${name}`, label, fix: ENV_FIX(name) }]);
const guard = (i: PrerequisiteInput, key: AutomationKey, label: string): Missing[] => {
  if (automationRuns(i.guardrails, key)) return [];
  return i.guardrails.off.includes(key)
    ? [{ code: `guardrail:${key}`, label: `${label} : interrupteur coupé`, fix: "Admin › Garde-fous : rallumer cet automatisme." }]
    : [{ code: "guardrail:stopped", label: "Arrêt général des garde-fous", fix: "Admin › Garde-fous : lever l’arrêt général (seulement si c’est voulu)." }];
};
const dedupe = (items: Missing[]) => [...new Map(items.map((m) => [m.code, m])).values()];
const entry = (id: AutomationId, label: string, missing: Missing[], note?: string): Prerequisite => {
  const list = dedupe(missing);
  return { id, label, ready: list.length === 0, missing: list, ...(note ? { note } : {}) };
};

const wake = (i: PrerequisiteInput) => env(i, "CRON_SECRET", "Secret des tâches planifiées (Vercel et GitHub Actions)");

/** What any post needs before it goes out: a visual (never text alone), and storage for it. */
function visual(i: PrerequisiteInput): Missing[] {
  const out = env(i, "BLOB_READ_WRITE_TOKEN", "Stockage des visuels (Vercel Blob)");
  if (!i.env.MINIMAX_API_KEY && !i.videoRender) out.push({ code: "visual:none", label: "Aucun moyen de faire un visuel (ni photo MiniMax, ni rendu vidéo)", fix: ENV_FIX("MINIMAX_API_KEY") + " Ou configurer GITHUB_RENDER_TOKEN et le dépôt de rendu." });
  return out;
}

/** The autonomous publication chain shared by every channel (cycle → checks → Claude's review → visual). */
function autoPublishChain(i: PrerequisiteInput): Missing[] {
  const out: Missing[] = [...wake(i), ...guard(i, "cycle", "Cycle de la semaine"), ...guard(i, "autoPublish", "Publication autonome")];
  if (i.cycle.mode !== "on") out.push({ code: "cycle:mode", label: i.cycle.mode === "trial" ? "Cycle en essai : il écrit, rien ne se publie seul" : "Cycle de la semaine arrêté", fix: "Admin › Pilotage › Semaine : mode « Actif »." });
  if (i.publish.mode !== "on") out.push({ code: "publish:mode", label: "Publication autonome arrêtée", fix: "Admin › Pilotage › Semaine › Publication : « Active »." });
  if (i.publish.maxPerWeek <= 0) out.push({ code: "publish:quota", label: "Quota hebdomadaire à 0", fix: "Admin › Pilotage › Semaine › Publication : relever le nombre de posts par semaine." });
  if (!i.publish.cert && !i.publish.ia) out.push({ code: "publish:audience", label: "Aucun public autorisé (CISSP/CC ni Bâtisseur IA)", fix: "Admin › Pilotage › Semaine › Publication : cocher au moins un public." });
  out.push(...env(i, "ANTHROPIC_API_KEY", "Clé Claude (écriture du cycle et relecture avant publication)"));
  out.push(...env(i, "OPENAI_API_KEY", "Clé ChatGPT (rédaction des posts du plan)"));
  out.push(...visual(i));
  return out;
}

const linkedinReady = (i: PrerequisiteInput): Missing[] => {
  if (i.linkedin === "connected") return [];
  if (i.linkedin === "not_configured") return [...env(i, "LINKEDIN_CLIENT_ID", "Application LinkedIn"), ...env(i, "LINKEDIN_CLIENT_SECRET", "Application LinkedIn"), ...env(i, "GOOGLE_TOKEN_ENCRYPTION_KEY", "Clé de chiffrement des jetons")];
  return [{ code: `linkedin:${i.linkedin}`, label: i.linkedin === "expired" ? "Connexion LinkedIn expirée" : "LinkedIn non connecté", fix: "Admin › Paramètres › LinkedIn : (re)connecter le profil." }];
};
const metaReady = (i: PrerequisiteInput, instagram: boolean): Missing[] => {
  if (i.meta.state === "not_configured") return [...env(i, "META_APP_ID", "Application Meta"), ...env(i, "META_APP_SECRET", "Application Meta"), ...env(i, "GOOGLE_TOKEN_ENCRYPTION_KEY", "Clé de chiffrement des jetons")];
  if (i.meta.state !== "connected") return [{ code: "meta:disconnected", label: "Page Facebook non connectée", fix: "Admin › Paramètres › Facebook et Instagram : connecter la Page." }];
  if (instagram && !i.meta.instagram) return [{ code: "meta:instagram", label: "Aucun compte Instagram professionnel lié à la Page", fix: "Lier le compte Instagram à la Page dans Meta, puis reconnecter dans Paramètres." }];
  return [];
};

/** The scheduled-post publication (cron /api/cron/posts): what any scheduled post needs to actually leave. */
const scheduledChain = (i: PrerequisiteInput): Missing[] => [...wake(i), ...guard(i, "scheduledPosts", "Publications programmées")];

/** Who can publish on a blog site without Ben: a connected client or the pilot with blog:publish or blog:schedule. */
function blogAgent(i: PrerequisiteInput, site: BlogSite): Missing[] {
  const out = [...guard(i, "blogAgents", "Blog : publication par un agent")];
  const actors = [...i.mcpClients.filter((c) => !c.readOnly).map((c) => c.clientId), PILOT_CLIENT_ID, SEO_BLOGGER_CLIENT_ID];
  const granted = actors.some((id) => can(i.blogGrants, id, "blog:publish", site) || can(i.blogGrants, id, "blog:schedule", site));
  if (!granted) out.push({ code: `blog:${site}:grant`, label: `Aucun agent n’a blog:publish ou blog:schedule sur le blog ${site}`, fix: "Admin › Prise MCP › Blog et SEO : accorder la permission à l’agent voulu (les brouillons restent possibles sans)." });
  return out;
}

/**
 * The matrix of P0-2/P0-3: each automation, ready or not, with what is
 * missing. A missing item is something a human must do; a note is a limit
 * of design (WhatsApp has no publishing API, mobile money is switched off
 * in the code).
 */
export function automationPrerequisites(i: PrerequisiteInput): Prerequisite[] {
  const emailLevel = chosenLevel("email", i.delegation);
  const supervisors = i.mcpClients.filter((c) => !c.readOnly && i.emailSupervisors.includes(c.clientId));
  const email = [...env(i, "RESEND_API_KEY", "Clé Resend (envoi des e-mails)"), ...env(i, "EMAIL_FROM", "Adresse d’expédition vérifiée")];

  return [
    entry("cron_wake", "Réveil des tâches planifiées", wake(i), "Le tick de 15 min vient de GitHub Actions (secrets CRON_SECRET et APP_URL du dépôt) ; Vercel ne passe qu’une fois par jour (plan Hobby). Vérifier aussi le bulletin de Pilotage › Aujourd’hui."),
    entry("weekly_cycle", "Cycle de la semaine (objectifs, plan, brouillons)", [
      ...wake(i),
      ...guard(i, "cycle", "Cycle de la semaine"),
      ...(i.cycle.mode === "off" ? [{ code: "cycle:mode", label: "Cycle de la semaine arrêté", fix: "Admin › Pilotage › Semaine : mode « Essai » ou « Actif »." }] : []),
      ...env(i, "ANTHROPIC_API_KEY", "Clé Claude (écriture du cycle)"),
      ...env(i, "OPENAI_API_KEY", "Clé ChatGPT (rédaction des posts du plan)"),
    ], i.cycle.mode === "trial" ? "En essai : le cycle s’écrit et se mesure, rien ne se publie seul." : undefined),
    entry("auto_publish_linkedin", "Publication autonome LinkedIn", [...autoPublishChain(i), ...scheduledChain(i), ...linkedinReady(i)]),
    entry("auto_publish_facebook", "Publication autonome Facebook (Page)", [...autoPublishChain(i), ...scheduledChain(i), ...metaReady(i, false)]),
    entry("auto_publish_instagram", "Publication autonome Instagram", [...autoPublishChain(i), ...scheduledChain(i), ...metaReady(i, true)]),
    entry("whatsapp_ready", "WhatsApp (statut et groupe) : post préparé pour Ben", autoPublishChain(i), "Jamais publié par l’application : WhatsApp n’a pas d’API de publication. Le post complet attend Ben dans sa file."),
    entry("scheduled_posts", "Publication des posts programmés (Ben, schedule_post, produce_and_schedule)", [
      ...scheduledChain(i),
      ...(i.linkedin === "connected" || i.meta.state === "connected" ? [] : [{ code: "social:none", label: "Aucun réseau connecté (LinkedIn, Facebook, Instagram)", fix: "Admin › Paramètres : connecter au moins un réseau." }]),
    ], "Un post programmé part sans nouvelle relecture : ni contrôle de marque ni relecture de Claude à l’heure de la publication."),
    entry("pilot", "Pilote automatique", [
      ...wake(i),
      ...guard(i, "pilot", "Pilote automatique"),
      ...(i.pilot.mode === "off" ? [{ code: "pilot:mode", label: "Pilote arrêté", fix: "Admin › Pilote : « Essai » (lecture seule) ou « Actif »." }] : []),
      ...env(i, "ANTHROPIC_API_KEY", "Clé Claude (le pilote est un agent Claude)"),
    ], i.pilot.mode === "trial" ? "En essai : outils de lecture seulement, il écrit ce qu’il aurait fait." : undefined),
    entry("delegated_email", "Relances e-mail envoyées sans validation de Ben (délégation)", [
      // Ceiling « Avec mon oui » since 16/12 (VALIDATION-CONVERSATION §5): a follow-up always waits for Ben, his click or his code.
      { code: "delegation:email", label: emailLevel === "ben_chat" ? "E-mails au plafond « Avec mon oui » : chaque relance attend le oui de Ben (son code sur la page de l’admin dont l’agent donne le lien, jamais dans la conversation, ou son clic dans Demandes)" : "Délégation des e-mails sur « Moi seul » : chaque relance attend Ben", fix: "Admin › Prise MCP › Délégation : voulu, les e-mails ne partent plus jamais sans Ben (16/12)." },
      ...(i.guardrails.stopped ? [{ code: "guardrail:stopped", label: "Arrêt général : la délégation est suspendue", fix: "Admin › Garde-fous." }] : []),
      ...(i.delegation.dailyCap <= 0 ? [{ code: "delegation:cap", label: "Plafond quotidien à 0", fix: "Admin › Prise MCP › Délégation : plafond du jour." }] : []),
      ...email,
    ], "« Non prêt » est l’état par défaut voulu : sans délégation, l’e-mail préparé n’est envoyé qu’au clic « Valider » de Ben."),
    entry("email_supervision", "Supervision des relances par un agent (get_pending_email / edit_pending_email)", supervisors.length ? [] : [
      { code: "supervision:none", label: "Aucune application autorisée « Lecture et actions » n’a la permission de supervision", fix: "Admin › Prise MCP › Applications connectées : « Autoriser la supervision des courriels »." },
    ], "Le pilote automatique ne peut pas superviser (il n’est pas une application connectée). Une relance supervisée attend toujours Ben."),
    entry("blog_agent_cissp", "Blog CISSP : publication par un agent", blogAgent(i, "cissp")),
    entry("blog_agent_ia", "Blog Bâtisseur IA : publication par un agent", blogAgent(i, "ia")),
    entry("transactional_email", "E-mails transactionnels (résultat, confirmations, reçus)", email),
    entry("booking_calendar", "Prise de rendez-vous (créneaux réels, Meet)", [
      ...env(i, "GOOGLE_TOKEN_ENCRYPTION_KEY", "Clé de chiffrement du jeton Google"),
      ...(i.googleCalendar ? [] : [{ code: "google:disconnected", label: "Google Agenda non connecté", fix: "Admin › Paramètres › Google Agenda : connecter le compte de Ben." }]),
    ]),
    entry("card_payment", "Paiement par carte (Stripe Checkout)", [
      ...env(i, "STRIPE_SECRET_KEY", "Clé secrète Stripe"),
      ...env(i, "STRIPE_WEBHOOK_SECRET", "Secret du webhook Stripe : sans lui, aucun paiement n’est confirmé"),
    ], "« Payé » ne vient que du webhook signé checkout.session.completed, jamais du retour navigateur."),
    entry("mobile_money", "Mobile money (Netticket : Orange Money, MTN MoMo)", [
      ...(i.mobileMoneyEnabled ? [] : [{ code: "netticket:disabled", label: "Mobile money coupé dans le code (MOBILE_MONEY_ENABLED = false, décision du 16/11/2026)", fix: "Seulement quand Netticket fonctionne : passer la constante à true, tester en sandbox, redéployer." }]),
      ...env(i, "NETTICKET_API_KEY", "Clé API Netticket"),
      ...env(i, "NETTICKET_WEBHOOK_SECRET", "Secret de notification Netticket"),
      ...wake(i),
    ], "Proposé seulement dans la zone CEMAC (CM, GA, CG, TD, CF, GQ) et pour un palier qui a son code de billet Netticket. Ailleurs (Afrique de l’Ouest, zone XOF) : carte, ou carte Visa virtuelle Orange Max it. Confirmation manuelle par Ben possible (Admin › Inscriptions)."),
  ];
}

/** Only what blocks, for a short diagnostic line per automation. */
export function blockedAutomations(list: readonly Prerequisite[]): Array<{ id: AutomationId; label: string; missing: string[] }> {
  return list.filter((p) => !p.ready).map((p) => ({ id: p.id, label: p.label, missing: p.missing.map((m) => m.label) }));
}
