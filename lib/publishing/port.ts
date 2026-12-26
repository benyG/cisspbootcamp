import { IA_PILLARS } from "@/lib/marketing/plan";

import type { Publisher } from "./publisher";
import { type Grant, PLATFORM_OWNER, type PublishingNetwork, type RegistryAccount, accountRef, emitDecision } from "./registry";

/**
 * Publishing port (docs/EBOS-PUBLICATION-AUDIT-FORMATIONS.md §9, aligned on
 * the SPG centralisation, docs/EBOS-SPG-CENTRALISATION-2026-12-16.md): every
 * publication asks the port, right before the connector, which account it
 * goes out on and which authority executes it. Pure.
 *
 * One authority at a time, by the site's one switch (publisher.ts):
 * - EBOS: the SPG executes, never the local connector, even when it does not
 *   answer: the publication waits, never a fallback to local;
 * - this site (backup): the historical connector, when the registry allows
 *   the brand there (owner, grant, or proposed legacy grant), unless Ben
 *   refused it or the connector is stopped on this deployment.
 * A cut account sends nothing either way.
 * Fail-closed: an account the registry does not hold is refused; the gate
 * first records the connected accounts and their legacy uses as proposed
 * grants (explicit migration policy, lib/publishing/gate.ts), so a legitimate
 * local publication goes on, visible to Ben and revocable by him.
 * A refusal is a sure failure: nothing sent, never « uncertain ».
 * Nothing here publishes, and no token goes through it.
 */

export type Route = { route: "local"; why: string } | { route: "delegated"; why: string } | { route: "refused"; why: string };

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

/** The route of one publication, from the site's switch, the account's state, Ben's local decisions and the connector's state. */
export function routeFor(account: RegistryAccount | null, brandId: string, grants: readonly Grant[], opts: { publisher: Publisher; stopped?: string | null }): Route {
  if (account?.mode === "disabled") return { route: "refused", why: "Compte coupé." };
  // EBOS holds its own accounts and authorisations: ours do not apply, and there is no local fallback.
  if (opts.publisher === "ebos") return { route: "delegated", why: "EBOS publie, sur les comptes qu'il tient pour cette marque." };
  if (opts.stopped) return { route: "refused", why: opts.stopped };
  // Fail-closed: every publication is decided by the registry (the gate records legacy uses first, as proposed grants).
  if (!account) return { route: "refused", why: "Compte absent du registre des comptes." };
  const d = emitDecision(account, brandId, grants);
  return d.allowed ? { route: "local", why: d.why } : { route: "refused", why: d.why };
}

/** The sentence a refused publication records, for Ben. */
export const refusalMessage = (network: PublishingNetwork, ref: string, why: string) => `Non publié par le registre des comptes (${ref}) : ${why} Rien n'a été envoyé sur ${network}. Admin › Marques › Registre des comptes de publication.`;
