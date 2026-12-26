import { prisma } from "@/lib/db";
import { buildCampaignPlan, readCampaign } from "@/lib/campaign";
import { loadPublisher } from "@/lib/publishing/publisher";

import { type CalendarEvent, type CalendarView, articleEvents, groupByDay, planEvents, postEvents, rangeOf, within } from "./calendar";

/**
 * Loads what a cohort's campaign plans for a day, a week or a month (Ben,
 * 30/11): its posts (programmed, published, refused), and the dated actions
 * of its campaign plan. Read only; the page and the MCP tool share it.
 */

export type CohortCalendar = {
  cohort: { id: number; name: string; program: string };
  range: { from: string; to: string };
  events: CalendarEvent[];
  byDay: Map<string, CalendarEvent[]>;
  /** Drafts kept in the library with no day yet. */
  undated: number;
  /** The cohort has no campaign plan: only posts show. */
  hasPlan: boolean;
};

export async function loadCohortCalendar(cohortId: number, view: CalendarView, anchor: string): Promise<CohortCalendar | null> {
  const cohort = await prisma.cohort.findUnique({ where: { id: cohortId }, select: { id: true, name: true, program: true, startsAt: true, endsAt: true, targetSeats: true, capacity: true, campaign: true } });
  if (!cohort) return null;
  const range = rangeOf(view, anchor);
  const from = new Date(`${range.from}T00:00:00Z`);
  const to = new Date(`${range.to}T23:59:59Z`);
  const [posts, doneLogs, articles, { publisher }] = await Promise.all([
    prisma.marketingPost.findMany({
      where: { cohortId, OR: [{ scheduledFor: { gte: from, lte: to } }, { publishedAt: { gte: from, lte: to } }, { scheduledFor: null, publishedAt: null, linkedinUrn: null }] },
      select: { id: true, channel: true, topic: true, text: true, scheduledFor: true, publishedAt: true, publishError: true, linkedinUrn: true, spgMissionId: true, spgState: true },
      orderBy: { createdAt: "desc" },
      take: 400,
    }),
    prisma.actionLog.findMany({ where: { type: "campaign_done" }, select: { payload: true } }),
    // The blog of the cohort's site (CISSP and CC on one, IA on the other): its articles are part of the plan.
    prisma.blogPost.findMany({ where: { site: cohort.program === "ia" ? "ia" : "cissp", publishAt: { gte: from, lte: to } }, select: { id: true, title: true, status: true, publishAt: true, site: true }, take: 200 }).catch(() => []),
    loadPublisher(),
  ]);
  const campaign = readCampaign(cohort.campaign);
  const plan = campaign ? buildCampaignPlan({ program: cohort.program, startsAt: cohort.startsAt, endsAt: cohort.endsAt, goal: cohort.targetSeats ?? cohort.capacity }, campaign) : [];
  const done = new Set(doneLogs.map((l) => l.payload as { cohortId?: number; key?: string } | null).filter((p) => p?.cohortId === cohortId && p.key).map((p) => p!.key!));
  const fromPosts = postEvents(posts, publisher);
  const events = within([...fromPosts.events, ...articleEvents(articles, new Date()), ...planEvents(plan, done)], range);
  return { cohort: { id: cohort.id, name: cohort.name, program: cohort.program }, range, events, byDay: groupByDay(events), undated: fromPosts.undated, hasPlan: Boolean(campaign) };
}
