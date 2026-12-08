import { NextResponse, type NextRequest } from "next/server";

import { isServiceReference, markServiceOrderPaid } from "@/lib/consulting";
import { isDepositReference } from "@/lib/enterprise";
import { markDepositPaid } from "@/lib/enterprise-server";
import { reportIntegrationError, reportIntegrationSuccess } from "@/lib/integration-alerts-server";
import { confirmationFromEvent, parseWebhook } from "@/lib/payments/stripe";
import { seatReferenceOfBalance } from "@/lib/installments";
import { markBalancePaid, markRegistrationPaid } from "@/lib/registration";

export const dynamic = "force-dynamic";

/**
 * Stripe → us. The raw body is needed for signature verification, so this
 * route reads text, never JSON. A bad signature is a 400 (Stripe retries an
 * hour later); an unknown reference is logged and acknowledged so Stripe
 * stops retrying something we will never match.
 */
export async function POST(request: NextRequest) {
  const raw = await request.text();

  let event;
  try {
    event = parseWebhook(raw, request.headers.get("stripe-signature"));
  } catch (error) {
    const message = error instanceof Error ? error.message : "signature invalide";
    // A signed request we cannot verify means our secret differs from Stripe's: every payment would stay unconfirmed.
    // Unsigned junk (no header) is noise from the internet, not a configuration problem.
    if (request.headers.get("stripe-signature")) await reportIntegrationError("stripe", { name: "StripeSignatureVerificationError", message: `webhook signature: ${message}` });
    return NextResponse.json({ error: message }, { status: 400 });
  }
  await reportIntegrationSuccess("stripe", ["webhook_signature"]);

  const confirmation = confirmationFromEvent(event);
  if (!confirmation) return NextResponse.json({ received: true, ignored: event.type });

  // CB- references are seats (…-S: the second instalment of a seat), CS- references consulting orders,
  // CE- references Bâtisseur IA Entreprises deposits.
  const seatOfBalance = seatReferenceOfBalance(confirmation.reference);
  const mark = seatOfBalance
    ? (input: Parameters<typeof markRegistrationPaid>[0]) => markBalancePaid({ ...input, reference: seatOfBalance, method: "stripe" })
    : isDepositReference(confirmation.reference) ? markDepositPaid
    : isServiceReference(confirmation.reference) ? markServiceOrderPaid : markRegistrationPaid;
  const result = await mark({
    reference: confirmation.reference,
    amountPaidUsdCents: confirmation.amountPaidUsdCents,
    paidAt: confirmation.paidAt,
    stripeSessionId: confirmation.stripeSessionId,
  });

  if (!result.ok) {
    console.error("[stripe webhook]", result.error);
    return NextResponse.json({ received: true, error: result.error });
  }

  return NextResponse.json({ received: true, alreadyPaid: result.alreadyPaid });
}
