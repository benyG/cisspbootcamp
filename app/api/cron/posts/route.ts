import { NextResponse, type NextRequest } from "next/server";

import { acceptInBackground } from "@/lib/cron-kick";
import { env } from "@/lib/env";
import { automationState } from "@/lib/guardrails";
import { loadGuardrails } from "@/lib/guardrails-server";
import { publishDuePosts } from "@/lib/marketing/schedule";
import { declareValidatedVideos } from "@/lib/production/declare";
import { safeEquals } from "@/lib/tokens";

/** Videos take a while: LinkedIn processes them, Instagram builds its Reels (lot 8). It runs on its own. */
export const maxDuration = 300;
export const dynamic = "force-dynamic";

/**
 * The scheduled posts whose day has come, on LinkedIn, Facebook and Instagram;
 * then the validated videos of other brands EBOS does not know yet
 * (lib/production/declare.ts). Called by /api/cron/reminders.
 */
export async function GET(request: NextRequest) {
  const header = request.headers.get("authorization") ?? "";
  if (!env.CRON_SECRET || !safeEquals(header, `Bearer ${env.CRON_SECRET}`)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const state = automationState(await loadGuardrails(), "scheduledPosts");
  if (state !== "on") return NextResponse.json({ scheduledPosts: state });
  return acceptInBackground("posts", async () => ({ scheduledPosts: await publishDuePosts().catch(() => -1), declaredVideos: await declareValidatedVideos().catch(() => -1) }));
}
