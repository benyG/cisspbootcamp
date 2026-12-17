import { env } from "@/lib/env";

import type { PublishingNetwork } from "./registry";

/**
 * Which local connectors are stopped (direction 16/12: no active local mode
 * for a stopped connector). A connector is stopped when this deployment has
 * no application key for it: Meta (Facebook, Instagram) without META_APP_ID,
 * TikTok without TIKTOK_CLIENT_KEY (ExamBoot_TikTok is suspended), YouTube
 * without the Google client, LinkedIn without its client. Names only, never
 * values.
 */
export function stoppedConnector(network: PublishingNetwork, e: Partial<Record<"LINKEDIN_CLIENT_ID" | "META_APP_ID" | "AUTH_GOOGLE_ID" | "TIKTOK_CLIENT_KEY", string>> = env): string | null {
  const missing = (name: keyof typeof e, label: string) => (e[name] ? null : `Connecteur ${label} arrêté sur ce déploiement (${name} absent) : pas de publication locale.`);
  if (network === "linkedin") return missing("LINKEDIN_CLIENT_ID", "LinkedIn");
  if (network === "facebook" || network === "instagram") return missing("META_APP_ID", "Meta");
  if (network === "youtube") return missing("AUTH_GOOGLE_ID", "YouTube");
  return missing("TIKTOK_CLIENT_KEY", "TikTok");
}
