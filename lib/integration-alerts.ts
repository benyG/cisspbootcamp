/**
 * Integration error alerts (Ben, 08/12): « toujours m'envoyer une alerte
 * courriel lorsqu'une clé API ou intégration produit une erreur ».
 *
 * Pure part: what an error means (classification), whether to e-mail now
 * (anti-spam), and the French e-mails themselves. No I/O here; the server
 * side is lib/integration-alerts-server.ts. Tested in
 * tests/integration-alerts.test.ts.
 */

/** Ids are the ones of lib/health/checks.ts, so the fix texts of the Santé page are reused. */
export const ALERT_SERVICES = ["calendar", "email", "stripe", "netticket", "anthropic", "openai", "linkedin", "meta", "minimax", "blob", "stream", "examboot", "motion_render", "cron", "admin_login", "ia_domain", "wake", "ai_budget", "voice", "youtube", "tiktok"] as const;
export type AlertService = (typeof ALERT_SERVICES)[number];

export type AlertCause = "invalid_key" | "no_credit" | "reconnect" | "rate_limit" | "provider_down" | "webhook_signature" | "rejected" | "config" | "budget" | "stalled";

/** Ben can tune these: how long a passing problem must last before an e-mail, and the reminder rhythm. */
export const REMINDER_HOURS = 24;
export const TRANSIENT_CONFIRM_MINUTES = 30;
/** Causes that often fix themselves (a busy provider): e-mailed only once seen again after TRANSIENT_CONFIRM_MINUTES. */
export const TRANSIENT_CAUSES: readonly AlertCause[] = ["rate_limit", "provider_down"];
/** Causes the Santé check cannot see (credit, webhook secret): only a successful call, or Ben, closes them. */
export const CALL_ONLY_CAUSES: readonly AlertCause[] = ["no_credit", "webhook_signature"];
export const ALERT_TIME_ZONE = "Africa/Douala";

/** Services whose credentials are OAuth connections: a refusal means « reconnect », not « new key ». */
const OAUTH_SERVICES: readonly AlertService[] = ["calendar", "linkedin", "meta"];

export const CAUSE_LABELS: Record<AlertCause, string> = {
  invalid_key: "clé API refusée (invalide, expirée ou révoquée)",
  no_credit: "crédit épuisé ou quota du forfait atteint",
  reconnect: "connexion expirée : il faut reconnecter le compte",
  rate_limit: "trop de demandes : limite du fournisseur atteinte",
  provider_down: "panne ou lenteur chez le fournisseur",
  webhook_signature: "signature du webhook refusée (secret différent de celui du fournisseur)",
  rejected: "le service refuse la demande (droits ou configuration)",
  config: "configuration manquante ou incorrecte sur Vercel",
  budget: "budget IA du mois atteint : les appels IA sont bloqués",
  stalled: "le réveil automatique ne passe plus : la boucle autonome ne tourne pas (ou une fois par jour seulement)",
};

/** For e-mail subjects. */
export const CAUSE_SHORT: Record<AlertCause, string> = {
  invalid_key: "clé API refusée",
  no_credit: "crédit épuisé",
  reconnect: "reconnexion requise",
  rate_limit: "limite de demandes atteinte",
  provider_down: "panne du fournisseur",
  webhook_signature: "webhook refusé",
  rejected: "demande refusée",
  config: "configuration manquante",
  budget: "budget IA atteint",
  stalled: "boucle à l’arrêt",
};

/** Where Ben fixes each service, by kind of fix. Admin paths are relative to the site. */
export const SERVICE_LINKS: Partial<Record<AlertService, { admin?: string; billing?: string; keys?: string; webhooks?: string }>> = {
  calendar: { admin: "/admin/parametres/google" },
  linkedin: { admin: "/admin/parametres/linkedin" },
  meta: { admin: "/admin/parametres/meta" },
  email: { billing: "https://resend.com/settings/billing", keys: "https://resend.com/api-keys" },
  stripe: { keys: "https://dashboard.stripe.com/apikeys", webhooks: "https://dashboard.stripe.com/webhooks" },
  anthropic: { billing: "https://console.anthropic.com/settings/billing", keys: "https://console.anthropic.com/settings/keys" },
  openai: { billing: "https://platform.openai.com/settings/organization/billing/overview", keys: "https://platform.openai.com/api-keys" },
  minimax: { billing: "https://www.minimax.io/platform", keys: "https://www.minimax.io/platform" },
  blob: { keys: "https://vercel.com/dashboard" },
  stream: { keys: "https://dash.cloudflare.com/profile/api-tokens" },
  motion_render: { keys: "https://github.com/settings/personal-access-tokens" },
  voice: { billing: "https://www.minimax.io/platform", keys: "https://www.minimax.io/platform" },
  ai_budget: { admin: "/admin/garde-fous" },
  youtube: { admin: "/admin/marques" },
  tiktok: { admin: "/admin/marques", keys: "https://developers.tiktok.com/apps" },
  wake: { admin: "https://github.com/benyG/cisspbootcamp/settings/secrets/actions" },
};

/** The fields an error object may carry, whatever the SDK (Anthropic, Stripe, Resend, fetch). */
function facts(error: unknown): { status: number | null; text: string } {
  if (error == null) return { status: null, text: "" };
  if (typeof error === "string") return { status: null, text: error.toLowerCase() };
  const e = error as Record<string, unknown>;
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
  const status = num(e.status) ?? num(e.statusCode) ?? num((e.raw as Record<string, unknown> | undefined)?.statusCode) ?? null;
  const inner = (e.error ?? null) as Record<string, unknown> | null;
  const innerInner = (inner?.error ?? null) as Record<string, unknown> | null;
  const parts = [e.name, e.code, e.type, e.message, inner?.type, inner?.code, inner?.message, innerInner?.type, innerInner?.code, innerInner?.message]
    .filter((v) => typeof v === "string" || typeof v === "number")
    .map(String);
  return { status, text: parts.join(" ").toLowerCase() };
}

/**
 * What an integration error means for Ben, or null when it is not about the
 * integration (a bad address typed by a visitor, a bug of ours, a parse error).
 */
export function classifyIntegrationError(service: AlertService, error: unknown): AlertCause | null {
  const { status, text } = facts(error);
  const oauth = OAUTH_SERVICES.includes(service);

  if (status === 402 || /insufficient_quota|credit balance|billing_error|insufficient balance|quota_exceeded|payment required|exceeded your current quota|out of credits/.test(text)) return "no_credit";
  if (/invalid_grant|calendarautherror|token (has )?(expired|been revoked)|reconnect/.test(text)) return "reconnect";
  if (/signature/.test(text) && /webhook|signatureverification|verif/.test(text)) return "webhook_signature";
  if (status === 401 || /invalid_api_key|missing_api_key|authentication_error|invalid api key|invalid x-api-key|incorrect api key|api key is invalid/.test(text)) return oauth ? "reconnect" : "invalid_key";
  if (status === 403 || /permission_error|restricted_api_key/.test(text)) return oauth ? "reconnect" : "rejected";
  if (status === 429 || /rate_limit/.test(text)) return "rate_limit";
  if ((status !== null && status >= 500) || /overloaded|econnrefused|enotfound|etimedout|econnreset|fetch failed|service unavailable/.test(text)) return "provider_down";
  if (/domain.*not verified|not verified.*domain/.test(text)) return "rejected";
  return null;
}

/** The cause behind a failed Santé check, read from its own words. */
export function causeFromCheck(result: { detail: string; fix?: string[] }): AlertCause {
  const detail = result.detail.toLowerCase();
  const fix = (result.fix ?? []).join(" ").toLowerCase();
  if (/pas de réponse|ne répond|panne/.test(detail)) return "provider_down";
  if (/crédit|solde|quota/.test(detail)) return "no_credit";
  if (/expir|déconnect|aucun agenda connecté|reconnect/.test(detail) || /› reconnecter|› connecter/.test(fix)) return "reconnect";
  if (/refuse/.test(detail)) return "invalid_key";
  if (/manquant|vide|non configuré/.test(detail)) return "config";
  return "rejected";
}

/** Error texts may carry a key, a token or a visitor's address: never into an e-mail or the journal. */
export function sanitizeDetail(text: string, max = 200): string {
  return text
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[adresse]")
    .replace(/\b(bearer|basic)\s+\S+/gi, "$1 [masqué]")
    .replace(/\b(sk|rk|pk|whsec|re|xox[abp]|ghp|github_pat|ya29|AIza)[-_][A-Za-z0-9_\-.]{6,}/g, "[masqué]")
    .replace(/\b[A-Za-z0-9_\-]{32,}\b/g, "[masqué]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

/** One open problem of one service, as stored. */
export type IncidentState = {
  service: AlertService;
  cause: AlertCause;
  firstSeenAt: Date;
  lastSeenAt: Date;
  occurrences: number;
  /** Last alert e-mail actually sent (null: never, or Resend failed). */
  lastEmailAt: Date | null;
  emailCount: number;
};

/** Whether to e-mail Ben now about this incident, and as what. Pure. */
export function alertDecision(incident: IncidentState, now: Date): "first" | "reminder" | null {
  if (incident.lastEmailAt === null) {
    if (incident.emailCount > 0) return "reminder";
    if (TRANSIENT_CAUSES.includes(incident.cause) && now.getTime() - incident.firstSeenAt.getTime() < TRANSIENT_CONFIRM_MINUTES * 60_000) return null;
    return "first";
  }
  return now.getTime() - incident.lastEmailAt.getTime() >= REMINDER_HOURS * 3_600_000 ? "reminder" : null;
}

/** Whether a check that is no longer failing proves this incident is over. */
export function checkResolves(cause: AlertCause): boolean {
  return !CALL_ONLY_CAUSES.includes(cause);
}

const WHEN = new Intl.DateTimeFormat("fr-FR", { timeZone: ALERT_TIME_ZONE, weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
export function formatSince(date: Date): string {
  return `${WHEN.format(date)} (heure de Douala)`;
}

export function formatDuration(ms: number): string {
  const minutes = Math.max(1, Math.round(ms / 60_000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours} h`;
  return `${Math.round(hours / 24)} jours`;
}

/** The one link that fixes this cause: reconnect page, billing page, keys page, else the Santé page. */
export function actionLink(service: AlertService, cause: AlertCause, base: string, checkHref?: string): { label: string; url: string } {
  const links = SERVICE_LINKS[service] ?? {};
  const admin = links.admin ?? checkHref;
  const abs = (u: string) => (u.startsWith("/") ? `${base}${u}` : u);
  if (cause === "reconnect" && admin) return { label: "Reconnecter", url: abs(admin) };
  if (cause === "budget" && admin) return { label: "Relever le budget", url: abs(admin) };
  if (cause === "stalled" && admin) return { label: "Ajouter les secrets GitHub", url: abs(admin) };
  if (cause === "no_credit" && links.billing) return { label: "Créditer le compte", url: links.billing };
  if (cause === "invalid_key" && links.keys) return { label: "Créer une nouvelle clé", url: links.keys };
  if (cause === "webhook_signature" && (links.webhooks ?? links.keys)) return { label: "Vérifier le webhook", url: (links.webhooks ?? links.keys)! };
  return { label: "Ouvrir la page Santé", url: `${base}/admin/sante` };
}

/** Default steps when the Santé check has none for this cause. */
function defaultSteps(cause: AlertCause, link: { label: string; url: string }): string[] {
  switch (cause) {
    case "no_credit": return [`${link.label} : ${link.url}`, "Une fois crédité, le service repart seul ; vous recevrez un e-mail « rétabli »."];
    case "reconnect": return [`${link.label} : ${link.url}`, "Connectez-vous avec le même compte qu’avant."];
    case "invalid_key": return [`${link.label} : ${link.url}`, "Vercel › projet cisspbootcamp › Settings › Environment Variables : remplacez la clé (environnement Production), puis redéployez."];
    case "webhook_signature": return [`${link.label} : ${link.url}`, "Recopiez le secret de signature du webhook dans la variable Vercel correspondante, puis redéployez."];
    case "rate_limit": return ["Rien à faire si cela cesse seul. Si l’alerte revient, relevez la limite ou le forfait chez le fournisseur."];
    case "provider_down": return ["Attendez : la panne est chez le fournisseur. Si elle dure plus d’une journée, contactez son support."];
    default: return [`Ouvrez la page Santé et suivez les étapes indiquées : ${link.url}`];
  }
}

export type AlertEmailInput = {
  kind: "first" | "reminder";
  service: AlertService;
  name: string;
  role: string;
  cause: AlertCause;
  firstSeenAt: Date;
  occurrences: number;
  detail: string | null;
  fix: string[] | null;
  checkHref?: string;
  /** Problems whose e-mail could not leave (Resend was down): told in the next e-mail that does. */
  missed: Array<{ name: string; cause: AlertCause; firstSeenAt: Date; resolvedAt: Date | null }>;
};

export function alertEmail(input: AlertEmailInput, base: string, now: Date): { subject: string; text: string } {
  const link = actionLink(input.service, input.cause, base, input.checkHref);
  const steps = input.fix?.length ? input.fix : defaultSteps(input.cause, link);
  const subject = `${input.kind === "reminder" ? "Rappel : toujours en panne" : "Alerte"} · ${input.name} : ${CAUSE_SHORT[input.cause]}`;
  const text = [
    `${input.name} ne fonctionne plus${input.kind === "reminder" ? ` depuis ${formatDuration(now.getTime() - input.firstSeenAt.getTime())}` : ""}.`,
    "",
    `Cause probable : ${CAUSE_LABELS[input.cause]}.`,
    `Depuis : ${formatSince(input.firstSeenAt)}${input.occurrences > 1 ? ` · ${input.occurrences} erreurs` : ""}.`,
    `Ce qui est touché : ${input.role}.`,
    "",
    `À faire : ${link.label}`,
    link.url,
    "",
    ...steps.map((s, i) => `${i + 1}. ${s}`),
    ...(input.detail ? ["", `Détail technique : ${sanitizeDetail(input.detail)}`] : []),
    ...missedLines(input.missed),
    "",
    `Vous recevrez un rappel toutes les ${REMINDER_HOURS} h tant que l’erreur dure, et un e-mail quand le service sera rétabli.`,
    `Tous les services : ${base}/admin/sante`,
  ].join("\n");
  return { subject, text };
}

export function recoveryEmail(input: { name: string; cause: AlertCause; firstSeenAt: Date; resolvedAt: Date; manual: boolean; missed: AlertEmailInput["missed"] }, base: string): { subject: string; text: string } {
  return {
    subject: `Rétabli · ${input.name} fonctionne de nouveau`,
    text: [
      `${input.name} fonctionne de nouveau${input.manual ? " (marqué réglé depuis l’admin)" : ""}.`,
      "",
      `Problème : ${CAUSE_LABELS[input.cause]}.`,
      `Durée : ${formatDuration(input.resolvedAt.getTime() - input.firstSeenAt.getTime())} (depuis ${formatSince(input.firstSeenAt)}).`,
      ...missedLines(input.missed),
      "",
      `Tous les services : ${base}/admin/sante`,
    ].join("\n"),
  };
}

function missedLines(missed: AlertEmailInput["missed"]): string[] {
  if (!missed.length) return [];
  return [
    "",
    "Alertes qui n’ont pas pu partir (les e-mails ne passaient pas) :",
    ...missed.map((m) => `- ${m.name} : ${CAUSE_LABELS[m.cause]}, depuis ${formatSince(m.firstSeenAt)}${m.resolvedAt ? `, rétabli le ${formatSince(m.resolvedAt)}` : ", toujours en cours"}.`),
  ];
}
