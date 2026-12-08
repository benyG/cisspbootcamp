import type { Prisma } from "@prisma/client";

import { generatePostVisual } from "@/lib/admin-ops/content";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { linkedinStatus } from "@/lib/linkedin";
import { counted, resultsBy } from "@/lib/marketing/attribution";
import { CHANNELS, type Channel } from "@/lib/marketing/plan";
import { HEADLINE_MAX } from "@/lib/marketing/brand";
import { postResults } from "@/lib/marketing/data";
import { planPost } from "@/lib/marketing/schedule";
import { minimaxEnabled } from "@/lib/minimax";
import { sendEmail } from "@/lib/messaging/email";
import { reviewRequest } from "@/lib/mcp/validator";

import { type AutoMedia, type MediaPick, chooseMedia } from "./media";
import { type AutoReview, AUTO_PUBLISH_CHANNELS, PUBLISH_KEY, type PublishSettings, planDate, publishCandidates, publishSettingsSchema, resolvePublishSettings, screenPost } from "./publish";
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

export type PublishRun = { ok: true; skipped?: string; scheduled: number; ready?: number; escalated: number } | { ok: false; error: string };

export async function runAutoPublish(now = new Date()): Promise<PublishRun> {
  const settings = await loadPublishSettings();
  if (settings.mode !== "on") return { ok: true, skipped: "Publication autonome arrêtée.", scheduled: 0, escalated: 0 };
  const weekKey = cycleWeekKey(now);
  const cycle = await getCycle(weekKey);
  if (!cycle) return { ok: true, skipped: "Pas de cycle cette semaine.", scheduled: 0, escalated: 0 };
  if (cycle.mode !== "on") return { ok: true, skipped: "Cycle en essai : rien ne se publie seul.", scheduled: 0, escalated: 0 };
  const linkedinUp = (await linkedinStatus(now)).state === "connected";

  const scheduledThisWeek = (await autoPublished(weekKey, cycle)).filter((p) => p.review.decision !== "escalated").length;
  const candidates = publishCandidates(cycle.plan, cycleDay(now), settings, scheduledThisWeek);
  if (!candidates.length) return { ok: true, skipped: "Aucun post du plan à programmer.", scheduled: 0, escalated: 0 };

  const notes = new Map<string, string>();
  const scheduled: Array<{ day: Date; text: string; media: AutoMedia }> = [];
  const ready: Array<{ day: Date; text: string; media: AutoMedia; channel: string }> = [];
  const rowsCache = new Map<"cert" | "ia", Awaited<ReturnType<typeof mediaRows>>>();
  let escalated = 0;
  for (const item of candidates) {
    const postId = item.postIds!.at(-1)!;
    const post = await prisma.marketingPost.findUnique({ where: { id: postId }, select: { id: true, text: true, channel: true, publishedAt: true, linkedinUrn: true, scheduledFor: true, publishError: true, autoReview: true, visualBrief: true } });
    // Already handled by Ben or by an earlier run: his decision stays.
    if (!post || post.publishedAt || post.linkedinUrn || post.scheduledFor || post.publishError || post.autoReview) continue;
    const day = planDate(weekKey, item.day);
    const auto = (AUTO_PUBLISH_CHANNELS as readonly string[]).includes(post.channel);
    // LinkedIn disconnected: its posts wait (the integration alert tells Ben); WhatsApp ones are still made.
    if (auto && !linkedinUp) continue;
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
    const visual = await pickVisual(post.id, post.visualBrief, item.audience, scheduledThisWeek + scheduled.length, rowsCache);
    if (!visual.ok) {
      escalated++;
      notes.set(item.id, `À vous : ${visual.error} ; jamais de post sans visuel.`);
      await decide({ decision: "escalated", reason: `${visual.error} : jamais de post sans visuel.`, at: now.toISOString() });
      continue;
    }
    if (!auto) {
      await prisma.marketingPost.update({ where: { id: post.id }, data: { media: visual.pick.media } });
      ready.push({ day, text: post.text, media: visual.pick.media, channel: post.channel });
      notes.set(item.id, `Prêt à publier par vous sur ${CHANNELS[post.channel as Channel]?.label ?? post.channel} le ${dayFmt.format(day)} : texte et visuel dans votre file (relu par Claude : ${review.reason})`);
      await decide({ decision: "ready", reason: review.reason, at: now.toISOString(), day: day.toISOString().slice(0, 10), media: visual.pick.media, mediaWhy: visual.pick.why, test: visual.pick.test });
      continue;
    }
    const planned = await planPost(post.id, day, visual.imageId);
    if (!planned.ok) {
      escalated++;
      notes.set(item.id, `Non programmé : ${planned.error}`);
      await decide({ decision: "escalated", reason: planned.error, at: now.toISOString() });
      continue;
    }
    await prisma.marketingPost.update({ where: { id: post.id }, data: { media: visual.pick.media } });
    scheduled.push({ day, text: post.text, media: visual.pick.media });
    notes.set(item.id, `Programmé par le système pour ${dayFmt.format(day)}, ${visual.pick.media === "photo" ? "avec sa photo" : "avec sa vidéo"} (relu par Claude : ${review.reason})`);
    await decide({ decision: "scheduled", reason: review.reason, at: now.toISOString(), day: day.toISOString().slice(0, 10), media: visual.pick.media, mediaWhy: visual.pick.why, test: visual.pick.test });
  }

  // The plan's notes say what happened; the plan item stays « drafted » until the post goes out (measureCycle marks it done).
  if (notes.size) {
    const row = await prisma.weeklyCycle.findUnique({ where: { weekKey }, select: { plan: true } });
    const plan = ((row?.plan as unknown as PlanItem[]) ?? []).map((p) => (notes.has(p.id) ? { ...p, note: notes.get(p.id)!.slice(0, 300) } : p));
    await prisma.weeklyCycle.update({ where: { weekKey }, data: { plan: plan as unknown as Prisma.InputJsonValue } });
  }
  if (scheduled.length || ready.length) {
    const base = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
    const line = (s: { day: Date; text: string; media: AutoMedia }) => `• ${dayFmt.format(s.day)}, ${s.media === "photo" ? "avec photo" : "avec vidéo"} : « ${s.text.split("\n")[0]!.slice(0, 120)} »`;
    await sendEmail({
      to: env.ADMIN_EMAIL,
      subject: [scheduled.length ? `${scheduled.length} post(s) programmé(s)` : "", ready.length ? `${ready.length} prêt(s) à publier par vous` : ""].filter(Boolean).join(", "),
      text: [
        "Bonjour Ben,",
        "",
        "Ces posts du plan de la semaine ont passé les contrôles et la relecture de Claude ; chacun a son visuel.",
        ...(scheduled.length ? ["", "Programmés sur LinkedIn (ils partent seuls) :", ...scheduled.map(line), `Pour en retirer un avant son jour : ${base}/admin/marketing (« Déprogrammer »).`] : []),
        ...(ready.length ? ["", "Prêts à publier par vous (WhatsApp n’a pas de publication automatique) :", ...ready.map((r) => `${line(r)} (${CHANNELS[r.channel as Channel]?.label ?? r.channel})`), `Ils sont dans votre file d’actions : ${base}/admin`] : []),
        "",
        `Pour arrêter la publication autonome : ${base}/admin/cycle#publication`,
      ].join("\n"),
    }).catch(() => undefined);
  }
  return { ok: true, scheduled: scheduled.length, ready: ready.length, escalated };
}

/** The 90-day results by medium of an audience (what the choice of visual reads). */
async function mediaRows(audience: "cert" | "ia", now = new Date()) {
  return resultsBy((await postResults(audience, now)).filter(counted), "media");
}

/**
 * The visual a post goes out with (lot 5b): the one Ben already made if
 * any; otherwise the medium that brings more prospects, or the week's
 * test. A photo is drawn by MiniMax from the scene ChatGPT described; if
 * that fails, the post goes out as text and the note says so.
 */
async function pickVisual(postId: number, brief: string, audience: "cert" | "ia", index: number, cache: Map<"cert" | "ia", Awaited<ReturnType<typeof mediaRows>>>): Promise<{ ok: true; pick: MediaPick; imageId: number | null } | { ok: false; error: string }> {
  const existing = await prisma.marketingImage.findFirst({ where: { postId }, orderBy: { id: "desc" }, select: { id: true } });
  if (existing) return { ok: true, pick: { media: "photo", why: "Visuel déjà préparé pour ce post.", test: false }, imageId: existing.id };
  let scene = "";
  let headline = "";
  try {
    const v = JSON.parse(brief) as { scene?: string; onScreenText?: string };
    scene = (v.scene ?? "").trim().slice(0, 650);
    headline = (v.onScreenText ?? "").trim().slice(0, HEADLINE_MAX);
  } catch { /* no brief */ }
  if (!cache.has(audience)) cache.set(audience, await mediaRows(audience).catch(() => []));
  const available: AutoMedia[] = minimaxEnabled() && scene.length >= 15 ? ["photo"] : [];
  const pick = chooseMedia(cache.get(audience)!, index, available);
  // Never a post without its visual (Ben, 08/12): nothing to make, it waits for him.
  if (!pick) return { ok: false, error: minimaxEnabled() ? "Pas de scène décrite pour le visuel" : "MiniMax non configuré, aucun visuel possible" };
  const made = await generatePostVisual({ postId, scene, headline, keyword: "" }).catch(() => ({ ok: false as const, error: "génération interrompue" }));
  if (!made.ok || !made.images[0]) return { ok: false, error: `Visuel non produit (${made.ok ? "aucune image" : made.error})` };
  return { ok: true, pick, imageId: made.images[0].id };
}

/** Complete posts waiting for Ben to post them by hand (no API on their channel), for his queue. */
export async function readyPosts(now = new Date()): Promise<Array<{ postId: number; cohortId: number | null; channel: string; day: string; firstLine: string; media: string }>> {
  const weekKey = cycleWeekKey(now);
  const rows = await autoPublished(weekKey);
  const ids = rows.filter((r) => r.review.decision === "ready" && !r.publishedAt).map((r) => r.postId);
  if (!ids.length) return [];
  const posts = await prisma.marketingPost.findMany({ where: { id: { in: ids } }, select: { id: true, cohortId: true, channel: true, text: true, autoReview: true } });
  return posts.map((p) => { const r = p.autoReview as unknown as AutoReview; return { postId: p.id, cohortId: p.cohortId, channel: p.channel, day: r.day ?? "", firstLine: p.text.split("\n")[0]!.slice(0, 120), media: r.media ?? "photo" }; }).sort((a, b) => a.day.localeCompare(b.day));
}

/** The posts the system scheduled or left to Ben this week, for the cycle page. */
export async function autoPublished(weekKey: string, known?: CycleView | null): Promise<Array<{ postId: number; review: AutoReview; publishedAt: Date | null; scheduledFor: Date | null }>> {
  const cycle = known ?? (await getCycle(weekKey));
  const ids = cycle?.plan.flatMap((p) => p.postIds ?? []) ?? [];
  if (!ids.length) return [];
  const rows = await prisma.marketingPost.findMany({ where: { id: { in: ids } }, select: { id: true, autoReview: true, publishedAt: true, scheduledFor: true } });
  return rows.filter((r) => r.autoReview).map((r) => ({ postId: r.id, review: r.autoReview as unknown as AutoReview, publishedAt: r.publishedAt, scheduledFor: r.scheduledFor }));
}
