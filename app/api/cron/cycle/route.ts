import { NextResponse, type NextRequest } from "next/server";

import { runCycle } from "@/lib/cycle/server";
import { env } from "@/lib/env";
import { automationState } from "@/lib/guardrails";
import { loadGuardrails } from "@/lib/guardrails-server";
import { safeEquals } from "@/lib/tokens";

/** Writing the cycle (Claude) and drafting its posts (ChatGPT) take a while: it runs on its own. */
export const maxDuration = 300;
export const dynamic = "force-dynamic";

/** Called by the cron (app/api/cron/reminders) once an hour. Authenticated by CRON_SECRET. */
export async function GET(request: NextRequest) {
  const header = request.headers.get("authorization") ?? "";
  if (!env.CRON_SECRET || !safeEquals(header, `Bearer ${env.CRON_SECRET}`)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const state = automationState(await loadGuardrails(), "cycle");
  if (state !== "on") return NextResponse.json({ cycle: state });
  return NextResponse.json({ cycle: await runCycle().catch(() => "failed") });
}
