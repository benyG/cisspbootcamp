import { type NextRequest, NextResponse } from "next/server";

import { deliveryEvent } from "@/lib/prospects/server";
import { verifySvix } from "@/lib/prospects/webhook";

export const dynamic = "force-dynamic";

/**
 * Resend delivery events (19/12/2026): delivered, bounced, complained. Only
 * prospecting e-mails are followed here; a bounce or a complaint puts the
 * address in the opposition list. Signed by Svix (RESEND_WEBHOOK_SECRET).
 */
export async function POST(request: NextRequest) {
  const secret = process.env.RESEND_WEBHOOK_SECRET ?? "";
  const body = await request.text();
  const ok = verifySvix({ secret, id: request.headers.get("svix-id"), timestamp: request.headers.get("svix-timestamp"), signature: request.headers.get("svix-signature"), body, now: new Date() });
  if (!ok) return NextResponse.json({ error: "invalid_signature" }, { status: 401 });
  let event: { type?: unknown; data?: { email_id?: unknown } };
  try {
    event = JSON.parse(body) as typeof event;
  } catch {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }
  if (typeof event.type === "string" && typeof event.data?.email_id === "string") await deliveryEvent({ providerId: event.data.email_id, type: event.type }).catch(() => false);
  return NextResponse.json({ received: true });
}
