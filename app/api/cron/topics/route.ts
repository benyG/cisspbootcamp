import { NextResponse, type NextRequest } from "next/server";

import { acceptInBackground } from "@/lib/cron-kick";
import { env } from "@/lib/env";
import { automationState } from "@/lib/guardrails";
import { loadGuardrails } from "@/lib/guardrails-server";
import { safeEquals } from "@/lib/tokens";
import { runTopicCollection } from "@/lib/topics/server";

/** Each brand's collection reads its feeds and asks the model once: a few minutes for all brands. */
export const maxDuration = 300;
export const dynamic = "force-dynamic";

/** Called by the daily cron (app/api/cron/reminders) on Mondays. Authenticated by CRON_SECRET; works on Mondays only. */
export async function GET(request: NextRequest) {
  const header = request.headers.get("authorization") ?? "";
  if (!env.CRON_SECRET || !safeEquals(header, `Bearer ${env.CRON_SECRET}`)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const state = automationState(await loadGuardrails(), "topics");
  if (state !== "on") return NextResponse.json({ topics: state });
  return acceptInBackground("topics", async () => ({ topics: await runTopicCollection() }));
}
