import { MOBILE_MONEY_ENABLED } from "@/lib/payments/netticket";
import { list } from "@vercel/blob";

import { fetchBusy, getCredential } from "@/lib/calendar/google";
import { decrypt, loadKey } from "@/lib/crypto";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { iaDomain } from "@/lib/ia-domain";
import type { AlertCause } from "@/lib/integration-alerts";
import { EXPIRY_WARNING_DAYS, linkedinConfigured } from "@/lib/linkedin";
import { BUDGET_WARN_SHARE, VOICE_PROBE_KEY, VOICE_PROBE_TEXT, WAKE_FIX, WAKE_KEY, ago, budgetVerdict, resolveVoiceProbe, resolveWake, voiceProbeDue, wakeVerdict } from "@/lib/loop-health";
import { metaConfigured } from "@/lib/meta";
import { MARKETING_MODEL } from "@/lib/marketing/ai";

/**
 * Integration health (Ben, 09/11): every outside service the app depends on,
 * tested in one click. Each check is read-only (no e-mail, payment, post or
 * upload) and returns what to do when it fails, in French, for Ben. Secrets
 * are never shown: only whether they are set and whether the service accepts
 * them.
 */

export type Status = "ok" | "warn" | "fail" | "off";
/**
 * `alert`: a warning that must still e-mail Ben through the incident system
 * (lib/integration-alerts-server.ts), e.g. LinkedIn expiring within 7 days.
 * `cause`: the incident's cause when the detail's words would not say it.
 */
export type CheckResult = { id: string; name: string; role: string; status: Status; detail: string; fix?: string[]; href?: string; ms?: number; alert?: boolean; cause?: AlertCause };
type Check = { id: string; name: string; role: string; href?: string; run: () => Promise<Omit<CheckResult, "id" | "name" | "role">> };

const TIMEOUT_MS = 8_000;
const DAY_MS = 86_400_000;
const set = (name: string) => Boolean(process.env[name]);
const vercelEnv = (names: string[]) => `Vercel › projet cisspbootcamp › Settings › Environment Variables : renseignez ${names.join(", ")} (environnement Production), puis redéployez (Deployments › … › Redeploy).`;
const timed = (url: string, init: RequestInit = {}) => fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });

export const CHECKS: Check[] = [
  {
    id: "db",
    name: "Base de données",
    role: "Tout le site : prospects, inscriptions, cohortes",
    run: async () => {
      const t = Date.now();
      await prisma.$queryRaw`SELECT 1`;
      const ms = Date.now() - t;
      return ms > 400
        ? { status: "warn", ms, detail: `Répond, mais lentement (${ms} ms).`, fix: ["Vérifiez la charge de la base chez l’hébergeur ; au-delà de 100 ms en continu, activez le cache des pages publiques (CLAUDE.md, Hébergement)."] }
        : { status: "ok", ms, detail: `Répond en ${ms} ms.` };
    },
  },
  {
    id: "admin_login",
    name: "Connexion à l’admin (Google)",
    role: "Votre accès à l’administration",
    run: async () => {
      const missing = ["AUTH_SECRET", "AUTH_GOOGLE_ID", "AUTH_GOOGLE_SECRET"].filter((n) => !set(n));
      return missing.length ? { status: "fail", detail: `Manquant : ${missing.join(", ")}.`, fix: [vercelEnv(missing), "Les identifiants Google viennent de Google Cloud Console › API et services › Identifiants (docs/SETUP-GOOGLE.md)."] } : { status: "ok", detail: "Clés présentes ; vous êtes connecté avec ce compte." };
    },
  },
  {
    id: "calendar",
    name: "Agenda Google",
    role: "Prise de rendez-vous, liens Meet, séances",
    href: "/admin/parametres/google",
    run: async () => {
      if (!set("GOOGLE_TOKEN_ENCRYPTION_KEY")) return { status: "fail", detail: "GOOGLE_TOKEN_ENCRYPTION_KEY manquante : impossible de lire l’accès à l’agenda.", fix: [vercelEnv(["GOOGLE_TOKEN_ENCRYPTION_KEY"])] };
      if (!(await getCredential())) return { status: "fail", detail: "Aucun agenda connecté : la prise de rendez-vous est fermée.", fix: ["Admin › Paramètres › Google › Connecter, avec le compte de votre agenda.", "Au retour, le message vert « Agenda connecté. » confirme la connexion."] };
      const now = new Date();
      await fetchBusy({ start: now, end: new Date(now.getTime() + DAY_MS) });
      return { status: "ok", detail: "L’agenda répond : les créneaux s’affichent." };
    },
  },
  {
    id: "email",
    name: "E-mails (Resend)",
    role: "Résultats, confirmations, relances, rapport du lundi",
    run: async () => {
      if (!set("RESEND_API_KEY")) return { status: "fail", detail: "RESEND_API_KEY manquante : aucun e-mail ne part.", fix: ["resend.com › API Keys › Create API Key (accès « Sending access » suffit).", vercelEnv(["RESEND_API_KEY", "EMAIL_FROM"])] };
      if (!set("EMAIL_FROM")) return { status: "warn", detail: "EMAIL_FROM manquant : l’expéditeur par défaut est utilisé.", fix: [vercelEnv(["EMAIL_FROM"]) + " Exemple : Ben <ben@cisspbootcamp.online>."] };
      const res = await timed("https://api.resend.com/domains", { headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}` } });
      const body = (await res.json().catch(() => null)) as { data?: Array<{ name: string; status: string }>; name?: string; message?: string } | null;
      if (res.status === 401 && /restricted/i.test(`${body?.name} ${body?.message}`)) return { status: "ok", detail: "Clé acceptée (limitée à l’envoi, c’est normal). Pour vérifier la réception, utilisez « M’envoyer un e-mail de test »." };
      if (res.status === 401 || res.status === 403) return { status: "fail", detail: "Resend refuse la clé.", fix: ["resend.com › API Keys : créez une nouvelle clé.", vercelEnv(["RESEND_API_KEY"])] };
      if (!res.ok) return { status: "warn", detail: `Resend a répondu ${res.status}.` };
      const domain = (process.env.EMAIL_FROM ?? "").match(/@([^>\s]+)/)?.[1]?.toLowerCase();
      const found = body?.data?.find((d) => d.name.toLowerCase() === domain);
      if (domain && (!found || found.status !== "verified")) return { status: "fail", detail: `Le domaine ${domain} de EMAIL_FROM n’est pas vérifié chez Resend : les e-mails sont refusés.`, fix: ["resend.com › Domains › Add Domain, puis ajoutez chez Hostinger les enregistrements DNS indiqués (TXT, MX).", "Revenez cliquer « Verify » dans Resend."] };
      return { status: "ok", detail: `Clé acceptée, domaine ${domain ?? "?"} vérifié.` };
    },
  },
  {
    id: "stripe",
    name: "Paiement par carte (Stripe)",
    role: "Inscriptions, soldes, consultations",
    run: async () => {
      if (!set("STRIPE_SECRET_KEY")) return { status: "fail", detail: "STRIPE_SECRET_KEY manquante : le paiement par carte est fermé.", fix: ["dashboard.stripe.com › Développeurs › Clés API : copiez la clé secrète (sk_live_…).", vercelEnv(["STRIPE_SECRET_KEY"])] };
      // What the site needs is Checkout: a restricted key (rk_…) limited to payments cannot read the balance, and that is fine.
      const res = await timed("https://api.stripe.com/v1/checkout/sessions?limit=1", { headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}` } });
      if (res.status === 401) return { status: "fail", detail: "Stripe refuse la clé secrète.", fix: ["dashboard.stripe.com › Développeurs › Clés API : régénérez ou recopiez la clé secrète.", vercelEnv(["STRIPE_SECRET_KEY"])] };
      if (res.status === 403) return { status: "fail", detail: "La clé est acceptée mais n’a pas le droit de créer un paiement (Checkout).", fix: ["dashboard.stripe.com › Développeurs › Clés API : sur la clé restreinte, donnez l’écriture à « Checkout Sessions », ou utilisez la clé secrète (sk_live_…).", vercelEnv(["STRIPE_SECRET_KEY"])] };
      if (!res.ok) return { status: "warn", detail: `Stripe a répondu ${res.status}.` };
      const live = process.env.STRIPE_SECRET_KEY!.startsWith("sk_live_") || process.env.STRIPE_SECRET_KEY!.startsWith("rk_live_");
      if (!set("STRIPE_WEBHOOK_SECRET")) return { status: "fail", detail: "Clé acceptée, mais STRIPE_WEBHOOK_SECRET manquant : un paiement ne serait jamais confirmé.", fix: [`dashboard.stripe.com › Développeurs › Webhooks › Ajouter un endpoint : ${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/api/webhooks/stripe (l’adresse exacte du site, sans redirection : Stripe ne suit pas les redirections), événement checkout.session.completed.`, "Copiez le « Signing secret » (whsec_…).", vercelEnv(["STRIPE_WEBHOOK_SECRET"])] };
      return live ? { status: "ok", detail: "Clé live acceptée, webhook configuré." } : { status: "warn", detail: "Clé de TEST : aucun vrai paiement n’est encaissé.", fix: ["Quand vous êtes prêt à encaisser : remplacez par la clé live (sk_live_…) et le secret du webhook live.", vercelEnv(["STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET"])] };
    },
  },
  {
    id: "netticket",
    name: "Mobile money (Netticket)",
    role: "Orange Money, MTN MoMo",
    run: async () => {
      if (!MOBILE_MONEY_ENABLED) return { status: "off", detail: "Désactivé (16/11) : le site prend uniquement la carte. Rien à faire.", fix: [] };
      if (!set("NETTICKET_API_KEY")) return { status: set("NETTICKET_FALLBACK_URL") ? "warn" : "off", detail: set("NETTICKET_FALLBACK_URL") ? "Pas de clé : seule la page d’achat de secours fonctionne, confirmation manuelle." : "Non configuré : pas de mobile money.", fix: ["Clé fournie par Netticket (docs/NETTICKET.md).", vercelEnv(["NETTICKET_API_KEY", "NETTICKET_WEBHOOK_SECRET"])] };
      const res = await timed("https://netticket.net/api/payment/sante-0/check", { headers: { "x-api-key": process.env.NETTICKET_API_KEY!, Accept: "application/json" } });
      if (res.status === 401 || res.status === 403) return { status: "fail", detail: "Netticket refuse la clé.", fix: ["Demandez une clé valide à Netticket.", vercelEnv(["NETTICKET_API_KEY"])] };
      if (res.status >= 500) return { status: "warn", detail: `Netticket ne répond pas correctement (${res.status}).`, fix: ["Réessayez plus tard ; si cela dure, contactez Netticket. La page de secours reste disponible."] };
      if (!set("NETTICKET_WEBHOOK_SECRET")) return { status: "warn", detail: "Clé acceptée, mais NETTICKET_WEBHOOK_SECRET manquant : les confirmations passent par la vérification régulière seulement.", fix: [vercelEnv(["NETTICKET_WEBHOOK_SECRET"])] };
      return { status: "ok", detail: "Clé acceptée, notification configurée." };
    },
  },
  {
    id: "anthropic",
    name: "IA (Claude)",
    role: "Studio marketing, analyste, messages de relance",
    run: async () => {
      if (!set("ANTHROPIC_API_KEY")) return { status: "fail", detail: "ANTHROPIC_API_KEY manquante : Studio, analyste et rythme de contenu à l’arrêt.", fix: ["console.anthropic.com › API Keys › Create Key.", vercelEnv(["ANTHROPIC_API_KEY"])] };
      const res = await timed(`https://api.anthropic.com/v1/models/${MARKETING_MODEL}`, { headers: { "x-api-key": process.env.ANTHROPIC_API_KEY!, "anthropic-version": "2023-06-01" } });
      if (res.status === 401 || res.status === 403) return { status: "fail", detail: "Anthropic refuse la clé.", fix: ["console.anthropic.com › API Keys : créez une nouvelle clé.", vercelEnv(["ANTHROPIC_API_KEY"])] };
      if (res.status === 404) return { status: "warn", detail: `Clé acceptée, mais le modèle ${MARKETING_MODEL} n’est pas disponible sur ce compte.` };
      if (!res.ok) return { status: "warn", detail: `Anthropic a répondu ${res.status}.`, fix: ["Vérifiez le crédit du compte : console.anthropic.com › Billing."] };
      return { status: "ok", detail: `Clé acceptée, modèle ${MARKETING_MODEL} disponible.` };
    },
  },
  {
    id: "linkedin",
    name: "LinkedIn",
    role: "Publication programmée, rythme de contenu",
    href: "/admin/parametres/linkedin",
    run: async () => {
      if (!linkedinConfigured()) return { status: "off", detail: "Application LinkedIn non configurée : publication à la main seulement.", fix: ["linkedin.com/developers › votre application › Auth : Client ID et Client Secret.", vercelEnv(["LINKEDIN_CLIENT_ID", "LINKEDIN_CLIENT_SECRET"])] };
      const credential = await prisma.linkedinCredential.findUnique({ where: { id: 1 } });
      if (!credential) return { status: "warn", detail: "Aucun compte connecté : rien ne se publie seul.", fix: ["Admin › Paramètres › LinkedIn › Connecter."] };
      if (credential.expiresAt <= new Date()) return { status: "fail", detail: "La connexion a expiré : les publications programmées échouent.", fix: ["Admin › Paramètres › LinkedIn › Reconnecter (LinkedIn limite la connexion à 60 jours)."] };
      const token = decrypt(credential.accessTokenSealed, loadKey(env.GOOGLE_TOKEN_ENCRYPTION_KEY));
      const res = await timed("https://api.linkedin.com/v2/userinfo", { headers: { Authorization: `Bearer ${token}` } });
      if (res.status === 401) return { status: "fail", detail: "LinkedIn refuse l’accès enregistré.", fix: ["Admin › Paramètres › LinkedIn › Reconnecter."] };
      if (!res.ok) return { status: "warn", detail: `LinkedIn a répondu ${res.status}.` };
      const days = Math.floor((credential.expiresAt.getTime() - Date.now()) / DAY_MS);
      return days < EXPIRY_WARNING_DAYS ? { status: "warn", alert: true, cause: "reconnect", detail: `Connecté (${credential.name}), expire dans ${days} jour${days > 1 ? "s" : ""} : les publications programmées échoueront ensuite.`, fix: ["Admin › Paramètres › LinkedIn › Reconnecter dès maintenant (LinkedIn limite la connexion à 60 jours)."] } : { status: "ok", detail: `Connecté (${credential.name}), encore ${days} jours.` };
    },
  },
  {
    id: "meta",
    name: "Facebook et Instagram",
    role: "Publication sur la Page Facebook et le compte Instagram (lot 8)",
    href: "/admin/parametres/meta",
    run: async () => {
      if (!metaConfigured()) return { status: "off", detail: "Application Meta non configurée : rien ne se publie sur Facebook ni Instagram.", fix: ["Suivez docs/SETUP-META.md (30 à 45 minutes).", vercelEnv(["META_APP_ID", "META_APP_SECRET"])] };
      const credential = await prisma.metaCredential.findUnique({ where: { id: 1 } });
      if (!credential) return { status: "warn", detail: "Aucune Page connectée : rien ne se publie seul.", fix: ["Admin › Paramètres › Facebook et Instagram › Connecter."] };
      const token = decrypt(credential.pageTokenSealed, loadKey(env.GOOGLE_TOKEN_ENCRYPTION_KEY));
      const res = await timed(`https://graph.facebook.com/${env.META_GRAPH_VERSION}/${credential.pageId}?${new URLSearchParams({ fields: "id,name", access_token: token })}`);
      if (res.status === 400 || res.status === 401 || res.status === 403) return { status: "fail", detail: "Meta refuse l’accès enregistré à la Page.", fix: ["Admin › Paramètres › Facebook et Instagram › Reconnecter, en acceptant toutes les autorisations."] };
      if (!res.ok) return { status: "warn", detail: `Meta a répondu ${res.status}.` };
      return credential.igUserId
        ? { status: "ok", detail: `Page « ${credential.pageName} » et Instagram @${credential.igUsername ?? "lié"} connectés.` }
        : { status: "warn", detail: `Page « ${credential.pageName} » connectée, mais aucun compte Instagram professionnel lié : Instagram ne reçoit rien.`, fix: ["Liez le compte Instagram à la Page (docs/SETUP-META.md, étape 1), puis Reconnecter."] };
    },
  },
  {
    id: "openai",
    name: "IA de rédaction ChatGPT (OpenAI)",
    role: "Rédaction du Studio : posts, fiches, relances, animations (ChatGPT par défaut)",
    run: async () => {
      if (!set("OPENAI_API_KEY")) return { status: "fail", detail: "OPENAI_API_KEY manquant : toutes les communications s'écrivent avec ChatGPT, rien ne peut être rédigé. Ajoutez la clé.", fix: ["platform.openai.com › API keys : créez une clé.", vercelEnv(["OPENAI_API_KEY", "OPENAI_MODEL"])] };
      const base = (process.env.OPENAI_BASE_URL ?? "https://api.openai.com").replace(/\/$/, "");
      const res = await timed(`${base}/v1/models`, { headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` } });
      if (res.status === 401) return { status: "fail", detail: "OpenAI refuse la clé.", fix: ["platform.openai.com › API keys : créez une nouvelle clé.", vercelEnv(["OPENAI_API_KEY"])] };
      if (!res.ok) return { status: "warn", detail: `OpenAI a répondu ${res.status}.` };
      return { status: "ok", detail: "Clé acceptée. Le modèle se choisit dans le Studio (ou OPENAI_MODEL)." };
    },
  },
  {
    id: "minimax",
    name: "Images et vidéos (MiniMax)",
    role: "Visuels et vidéos du Studio",
    run: async () => {
      if (!set("MINIMAX_API_KEY")) return { status: "off", detail: "Non configuré : le Studio écrit les prompts, sans générer les visuels.", fix: ["minimax.io › API Keys.", vercelEnv(["MINIMAX_API_KEY"])] };
      const base = (process.env.MINIMAX_BASE_URL ?? "https://api.minimax.io").replace(/\/$/, "");
      const res = await timed(`${base}/v1/files/list?purpose=video_generation`, { headers: { Authorization: `Bearer ${process.env.MINIMAX_API_KEY}` } });
      const body = (await res.json().catch(() => null)) as { base_resp?: { status_code?: number; status_msg?: string } } | null;
      if (res.status === 401 || body?.base_resp?.status_code === 1004) return { status: "fail", detail: "MiniMax refuse la clé.", fix: ["minimax.io › API Keys : créez une nouvelle clé.", vercelEnv(["MINIMAX_API_KEY"])] };
      if (!res.ok || (body?.base_resp?.status_code ?? 0) !== 0) return { status: "warn", detail: `MiniMax : ${body?.base_resp?.status_msg ?? `HTTP ${res.status}`}.`, fix: ["Vérifiez le solde du compte MiniMax."] };
      return { status: "ok", detail: "Clé acceptée." };
    },
  },
  {
    id: "blob",
    name: "Stockage de fichiers (Vercel Blob)",
    role: "Visuels, vidéos, documents, labs",
    run: async () => {
      if (!set("BLOB_READ_WRITE_TOKEN")) return { status: "fail", detail: "BLOB_READ_WRITE_TOKEN manquant : visuels et documents ne s’enregistrent pas.", fix: ["Vercel › projet › Storage › Blob › Connect : la variable est ajoutée seule.", "Redéployez ensuite."] };
      await list({ limit: 1 });
      return { status: "ok", detail: "Le stockage répond." };
    },
  },
  {
    id: "stream",
    name: "Vidéothèque (Cloudflare Stream)",
    role: "Replays des sessions",
    run: async () => {
      if (!set("CLOUDFLARE_ACCOUNT_ID") || !set("CLOUDFLARE_STREAM_TOKEN")) return { status: "off", detail: "Non configuré : pas de replays.", fix: ["dash.cloudflare.com › Stream ; jeton API avec la permission Stream : modifier.", vercelEnv(["CLOUDFLARE_ACCOUNT_ID", "CLOUDFLARE_STREAM_TOKEN"])] };
      const res = await timed(`https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/stream?per_page=1`, { headers: { Authorization: `Bearer ${process.env.CLOUDFLARE_STREAM_TOKEN}` } });
      if (res.status === 401 || res.status === 403) return { status: "fail", detail: "Cloudflare refuse le jeton.", fix: ["dash.cloudflare.com › Mon profil › Jetons API : jeton avec Stream : modifier, sur le bon compte.", vercelEnv(["CLOUDFLARE_STREAM_TOKEN"])] };
      if (!res.ok) return { status: "warn", detail: `Cloudflare a répondu ${res.status}.`, fix: ["Vérifiez CLOUDFLARE_ACCOUNT_ID (dash.cloudflare.com, colonne de droite)."] };
      return { status: "ok", detail: "Jeton accepté." };
    },
  },
  {
    id: "examboot",
    name: "Tests d’entraînement (ExamBoot)",
    role: "Test CISSP de 5 questions",
    run: async () => {
      if (!set("EXAMBOOT_API_KEY") || !set("EXAMBOOT_CISSP_ID")) return { status: "off", detail: "Non configuré : le test renvoie vers l’analyse de profil.", fix: [vercelEnv(["EXAMBOOT_API_KEY", "EXAMBOOT_CISSP_ID", "EXAMBOOT_WEBHOOK_SECRET"])] };
      const base = (process.env.EXAMBOOT_BASE_URL ?? "https://examboot.net").replace(/\/$/, "");
      const res = await timed(base, { method: "HEAD" });
      if (res.status >= 500) return { status: "warn", detail: `ExamBoot ne répond pas correctement (${res.status}).` };
      return set("EXAMBOOT_WEBHOOK_SECRET") ? { status: "ok", detail: "Clés présentes, serveur joignable (la clé est vérifiée au premier test lancé)." } : { status: "warn", detail: "EXAMBOOT_WEBHOOK_SECRET manquant : les résultats arrivent par vérification régulière seulement.", fix: [vercelEnv(["EXAMBOOT_WEBHOOK_SECRET"])] };
    },
  },
  {
    id: "cron",
    name: "Tâches automatiques (Vercel Cron)",
    role: "Rappels, playbooks, rapport du lundi, taux de change",
    run: async () => {
      if (!set("CRON_SECRET")) return { status: "fail", detail: "CRON_SECRET manquant : aucune tâche automatique ne tourne.", fix: ["Choisissez une longue chaîne aléatoire.", vercelEnv(["CRON_SECRET"])] };
      const last = await prisma.exchangeRate.findFirst({ orderBy: { updatedAt: "desc" }, select: { updatedAt: true } });
      if (!last) return { status: "warn", detail: "Aucun taux de change enregistré : la tâche du matin n’a peut-être jamais tourné." };
      const hours = Math.round((Date.now() - last.updatedAt.getTime()) / 3_600_000);
      return hours > 36 ? { status: "fail", detail: `Dernière tâche du matin il y a ${hours} h : les tâches automatiques ne tournent plus.`, fix: ["Vercel › projet › Settings › Cron Jobs : vérifiez qu’elles sont activées.", "Vercel › Logs : cherchez /api/cron/rates et /api/cron/reminders."] } : { status: "ok", detail: `Dernière tâche du matin il y a ${hours} h.` };
    },
  },
  {
    id: "motion_render",
    name: "Rendu automatique des animations",
    role: "MP4 des vidéos animées, commandées par l’admin ou un agent",
    run: async () => {
      // On Vercel, the render runs in a Vercel Sandbox (23/12): no token, so only the account's answer to check.
      const { probeSandbox, refusal, sandboxRunnerEnabled } = await import("@/lib/marketing/motion/runner");
      if (sandboxRunnerEnabled()) {
        const probe = await probeSandbox();
        if (!probe.ok) return { status: "fail", detail: refusal(probe.status, probe.detail).error, fix: ["Vercel › projet cisspbootcamp › Settings › Security : l’accès OIDC doit être activé.", "Vercel › Usage : vérifiez le quota Sandbox du mois.", "En attendant : ouvrez l’animation dans l’admin et cliquez « Exporter en MP4 »."] };
        const last = await prisma.marketingAnimation.findFirst({ where: { renderedAt: { not: null } }, orderBy: { renderedAt: "desc" }, select: { renderedAt: true } });
        return { status: "ok", detail: `Vercel Sandbox répond.${last?.renderedAt ? ` Dernière vidéo rendue ${ago(last.renderedAt, new Date())}.` : " Aucune vidéo rendue pour l’instant."}` };
      }
      const repo = process.env.GITHUB_RENDER_REPO || (process.env.VERCEL_GIT_REPO_OWNER && process.env.VERCEL_GIT_REPO_SLUG ? `${process.env.VERCEL_GIT_REPO_OWNER}/${process.env.VERCEL_GIT_REPO_SLUG}` : "");
      const steps = [
        "github.com › Settings › Developer settings › Fine-grained tokens › Generate new token : dépôt « cisspbootcamp » seulement, permission Actions : Read and write, expiration 1 an.",
        vercelEnv(["GITHUB_RENDER_TOKEN"]),
      ];
      if (!set("GITHUB_RENDER_TOKEN")) return { status: "off", detail: "Non configuré : les MP4 s’exportent depuis l’éditeur, dans Chrome ; un agent ne peut pas les fabriquer seul.", fix: steps };
      if (!repo) return { status: "warn", detail: "Dépôt GitHub inconnu.", fix: [vercelEnv(["GITHUB_RENDER_REPO"]) + " Valeur : benyG/cisspbootcamp."] };
      const res = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/render-animation.yml`, { headers: { Authorization: `Bearer ${process.env.GITHUB_RENDER_TOKEN}`, Accept: "application/vnd.github+json" }, signal: AbortSignal.timeout(8000) });
      if (res.status === 401) return { status: "fail", detail: "GitHub refuse le jeton (expiré ou révoqué).", fix: steps };
      if (!res.ok) return { status: "fail", detail: `GitHub ne trouve pas le workflow de rendu (HTTP ${res.status}) : jeton sans accès au dépôt ${repo}, ou workflow absent de main.`, fix: steps };
      // Reading the workflow is not launching it (23/12: read accepted, launch refused for weeks). A launch on a branch that
      // does not exist runs nothing: GitHub answers 422 when the token may launch, 403 or 404 when it may not.
      const probe = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/render-animation.yml/dispatches`, { method: "POST", headers: { Authorization: `Bearer ${process.env.GITHUB_RENDER_TOKEN}`, Accept: "application/vnd.github+json", "Content-Type": "application/json" }, body: JSON.stringify({ ref: RENDER_PROBE_REF, inputs: { animation_id: "0", render_url: "https://example.invalid/" } }), signal: AbortSignal.timeout(8000) }).catch(() => null);
      return renderDispatchVerdict(probe?.status ?? 0, repo, steps);
    },
  },
  {
    id: "wake",
    name: "Réveil automatique",
    role: "Fait tourner la boucle : cycle, point du jour, pilote, publication, rappels, e-mail du matin",
    run: async () => {
      // Every pass of /api/cron/reminders is recorded with its source (lot 7a, lib/loop-health-server.ts).
      const row = await prisma.siteSetting.findUnique({ where: { key: WAKE_KEY } });
      const wake = resolveWake(row?.value);
      const now = new Date();
      const { verdict, lastFrequentAt } = wakeVerdict(wake, now);
      if (verdict === "ok") return { status: "ok", detail: `Passage toutes les 15 min, dernier ${ago(lastFrequentAt, now)}. Passage quotidien Vercel : ${ago(wake.lastVercelAt, now)}.` };
      if (verdict === "warn") return { status: "warn", alert: true, cause: "stalled", detail: `Seul le passage quotidien de Vercel arrive (${ago(wake.lastVercelAt, now)}) ; passage toutes les 15 min (ordonnanceur Cloudflare) : ${ago(lastFrequentAt, now)}. La boucle ne tourne qu’une fois par jour et les rappels partent en retard.`, fix: WAKE_FIX };
      return { status: "fail", cause: "stalled", detail: wake.lastAt ? `Aucun passage depuis ${ago(wake.lastAt, now).replace("il y a ", "")} : rien ne tourne seul.` : "Aucun passage enregistré : rien ne tourne seul.", fix: [...WAKE_FIX, "Vercel › projet cisspbootcamp › Settings › Cron Jobs : vérifiez que les tâches sont activées (passage quotidien de secours, 07:05 UTC)."] };
    },
  },
  {
    id: "ai_budget",
    name: "Budget IA du mois",
    role: "Cycle, point du jour, pilote, rédaction : tout appel IA s’arrête au plafond",
    href: "/admin/garde-fous",
    run: async () => {
      const { aiSpendThisMonth } = await import("@/lib/ai-usage-server");
      const spend = await aiSpendThisMonth();
      const { verdict, pct } = budgetVerdict(spend.spentUsd, spend.budgetUsd);
      const line = `${spend.spentUsd.toFixed(2)} USD sur ${spend.budgetUsd} USD (${pct} %)`;
      const fix = ["Admin › Garde-fous › Budget IA du mois : relevez le plafond, ou attendez le 1er du mois."];
      if (verdict === "fail") return { status: "fail", cause: "budget", detail: `Plafond atteint : ${line}. Plus aucun appel IA ne part, la boucle est à l’arrêt.`, fix };
      if (verdict === "warn") return { status: "warn", detail: `${line} : plus de ${Math.round(BUDGET_WARN_SHARE * 100)} % consommés.`, fix };
      return { status: "ok", detail: line + "." };
    },
  },
  {
    id: "voice",
    name: "Voix off (MiniMax)",
    role: "Voix des vidéos animées",
    run: async () => {
      if (!set("MINIMAX_API_KEY")) return { status: "off", detail: "MiniMax non configuré : vidéos sans voix." };
      if (process.env.MINIMAX_VOICE_PROBE === "off") return { status: "off", detail: "Test quotidien de la voix désactivé (MINIMAX_VOICE_PROBE=off)." };
      // One very short sentence a day at most (lot 7b): the only check that spends, a fraction of a cent.
      const now = new Date();
      const save = (value: object) => prisma.siteSetting.upsert({ where: { key: VOICE_PROBE_KEY }, create: { key: VOICE_PROBE_KEY, value }, update: { value } });
      let probe = resolveVoiceProbe((await prisma.siteSetting.findUnique({ where: { key: VOICE_PROBE_KEY } }))?.value);
      // The voice and model in use (same defaults as lib/minimax.ts): a change is tested at once, not after an hour.
      const setting = `${process.env.MINIMAX_VOICE_ID?.trim() || "French_MaleNarrator"}|${process.env.MINIMAX_SPEECH_MODEL?.trim() || "speech-02-hd"}`;
      if (voiceProbeDue(probe, now, setting)) {
        const day = now.toISOString().slice(0, 10);
        await save({ day, at: now.toISOString(), ok: null, error: null, setting });
        const { generateSpeech } = await import("@/lib/minimax");
        // Bounded: the hourly watch must not wait on a slow synthesis.
        const r = await Promise.race([generateSpeech(VOICE_PROBE_TEXT), new Promise<{ ok: false; error: string }>((resolve) => setTimeout(() => resolve({ ok: false, error: "pas de réponse en 25 s" }), 25_000))]);
        probe = { day, at: new Date().toISOString(), ok: r.ok, error: r.ok ? (r.fellBack ? `fallback:${r.fellBack}` : null) : r.error.slice(0, 200), setting };
        await save(probe);
        // A voice that works again closes its alert, whatever the cause (« crédit épuisé » included).
        if (r.ok) await (await import("@/lib/integration-alerts-server")).reportIntegrationSuccess("voice", undefined, now);
      }
      if (!probe || probe.ok === null) return { status: "ok", detail: "Test de la voix en cours." };
      if (!probe.ok && /voice id/i.test(probe.error ?? "")) {
        // The key works; the voice identifier does not exist on this account: list the French ones it has.
        const voices = await (await import("@/lib/minimax")).frenchVoices().catch(() => [] as string[]);
        return { status: "fail", cause: "provider_down", detail: `La clé MiniMax fonctionne, mais l’identifiant de voix MINIMAX_VOICE_ID n’existe pas sur ce compte (test ${ago(probe.at, now)}).`, fix: [voices.length ? `Voix françaises de votre compte : ${voices.join(" · ")}. Copiez l’un de ces identifiants tel quel (sans espace).` : "minimax.io › Audio › Voice Library : copiez l’identifiant (voice_id) d’une voix française, pas son nom affiché.", vercelEnv(["MINIMAX_VOICE_ID"]) + " Ou supprimez la variable : la voix française par défaut est alors utilisée.", "Le test se refait chaque heure tant qu’il échoue ; vous recevrez un e-mail « rétabli »."] };
      }
      if (!probe.ok) return { status: "fail", cause: /refus/i.test(probe.error ?? "") ? "invalid_key" : /solde|balance|crédit|quota/i.test(probe.error ?? "") ? "no_credit" : "provider_down", detail: `La voix ne répond pas (test ${ago(probe.at, now)}) : ${probe.error}`, fix: ["minimax.io › Platform : vérifiez la clé et le solde du compte.", vercelEnv(["MINIMAX_API_KEY", "MINIMAX_VOICE_ID", "MINIMAX_SPEECH_MODEL"]), "Le test se refait chaque heure tant qu’il échoue ; vous recevrez un e-mail « rétabli »."] };
      if (probe.error?.startsWith("fallback:")) return { status: "warn", detail: `La voix « ${probe.error.slice(9)} » n’existe pas sur ce compte MiniMax : la voix française par défaut est utilisée à la place (test ${ago(probe.at, now)}). Les vidéos ont bien leur voix off.`, fix: ["Pour garder la voix par défaut : supprimez MINIMAX_VOICE_ID sur Vercel. Pour une autre voix : copiez un identifiant de la page MiniMax (voice_id), puis Redeploy."] };
      return { status: "ok", detail: `Voix testée ${ago(probe.at, now)} (une phrase courte, une fois par jour au plus).` };
    },
  },
  {
    id: "ia_domain",
    name: "Domaine du Bâtisseur IA",
    role: "batisseur-ia.com",
    run: async () => (iaDomain() ? { status: "ok", detail: `Les pages IA répondent sur ${iaDomain()}.` } : { status: "warn", detail: "NEXT_PUBLIC_IA_DOMAIN vide : les pages IA restent sous /ia.", fix: [vercelEnv(["NEXT_PUBLIC_IA_DOMAIN"]) + " Valeur : batisseur-ia.com."] }),
  },
];

/** Runs one check; an exception becomes a failure with its message, never a crash of the page. */
export async function runCheck(check: Check): Promise<CheckResult> {
  const started = Date.now();
  try {
    const out = await check.run();
    return { id: check.id, name: check.name, role: check.role, href: check.href, ms: Date.now() - started, ...out };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const timeout = /abort|timeout/i.test(message);
    return {
      id: check.id, name: check.name, role: check.role, href: check.href, status: "fail", ms: Date.now() - started,
      detail: timeout ? `Pas de réponse en ${TIMEOUT_MS / 1000} s.` : message.slice(0, 240),
      fix: check.id === "calendar" ? ["Admin › Paramètres › Google › Déconnecter, puis Connecter.", "Google Cloud Console › API et services › Écran de consentement OAuth : l’application doit être « En production » (sinon l’accès expire au bout de 7 jours)."] : timeout ? ["Réessayez dans un instant ; si cela dure, le service est en panne de son côté."] : undefined,
    };
  }
}

export async function runAllChecks(): Promise<CheckResult[]> {
  return Promise.all(CHECKS.map(runCheck));
}

/** The order of seriousness, for the summary line. */
export function summary(results: CheckResult[]): { fail: number; warn: number; ok: number; off: number } {
  return results.reduce((s, r) => ({ ...s, [r.status]: s[r.status] + 1 }), { fail: 0, warn: 0, ok: 0, off: 0 });
}

/** A branch that never exists: launching the render workflow on it tests the right to launch without running anything. */
export const RENDER_PROBE_REF = "health-check-probe-never-a-branch";

/** What the launch probe says about the render token (23/12). Pure. */
export function renderDispatchVerdict(status: number, repo: string, fix: string[]): { status: "ok" | "fail" | "warn"; detail: string; fix?: string[] } {
  if (status === 422) return { status: "ok", detail: `Workflow de rendu accessible et lançable sur ${repo}.` };
  if (status === 401 || status === 403 || status === 404) return { status: "fail", detail: `Le jeton lit le workflow de rendu mais ne peut pas le lancer (HTTP ${status}) : il lui manque le droit Actions en écriture sur ${repo}. Un agent qui a accès au dépôt peut lancer le rendu lui-même (animations render_job).`, fix };
  return { status: "warn", detail: `Lancement du rendu non vérifié (GitHub : ${status || "injoignable"}).` };
}
