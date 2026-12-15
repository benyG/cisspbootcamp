import { z } from "zod";

import { SITE_KEYS, type BlogSite } from "@/lib/blog";

/**
 * Who may do what on the blogs (Ben, 11/12/2026: « un agent autorisé doit
 * pouvoir publier sans validation humaine supplémentaire »). Pure: the
 * scopes, the grants per MCP client and per site, the publication limits.
 * Ben grants and revokes them in the admin (Prise MCP); every blog tool
 * checks them on every call, so a revocation takes effect at once.
 *
 * An agent never gets a scope by default beyond what the plug already
 * allowed (read, drafts, SEO and analytics reading): publishing, scheduling,
 * editing an online article and unpublishing are explicit grants. Deleting
 * an article is not a scope at all: it stays in the admin.
 */

export const SCOPES = {
  "blog:read": "Lire les articles et le guide éditorial",
  "blog:write": "Créer et modifier des brouillons",
  "blog:publish": "Publier immédiatement",
  "blog:schedule": "Programmer une publication",
  "blog:update_published": "Modifier un article en ligne",
  "blog:unpublish": "Retirer un article de la publication",
  "seo:read": "Lire l’état SEO et l’audit des sites",
  "analytics:read": "Lire les performances (visites, prospects, ventes)",
} as const;
export type Scope = keyof typeof SCOPES;
export const SCOPE_KEYS = Object.keys(SCOPES) as [Scope, ...Scope[]];

/** What a client gets without an explicit grant: what the plug already allowed before (reading, drafts). */
export const DEFAULT_SCOPES: readonly Scope[] = ["blog:read", "blog:write", "seo:read", "analytics:read"];

/** The automatic pilot calls the same tools under this client id (lib/pilot/agent.ts). */
export const PILOT_CLIENT_ID = "pilot";
/** The SEO blogger of the AI team, when it runs inside the platform (lib/agents/team-server.ts). */
export const SEO_BLOGGER_CLIENT_ID = "agent:seo-blogger";

export const DEFAULT_MAX_PER_DAY = 2;
export const DEFAULT_MIN_GAP_MINUTES = 120;

const sites = z.array(z.enum(SITE_KEYS)).max(SITE_KEYS.length);

export const grantsSchema = z.object({
  /** clientId → scope → the sites it covers. A client listed here has exactly these scopes. */
  clients: z.record(z.string(), z.object({ scopes: z.record(z.string(), sites).default({}) })).default({}),
  /** Publications by agents (publish and schedule), per site and per UTC day. */
  maxPerDay: z.number().int().min(0).max(20).default(DEFAULT_MAX_PER_DAY),
  /** Minimum time between two agent publications on one site. */
  minGapMinutes: z.number().int().min(0).max(24 * 60).default(DEFAULT_MIN_GAP_MINUTES),
});
export type Grants = z.infer<typeof grantsSchema>;

export const GRANTS_KEY = "blog-agents";

export function resolveGrants(raw: unknown): Grants {
  const parsed = grantsSchema.safeParse(raw ?? {});
  return parsed.success ? parsed.data : { clients: {}, maxPerDay: DEFAULT_MAX_PER_DAY, minGapMinutes: DEFAULT_MIN_GAP_MINUTES };
}

/** The scopes of one client, site by site. */
export function scopesOf(grants: Grants, clientId: string): Record<Scope, BlogSite[]> {
  const explicit = grants.clients[clientId];
  return Object.fromEntries(
    SCOPE_KEYS.map((s) => [s, explicit ? ((explicit.scopes[s] ?? []) as BlogSite[]) : DEFAULT_SCOPES.includes(s) ? [...SITE_KEYS] : []]),
  ) as Record<Scope, BlogSite[]>;
}

export function can(grants: Grants, clientId: string, scope: Scope, site: BlogSite): boolean {
  return scopesOf(grants, clientId)[scope].includes(site);
}

/** The refusal an agent reads: which permission, on which site, and who grants it. */
export function refusal(scope: Scope, site: BlogSite): string {
  return `Permission manquante : ${scope} sur le blog ${site} (${SCOPES[scope]}). Ben l’accorde dans l’admin, Réglages › Prise MCP › Blog et SEO.`;
}

/** Publication pace: too many today, or too soon after the last one. Null when allowed. */
export function paceProblem(input: { publishedToday: number; lastAt: Date | null; now: Date }, grants: Pick<Grants, "maxPerDay" | "minGapMinutes">): string | null {
  if (input.publishedToday >= grants.maxPerDay) return `Limite atteinte : ${grants.maxPerDay} publication(s) d’agent par jour sur ce blog. Réessayez demain, ou Ben relève la limite.`;
  if (input.lastAt && input.now.getTime() - input.lastAt.getTime() < grants.minGapMinutes * 60_000) {
    const wait = Math.ceil((grants.minGapMinutes * 60_000 - (input.now.getTime() - input.lastAt.getTime())) / 60_000);
    return `Trop tôt : au moins ${grants.minGapMinutes} min entre deux publications d’agent sur ce blog. Encore ${wait} min, ou programmez l’article plus tard.`;
  }
  return null;
}
