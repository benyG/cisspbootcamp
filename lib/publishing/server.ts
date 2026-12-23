import { listBrands } from "@/lib/brands/server";
import { prisma } from "@/lib/db";

import { type GrantState, MODE_LABEL, NETWORK_NAME, type PublishingMode, type PublishingNetwork, type RegistrySources, deriveAccounts, emitDecision, ownerLabel } from "./registry";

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
    const account = { ref: r.ref, network: r.network as PublishingNetwork, owner: r.owner, mode: r.mode as PublishingMode, present: r.present };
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

/** The two choices offered to the direction: this application publishes, or EBOS (the SPG) does. Never both. */
export const CHOSEN_MODES = ["local", "delegated"] as const;
export type ChosenMode = (typeof CHOSEN_MODES)[number];

/**
 * The direction entrusts an account to EBOS, or takes it back. From then on
 * the port routes every publication on it to that one authority: a delegated
 * account is never published here, even if the SPG does not answer; posts
 * already handed to the SPG stay with it. Journaled, with who decided.
 */
export async function setAccountMode(accountId: number, mode: ChosenMode, decidedBy: string, opts: { spgConnected: boolean }): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  const account = await prisma.publishingAccount.findUnique({ where: { id: accountId }, select: { ref: true, network: true, displayName: true, mode: true } });
  if (!account) return { ok: false, error: "Compte inconnu." };
  if (account.mode === mode) return { ok: false, error: "Ce compte est déjà dans ce mode." };
  if (mode === "delegated" && !opts.spgConnected) return { ok: false, error: "La SPG n'est pas raccordée (SPG_URL, SPG_TOKEN) : ce compte ne peut pas lui être confié." };
  const changed = await prisma.publishingAccount.updateMany({ where: { id: accountId, mode: account.mode }, data: { mode } });
  if (!changed.count) return { ok: false, error: "Le compte vient de changer : rechargez la page." };
  await prisma.actionLog.create({ data: { type: "publishing_mode_changed", payload: { account: account.ref, from: account.mode, to: mode, by: decidedBy } } });
  const name = `${NETWORK_NAME[account.network as PublishingNetwork] ?? account.network} « ${account.displayName} »`;
  return {
    ok: true,
    message: mode === "delegated"
      ? `${name} est confié à EBOS : ses prochaines publications attendent votre accord dans EBOS, et cette application n'y publie plus.`
      : `${name} est de nouveau publié par cette application (${MODE_LABEL.local}). Les publications déjà confiées à EBOS y restent.`,
  };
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
