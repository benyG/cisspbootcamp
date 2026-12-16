import { decrypt, encrypt, loadKey } from "@/lib/crypto";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { base32Decode, matchStep, newSecret, otpauthUri } from "@/lib/totp";

import type { ApprovalState } from "./delegation";

/**
 * Ben's yes in the conversation (docs/VALIDATION-CONVERSATION.md §3): the
 * 6-digit code of the authenticator app on his phone. The secret exists
 * only there and here, sealed with the server's key (lib/crypto.ts,
 * GOOGLE_TOKEN_ENCRYPTION_KEY); no tool, answer or journal entry ever
 * carries it. A code serves once; five wrong codes in fifteen minutes lock
 * the code validation for thirty minutes.
 */

export const APPROVAL_KEY = "mcp-approval-totp";
export const MAX_FAILURES = 5;
export const FAILURE_WINDOW_MINUTES = 15;
export const LOCK_MINUTES = 30;
const ISSUER = "CISSP Bootcamp";

/** What is stored (site_settings): sealed secrets, never the clear text. */
export type ApprovalValue = {
  sealed?: string;
  pending?: string;
  enabledAt?: string;
  lastUsedStep?: number;
  failures?: string[];
  lockedUntil?: string;
};

/** Pure: whether the code validation can approve now. */
export function approvalState(value: ApprovalValue | null, now: Date): ApprovalState {
  if (!value?.sealed) return "off";
  if (value.lockedUntil && new Date(value.lockedUntil) > now) return "locked";
  return "on";
}

/** Pure: a wrong code counted; the fifth within the window locks. */
export function withFailure(value: ApprovalValue, now: Date): { value: ApprovalValue; locked: boolean } {
  const since = now.getTime() - FAILURE_WINDOW_MINUTES * 60_000;
  const failures = [...(value.failures ?? []).filter((f) => new Date(f).getTime() > since), now.toISOString()];
  if (failures.length >= MAX_FAILURES) return { value: { ...value, failures: [], lockedUntil: new Date(now.getTime() + LOCK_MINUTES * 60_000).toISOString() }, locked: true };
  return { value: { ...value, failures }, locked: false };
}

const key = () => loadKey(env.GOOGLE_TOKEN_ENCRYPTION_KEY);

async function read(): Promise<{ value: ApprovalValue | null; updatedAt: Date | null }> {
  const row = await prisma.siteSetting.findUnique({ where: { key: APPROVAL_KEY } });
  return { value: (row?.value as ApprovalValue | null) ?? null, updatedAt: row?.updatedAt ?? null };
}

/** Compare-and-set on the row's last change: two calls at once cannot both use one code. */
async function swap(updatedAt: Date | null, value: ApprovalValue): Promise<boolean> {
  if (!updatedAt) {
    try {
      await prisma.siteSetting.create({ data: { key: APPROVAL_KEY, value } });
      return true;
    } catch {
      return false;
    }
  }
  const out = await prisma.siteSetting.updateMany({ where: { key: APPROVAL_KEY, updatedAt }, data: { value } });
  return out.count === 1;
}

/** For the delegation page and the decider: on, off or locked, with its dates; never the secret. */
export async function approvalStatus(now = new Date()): Promise<{ state: ApprovalState; enabledAt: string | null; lockedUntil: string | null; enrolling: boolean }> {
  try {
    const { value } = await read();
    const state = approvalState(value, now);
    return { state, enabledAt: value?.enabledAt ?? null, lockedUntil: state === "locked" ? value!.lockedUntil! : null, enrolling: Boolean(value?.pending) };
  } catch {
    return { state: "off", enabledAt: null, lockedUntil: null, enrolling: false };
  }
}

/**
 * « Activer » or « Réinitialiser » (admin session only): a new secret,
 * shown once to Ben to scan. It replaces the current one only once Ben has
 * typed a first code from it (confirmEnrollment).
 */
export async function startEnrollment(account: string): Promise<{ secret: string; uri: string }> {
  const sealedKey = key();
  const secret = newSecret();
  for (let tries = 0; tries < 3; tries++) {
    const { value, updatedAt } = await read();
    if (await swap(updatedAt, { ...(value ?? {}), pending: encrypt(secret, sealedKey) })) return { secret, uri: otpauthUri(secret, account, ISSUER) };
  }
  throw new Error("Enregistrement concurrent : réessayez.");
}

/** The first code from the new secret: it becomes the one that approves. */
export async function confirmEnrollment(code: string, now = new Date()): Promise<{ ok: true } | { ok: false; error: string }> {
  const { value, updatedAt } = await read();
  if (!value?.pending) return { ok: false, error: "Aucune activation en cours : cliquez d’abord « Activer »." };
  const step = matchStep(base32Decode(decrypt(value.pending, key())), code.trim(), now, null);
  if (step === null) return { ok: false, error: "Code incorrect : vérifiez l’heure du téléphone et tapez le code affiché maintenant." };
  const next: ApprovalValue = { sealed: value.pending, enabledAt: now.toISOString(), lastUsedStep: step, failures: [] };
  if (!(await swap(updatedAt, next))) return { ok: false, error: "Enregistrement concurrent : réessayez." };
  await prisma.actionLog.create({ data: { type: "mcp_approval_enabled", payload: { at: now.toISOString(), renewed: Boolean(value.sealed) } } }).catch(() => undefined);
  return { ok: true };
}

/** « Désactiver »: the requests « Avec mon oui » then wait for Ben's click. */
export async function disableApproval(now = new Date()): Promise<void> {
  await prisma.siteSetting.deleteMany({ where: { key: APPROVAL_KEY } });
  await prisma.actionLog.create({ data: { type: "mcp_approval_disabled", payload: { at: now.toISOString() } } }).catch(() => undefined);
}

export type CodeCheck = { ok: true; step: number } | { ok: false; error: string; locked?: boolean };

/**
 * One code, used once: checked against the current and the previous step,
 * after the last step used. A wrong code is counted; the fifth in fifteen
 * minutes locks the validation for thirty minutes, journaled.
 */
export async function consumeApprovalCode(code: string, now = new Date()): Promise<CodeCheck> {
  for (let tries = 0; tries < 3; tries++) {
    const { value, updatedAt } = await read();
    const state = approvalState(value, now);
    if (state === "off") return { ok: false, error: "La validation par code n’est pas activée : Ben valide dans Admin › Prise MCP › Demandes." };
    if (state === "locked") return { ok: false, error: `Validation par code verrouillée jusqu’à ${value!.lockedUntil!.slice(11, 16)} UTC après des codes faux : Ben valide dans l’admin.`, locked: true };
    let secret: Buffer;
    try {
      secret = base32Decode(decrypt(value!.sealed!, key()));
    } catch (error) {
      console.error("[mcp] approval secret", error instanceof Error ? error.message : error);
      return { ok: false, error: "Secret de validation illisible côté serveur : Ben valide dans l’admin et réactive la validation par code." };
    }
    const step = matchStep(secret, code.trim(), now, value!.lastUsedStep ?? null);
    if (step !== null) {
      if (await swap(updatedAt, { ...value!, lastUsedStep: step, failures: [] })) return { ok: true, step };
      continue;
    }
    // Already used: the right code a second time, at or before the last step used.
    const reused = value!.lastUsedStep !== undefined && /^\d{6}$/.test(code.trim()) && matchStep(secret, code.trim(), now, null) !== null;
    const failed = withFailure(value!, now);
    if (!(await swap(updatedAt, failed.value))) continue;
    if (failed.locked) {
      await prisma.actionLog.create({ data: { type: "mcp_approval_locked", payload: { at: now.toISOString(), until: failed.value.lockedUntil } } }).catch(() => undefined);
      return { ok: false, error: `${MAX_FAILURES} codes faux en ${FAILURE_WINDOW_MINUTES} minutes : la validation par code est verrouillée ${LOCK_MINUTES} minutes. Ben valide dans l’admin.`, locked: true };
    }
    return { ok: false, error: reused ? "Ce code a déjà servi : demandez à Ben le code suivant (il change toutes les 30 secondes)." : "Code incorrect : rien n’a été fait. Demandez à Ben de relire le code affiché maintenant." };
  }
  return { ok: false, error: "Validation concurrente : réessayez dans un instant." };
}
