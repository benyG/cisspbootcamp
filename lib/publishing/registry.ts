/**
 * Local publishing account registry (EBOS direction 16/12, corrected by the
 * SPG centralisation, docs/EBOS-SPG-CENTRALISATION-2026-12-16.md). Pure.
 * It covers only this product's historical local connections (LinkedIn,
 * Meta, per-brand YouTube, TikTok, Instagram) and which of its own brands
 * publish on each locally. Delegated accounts, their grants, Buffer channels
 * and quotas belong to the central Social Publishing Gateway (SPG): they are
 * read from it (lib/publishing/spg.ts), never administered or copied here. Step 1 only records: nothing here is consulted before a
 * publication here: the port (step 2, lib/publishing/port.ts) applies it before each one.
 *
 * No token ever goes through this module: an account is a reference to a
 * connection row, never its secret.
 */

import type { SpgAccount } from "./spg";

export const PUBLISHING_NETWORKS = ["linkedin", "facebook", "instagram", "youtube", "tiktok"] as const;
export type PublishingNetwork = (typeof PUBLISHING_NETWORKS)[number];

/** The execution switch of an account: local, our historical connector; delegated, the SPG; hybrid, the SPG too (local journal kept); disabled, nothing goes out. One authority at a time. */
export const PUBLISHING_MODES = ["local", "delegated", "hybrid", "disabled"] as const;
export type PublishingMode = (typeof PUBLISHING_MODES)[number];

/** This product's own connectors. Buffer is the SPG's only (one central Buffer Free client). */
export const PROVIDERS = ["native_linkedin", "native_meta", "native_youtube", "native_tiktok"] as const;
export type Provider = (typeof PROVIDERS)[number];

/** An account no brand owns: the platform's LinkedIn profile, its Facebook Page and that Page's Instagram. */
export const PLATFORM_OWNER = "platform";

/** proposed: in use before the registry existed, Ben has not decided yet; granted / refused: Ben's decision. */
export const GRANT_STATES = ["proposed", "granted", "refused"] as const;
export type GrantState = (typeof GRANT_STATES)[number];

export const NETWORK_NAME: Record<PublishingNetwork, string> = { linkedin: "LinkedIn", facebook: "Facebook", instagram: "Instagram", youtube: "YouTube", tiktok: "TikTok" };
export const MODE_LABEL: Record<PublishingMode, string> = { local: "Local", delegated: "Délégué (SPG)", hybrid: "Hybride (SPG)", disabled: "Coupé" };

export const PROVIDER_OF: Record<PublishingNetwork, Provider> = { linkedin: "native_linkedin", facebook: "native_meta", instagram: "native_meta", youtube: "native_youtube", tiktok: "native_tiktok" };

/** The accounts the application holds today, as read from their tables (names only, never tokens). */
export type RegistrySources = {
  linkedin: { name: string } | null;
  meta: { pageName: string; igUsername: string | null; igUserId: string | null } | null;
  social: { brandId: string; network: string; account: string }[];
};

export type DerivedAccount = {
  ref: string;
  network: PublishingNetwork;
  provider: Provider;
  owner: string;
  displayName: string;
  /** Brands that already publish on this account without owning it: their grant starts as proposed. */
  legacyBrands: string[];
};

export const accountRef = (network: PublishingNetwork, owner: string) => `${network}:${owner}`;

/**
 * The registry's accounts from what is connected. The platform's LinkedIn
 * and Meta accounts already carry both pillars' posts (CISSP and Bâtisseur
 * IA), and the platform's Instagram also takes CISSP's studio videos when
 * CISSP has no account of its own: those uses become proposed grants, for
 * Ben to confirm or refuse, never silent sharing.
 */
export function deriveAccounts(src: RegistrySources, brandIds: readonly string[]): DerivedAccount[] {
  const known = (ids: string[]) => ids.filter((id) => brandIds.includes(id));
  const out: DerivedAccount[] = [];
  const platform = (network: PublishingNetwork, displayName: string, legacy: string[]) =>
    out.push({ ref: accountRef(network, PLATFORM_OWNER), network, provider: PROVIDER_OF[network], owner: PLATFORM_OWNER, displayName: displayName.slice(0, 160), legacyBrands: known(legacy) });
  if (src.linkedin) platform("linkedin", src.linkedin.name, ["cissp", "ia"]);
  if (src.meta) {
    platform("facebook", src.meta.pageName, ["cissp", "ia"]);
    if (src.meta.igUserId) platform("instagram", src.meta.igUsername ? `@${src.meta.igUsername}` : src.meta.pageName, ["cissp", "ia"]);
  }
  for (const c of src.social) {
    if (!(PUBLISHING_NETWORKS as readonly string[]).includes(c.network)) continue;
    const network = c.network as PublishingNetwork;
    out.push({ ref: accountRef(network, c.brandId), network, provider: PROVIDER_OF[network], owner: c.brandId, displayName: c.account.slice(0, 160), legacyBrands: [] });
  }
  return out;
}

export type RegistryAccount = { ref: string; network: PublishingNetwork; owner: string; mode: PublishingMode; present: boolean };
export type Grant = { brandId: string; state: GrantState };

export type EmitDecision = { allowed: boolean; why: string };

/**
 * May this brand emit on this account? The owner always may; any other
 * brand needs a grant, and a proposed one (a use that predates the
 * registry) stays allowed until Ben refuses it, so recording changes
 * nothing. Applied before each publication by the port (step 2).
 */
export function emitDecision(account: RegistryAccount, brandId: string, grants: readonly Grant[]): EmitDecision {
  if (!account.present) return { allowed: false, why: "Compte déconnecté." };
  if (account.mode === "disabled") return { allowed: false, why: "Compte coupé." };
  if (account.mode !== "local") return { allowed: false, why: "Compte confié à la SPG : elle seule publie, avec les autorisations qu'elle tient pour chaque marque." };
  if (account.owner === brandId) return { allowed: true, why: "Compte de la marque." };
  const g = grants.find((x) => x.brandId === brandId);
  if (g?.state === "granted") return { allowed: true, why: "Partage autorisé par Ben." };
  if (g?.state === "proposed") return { allowed: true, why: "Usage d'avant le registre, à confirmer par Ben." };
  if (g?.state === "refused") return { allowed: false, why: "Partage refusé par Ben." };
  return { allowed: false, why: "Aucune autorisation pour cette marque." };
}

/** Who owns the account, in words. */
export const ownerLabel = (owner: string, labels: Record<string, string>) => (owner === PLATFORM_OWNER ? "Plateforme (partagé)" : (labels[owner] ?? owner));

// ---------------------------------------------------------------------------
// Handing an account to the SPG (Ben, 23/12/2026): the administrator chooses,
// account by account, whether this site publishes itself (local) or confies
// the publication to EBOS's Social Platform Gateway (delegated), which knows
// for each brand where to publish.

/** The modes the administrator sets (hybrid stays a SPG-side notion). */
export const SETTABLE_MODES = ["local", "delegated", "disabled"] as const;
export type SettableMode = (typeof SETTABLE_MODES)[number];

/** The brands that publish on the platform's shared accounts (CISSP Bootcamp and Bâtisseur IA, their uses before the registry). */
export const PLATFORM_BRANDS = ["cissp", "ia"] as const;

/** The brands whose publications go out on an account: the platform's carry both Formations brands; a brand's own carries that brand. */
export const accountBrands = (owner: string): string[] => (owner === PLATFORM_OWNER ? [...PLATFORM_BRANDS] : [owner]);

/** "linkedin:platform" → its network and owner, or null. Pure. */
export function parseAccountRef(ref: string): { network: PublishingNetwork; owner: string } | null {
  const m = /^([a-z]+):([a-z0-9][a-z0-9_-]{0,39})$/.exec(ref);
  if (!m || !(PUBLISHING_NETWORKS as readonly string[]).includes(m[1]!)) return null;
  return { network: m[1] as PublishingNetwork, owner: m[2]! };
}

/**
 * The accounts this site's publications go out on (lib/publishing/port.ts,
 * accountRefFor), with or without a local connection: the platform's
 * LinkedIn, Facebook and Instagram, and each Formations brand's YouTube and
 * TikTok. An account with no local connection can still be handed to the SPG.
 */
export function publicationTargets(): string[] {
  return [
    accountRef("linkedin", PLATFORM_OWNER),
    accountRef("facebook", PLATFORM_OWNER),
    accountRef("instagram", PLATFORM_OWNER),
    ...PLATFORM_BRANDS.flatMap((b) => [accountRef("youtube", b), accountRef("tiktok", b)]),
  ];
}

/** For each brand that publishes on an account, the SPG accounts of the same network that authorise it. */
export type SpgCoverage = { brandId: string; accounts: { id: string; label: string; formats: string[] }[] }[];

/** What the SPG lists for one of our accounts (GET /v1/accounts): read from the SPG, never stored here. Pure. */
export function spgCoverage(spgAccounts: readonly SpgAccount[], network: PublishingNetwork, owner: string): SpgCoverage {
  return accountBrands(owner).map((brandId) => ({
    brandId,
    accounts: spgAccounts
      .filter((a) => a.network === network && a.mode !== "disabled" && a.brands.some((b) => b.brand_id === brandId))
      .map((a) => ({ id: a.account_id, label: a.label, formats: a.brands.find((b) => b.brand_id === brandId)!.formats })),
  }));
}

/**
 * May this account be handed to the SPG? Every brand that publishes on it
 * needs one SPG account on that network: otherwise its posts would fail
 * there, so nothing is switched. Pure.
 */
export function spgHandoverCheck(coverage: SpgCoverage, network: PublishingNetwork): { ok: true } | { ok: false; error: string } {
  const missing = coverage.filter((c) => c.accounts.length === 0).map((c) => c.brandId);
  if (missing.length) return { ok: false, error: `La SPG ne liste aucun compte ${NETWORK_NAME[network]} pour ${missing.join(" et ")} : rien n'est basculé. Raccordez ce compte dans la SPG pour cette marque, puis recommencez.` };
  const several = coverage.filter((c) => c.accounts.length > 1).map((c) => c.brandId);
  if (several.length) return { ok: false, error: `La SPG liste plusieurs comptes ${NETWORK_NAME[network]} pour ${several.join(" et ")} : elle ne saurait pas lequel prendre. N'en gardez qu'un dans la SPG, puis recommencez.` };
  return { ok: true };
}
