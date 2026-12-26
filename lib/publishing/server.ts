import { listBrands } from "@/lib/brands/server";
import { prisma } from "@/lib/db";

import type { OpResult } from "@/lib/admin-ops/leads";

import {
  type GrantState,
  MODE_LABEL,
  NETWORK_NAME,
  PROVIDER_OF,
  type PublishingMode,
  type PublishingNetwork,
  type RegistrySources,
  type SpgCoverage,
  deriveAccounts,
  emitDecision,
  modeOf,
  ownerLabel,
  parseAccountRef,
  publicationTargets,
  spgCoverage,
  uncoveredBrands,
} from "./registry";
import { type PublisherSettings, loadPublisher } from "./publisher";
import { type SpgAccount, spgClient } from "./spg";

/**
 * The registry, step 1: mirrored from the accounts already connected
 * (LinkedIn, Meta, per-brand connections), never their tokens. Reading the
 * connections' names is all it does; no publication consults it yet.
 */

async function sources(): Promise<RegistrySources> {
  const [linkedin, meta, social] = await Promise.all([
    prisma.linkedinCredential.findUnique({ where: { id: 1 }, select: { name: true } }),
    prisma.metaCredential.findUnique({ where: { id: 1 }, select: { pageName: true, igUsername: true, igUserId: true } }),
    prisma.socialConnection.findMany({ select: { brandId: true, network: true, account: true } }),
  ]);
  return { linkedin, meta, social };
}

/** Brings the registry in line with the connected accounts: new ones added, gone ones kept but marked absent. Idempotent. */
export async function syncRegistry(): Promise<void> {
  const brandIds = (await listBrands()).map((b) => b.brandId);
  const derived = deriveAccounts(await sources(), brandIds);
  for (const a of derived) {
    const row = await prisma.publishingAccount.upsert({
      where: { ref: a.ref },
      create: { ref: a.ref, network: a.network, provider: a.provider, owner: a.owner, displayName: a.displayName },
      update: { displayName: a.displayName, present: true },
      select: { id: true },
    });
    // A use from before the registry becomes a proposed grant once; Ben's later decision is never overwritten.
    for (const brandId of a.legacyBrands) {
      await prisma.publishingGrant.upsert({ where: { accountId_brandId: { accountId: row.id, brandId } }, create: { accountId: row.id, brandId, state: "proposed" }, update: {} });
    }
  }
  await prisma.publishingAccount.updateMany({ where: { ref: { notIn: derived.map((a) => a.ref) }, present: true }, data: { present: false } });
}

export type RegistryView = {
  id: number;
  ref: string;
  network: PublishingNetwork;
  provider: string;
  owner: string;
  displayName: string;
  mode: PublishingMode;
  present: boolean;
  grants: { brandId: string; state: GrantState; decidedAt: string | null }[];
  /** For each known brand: may it emit here, and why (applied by the port before each publication, step 2). */
  brands: { brandId: string; allowed: boolean; why: string }[];
};

/** The registry as Ben and the agents read it: accounts, owners, modes, grants. Never a token or a connection id. */
export async function registry(sync = true): Promise<RegistryView[]> {
  if (sync) await syncRegistry();
  const brandIds = (await listBrands()).map((b) => b.brandId);
  const rows = await prisma.publishingAccount.findMany({ orderBy: [{ present: "desc" }, { network: "asc" }, { owner: "asc" }], include: { grants: { orderBy: { brandId: "asc" } } } });
  return rows.map((r) => {
    const account = { ref: r.ref, network: r.network as PublishingNetwork, owner: r.owner, mode: modeOf(r.mode), present: r.present };
    const grants = r.grants.map((g) => ({ brandId: g.brandId, state: g.state as GrantState, decidedAt: g.decidedAt?.toISOString() ?? null }));
    return {
      id: r.id,
      ref: r.ref,
      network: account.network,
      provider: r.provider,
      owner: r.owner,
      displayName: r.displayName,
      mode: account.mode,
      present: r.present,
      grants,
      brands: brandIds.map((brandId) => ({ brandId, ...emitDecision(account, brandId, grants) })),
    };
  });
}

/** Ben grants or refuses a brand the use of an account it does not own. Journaled. */
export async function decideGrant(accountId: number, brandId: string, state: "granted" | "refused", now = new Date()): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  const account = await prisma.publishingAccount.findUnique({ where: { id: accountId }, select: { ref: true, owner: true, network: true, displayName: true } });
  if (!account) return { ok: false, error: "Compte inconnu." };
  if (account.owner === brandId) return { ok: false, error: "Ce compte appartient déjà à cette marque." };
  const brands = await listBrands();
  const brand = brands.find((b) => b.brandId === brandId);
  if (!brand) return { ok: false, error: "Marque inconnue." };
  const labels = Object.fromEntries(brands.map((b) => [b.brandId, b.label]));
  const name = `${NETWORK_NAME[account.network as PublishingNetwork] ?? account.network} « ${account.displayName} » (${ownerLabel(account.owner, labels)})`;
  await prisma.publishingGrant.upsert({ where: { accountId_brandId: { accountId, brandId } }, create: { accountId, brandId, state, decidedAt: now }, update: { state, decidedAt: now } });
  await prisma.actionLog.create({ data: { type: "publishing_grant_decided", payload: { account: account.ref, brand: brandId, state } } }).catch(() => undefined);
  return { ok: true, message: `${brand.label} ${state === "granted" ? "autorisé" : "refusé"} sur ${name}. Appliqué dès la prochaine publication.` };
}

// ---------------------------------------------------------------------------
// Who publishes, and on which accounts (Ben, 23 and 26/12/2026)

/** What the SPG lists for this product right now, or why it cannot be read. Never a token. */
export type SpgListing = { state: "inactive" } | { state: "unreachable"; error: string } | { state: "ok"; accounts: SpgAccount[] };

export async function readSpgListing(): Promise<SpgListing> {
  const client = spgClient();
  if (!client) return { state: "inactive" };
  try {
    return { state: "ok", accounts: await client.accounts() };
  } catch (e) {
    return { state: "unreachable", error: (e instanceof Error ? e.message : "erreur inconnue").slice(0, 200) };
  }
}

export type PublicationAccountView = {
  ref: string;
  network: PublishingNetwork;
  owner: string;
  displayName: string;
  mode: PublishingMode;
  /** A local connection exists for it (LinkedIn, Meta or the brand's own). */
  local: boolean;
  /** The accounts EBOS holds for each brand that publishes there, when it answers. */
  spg: SpgCoverage | null;
  /** The brands EBOS has no working account for on this network. */
  uncovered: string[];
};

/**
 * Every account this site's publications go out on, connected here or not:
 * who publishes (one switch for the whole site), whether each one is cut,
 * and the accounts EBOS holds. What Admin › Marques shows and the agents
 * read. Read only.
 */
export async function publicationAccounts(listing?: SpgListing): Promise<{ settings: PublisherSettings; spg: SpgListing["state"]; spgError: string | null; accounts: PublicationAccountView[] }> {
  await syncRegistry();
  const [settings, spg] = await Promise.all([loadPublisher(), listing ?? readSpgListing()]);
  const rows = await prisma.publishingAccount.findMany({ select: { ref: true, network: true, owner: true, displayName: true, mode: true, present: true } });
  const refs = [...new Set([...publicationTargets(), ...rows.map((r) => r.ref)])];
  const accounts = refs.flatMap((ref): PublicationAccountView[] => {
    const parsed = parseAccountRef(ref);
    if (!parsed) return [];
    const row = rows.find((r) => r.ref === ref);
    const coverage = spg.state === "ok" ? spgCoverage(spg.accounts, parsed.network, parsed.owner) : null;
    return [{ ref, network: parsed.network, owner: parsed.owner, displayName: row?.present ? row.displayName : "Pas de compte connecté ici", mode: modeOf(row?.mode), local: Boolean(row?.present), spg: coverage, uncovered: coverage ? uncoveredBrands(coverage) : [] }];
  });
  return { settings, spg: spg.state, spgError: spg.state === "unreachable" ? spg.error : null, accounts };
}

/**
 * Cuts one of our accounts, or opens it again: a cut account sends nothing,
 * whether EBOS or this site publishes. An account with no local connection
 * is recorded so that it can be cut. Journaled.
 */
export async function setPublishingMode(ref: string, mode: PublishingMode, by: string, now = new Date()): Promise<OpResult> {
  const parsed = parseAccountRef(ref);
  if (!parsed) return { ok: false, error: `Compte « ${ref} » inconnu.` };
  const existing = await prisma.publishingAccount.findUnique({ where: { ref }, select: { mode: true } });
  if (!existing && !publicationTargets().includes(ref)) return { ok: false, error: `Compte « ${ref} » inconnu : aucune publication de ce site ne part dessus.` };
  const before = modeOf(existing?.mode);
  const name = `${NETWORK_NAME[parsed.network]} (${ref})`;
  if (before === mode) return { ok: true, message: `${name} : déjà ${MODE_LABEL[mode].toLowerCase()}.` };
  // « local » is the stored word for an open account since the registry's first migration.
  const stored = mode === "disabled" ? "disabled" : "local";
  await prisma.publishingAccount.upsert({
    where: { ref },
    create: { ref, network: parsed.network, provider: PROVIDER_OF[parsed.network], owner: parsed.owner, displayName: "Pas de compte connecté ici", present: false, mode: stored },
    update: { mode: stored },
  });
  await prisma.actionLog.create({ data: { type: "publishing_mode_changed", payload: { account: ref, from: before, to: mode, by, at: now.toISOString() } } }).catch(() => undefined);
  return { ok: true, message: mode === "disabled" ? `${name} coupé : plus rien ne part dessus. Ce qu'EBOS a déjà reçu se retire dans EBOS.` : `${name} ouvert : les publications y reprennent.` };
}
