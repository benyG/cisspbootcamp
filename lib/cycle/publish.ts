import { z } from "zod";

import type { PlanItem } from "./rules";

/**
 * Autonomous publication (Ben, 08/12, lot 5a, completed in 5b): the
 * week's plan posts that ChatGPT wrote no longer wait for Ben's reading
 * when they fit the perimeter. Each one passes fixed checks (below), then
 * Claude's validator; if both agree, the system makes its visual (never a
 * post without one) and, on LinkedIn, schedules it for its day at least a
 * day ahead so Ben can take it off; on WhatsApp, which has no publishing
 * API, the complete post waits in Ben's queue, ready to post. Anything
 * else waits for him to read. Pure. Tested.
 */

export const PUBLISH_KEY = "cycle_publish";
export const PUBLISH_MODES = ["off", "on"] as const;
export type PublishMode = (typeof PUBLISH_MODES)[number];
export const PUBLISH_MODE_LABEL: Record<PublishMode, string> = {
  off: "Arrêtée : chaque post attend votre relecture",
  on: "Active : les posts du plan qui passent les contrôles sont programmés seuls",
};

export const publishSettingsSchema = z.object({
  mode: z.enum(PUBLISH_MODES).default("off"),
  /** Posts the system may schedule on its own in a week. */
  maxPerWeek: z.number().int().min(0).max(14).default(3),
  /** Which audiences it may publish for on its own. */
  cert: z.boolean().default(true),
  ia: z.boolean().default(true),
  /** Lot 6: the system's videos carry a voice-over (MiniMax reads the scenes' words). */
  voice: z.boolean().default(true),
});
export type PublishSettings = z.infer<typeof publishSettingsSchema>;
export function resolvePublishSettings(raw: unknown): PublishSettings {
  const parsed = publishSettingsSchema.safeParse(raw ?? {});
  return parsed.success ? parsed.data : publishSettingsSchema.parse({});
}

/** Channels the system publishes on by itself (an API it is connected to). */
export const AUTO_PUBLISH_CHANNELS = ["linkedin", "facebook", "instagram"] as const;
/**
 * Channels with no publishing API the app can use (WhatsApp has none for
 * statuses and groups): the system makes the whole post, text and visual,
 * and Ben posts it in one gesture from his queue. TikTok joins once the
 * system makes its videos; e-mail and the site are not posts.
 */
export const READY_CHANNELS = ["whatsapp_status", "whatsapp_group"] as const;
const PRODUCED: readonly string[] = [...AUTO_PUBLISH_CHANNELS, ...READY_CHANNELS];

/** LinkedIn's limit for a post's text. */
export const LINKEDIN_MAX_CHARS = 3000;

const CHECKS: Array<{ test: RegExp; reason: string; only?: "ia" }> = [
  { test: /\b(prix|tarifs?|promo(tion)?s?|remises?|réductions?|rabais|code promo|paiement|payer|€|\$|usd|fcfa|xof|xaf|euros?|dollars?)\b|[€$]/i, reason: "Parle d’argent ou de prix : à vous." },
  { test: /derni(ère|er)s? (places?|chances?|jours?)|plus que \d+ places?|offre limitée|places? limitées?|avant minuit|urgent|dépêchez|ne tardez pas|expire (ce soir|demain)/i, reason: "Urgence ou rareté : jamais sans vous." },
  { test: /garanti|100 ?%|taux de (réussite|succès)|\d+ ?% (de|des) (réussite|admis|candidats)|réussite assurée/i, reason: "Promesse de réussite ou statistique : à vérifier par vous." },
  { test: /questions? (officielles?|réelles?) (de l’|de l'|d’|d')?examen|vraies questions/i, reason: "Évoque des questions officielles d’examen." },
  { test: /\bben\b|anthropic/i, reason: "Le Bâtisseur IA ne nomme jamais Ben ni de partenaire.", only: "ia" },
];

/**
 * The fixed checks a post passes before Claude reads it: what is never
 * published without Ben (money, urgency, promises, official exam
 * questions, Ben's name on the Bâtisseur IA side), and LinkedIn's length.
 * Returns the reasons it stops, none when it may go on.
 */
export function screenPost(text: string, audience: "cert" | "ia"): string[] {
  const body = text.trim();
  if (!body) return ["Texte vide."];
  const reasons: string[] = [];
  if (body.length > LINKEDIN_MAX_CHARS) reasons.push(`Trop long (${body.length} caractères sur ${LINKEDIN_MAX_CHARS}).`);
  for (const c of CHECKS) if ((!c.only || c.only === audience) && c.test.test(body)) reasons.push(c.reason);
  return reasons;
}

/**
 * The plan's posts the system may schedule today: its own LinkedIn posts,
 * written (drafted), for a day after today this week, for an audience Ben
 * allowed, within the week's quota. The earliest first.
 */
export function publishCandidates(plan: readonly PlanItem[], day: number, settings: PublishSettings, scheduledThisWeek: number): PlanItem[] {
  if (settings.mode !== "on") return [];
  const room = Math.max(0, settings.maxPerWeek - scheduledThisWeek);
  return plan
    .filter((p) => p.kind === "post" && p.autonomy === "agent" && p.status === "drafted" && PRODUCED.includes(p.channel) && p.day > day && p.postIds?.length && settings[p.audience])
    .sort((a, b) => a.day - b.day || a.priority - b.priority)
    .slice(0, room);
}

/** The date (00:00 UTC) of a plan day in a week starting on `weekKey`. */
export function planDate(weekKey: string, day: number): Date {
  const monday = new Date(`${weekKey}T00:00:00Z`);
  return new Date(monday.getTime() + day * 86_400_000);
}

/** What the system decided for a post, kept on it. */
export type AutoReview = {
  /** scheduled: it goes out on its own; ready: complete, Ben posts it (no API on that channel); escalated: Ben reads it. */
  /** producing (lot 6): its video is being made; the next run finishes it. */
  decision: "scheduled" | "ready" | "escalated" | "producing";
  reason: string;
  at: string;
  day?: string;
  /** Lot 5b: the visual it went out with, why, and whether it was the week's test. */
  media?: "photo" | "animation" | "carousel";
  mediaWhy?: string;
  test?: boolean;
  /** Lot 6: the animation made for it, and when its render was asked. */
  animationId?: number;
};
