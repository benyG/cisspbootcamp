import type { PlanAction } from "@/lib/campaign";
import type { Publisher } from "@/lib/publishing/publisher";
import { spgLine } from "@/lib/publishing/spg-post-state";

/**
 * The communication calendar (Ben, 30/11): what a campaign plans, day by day,
 * as in Outlook: a day, a week (Monday first) or a month, navigable. Pure:
 * dates (days are UTC « AAAA-MM-JJ », like the daily cron), the grids, and the
 * events from the posts and the campaign plan. Tested.
 */

export const VIEWS = ["jour", "semaine", "mois"] as const;
export type CalendarView = (typeof VIEWS)[number];
export const VIEW_LABEL: Record<CalendarView, string> = { jour: "Jour", semaine: "Semaine", mois: "Mois" };

const DAY_MS = 86_400_000;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export const isoDay = (d: Date): string => d.toISOString().slice(0, 10);
const at = (day: string): Date => new Date(`${day}T00:00:00Z`);

/** A valid day from the URL, else the fallback (today). */
export function parseDay(value: string | undefined, fallback: Date): string {
  if (value && DAY.test(value) && !Number.isNaN(at(value).getTime()) && isoDay(at(value)) === value) return value;
  return isoDay(fallback);
}

export function parseView(value: string | undefined): CalendarView {
  return (VIEWS as readonly string[]).includes(value ?? "") ? (value as CalendarView) : "semaine";
}

export const addDays = (day: string, n: number): string => isoDay(new Date(at(day).getTime() + n * DAY_MS));

/** The Monday of the week of `day`. */
export function weekStart(day: string): string {
  const dow = (at(day).getUTCDay() + 6) % 7; // Monday = 0
  return addDays(day, -dow);
}

/** The 1st of the month shifted by `n` months. */
export function addMonths(day: string, n: number): string {
  const d = at(day);
  return isoDay(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1)));
}

/** Previous / next period: a day, 7 days, or a month. */
export function step(view: CalendarView, day: string, delta: -1 | 1): string {
  if (view === "jour") return addDays(day, delta);
  if (view === "semaine") return addDays(day, 7 * delta);
  return addMonths(day, delta);
}

/** Every day shown for a view, in weeks of seven (Monday first); a month fills its first and last weeks. */
export function gridWeeks(view: CalendarView, day: string): string[][] {
  if (view === "jour") return [[day]];
  if (view === "semaine") {
    const start = weekStart(day);
    return [Array.from({ length: 7 }, (_, i) => addDays(start, i))];
  }
  const first = addMonths(day, 0);
  const last = addDays(addMonths(day, 1), -1);
  const weeks: string[][] = [];
  for (let start = weekStart(first); start <= last; start = addDays(start, 7)) weeks.push(Array.from({ length: 7 }, (_, i) => addDays(start, i)));
  return weeks;
}

export function rangeOf(view: CalendarView, day: string): { from: string; to: string } {
  const weeks = gridWeeks(view, day);
  return { from: weeks[0]![0]!, to: weeks.at(-1)!.at(-1)! };
}

const fmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", ...opts });
export const dayName = (day: string, style: "long" | "short" = "long"): string => fmt({ weekday: style }).format(at(day));
export const dayLong = (day: string): string => fmt({ weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(at(day));
export const dayMonth = (day: string): string => fmt({ day: "numeric", month: "short" }).format(at(day));

/** The title of the period: « lundi 30 novembre 2026 », « 30 nov. – 6 déc. 2026 », « novembre 2026 ». */
export function periodTitle(view: CalendarView, day: string): string {
  if (view === "jour") return dayLong(day);
  if (view === "mois") return fmt({ month: "long", year: "numeric" }).format(at(day));
  const start = weekStart(day);
  return `${dayMonth(start)} – ${dayMonth(addDays(start, 6))} ${at(addDays(start, 6)).getUTCFullYear()}`;
}

// --- Events ---------------------------------------------------------------

export const EVENT_KINDS = ["post_published", "post_failed", "post_planned", "blog_published", "blog_planned", "plan_validate", "plan_auto", "plan_measure", "milestone"] as const;
export type EventKind = (typeof EVENT_KINDS)[number];

export const EVENT_LABEL: Record<EventKind, string> = {
  post_published: "Publié",
  post_failed: "À reprendre",
  post_planned: "Post programmé",
  blog_published: "Article en ligne",
  blog_planned: "Article prévu",
  plan_validate: "À valider par vous",
  plan_auto: "Automatique",
  plan_measure: "Point de mesure",
  milestone: "Jalon",
};

export type CalendarEvent = {
  key: string;
  day: string;
  kind: EventKind;
  title: string;
  /** Who or what does it: a channel, a playbook, a tool. */
  by?: string;
  detail?: string;
  href?: string;
  /** A post's id, so an agent can read it whole (post_details) and edit it. */
  postId?: number;
  /** A plan action Ben ticked, or a post that went out. */
  done?: boolean;
};

/** A blog article with a day (lib/blog.ts): online, programmed, or planned while still a draft. */
export type CalendarArticle = { id: number; title: string; status: string; publishAt: Date | null; site: string };

const ARTICLE_STATUS: Record<string, string> = { draft: "brouillon", review: "à relire", scheduled: "programmé", published: "publié" };

/** The blog articles of the period (Ben, 11/12: the blog is part of the communication plan). */
export function articleEvents(articles: readonly CalendarArticle[], now: Date): CalendarEvent[] {
  return articles.flatMap((a) => {
    if (!a.publishAt) return [];
    const online = (a.status === "scheduled" || a.status === "published") && a.publishAt.getTime() <= now.getTime();
    return [{ key: `blog-${a.id}`, day: isoDay(a.publishAt), kind: online ? ("blog_published" as const) : ("blog_planned" as const), title: a.title, by: "Blog", detail: online ? undefined : `Article ${ARTICLE_STATUS[a.status] ?? a.status}`, href: `/admin/blog/${a.id}`, done: online || undefined }];
  });
}

export type CalendarPost = { id: number; channel: string; topic: string | null; text: string; scheduledFor: Date | null; publishedAt: Date | null; publishError: string | null; linkedinUrn: string | null; spgMissionId?: string | null; spgState?: unknown };

const CHANNEL_NAME: Record<string, string> = { linkedin: "LinkedIn", whatsapp_status: "Statut WhatsApp", whatsapp_group: "Groupe WhatsApp", tiktok: "TikTok" };
export const channelName = (c: string): string => CHANNEL_NAME[c] ?? c;

const firstLine = (text: string): string => text.split("\n").find((l) => l.trim())?.trim().slice(0, 120) ?? "";

/** Posts become events: published on their day, planned on theirs, with where each one is with EBOS; one that did not go out stays red on its day. Drafts have no day. */
export function postEvents(posts: readonly CalendarPost[], publisher: Publisher = "site"): { events: CalendarEvent[]; undated: number } {
  const events: CalendarEvent[] = [];
  let undated = 0;
  for (const p of posts) {
    const title = p.topic?.split("\n")[0]?.trim() || firstLine(p.text);
    const detail = [firstLine(p.text) !== title ? firstLine(p.text) : null, spgLine(p, publisher)].filter(Boolean).join(" · ") || undefined;
    const common = { postId: p.id, by: channelName(p.channel), href: "/admin/marketing?onglet=publications", detail };
    if (p.publishedAt || p.linkedinUrn) {
      const when = p.publishedAt ?? p.scheduledFor;
      if (when) events.push({ key: `post-${p.id}`, day: isoDay(when), kind: "post_published", title, done: true, ...common });
    } else if (p.scheduledFor) {
      events.push({ key: `post-${p.id}`, day: isoDay(p.scheduledFor), kind: p.publishError ? "post_failed" : "post_planned", title, ...common, ...(p.publishError ? { detail: p.publishError } : {}) });
    } else undated++;
  }
  return { events, undated };
}

const PLAN_KIND: Record<PlanAction["kind"], EventKind> = { auto: "plan_auto", validate: "plan_validate", measure: "plan_measure", milestone: "milestone" };

/** The campaign plan's actions become events; ticked ones are marked done. */
export function planEvents(plan: readonly PlanAction[], done: ReadonlySet<string>): CalendarEvent[] {
  return plan.map((a) => ({ key: `plan-${a.key}`, day: isoDay(a.date), kind: PLAN_KIND[a.kind], title: a.text, by: a.by, detail: a.note, href: a.href, done: a.kind === "validate" ? done.has(a.key) : undefined }));
}

/** Events by day, most important first inside a day (published, refused, planned, then the plan). */
export function groupByDay(events: readonly CalendarEvent[]): Map<string, CalendarEvent[]> {
  const out = new Map<string, CalendarEvent[]>();
  for (const e of events) out.set(e.day, [...(out.get(e.day) ?? []), e]);
  for (const list of out.values()) list.sort((a, b) => EVENT_KINDS.indexOf(a.kind) - EVENT_KINDS.indexOf(b.kind) || a.title.localeCompare(b.title, "fr"));
  return out;
}

export function within(events: readonly CalendarEvent[], range: { from: string; to: string }): CalendarEvent[] {
  return events.filter((e) => e.day >= range.from && e.day <= range.to);
}
