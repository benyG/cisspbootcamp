import type { Prisma } from "@prisma/client";

import { ensureReview } from "@/lib/agents/review-server";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { automationRuns } from "@/lib/guardrails";
import { loadGuardrails } from "@/lib/guardrails-server";
import { CHANNELS, type Channel } from "@/lib/marketing/plan";
import { planPost } from "@/lib/marketing/schedule";
import { sendEmail } from "@/lib/messaging/email";

import { type AutoMedia, MEDIA_WORD } from "./media";
import { AUTO_PUBLISH_CHANNELS, type AutoReview, screenPost } from "./publish";
import { connectedChannels, loadPublishSettings, pickVisual } from "./publish-server";

/**
 * One post, from its text to its publication, for an agent (MCP
 * produce_and_schedule, 10/12): the same circuit as the autonomous
 * publication of the weekly cycle. The fixed checks, then the
 * review of that exact text; the visual (photo, video with voice-over and music, or
 * carousel) chosen and made; then the post is scheduled with it.
 *
 * Scheduling alone happens only within the autonomy Ben set in the control
 * tower (publication « Active », its guardrail on, the audience allowed,
 * the week's quota). Otherwise the post is made complete and waits for
 * Ben: the agent then tells him, or calls schedule_post once he agrees.
 *
 * A video takes a few minutes to render: the first call starts it and
 * answers « rendering »; calling again with the same post finishes it.
 */

export type ProduceInput = { postId: number; day: Date; media?: AutoMedia; voice?: boolean; clientName: string };
export type ProduceResult =
  | { ok: true; state: "scheduled" | "ready" | "made" | "rendering"; message: string; media?: AutoMedia; imageId?: number; animationId?: number }
  | { ok: false; error: string };

/** Log type of what an agent scheduled through this tool: the week's quota counts them. */
export const MCP_AUTOPUBLISH_LOG = "mcp_autopublish";

const WEEK_MS = 7 * 86_400_000;
const dayFmt = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

export async function produceAndSchedule(input: ProduceInput, now = new Date()): Promise<ProduceResult> {
  const post = await prisma.marketingPost.findUnique({
    where: { id: input.postId },
    select: { id: true, text: true, channel: true, visualBrief: true, publishedAt: true, linkedinUrn: true, scheduledFor: true, autoReview: true, cohort: { select: { program: true } } },
  });
  if (!post) return { ok: false, error: `Aucun post n°${input.postId}.` };
  if (post.publishedAt || post.linkedinUrn) return { ok: false, error: "Ce post est déjà publié." };
  if (post.scheduledFor) return { ok: false, error: "Ce post est déjà programmé : schedule_post (day null) le retire d'abord." };
  const audience = post.cohort?.program === "ia" ? "ia" : "cert";
  const auto = (AUTO_PUBLISH_CHANNELS as readonly string[]).includes(post.channel);
  const channelLabel = CHANNELS[post.channel as Channel]?.label ?? post.channel;

  // The autonomy Ben set (control tower) and the week's quota.
  const [settings, guardrails, lastWeek] = await Promise.all([
    loadPublishSettings(),
    loadGuardrails(),
    prisma.actionLog.count({ where: { type: MCP_AUTOPUBLISH_LOG, createdAt: { gte: new Date(now.getTime() - WEEK_MS) } } }),
  ]);
  const why =
    settings.mode !== "on" || !automationRuns(guardrails, "autoPublish") ? "la publication autonome n'est pas active dans Pilotage › Aujourd'hui"
    : !settings[audience] ? `la publication autonome n'est pas autorisée pour ${audience === "ia" ? "le Bâtisseur IA" : "les bootcamps CISSP et CC"}`
    : lastWeek >= settings.maxPerWeek ? `le quota de ${settings.maxPerWeek} post(s) programmés seuls par semaine est atteint`
    : null;
  const mayPublish = why === null;

  // Fixed checks, then the review of the text, before anything is spent on the visual.
  const stops = screenPost(post.text, audience);
  if (stops.length) return { ok: false, error: `À relire par Ben : ${stops.join(" ")}` };
  let reason = "";
  if (mayPublish) {
    // Free when this exact text was already approved (the team's circuit).
    const review = await ensureReview("post", post.id, { now });
    if (!review.ok) return { ok: false, error: review.error };
    if (!review.approved) return { ok: false, error: `La relecture n'approuve pas ce texte : ${review.reason}` };
    reason = review.reason;
  }

  // A video already under way for this post: wait for it rather than start another.
  // A final video still waiting for its MiniMax shots counts as under way too.
  const rendering = await prisma.marketingAnimation.findFirst({ where: { postId: post.id, OR: [{ status: "rendering" }, { status: "draft", autoRender: { not: null } }] }, orderBy: { id: "desc" }, select: { id: true } });
  if (rendering) return { ok: true, state: "rendering", animationId: rendering.id, message: `Vidéo n°${rendering.id} en production (plans filmés, voix off, montage). Rappelez produce_and_schedule avec ce post quand animations › get la dit prête.` };

  const visual = await pickVisual(post.id, post.visualBrief, { audience, media: input.media ?? "none" }, post.channel, 0, new Map(), { voice: input.voice ?? settings.voice });
  if (!visual.ok) return { ok: false, error: `${visual.error} : jamais de post sans visuel.` };
  const media = visual.pick.media;
  const dayKey = input.day.toISOString().slice(0, 10);
  if (visual.kind === "rendering") {
    if (mayPublish) await prisma.marketingPost.update({ where: { id: post.id }, data: { autoReview: { decision: "producing", reason, at: now.toISOString(), day: dayKey, media, mediaWhy: visual.pick.why, animationId: visual.animationId } as unknown as Prisma.InputJsonValue } });
    return { ok: true, state: "rendering", media, animationId: visual.animationId, message: `${media === "carousel" ? "Carrousel" : "Vidéo"} en production (quelques minutes). Rappelez produce_and_schedule avec ce post quand animations › get la dit prête.` };
  }
  const chosen = visual.kind === "photo" ? { imageId: visual.imageId } : { animationId: visual.animationId };
  await prisma.marketingPost.update({ where: { id: post.id }, data: { media } });
  if (!mayPublish) return { ok: true, state: "made", media, ...chosen, message: `Post complet, avec ${MEDIA_WORD[media]}, mais pas programmé : ${why}. Il attend Ben (schedule_post une fois qu'il l'a relu).` };

  const review = (decision: AutoReview["decision"]): Prisma.InputJsonValue => ({ decision, reason, at: now.toISOString(), day: dayKey, media, mediaWhy: visual.pick.why, ...("animationId" in chosen ? { animationId: chosen.animationId } : {}) }) as unknown as Prisma.InputJsonValue;
  if (!auto) {
    await prisma.marketingPost.update({ where: { id: post.id }, data: { autoReview: review("ready") } });
    return { ok: true, state: "ready", media, ...chosen, message: `${channelLabel} n'a pas de publication automatique : le post complet, avec ${MEDIA_WORD[media]}, est prêt pour Ben dans Marketing.` };
  }
  const up = (await connectedChannels(now))[post.channel];
  if (!up) return { ok: true, state: "made", media, ...chosen, message: `Post complet, avec ${MEDIA_WORD[media]}, mais ${channelLabel} n'est pas connecté : rien n'est programmé.` };

  const planned = await planPost(post.id, input.day, "imageId" in chosen ? chosen.imageId : null, "animationId" in chosen ? chosen.animationId : null);
  if (!planned.ok) return { ok: false, error: planned.error };
  await prisma.marketingPost.update({ where: { id: post.id }, data: { media, autoReview: review("scheduled") } });
  await prisma.actionLog.create({ data: { type: MCP_AUTOPUBLISH_LOG, payload: { postId: post.id, channel: post.channel, day: dayKey, media, by: input.clientName } } });
  const base = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  await sendEmail({
    to: env.ADMIN_EMAIL,
    subject: `Post programmé par un agent : ${channelLabel}, ${dayFmt.format(input.day)}`,
    text: ["Bonjour Ben,", "", `L'agent ${input.clientName} a programmé ce post pour ${dayFmt.format(input.day)} sur ${channelLabel}, avec ${MEDIA_WORD[media]}. Relecture : ${reason}`, "", `« ${post.text.split("\n")[0]!.slice(0, 160)} »`, "", `Pour le retirer avant son jour : ${base}/admin/marketing (« Déprogrammer »).`].join("\n"),
  }).catch(() => undefined);
  return { ok: true, state: "scheduled", media, ...chosen, message: `Programmé pour ${dayFmt.format(input.day)} sur ${channelLabel}, avec ${MEDIA_WORD[media]} (relu : ${reason}).` };
}
