import { IA_PILLARS } from "@/lib/marketing/plan";

import { type Grant, PLATFORM_OWNER, type PublishingNetwork, type RegistryAccount, accountRef, emitDecision } from "./registry";

/**
 * Publishing port, step 2 (docs/EBOS-PUBLICATION-AUDIT-FORMATIONS.md §3, P2):
 * every publication asks the port which account it goes out on and whether
 * that brand may emit there, right before the connector is called. Pure.
 *
 * Behaviour is the same as before the registry except where Ben decided
 * otherwise: an account the registry does not hold yet goes out locally, as
 * before; a proposed grant (a use from before the registry) still goes out;
 * only a grant Ben refused, or an account cut, stops it, as a definite
 * failure (nothing sent, never « uncertain »). Delegated and hybrid modes
 * stay refused until the EBOS contracts exist (step 4). Nothing here
 * publishes, and no token goes through it.
 */

export type Route = { route: "local"; why: string } | { route: "refused"; why: string };

/** Pillars of the posts that speak for Bâtisseur IA, including the ones kept before 27/11. */
const IA_POST_PILLARS = new Set<string>([...Object.keys(IA_PILLARS), "construire", "outils", "entrepreneur"]);

/** The brand a marketing post speaks for: Bâtisseur IA for its pillars or an IA cohort, otherwise CISSP Bootcamp. */
export function postBrandId(post: { pillar: string | null }, cohortProgram: string | null | undefined): "cissp" | "ia" {
  if (cohortProgram === "ia") return "ia";
  return post.pillar && IA_POST_PILLARS.has(post.pillar) ? "ia" : "cissp";
}

/**
 * The registry account a publication uses, as the connectors choose it today:
 * LinkedIn and Facebook are the platform's; Instagram is the brand's own
 * account when it has one, otherwise the platform's (CISSP's fallback);
 * YouTube and TikTok are always the brand's own.
 */
export function accountRefFor(input: { network: PublishingNetwork; brandId: string; ownInstagram: boolean }): string {
  if (input.network === "linkedin" || input.network === "facebook") return accountRef(input.network, PLATFORM_OWNER);
  if (input.network === "instagram") return accountRef("instagram", input.ownInstagram ? input.brandId : PLATFORM_OWNER);
  return accountRef(input.network, input.brandId);
}

/** The route of one publication: local when allowed, or when the account is not in the registry yet (behaviour from before it); refused otherwise. */
export function routeFor(account: RegistryAccount | null, brandId: string, grants: readonly Grant[]): Route {
  if (!account) return { route: "local", why: "Compte pas encore au registre : publication comme avant le registre." };
  const d = emitDecision(account, brandId, grants);
  return d.allowed ? { route: "local", why: d.why } : { route: "refused", why: d.why };
}

/** The sentence a refused publication records, for Ben. */
export const refusalMessage = (network: PublishingNetwork, ref: string, why: string) => `Non publié par le registre des comptes (${ref}) : ${why} Rien n'a été envoyé sur ${network}. Admin › Marques › Registre des comptes de publication.`;
