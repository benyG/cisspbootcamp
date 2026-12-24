import { z } from "zod";

/**
 * How long the studio's files stay in storage (direction, 23/12/2026: « la
 * plateforme ne va pas se transformer en un YouTube »):
 * - used by nothing: deleted for good after 14 days;
 * - published on the networks: deleted 7 days after the publication;
 * - a picture an article shows, even a draft: always kept.
 * Pure rules here; what reads the storage and the database, and deletes, is
 * media-retention-server.ts. Tested.
 *
 * The clock of a file starts at the first pass that finds it unused, and is
 * forgotten as soon as something needs it. The files already there when the
 * rule starts have the full unused delay from that day, published or not.
 */
export const RETENTION_DEFAULTS = { unusedDays: 14, postedDays: 7 };
export const RETENTION_DAYS_MAX = 90;
const days = z.coerce.number().int().min(1).max(RETENTION_DAYS_MAX);
export const retentionSchema = z.object({ unusedDays: days, postedDays: days });
export type RetentionSettings = z.infer<typeof retentionSchema>;

const DAY_MS = 86_400_000;

/**
 * The studio's own files, and only them: documents, replays, portraits, blog
 * covers and anything stored under another name are never looked at.
 */
const STUDIO_FILE = /^(marketing\/(animations|long|voices|stills|meta)|marketing-images|marketing-videos)\/[^/]+$/;
export const isStudioFile = (pathname: string) => STUDIO_FILE.test(pathname);

/** What a file is for: needed (why), published (when), or nothing (at: the last time it was worked on). */
export type MediaUse = { state: "kept"; why: string } | { state: "posted"; at: Date } | { state: "idle"; at: Date | null };
export const IDLE: MediaUse = { state: "idle", at: null };

/** Several uses of one file: one need keeps it, then the last publication counts, then the last work on it. */
export function mergeUses(uses: readonly MediaUse[]): MediaUse {
  const kept = uses.find((u) => u.state === "kept");
  if (kept) return kept;
  const latest = (list: readonly MediaUse[]) => list.reduce<Date | null>((max, u) => (u.state !== "kept" && u.at && (!max || u.at > max) ? u.at : max), null);
  const posted = uses.filter((u) => u.state === "posted");
  return posted.length ? { state: "posted", at: latest(posted)! } : { state: "idle", at: latest(uses) };
}

/** since: the first pass that found the file unused; uploadedAt: when it was stored. */
export type ClockEntry = { since: Date; uploadedAt: Date };
export type Clock = { launchedAt: Date; files: Map<string, ClockEntry> };

/** The clock after a pass over the stored files: running for those nothing needs, forgotten for the others and for those gone. */
export function nextClock(clock: Clock | null, files: ReadonlyArray<{ pathname: string; uploadedAt: Date }>, stateOf: (pathname: string) => MediaUse, now: Date): Clock {
  const next: Clock = { launchedAt: clock?.launchedAt ?? now, files: new Map() };
  for (const f of files) {
    if (stateOf(f.pathname).state === "kept") continue;
    next.files.set(f.pathname, { since: clock?.files.get(f.pathname)?.since ?? now, uploadedAt: f.uploadedAt });
  }
  return next;
}

/** Whether the publication took this very file: one made since was not published. */
const wasPosted = (use: MediaUse, entry: ClockEntry): use is { state: "posted"; at: Date } => use.state === "posted" && entry.uploadedAt <= use.at;

/** When a file goes, and for which reason; null when something needs it. */
export function deadline(use: MediaUse, entry: ClockEntry, settings: RetentionSettings, launchedAt: Date): { at: Date; posted: boolean } | null {
  if (use.state === "kept") return null;
  const posted = wasPosted(use, entry);
  const start = Math.max(entry.since.getTime(), use.at?.getTime() ?? 0);
  const due = start + (posted ? settings.postedDays : settings.unusedDays) * DAY_MS;
  const floor = entry.uploadedAt <= launchedAt ? launchedAt.getTime() + settings.unusedDays * DAY_MS : 0;
  return { at: new Date(Math.max(due, floor)), posted };
}

/** The clock as stored (site_settings): seconds, so that thousands of files stay small. */
const storedClock = z.object({ launchedAt: z.number().int().positive(), files: z.record(z.string(), z.tuple([z.number().int(), z.number().int()])) });
const seconds = (d: Date) => Math.floor(d.getTime() / 1000);
export const packClock = (c: Clock) => ({ launchedAt: seconds(c.launchedAt), files: Object.fromEntries([...c.files].map(([p, e]) => [p, [seconds(e.since), seconds(e.uploadedAt)]])) });
/** Throws on a clock it cannot read: nothing is deleted on a guess. */
export function unpackClock(value: unknown): Clock {
  const c = storedClock.parse(value);
  return { launchedAt: new Date(c.launchedAt * 1000), files: new Map(Object.entries(c.files).map(([p, [since, uploadedAt]]) => [p, { since: new Date(since * 1000), uploadedAt: new Date(uploadedAt * 1000) }])) };
}

type Board = { scenes?: Array<{ clip?: number | null; image?: number | null }>; cast?: number | null; voice?: { pathname?: string; lines?: Array<{ pathname: string } | null> } };

/** What a storyboard plays: its filmed plans, its pictures, its voice files. */
export function storyboardMedia(storyboard: string): { clips: number[]; images: number[]; voices: string[] } {
  const b = JSON.parse(storyboard) as Board;
  const scenes = b.scenes ?? [];
  return {
    clips: scenes.flatMap((s) => (s.clip ? [s.clip] : [])),
    images: [...scenes.flatMap((s) => (s.image ? [s.image] : [])), ...(b.cast ? [b.cast] : [])],
    voices: [b.voice?.pathname, ...(b.voice?.lines ?? []).map((l) => l?.pathname)].filter((p): p is string => Boolean(p)),
  };
}

/**
 * The storyboard once a file is gone: its words, plans and shot descriptions
 * stay. The plan plays without the clip or the picture (both can be made
 * again from its description); the voice is read again at the next render.
 */
export function withoutMedia(storyboard: string, gone: { clip?: number; image?: number; voice?: string }): string {
  const b = JSON.parse(storyboard) as Board;
  for (const s of b.scenes ?? []) {
    if (gone.clip && s.clip === gone.clip) delete s.clip;
    if (gone.image && s.image === gone.image) delete s.image;
  }
  if (gone.image && b.cast === gone.image) delete b.cast;
  if (gone.voice && storyboardMedia(storyboard).voices.includes(gone.voice)) delete b.voice;
  return JSON.stringify(b);
}
