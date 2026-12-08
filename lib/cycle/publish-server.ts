import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { linkedinStatus } from "@/lib/linkedin";
import { planPost } from "@/lib/marketing/schedule";
import { sendEmail } from "@/lib/messaging/email";
import { reviewRequest } from "@/lib/mcp/validator";

import { type AutoReview, PUBLISH_KEY, type PublishSettings, planDate, publishCandidates, publishSettingsSchema, resolvePublishSettings, screenPost } from "./publish";
import { type PlanItem, cycleDay, cycleWeekKey } from "./rules";
import { type CycleView, getCycle } from "./server";

/**
 * Autonomous publication (lot 5a), server side. Once a day, after the
 * morning review: the plan's written LinkedIn posts due later this week
 * pass the fixed checks, then Claude's validator (it reads, it never
 * writes); approved, they are scheduled for their day and the existing
 * daily publication sends them. Ben gets one e-mail listing them and can
 * take any off the plan until its day. A post it looked at once is never
 * looked at again: Ben's « Déprogrammer » stays his decision.
 */

export async function loadPublishSettings(): Promise<PublishSettings> {
  const row = await prisma.siteSetting.findUnique({ where: { key: PUBLISH_KEY } }).catch(() => null);
  return resolvePublishSettings(row?.value);
}

export async function savePublishSettings(value: unknown): Promise<PublishSettings> {
  const parsed = publishSettingsSchema.parse(value);
  await prisma.siteSetting.upsert({ where: { key: PUBLISH_KEY }, create: { key: PUBLISH_KEY, value: parsed }, update: { value: parsed } });
  return parsed;
}

const dayFmt = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

export type PublishRun = { ok: true; skipped?: string; scheduled: number; escalated: number } | { ok: false; error: string };

export async function runAutoPublish(now = new Date()): Promise<PublishRun> {
  const settings = await loadPublishSettings();
  if (settings.mode !== "on") return { ok: true, skipped: "Publication autonome arrêtée.", scheduled: 0, escalated: 0 };
  const weekKey = cycleWeekKey(now);
  const cycle = await getCycle(weekKey);
  if (!cycle) return { ok: true, skipped: "Pas de cycle cette semaine.", scheduled: 0, escalated: 0 };
  if (cycle.mode !== "on") return { ok: true, skipped: "Cycle en essai : rien ne se publie seul.", scheduled: 0, escalated: 0 };
  const linkedin = await linkedinStatus(now);
  if (linkedin.state !== "connected") return { ok: true, skipped: "LinkedIn n’est pas connecté.", scheduled: 0, escalated: 0 };

  const scheduledThisWeek = (await autoPublished(weekKey, cycle)).filter((p) => p.review.decision === "scheduled").length;
  const candidates = publishCandidates(cycle.plan, cycleDay(now), settings, scheduledThisWeek);
  if (!candidates.length) return { ok: true, skipped: "Aucun post du plan à programmer.", scheduled: 0, escalated: 0 };

  const notes = new Map<string, string>();
  const scheduled: Array<{ day: Date; text: string }> = [];
  let escalated = 0;
  for (const item of candidates) {
    const postId = item.postIds!.at(-1)!;
    const post = await prisma.marketingPost.findUnique({ where: { id: postId }, select: { id: true, text: true, channel: true, publishedAt: true, linkedinUrn: true, scheduledFor: true, publishError: true, autoReview: true } });
    // Already handled by Ben or by an earlier run: his decision stays.
    if (!post || post.channel !== "linkedin" || post.publishedAt || post.linkedinUrn || post.scheduledFor || post.publishError || post.autoReview) continue;
    const day = planDate(weekKey, item.day);
    const decide = async (review: AutoReview) => {
      await prisma.marketingPost.update({ where: { id: post.id }, data: { autoReview: review as unknown as Prisma.InputJsonValue } });
      await prisma.actionLog.create({ data: { type: "cycle_autopublish", payload: { weekKey, itemId: item.id, postId: post.id, ...review } } });
    };

    const stops = screenPost(post.text, item.audience);
    if (stops.length) {
      escalated++;
      notes.set(item.id, `À relire par vous : ${stops.join(" ")}`);
      await decide({ decision: "escalated", reason: stops.join(" "), at: now.toISOString() });
      continue;
    }
    const review = await reviewRequest({
      kindLabel: "Publication LinkedIn autonome",
      summary: `Publier sur LinkedIn le ${dayFmt.format(day)}, sans relecture de Ben, ce post écrit pour ${item.audience === "ia" ? "le Bâtisseur IA (Ben n'est jamais nommé)" : "les bootcamps CISSP et CC de Ben"}, action « ${item.title} » du plan de la semaine.`,
      payload: { texte: post.text, jour: day.toISOString().slice(0, 10), public: item.audience, sujet: item.topic },
      clientName: "Cycle de la semaine",
    });
    if (review.decision !== "approve") {
      escalated++;
      notes.set(item.id, `À relire par vous (Claude) : ${review.reason}`);
      await decide({ decision: "escalated", reason: review.reason, at: now.toISOString() });
      continue;
    }
    const image = await prisma.marketingImage.findFirst({ where: { postId: post.id }, orderBy: { id: "desc" }, select: { id: true } });
    const planned = await planPost(post.id, day, image?.id ?? null);
    if (!planned.ok) {
      escalated++;
      notes.set(item.id, `Non programmé : ${planned.error}`);
      await decide({ decision: "escalated", reason: planned.error, at: now.toISOString() });
      continue;
    }
    scheduled.push({ day, text: post.text });
    notes.set(item.id, `Programmé par le système pour ${dayFmt.format(day)} (relu par Claude : ${review.reason})`);
    await decide({ decision: "scheduled", reason: review.reason, at: now.toISOString(), day: day.toISOString().slice(0, 10) });
  }

  // The plan's notes say what happened; the plan item stays « drafted » until the post goes out (measureCycle marks it done).
  if (notes.size) {
    const row = await prisma.weeklyCycle.findUnique({ where: { weekKey }, select: { plan: true } });
    const plan = ((row?.plan as unknown as PlanItem[]) ?? []).map((p) => (notes.has(p.id) ? { ...p, note: notes.get(p.id)!.slice(0, 300) } : p));
    await prisma.weeklyCycle.update({ where: { weekKey }, data: { plan: plan as unknown as Prisma.InputJsonValue } });
  }
  if (scheduled.length) {
    const base = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
    await sendEmail({
      to: env.ADMIN_EMAIL,
      subject: `${scheduled.length} post${scheduled.length > 1 ? "s" : ""} LinkedIn programmé${scheduled.length > 1 ? "s" : ""} par le système`,
      text: [
        "Bonjour Ben,",
        "",
        `Le système a programmé ${scheduled.length > 1 ? "ces posts" : "ce post"} du plan de la semaine. ${scheduled.length > 1 ? "Ils ont" : "Il a"} passé les contrôles et la relecture de Claude.`,
        "",
        ...scheduled.flatMap((s) => [`• ${dayFmt.format(s.day)} : « ${s.text.split("\n")[0]!.slice(0, 120)} »`]),
        "",
        `Pour en retirer un avant son jour : ${base}/admin/marketing (bouton « Déprogrammer »).`,
        `Pour arrêter la publication autonome : ${base}/admin/cycle#publication`,
      ].join("\n"),
    }).catch(() => undefined);
  }
  return { ok: true, scheduled: scheduled.length, escalated };
}

/** The posts the system scheduled or left to Ben this week, for the cycle page. */
export async function autoPublished(weekKey: string, known?: CycleView | null): Promise<Array<{ postId: number; review: AutoReview; publishedAt: Date | null; scheduledFor: Date | null }>> {
  const cycle = known ?? (await getCycle(weekKey));
  const ids = cycle?.plan.flatMap((p) => p.postIds ?? []) ?? [];
  if (!ids.length) return [];
  const rows = await prisma.marketingPost.findMany({ where: { id: { in: ids } }, select: { id: true, autoReview: true, publishedAt: true, scheduledFor: true } });
  return rows.filter((r) => r.autoReview).map((r) => ({ postId: r.id, review: r.autoReview as unknown as AutoReview, publishedAt: r.publishedAt, scheduledFor: r.scheduledFor }));
}
