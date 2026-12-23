import { createHmac } from "node:crypto";

import { cookies, headers } from "next/headers";
import { after } from "next/server";

import { type GaBrand, asksFirst, measurementIds, visitFrom } from "@/lib/ga4/shared";
import type { EventName } from "@/lib/tracking/events";

/**
 * Conversions told to Google Analytics 4 by the server (Measurement
 * Protocol), from recordEvent (lib/tracking/server.ts): once, when our own
 * database has the fact, and never for a visitor who refused. No name,
 * e-mail, country, token or reference leaves.
 */

export type GaPurchase = {
  /** Our reference: it opens a receipt, so Google only gets a keyed hash of it. */
  reference: string;
  amountUsdCents: number;
  item: { id: string; name: string; category: "formation" | "conseil" };
};

export type GaContext = {
  /** Only when the event alone does not say it. */
  brand?: GaBrand;
  /** The ids kept with an order. Undefined: those of the current request. */
  visit?: string | null;
  purchase?: GaPurchase;
};

const CONVERSIONS: Partial<Record<EventName, { event: "generate_lead" | "book_meeting" | "purchase"; brand: GaBrand; leadType?: string }>> = {
  scanner_submit: { event: "generate_lead", brand: "cissp", leadType: "diagnostic" },
  ia_diagnostic_submit: { event: "generate_lead", brand: "ia", leadType: "diagnostic" },
  quote_requested: { event: "generate_lead", brand: "cissp", leadType: "enterprise" },
  enterprise_request: { event: "generate_lead", brand: "ia", leadType: "enterprise" },
  booking_done: { event: "book_meeting", brand: "cissp", leadType: "discovery" },
  service_booked: { event: "book_meeting", brand: "cissp", leadType: "consulting" },
  paid: { event: "purchase", brand: "cissp" },
  service_paid: { event: "purchase", brand: "cissp" },
};

export const brandOfProgram = (program: string): GaBrand => (program === "ia" ? "ia" : "cissp");

/** The GA ids of the person making this request, when they may be measured. Kept with an order until it is paid. */
export async function currentVisit(brand: GaBrand): Promise<string | null> {
  const id = measurementIds()[brand];
  if (!id) return null;
  try {
    const [jar, head] = await Promise.all([cookies(), headers()]);
    return visitFrom((name) => jar.get(name)?.value, head.get("sec-gpc"), id, asksFirst());
  } catch {
    return null; // No request: a scheduled job, a script.
  }
}

function purchaseParams(p: GaPurchase) {
  const value = p.amountUsdCents / 100;
  return {
    transaction_id: createHmac("sha256", process.env.AUTH_SECRET ?? "").update(`ga4:${p.reference}`).digest("hex").slice(0, 24),
    value,
    currency: "USD",
    // No tax is charged today: the amount paid is the net amount.
    tax: 0,
    items: [{ item_id: p.item.id, item_name: p.item.name, item_category: p.item.category, price: value, quantity: 1 }],
  };
}

/** Never throws and never delays the person: it leaves after the response. */
export async function sendConversion(name: EventName, context: GaContext = {}): Promise<void> {
  const spec = CONVERSIONS[name];
  if (!spec) return;
  try {
    const brand = context.brand ?? spec.brand;
    const id = measurementIds()[brand];
    const secret = (brand === "ia" ? process.env.GA4_API_SECRET_IA : process.env.GA4_API_SECRET_CISSP)?.trim();
    if (!id || !secret) return;
    // A payment is often confirmed by a webhook or by Ben: never with the cookies of that request.
    const visit = spec.event === "purchase" || context.visit !== undefined ? (context.visit ?? null) : await currentVisit(brand);
    if (!visit || (spec.event === "purchase" && !context.purchase)) return;

    const [client, session] = visit.split("|");
    const params = {
      brand,
      engagement_time_msec: 1,
      ...(session ? { session_id: session } : {}),
      ...(spec.leadType ? { lead_type: spec.leadType } : {}),
      ...(context.purchase ? purchaseParams(context.purchase) : {}),
    };
    const url = `https://www.google-analytics.com/mp/collect?${new URLSearchParams({ measurement_id: id, api_secret: secret })}`;
    const body = JSON.stringify({ client_id: client, non_personalized_ads: true, events: [{ name: spec.event, params }] });
    const send = async () => {
      try {
        await fetch(url, { method: "POST", body, headers: { "content-type": "application/json" }, signal: AbortSignal.timeout(4000) });
      } catch (error) {
        // The name only: the message could quote the address, which holds the secret.
        console.warn("[ga4] conversion non envoyée", spec.event, error instanceof Error ? error.name : "");
      }
    };
    try {
      after(send);
    } catch {
      await send();
    }
  } catch (error) {
    console.warn("[ga4] conversion ignorée", name, error instanceof Error ? error.name : "");
  }
}
