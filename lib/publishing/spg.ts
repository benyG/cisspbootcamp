import { createHash } from "node:crypto";

import { canonicalJson } from "@/lib/brand-kit/canonical";

import type { PublishingNetwork } from "./registry";

/**
 * Consumer side of the central Social Publishing Gateway (SPG, direction
 * 16/12, docs/EBOS-SPG-CENTRALISATION-2026-12-16.md). The SPG is the source
 * of truth for delegated accounts, their brand authorisations, Buffer,
 * calendar, queue, journal and results, and it executes delegated
 * publications itself, with no call back to this product. Here: the
 * interface this product will call, a simulated client for tests, and the
 * idempotency key EBOS defines.
 *
 * Not activated: spgClient() returns null until the SPG contracts are pinned
 * from EBOS (contracts/publication/, being corrected in EBOS #52/#56) and the
 * integration is validated. Field names follow those draft contracts and
 * will be aligned on the pin. No token, no secret, no network call here.
 */

export type SpgOutcome = "published" | "scheduled_at_provider" | "failed_retryable" | "failed_permanent" | "uncertain" | "cancelled" | "skipped_duplicate";

/** A delegated account as the SPG lists it for a brand: read, never stored here as authority. */
export type SpgDestination = { accountId: string; network: PublishingNetwork | "x"; displayName: string; authorizedBrands: string[] };

/** One target of a delegated publication: the product chooses it among the destinations the SPG authorises. */
export type SpgSubmission = {
  missionId: string;
  issuingBrand: string;
  targetId: string;
  accountId: string;
  network: PublishingNetwork | "x";
  content: { text: string; media: { kind: "video" | "image" | "document"; url: string; sha256: string } | null };
  /** Ben's validation; autonomous publication is never requested from here. */
  reviewMode: "draft_only" | "human_review";
};

export type SpgReceipt = { idempotencyKey: string; outcome: SpgOutcome | "accepted" | "refused"; reason?: string };

export interface SpgClient {
  /** The delegated accounts the SPG authorises for this brand. */
  destinations(brandId: string): Promise<SpgDestination[]>;
  /** Hands one target to the SPG; the same key twice is executed once (skipped_duplicate). */
  submit(submission: SpgSubmission): Promise<SpgReceipt>;
}

/** EBOS's key (contracts/publication/README.md): sha256("publication-idem.v1\n{mission}\n{target}\n{account}\n{content_sha256}"), content hashed as canonical JSON. */
export function idempotencyKey(s: Pick<SpgSubmission, "missionId" | "targetId" | "accountId" | "content">): string {
  const contentSha = createHash("sha256").update(canonicalJson(s.content), "utf8").digest("hex");
  return createHash("sha256").update(`publication-idem.v1\n${s.missionId}\n${s.targetId}\n${s.accountId}\n${contentSha}`, "utf8").digest("hex");
}

/** The live client: none until the SPG contracts are pinned and the integration validated (direction 16/12). */
export function spgClient(): SpgClient | null {
  return null;
}

/**
 * A simulated SPG for consumer tests: holds destinations and authorisations
 * as the SPG would, refuses a brand it does not authorise on an account,
 * and executes a key once.
 */
export function simulatedSpg(destinations: SpgDestination[]): SpgClient & { submitted: SpgSubmission[] } {
  const seen = new Set<string>();
  const submitted: SpgSubmission[] = [];
  return {
    submitted,
    async destinations(brandId) {
      return destinations.filter((d) => d.authorizedBrands.includes(brandId));
    },
    async submit(submission) {
      const key = idempotencyKey(submission);
      const account = destinations.find((d) => d.accountId === submission.accountId && d.network === submission.network);
      if (!account) return { idempotencyKey: key, outcome: "refused", reason: "Compte inconnu de la SPG." };
      if (!account.authorizedBrands.includes(submission.issuingBrand)) return { idempotencyKey: key, outcome: "refused", reason: "Marque non autorisée sur ce compte par la SPG." };
      if (seen.has(key)) return { idempotencyKey: key, outcome: "skipped_duplicate" };
      seen.add(key);
      submitted.push(submission);
      return { idempotencyKey: key, outcome: "accepted" };
    },
  };
}
