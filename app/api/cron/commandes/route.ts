import { NextResponse, type NextRequest } from "next/server";

import { acceptInBackground, kickCron } from "@/lib/cron-kick";
import { env } from "@/lib/env";
import { automationState } from "@/lib/guardrails";
import { loadGuardrails } from "@/lib/guardrails-server";
import { advanceOrders, produceOrder } from "@/lib/studio/orders-server";
import { safeEquals } from "@/lib/tokens";

/** Writing one ordered video takes minutes: each one has a call of its own (?order=). */
export const maxDuration = 300;
export const dynamic = "force-dynamic";

/** The studio's orders (lib/studio/orders-server.ts), every 15 minutes. Called by /api/cron/reminders. */
export async function GET(request: NextRequest) {
  const header = request.headers.get("authorization") ?? "";
  if (!env.CRON_SECRET || !safeEquals(header, `Bearer ${env.CRON_SECRET}`)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const state = automationState(await loadGuardrails(), "studioOrders");
  if (state !== "on") return NextResponse.json({ studioOrders: state });
  const asked = request.nextUrl.searchParams.get("order");
  if (asked) {
    const id = Number(asked);
    if (!Number.isSafeInteger(id) || id <= 0) return NextResponse.json({ error: "order" }, { status: 400 });
    return acceptInBackground("commande", async () => ({ order: id, outcome: await produceOrder(id) }));
  }
  return acceptInBackground("commandes", async () => {
    const pass = await advanceOrders();
    const base = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
    await Promise.all(pass.produce.map((id) => kickCron(`${base}/api/cron/commandes?order=${id}`, env.CRON_SECRET)));
    return pass;
  });
}
