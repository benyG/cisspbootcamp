import { z } from "zod";

import { prisma } from "@/lib/db";

import type { OpResult } from "@/lib/admin-ops/leads";

/**
 * Who publishes on the social networks: one switch for the whole site
 * (Admin › Marques, Ben 26/12/2026). EBOS, through its Social Publishing
 * Gateway, by default: every network, every brand, every path (scheduled
 * posts, immediate publication, studio videos). This site's own connectors
 * are the backup behind the other value. The gate (lib/publishing/gate.ts)
 * reads it before anything else and never passes from one to the other by
 * itself: when EBOS does not answer, the publication waits.
 */
export const PUBLISHERS = ["ebos", "site"] as const;
export type Publisher = (typeof PUBLISHERS)[number];
export const PUBLISHER_LABEL: Record<Publisher, string> = { ebos: "EBOS (SPG)", site: "Ce site (secours)" };

export const PUBLISHER_KEY = "publishing-publisher";
/** The hour (Montréal) a scheduled post is asked to EBOS for: a post has a day, never an hour. */
export const DEFAULT_PUBLISH_HOUR = 12;
export const PUBLISH_ZONE = "America/Toronto";

const publisher = z.enum(PUBLISHERS);
const hour = z.number().int().min(0).max(23);
export type PublisherSettings = { publisher: Publisher; hour: number };

/** The stored value; never set, or unreadable as such: EBOS. Pure. */
export function resolvePublisher(value: unknown): PublisherSettings {
  const v = (value ?? {}) as { publisher?: unknown; hour?: unknown };
  const who = publisher.safeParse(v.publisher);
  const at = hour.safeParse(v.hour);
  return { publisher: who.success ? who.data : "ebos", hour: at.success ? at.data : DEFAULT_PUBLISH_HOUR };
}

/** Throws when the database does not answer: the callers then publish nothing. */
export async function loadPublisher(): Promise<PublisherSettings> {
  return resolvePublisher((await prisma.siteSetting.findUnique({ where: { key: PUBLISHER_KEY } }))?.value);
}

export const publisherChangeSchema = z.object({ publisher: publisher.optional(), hour: hour.optional() });

/** The administrator's choice, journaled. Applied from the next publication; what EBOS already holds stays with EBOS. */
export async function savePublisher(change: z.infer<typeof publisherChangeSchema>, by: string, now = new Date()): Promise<OpResult> {
  const before = await loadPublisher();
  const next: PublisherSettings = { publisher: change.publisher ?? before.publisher, hour: change.hour ?? before.hour };
  if (next.publisher === before.publisher && next.hour === before.hour) return { ok: true, message: "Déjà réglé ainsi." };
  await prisma.siteSetting.upsert({ where: { key: PUBLISHER_KEY }, create: { key: PUBLISHER_KEY, value: next }, update: { value: next } });
  await prisma.actionLog.create({ data: { type: "publishing_publisher_changed", payload: { from: before, to: next, by, at: now.toISOString() } } }).catch(() => undefined);
  if (next.publisher === before.publisher) return { ok: true, message: `Heure de publication : ${next.hour} h (Montréal), pour les prochaines remises à EBOS.` };
  return {
    ok: true,
    message:
      next.publisher === "ebos"
        ? "EBOS publie désormais sur tous les réseaux. Les posts programmés lui sont remis aux prochains passages."
        : "Ce site publie désormais lui-même. Ce qu'EBOS a déjà reçu reste chez EBOS et n'est pas publié une seconde fois.",
  };
}

/** The instant a post planned for a day (kept at 00:00 UTC) is published: that day at the set hour, in Montréal. Pure. */
export function publicationTime(day: Date, hourOfDay: number): Date {
  const wall = Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), hourOfDay);
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: PUBLISH_ZONE, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit" }).formatToParts(new Date(wall));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const shown = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"));
  return new Date(wall + (wall - shown));
}
