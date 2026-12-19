"use client";

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";

import { publicAddress } from "@/lib/public-address";

/**
 * Vercel's page-view count, told public addresses only (lib/public-address.ts).
 * Null drops the whole message: Vercel's script also sends the page's route,
 * which this function does not see, so a private page must not be sent at all.
 */
export function beforeSend(event: BeforeSendEvent): BeforeSendEvent | null {
  const url = publicAddress(event.url);
  return url ? { ...event, url } : null;
}

export function VercelAnalytics() {
  return <Analytics beforeSend={beforeSend} />;
}
