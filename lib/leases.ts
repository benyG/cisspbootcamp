import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";

/**
 * Short leases and once-only marks (EBOS lot 1, P0-1), kept in the existing
 * site_settings table: its primary key makes « create » atomic, so two cron
 * ticks, or a tick and Ben's click, cannot both take the same lease. No new
 * table, no migration. A lease has an end: a holder that dies with its
 * function stops blocking the next one once it expires.
 */

export type LeaseValue = { holder: string; expiresAt: string; note?: string; state?: string; [k: string]: unknown };

const PREFIX = "lease:";
/** site_settings.key is VARCHAR(64). */
const keyOf = (name: string) => {
  const key = `${PREFIX}${name}`;
  if (key.length > 64) throw new Error(`Nom de bail trop long : ${name}`);
  return key;
};

/** Pure: a lease value still holds at `now`. */
export function leaseHeld(value: unknown, now: Date): boolean {
  const v = value as Partial<LeaseValue> | null;
  return Boolean(v && typeof v.expiresAt === "string" && new Date(v.expiresAt).getTime() > now.getTime());
}

// Duck-typed: importing the Prisma runtime here would load .env before the callers (and tests) set theirs.
const isUnique = (e: unknown) => typeof e === "object" && e !== null && (e as { code?: unknown }).code === "P2002";

/**
 * Takes the lease `name` for `ttlMs`, or says who holds it. Atomic: the
 * first create wins; an expired lease is taken over only if nobody changed
 * it meanwhile (compare-and-set on its last update).
 */
export async function acquireLease(name: string, holder: string, ttlMs: number, now = new Date(), extra: Record<string, unknown> = {}): Promise<{ ok: true } | { ok: false; heldBy: LeaseValue }> {
  const key = keyOf(name);
  const value: LeaseValue = { ...extra, holder, expiresAt: new Date(now.getTime() + ttlMs).toISOString() };
  try {
    await prisma.siteSetting.create({ data: { key, value: value as Prisma.InputJsonValue } });
    return { ok: true };
  } catch (error) {
    if (!isUnique(error)) throw error;
  }
  const row = await prisma.siteSetting.findUnique({ where: { key } });
  if (!row) return acquireLease(name, holder, ttlMs, now, extra);
  if (leaseHeld(row.value, now)) return { ok: false, heldBy: row.value as unknown as LeaseValue };
  const taken = await prisma.siteSetting.updateMany({ where: { key, updatedAt: row.updatedAt }, data: { value: value as Prisma.InputJsonValue } });
  if (taken.count) return { ok: true };
  const again = await prisma.siteSetting.findUnique({ where: { key } });
  return { ok: false, heldBy: (again?.value ?? row.value) as unknown as LeaseValue };
}

/** Ends the lease if `holder` still holds it; with `keepMs`, keeps it that much longer instead (a back-off after a failure). */
export async function releaseLease(name: string, holder: string, opts: { keepMs?: number; now?: Date; note?: string; state?: string } = {}): Promise<void> {
  const key = keyOf(name);
  const row = await prisma.siteSetting.findUnique({ where: { key } });
  if (!row || (row.value as Partial<LeaseValue>)?.holder !== holder) return;
  if (opts.keepMs) {
    const now = opts.now ?? new Date();
    const value = { ...(row.value as object), expiresAt: new Date(now.getTime() + opts.keepMs).toISOString(), ...(opts.note ? { note: opts.note.slice(0, 300) } : {}), ...(opts.state ? { state: opts.state } : {}) };
    await prisma.siteSetting.updateMany({ where: { key, updatedAt: row.updatedAt }, data: { value: value as Prisma.InputJsonValue } });
    return;
  }
  await prisma.siteSetting.deleteMany({ where: { key, updatedAt: row.updatedAt } });
}

/** The lease as it stands, for a status page; null when free. */
export async function readLease(name: string, now = new Date()): Promise<LeaseValue | null> {
  const row = await prisma.siteSetting.findUnique({ where: { key: keyOf(name) } }).catch(() => null);
  return row && leaseHeld(row.value, now) ? (row.value as unknown as LeaseValue) : null;
}

/**
 * A once-only mark (`name` never taken twice while it stands): the pilot's
 * run of the day, a request already prepared. Returns false when the mark
 * exists; a stale mark is re-pointed by its caller (repointMark).
 */
export async function markOnce(name: string, value: Record<string, unknown>): Promise<boolean> {
  try {
    await prisma.siteSetting.create({ data: { key: keyOf(name), value: value as Prisma.InputJsonValue } });
    return true;
  } catch (error) {
    if (isUnique(error)) return false;
    throw error;
  }
}

export async function readMark(name: string): Promise<{ value: Record<string, unknown>; updatedAt: Date } | null> {
  const row = await prisma.siteSetting.findUnique({ where: { key: keyOf(name) } });
  return row ? { value: (row.value ?? {}) as Record<string, unknown>, updatedAt: row.updatedAt } : null;
}

/** Re-points a mark if it was not changed since it was read (compare-and-set). */
export async function repointMark(name: string, seenUpdatedAt: Date, value: Record<string, unknown>): Promise<boolean> {
  const r = await prisma.siteSetting.updateMany({ where: { key: keyOf(name), updatedAt: seenUpdatedAt }, data: { value: value as Prisma.InputJsonValue } });
  return r.count > 0;
}

/** The site_settings key of a mark: for a caller that writes it inside its own transaction. */
export const markKey = (name: string) => keyOf(name);

/** Several marks at once, by name (absent ones are left out). */
export async function readMarks(names: string[]): Promise<Map<string, Record<string, unknown>>> {
  if (!names.length) return new Map();
  const byKey = new Map(names.map((n) => [keyOf(n), n]));
  const rows = await prisma.siteSetting.findMany({ where: { key: { in: [...byKey.keys()] } } });
  return new Map(rows.map((r) => [byKey.get(r.key)!, (r.value ?? {}) as Record<string, unknown>]));
}

/** Sets a mark's value, creating it if needed (its owner only: after markOnce or repointMark succeeded). */
export async function setMark(name: string, value: Record<string, unknown>): Promise<void> {
  const key = keyOf(name);
  await prisma.siteSetting.upsert({ where: { key }, create: { key, value: value as Prisma.InputJsonValue }, update: { value: value as Prisma.InputJsonValue } });
}
