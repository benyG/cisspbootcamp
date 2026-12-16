/**
 * Loop reliability (Ben, 09/12, lot 7). The autonomous loop (week's cycle,
 * daily review, autonomous publication, pilot, morning e-mail) once stood
 * still for days and nobody saw it: the GitHub workflow that wakes the site
 * every 15 minutes was failing, and only Vercel's daily cron ran.
 *
 * Pure part: where a wake-up comes from, whether the wake-ups are healthy,
 * and the « bulletin de santé » of the loop (one line per link, green,
 * orange or red) for the morning e-mail and the control tower. No I/O here;
 * the server side is lib/loop-health-server.ts. Tested in
 * tests/loop-health.test.ts.
 */

/** Ben can tune these. */
/** Without a frequent wake-up for this long, the 15-minute tick is considered stopped. */
export const WAKE_STALE_HOURS = 2;
/** Vercel's daily cron (vercel.json, 07:05 UTC): a pass older than this means it stopped too. */
export const DAILY_STALE_HOURS = 26;
/** A daily step (review, pilot) is judged one hour after its hour, so a slow tick is not « late ». */
export const DAILY_GRACE_HOURS = 1;
/** Production video: a render older than this, while renders are expected, turns orange. */
export const VIDEO_STALE_DAYS = 7;
/** Publication: nothing published for this long turns orange, then red. */
export const PUBLISH_WARN_DAYS = 3;
export const PUBLISH_FAIL_DAYS = 7;

const HOUR = 3_600_000;
const DAY = 86_400_000;

export const WAKE_SOURCES = ["github", "vercel", "other"] as const;
export type WakeSource = (typeof WAKE_SOURCES)[number];

/**
 * Who woke the site. Vercel's cron sends « vercel-cron/1.0 » as user agent;
 * the GitHub workflow adds ?source=github. Anything else (a manual call,
 * another pinger) counts as « other », a frequent tick too.
 */
export function wakeSourceOf(userAgent: string | null | undefined, sourceParam: string | null | undefined): WakeSource {
  if (/vercel-cron/i.test(userAgent ?? "")) return "vercel";
  if ((sourceParam ?? "").toLowerCase() === "github") return "github";
  return "other";
}

/** The last wake-up of each kind, as stored (SiteSetting « cron_wake »). ISO strings. */
export type WakeState = { lastAt: string | null; lastGithubAt: string | null; lastVercelAt: string | null; lastOtherAt: string | null };
export const EMPTY_WAKE: WakeState = { lastAt: null, lastGithubAt: null, lastVercelAt: null, lastOtherAt: null };

/** Reads what is stored, tolerating anything (old or empty value). */
export function resolveWake(raw: unknown): WakeState {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const iso = (v: unknown) => (typeof v === "string" && !Number.isNaN(Date.parse(v)) ? v : null);
  return { lastAt: iso(r.lastAt), lastGithubAt: iso(r.lastGithubAt), lastVercelAt: iso(r.lastVercelAt), lastOtherAt: iso(r.lastOtherAt) };
}

export function recordWake(state: WakeState, source: WakeSource, now: Date): WakeState {
  const at = now.toISOString();
  return { ...state, lastAt: at, ...(source === "github" ? { lastGithubAt: at } : source === "vercel" ? { lastVercelAt: at } : { lastOtherAt: at }) };
}

const ageMs = (iso: string | null, now: Date) => (iso ? now.getTime() - Date.parse(iso) : Infinity);
const latestIso = (...dates: Array<string | null>) => dates.filter((d): d is string => !!d).sort().pop() ?? null;

export type Verdict = "ok" | "warn" | "fail";

/**
 * Whether the site wakes up as it should.
 * ok: a frequent tick (the Cloudflare scheduler every 15 min, counted « other »; or GitHub) within WAKE_STALE_HOURS.
 * warn: only Vercel's daily pass arrives (the 15-minute scheduler does not run).
 * fail: no pass at all for longer than that.
 */
export function wakeVerdict(state: WakeState, now: Date): { verdict: Verdict; lastFrequentAt: string | null } {
  const lastFrequentAt = latestIso(state.lastGithubAt, state.lastOtherAt);
  if (ageMs(lastFrequentAt, now) <= WAKE_STALE_HOURS * HOUR) return { verdict: "ok", lastFrequentAt };
  if (ageMs(state.lastVercelAt, now) <= DAILY_STALE_HOURS * HOUR) return { verdict: "warn", lastFrequentAt };
  return { verdict: "fail", lastFrequentAt };
}

/** « il y a 3 h », « il y a 2 jours », « jamais ». */
export function ago(iso: string | Date | null, now: Date): string {
  if (!iso) return "jamais";
  const ms = now.getTime() - (typeof iso === "string" ? Date.parse(iso) : iso.getTime());
  const minutes = Math.max(0, Math.round(ms / 60_000));
  if (minutes < 60) return `il y a ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `il y a ${hours} h`;
  return `il y a ${Math.round(hours / 24)} jours`;
}

/** The exact steps to restart the 15-minute tick (French, for Ben). */
export const WAKE_FIX = [
  "dash.cloudflare.com › Workers & Pages › cisspbootcamp-scheduler › Settings › Triggers : la planification « */15 * * * * » doit être présente ; onglet Logs ou Cron Events : les derniers passages doivent être en succès.",
  "Même Worker › Settings › Variables and Secrets : APP_URL = https://www.cisspbootcamp.online et le secret CRON_TOKEN doivent exister.",
  "Vercel › projet cisspbootcamp › Settings › Environment Variables : CRON_EXTERNAL_SHA256 doit contenir l’empreinte SHA-256 du CRON_TOKEN du Worker (sinon le site répond 401 au Worker).",
  "En secours : github.com › dépôt cisspbootcamp › Actions › reminders › Run workflow lance un passage à la main.",
];

/* ------------------------------------------------------------------ */
/* Bulletin de santé de la boucle                                      */
/* ------------------------------------------------------------------ */

/** idle: switched off by Ben, or not yet due. Shown grey, never an alarm. */
export type LineState = "ok" | "warn" | "fail" | "idle";
export type BulletinLine = { key: string; label: string; state: LineState; detail: string };

export type BulletinInput = {
  now: Date;
  wake: WakeState;
  cycle: { mode: string; writtenThisWeek: boolean; hourUtc: number };
  review: { mode: string; lastDay: string | null; hourUtc: number };
  pilot: { mode: string; last: { startedAt: Date; status: string } | null; hourUtc: number };
  video: { configured: boolean; incident: boolean; lastRenderedAt: Date | null; lastFailedAt: Date | null };
  publish: { mode: string; incident: boolean; lastPublishedAt: Date | null; failedPending: number };
};

const dayKey = (d: Date) => d.toISOString().slice(0, 10);

/**
 * The day whose daily step should be done by now: today once its hour (plus
 * the grace) has passed, else yesterday.
 */
export function expectedDay(now: Date, hourUtc: number): string {
  const today = new Date(`${dayKey(now)}T00:00:00Z`);
  const due = today.getTime() + (hourUtc + DAILY_GRACE_HOURS) * HOUR;
  return dayKey(now.getTime() >= due ? today : new Date(today.getTime() - DAY));
}

const STATUS_FR: Record<string, string> = { done: "terminé", failed: "en échec", stopped: "arrêté à sa limite", running: "en cours" };

/** The loop, link by link. Pure. */
export function loopBulletin(i: BulletinInput): BulletinLine[] {
  const { now } = i;
  const lines: BulletinLine[] = [];

  // 1. The wake-up: without it, nothing below runs.
  const w = wakeVerdict(i.wake, now);
  lines.push({
    key: "wake",
    label: "Réveil automatique",
    state: w.verdict,
    detail:
      w.verdict === "ok"
        ? `toutes les 15 min, dernier passage ${ago(w.lastFrequentAt, now)}`
        : w.verdict === "warn"
          ? `seul le passage quotidien de Vercel arrive (15 min : ${ago(w.lastFrequentAt, now)}) : la boucle ne tourne qu’une fois par jour`
          : `aucun passage depuis ${ago(i.wake.lastAt, now).replace("il y a ", "")} : rien ne tourne`,
  });

  // 2. The week's cycle, written on Monday.
  const monday = (now.getUTCDay() + 6) % 7 === 0;
  if (i.cycle.mode === "off") lines.push({ key: "cycle", label: "Cycle de la semaine", state: "idle", detail: "arrêté" });
  else if (i.cycle.writtenThisWeek) lines.push({ key: "cycle", label: "Cycle de la semaine", state: "ok", detail: "écrit" });
  else if (monday && now.getUTCHours() < i.cycle.hourUtc + DAILY_GRACE_HOURS + 1) lines.push({ key: "cycle", label: "Cycle de la semaine", state: "idle", detail: "s’écrit ce matin" });
  else lines.push({ key: "cycle", label: "Cycle de la semaine", state: monday ? "warn" : "fail", detail: "pas encore écrit cette semaine" });

  // 3. The daily review (point du jour).
  const reviewDay = expectedDay(now, i.review.hourUtc);
  if (i.review.mode === "off" || i.cycle.mode === "off") lines.push({ key: "review", label: "Point du jour", state: "idle", detail: "arrêté" });
  else if (!i.cycle.writtenThisWeek) lines.push({ key: "review", label: "Point du jour", state: "idle", detail: "attend le cycle de la semaine" });
  else if (i.review.lastDay && i.review.lastDay >= reviewDay) lines.push({ key: "review", label: "Point du jour", state: "ok", detail: i.review.lastDay === dayKey(now) ? "fait aujourd’hui" : "fait hier, celui d’aujourd’hui suit" });
  else lines.push({ key: "review", label: "Point du jour", state: "fail", detail: i.review.lastDay ? `dernier le ${i.review.lastDay}` : "jamais fait" });

  // 4. The pilot's daily run.
  const pilotDay = expectedDay(now, i.pilot.hourUtc);
  const last = i.pilot.last;
  if (i.pilot.mode === "off") lines.push({ key: "pilot", label: "Pilote automatique", state: "idle", detail: "arrêté" });
  else if (!last || dayKey(last.startedAt) < pilotDay) lines.push({ key: "pilot", label: "Pilote automatique", state: "fail", detail: last ? `dernier passage ${ago(last.startedAt, now)}` : "jamais passé" });
  else {
    const when = dayKey(last.startedAt) === dayKey(now) ? "aujourd’hui" : "hier";
    const state: LineState = last.status === "done" ? "ok" : last.status === "running" ? "ok" : last.status === "stopped" ? "warn" : "fail";
    lines.push({ key: "pilot", label: "Pilote automatique", state, detail: `passé ${when}, ${STATUS_FR[last.status] ?? last.status}` });
  }

  // 5. Video production (headless render).
  const v = i.video;
  if (!v.configured) lines.push({ key: "video", label: "Production vidéo", state: "warn", detail: "rendu automatique non configuré : les MP4 se font à la main" });
  else if (v.incident || (v.lastFailedAt && (!v.lastRenderedAt || v.lastFailedAt > v.lastRenderedAt))) lines.push({ key: "video", label: "Production vidéo", state: "fail", detail: v.incident ? "rendu ou voix en erreur (voir Santé)" : `dernier rendu en échec ${ago(v.lastFailedAt, now)}` });
  else if (v.lastRenderedAt && now.getTime() - v.lastRenderedAt.getTime() <= VIDEO_STALE_DAYS * DAY) lines.push({ key: "video", label: "Production vidéo", state: "ok", detail: `dernière vidéo ${ago(v.lastRenderedAt, now)}` });
  else lines.push({ key: "video", label: "Production vidéo", state: "warn", detail: v.lastRenderedAt ? `aucune vidéo depuis ${ago(v.lastRenderedAt, now).replace("il y a ", "")}` : "aucune vidéo rendue pour l’instant" });

  // 6. Publication.
  const p = i.publish;
  const sincePost = p.lastPublishedAt ? now.getTime() - p.lastPublishedAt.getTime() : Infinity;
  if (p.mode === "off") lines.push({ key: "publish", label: "Publication", state: "idle", detail: "arrêtée" });
  else if (p.incident || p.failedPending > 0) lines.push({ key: "publish", label: "Publication", state: "fail", detail: p.failedPending > 0 ? `${p.failedPending} post${p.failedPending > 1 ? "s" : ""} en échec de publication` : "LinkedIn en erreur (voir Santé)" });
  else if (sincePost <= PUBLISH_WARN_DAYS * DAY) lines.push({ key: "publish", label: "Publication", state: "ok", detail: `dernier post ${ago(p.lastPublishedAt, now)}` });
  else lines.push({ key: "publish", label: "Publication", state: sincePost <= PUBLISH_FAIL_DAYS * DAY ? "warn" : "fail", detail: p.lastPublishedAt ? `aucun post depuis ${ago(p.lastPublishedAt, now).replace("il y a ", "")}` : "aucun post publié" });

  return lines;
}

export const LINE_DOT: Record<LineState, string> = { ok: "🟢", warn: "🟠", fail: "🔴", idle: "⚪" };

/** The worst state of the bulletin (idle lines do not count). */
export function bulletinWorst(lines: readonly BulletinLine[]): LineState {
  if (lines.some((l) => l.state === "fail")) return "fail";
  if (lines.some((l) => l.state === "warn")) return "warn";
  return lines.some((l) => l.state === "ok") ? "ok" : "idle";
}

/** Plain-text lines for the morning e-mail. */
export function bulletinText(lines: readonly BulletinLine[]): string[] {
  return lines.map((l) => `${LINE_DOT[l.state]} ${l.label} : ${l.detail}`);
}

/* ------------------------------------------------------------------ */
/* Daily dry run of the production chain (lot 7b)                      */
/* ------------------------------------------------------------------ */

export const WAKE_KEY = "cron_wake";
export const VOICE_PROBE_KEY = "voice_probe";
/** The one sentence MiniMax reads once a day at most: a few characters, a fraction of a cent. */
export const VOICE_PROBE_TEXT = "Test.";

/** The last voice test, as stored. ok null: a test is running. */
/** `setting`: the voice and model the test was made with; a different setting is tested again at once. */
export type VoiceProbe = { day: string; at: string; ok: boolean | null; error: string | null; setting?: string };

export function resolveVoiceProbe(raw: unknown): VoiceProbe | null {
  const r = (raw && typeof raw === "object" ? raw : null) as Record<string, unknown> | null;
  if (!r || typeof r.day !== "string" || typeof r.at !== "string") return null;
  return { day: r.day, at: r.at, ok: typeof r.ok === "boolean" ? r.ok : null, error: typeof r.error === "string" ? r.error : null, ...(typeof r.setting === "string" ? { setting: r.setting } : {}) };
}

/** At most one voice test per UTC day; a test stuck « running » for an hour may be redone. */
export function voiceProbeDue(last: VoiceProbe | null, now: Date, setting?: string): boolean {
  if (!last || last.day !== dayKey(now)) return true;
  // Ben changed the voice or the model: the old result says nothing about the new one (11/12).
  if (setting !== undefined && last.setting !== setting) return true;
  // A failure is tried again each hour (Ben fixes the setting, the page turns green without waiting for tomorrow).
  return last.ok !== true && now.getTime() - Date.parse(last.at) > HOUR;
}

/** The AI budget of the month: warn from 80 %, fail at 100 % (calls are then blocked). */
export const BUDGET_WARN_SHARE = 0.8;
export function budgetVerdict(spentUsd: number, budgetUsd: number): { verdict: Verdict; pct: number } {
  const pct = budgetUsd > 0 ? Math.round((spentUsd / budgetUsd) * 100) : 100;
  // Same rule as aiBudgetGate (lib/ai-usage-server.ts): no call starts once spent >= budget.
  if (spentUsd >= budgetUsd) return { verdict: "fail", pct };
  return { verdict: spentUsd >= budgetUsd * BUDGET_WARN_SHARE ? "warn" : "ok", pct };
}
