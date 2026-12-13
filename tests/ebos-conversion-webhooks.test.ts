import { NextRequest } from "next/server";
import Stripe from "stripe";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * EBOS lot 1, P0-3 — the payment is confirmed by the server only.
 * Stripe: a bad or missing signature, or another application's session on
 * the shared account, pays nothing. Netticket: the shared header only earns
 * a server-side re-check; the amount comes from our record, not from the
 * notification; an unverified or unknown transaction pays nothing.
 * Transports are simulated; no provider is called. Synthetic data only.
 */

const db = vi.hoisted(() => ({
  registration: { findFirst: vi.fn(async () => null as unknown) },
  serviceOrder: { findFirst: vi.fn(async () => null as unknown) },
  actionLog: { create: vi.fn(async () => ({})) },
  integrationIncident: { findFirst: vi.fn(async () => null), create: vi.fn(async () => ({})), updateMany: vi.fn(async () => ({ count: 0 })) },
}));
vi.mock("@/lib/db", () => ({ prisma: db }));
vi.mock("@/lib/integration-alerts-server", () => ({ reportIntegrationError: vi.fn(async () => undefined), reportIntegrationSuccess: vi.fn(async () => undefined) }));
const reg = vi.hoisted(() => ({
  markRegistrationPaid: vi.fn(async () => ({ ok: true, alreadyPaid: false })),
  markBalancePaid: vi.fn(async () => ({ ok: true, alreadyPaid: false })),
}));
vi.mock("@/lib/registration", () => reg);
const consulting = vi.hoisted(() => ({ isServiceReference: (r: string) => r.startsWith("CS-"), markServiceOrderPaid: vi.fn(async () => ({ ok: true, alreadyPaid: false })) }));
vi.mock("@/lib/consulting", () => consulting);
const nt = vi.hoisted(() => ({ checkTransaction: vi.fn<(id: string) => Promise<"successful" | "failed" | "unknown">>(async () => "successful") }));
vi.mock("@/lib/payments/netticket", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/payments/netticket")>()), checkTransaction: nt.checkTransaction }));

import { POST as netticketPOST } from "@/app/api/webhooks/netticket/route";
import { POST as stripePOST } from "@/app/api/webhooks/stripe/route";

const STRIPE_SECRET = "whsec_synthetic_ebos";
const NT_SECRET = "nt-shared-synthetic";

function stripeRequest(reference: string | null, opts: { secret?: string; signed?: boolean; paymentStatus?: string; type?: string } = {}): NextRequest {
  const body = JSON.stringify({
    id: "evt_ebos", object: "event", type: opts.type ?? "checkout.session.completed", created: 1_765_000_000, api_version: "2024-06-20", livemode: false, pending_webhooks: 0, request: null,
    data: { object: { id: "cs_ebos", object: "checkout.session", payment_status: opts.paymentStatus ?? "paid", amount_total: 45_000, client_reference_id: reference, metadata: reference ? { reference } : {} } },
  });
  const headers: Record<string, string> = {};
  if (opts.signed !== false) headers["stripe-signature"] = Stripe.webhooks.generateTestHeaderString({ payload: body, secret: opts.secret ?? STRIPE_SECRET });
  return new NextRequest("https://example.test/api/webhooks/stripe", { method: "POST", body, headers });
}

function netticketRequest(data: Record<string, unknown>, hash: string | null = NT_SECRET): NextRequest {
  return new NextRequest("https://example.test/api/webhooks/netticket", { method: "POST", body: JSON.stringify({ event: "charge.completed", data }), headers: hash ? { "verif-hash": hash } : {} });
}
const seat = { id: 7, leadId: 3, reference: "CB-EBOS-0001", amountUsd: 62_000, balanceUsd: 31_000, status: "pending" };

beforeEach(() => {
  vi.clearAllMocks();
  process.env.STRIPE_SECRET_KEY = "sk_test_synthetic";
  process.env.STRIPE_WEBHOOK_SECRET = STRIPE_SECRET;
  process.env.NETTICKET_WEBHOOK_SECRET = NT_SECRET;
  db.registration.findFirst.mockResolvedValue(null);
  db.serviceOrder.findFirst.mockResolvedValue(null);
  nt.checkTransaction.mockResolvedValue("successful");
});

describe("webhook Stripe : « payé » seulement sur signature vérifiée", () => {
  it("refuse une requête sans signature ou signée avec un autre secret, sans rien marquer", async () => {
    expect((await stripePOST(stripeRequest("CB-EBOS-0001", { signed: false }))).status).toBe(400);
    expect((await stripePOST(stripeRequest("CB-EBOS-0001", { secret: "whsec_forged" }))).status).toBe(400);
    expect(reg.markRegistrationPaid).not.toHaveBeenCalled();
  });

  it("ignore une session non payée, un autre type d'événement et une session d'une autre application du compte", async () => {
    for (const req of [stripeRequest("CB-EBOS-0001", { paymentStatus: "unpaid" }), stripeRequest("CB-EBOS-0001", { type: "checkout.session.expired" }), stripeRequest("EX-OTHER-APP-1"), stripeRequest(null)]) {
      const res = await stripePOST(req);
      expect(res.status).toBe(200);
      expect(await res.json()).toMatchObject({ received: true, ignored: expect.any(String) });
    }
    expect(reg.markRegistrationPaid).not.toHaveBeenCalled();
    expect(consulting.markServiceOrderPaid).not.toHaveBeenCalled();
  });

  it("une même session livrée deux fois ne paie qu'une fois (l'enregistrement répond « déjà payé »)", async () => {
    reg.markRegistrationPaid.mockResolvedValueOnce({ ok: true, alreadyPaid: false }).mockResolvedValueOnce({ ok: true, alreadyPaid: true });
    expect(await (await stripePOST(stripeRequest("CB-EBOS-0001"))).json()).toEqual({ received: true, alreadyPaid: false });
    expect(await (await stripePOST(stripeRequest("CB-EBOS-0001"))).json()).toEqual({ received: true, alreadyPaid: true });
    expect(reg.markRegistrationPaid).toHaveBeenCalledWith(expect.objectContaining({ reference: "CB-EBOS-0001", amountPaidUsdCents: 45_000, stripeSessionId: "cs_ebos" }));
  });
});

describe("notification Netticket : revérifiée côté serveur avant tout « payé »", () => {
  const event = { id: 98765, status: "successful", tx_ref: "NT-REF-1", amount: 999_999, charged_amount: 999_999, currency: "XAF" };

  it("refuse un en-tête absent ou faux, sans lire la base", async () => {
    expect((await netticketPOST(netticketRequest(event, null))).status).toBe(401);
    expect((await netticketPOST(netticketRequest(event, "wrong"))).status).toBe(401);
    expect(db.registration.findFirst).not.toHaveBeenCalled();
  });

  it("une transaction inconnue est acquittée sans rien payer", async () => {
    expect(await (await netticketPOST(netticketRequest(event))).json()).toEqual({ received: true, unknown: true });
    expect(nt.checkTransaction).not.toHaveBeenCalled();
    expect(reg.markRegistrationPaid).not.toHaveBeenCalled();
  });

  it("« successful » dans la notification ne suffit pas : vérification négative ou incertaine = rien de payé, et c'est journalisé", async () => {
    db.registration.findFirst.mockResolvedValueOnce(seat);
    nt.checkTransaction.mockResolvedValueOnce("unknown");
    expect(await (await netticketPOST(netticketRequest(event))).json()).toEqual({ received: true, verified: "unknown" });
    expect(reg.markRegistrationPaid).not.toHaveBeenCalled();
    expect(db.actionLog.create).toHaveBeenCalledWith({ data: { leadId: 3, type: "netticket_webhook_unverified", payload: { transactionId: "98765", verified: "unknown" } } });
  });

  it("un échec annoncé est noté, jamais payé ni revérifié", async () => {
    db.registration.findFirst.mockResolvedValueOnce(seat);
    expect(await (await netticketPOST(netticketRequest({ ...event, status: "cancelled" }))).json()).toEqual({ received: true, status: "cancelled" });
    expect(nt.checkTransaction).not.toHaveBeenCalled();
    expect(reg.markRegistrationPaid).not.toHaveBeenCalled();
  });

  it("vérifiée, la place est payée au montant dû chez nous (premier versement), pas au montant annoncé", async () => {
    db.registration.findFirst.mockResolvedValueOnce(seat);
    await netticketPOST(netticketRequest(event));
    expect(nt.checkTransaction).toHaveBeenCalledWith("98765");
    expect(reg.markRegistrationPaid).toHaveBeenCalledTimes(1);
    expect(reg.markRegistrationPaid).toHaveBeenCalledWith(expect.objectContaining({ reference: "CB-EBOS-0001", amountPaidUsdCents: 31_000, netticketTransactionId: "98765" }));
  });

  it("le solde d'une place se reconnaît à sa propre transaction", async () => {
    db.registration.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce({ ...seat, status: "paid" });
    await netticketPOST(netticketRequest(event));
    expect(reg.markBalancePaid).toHaveBeenCalledWith(expect.objectContaining({ reference: "CB-EBOS-0001", amountPaidUsdCents: 31_000, method: "netticket" }));
    expect(reg.markRegistrationPaid).not.toHaveBeenCalled();
  });
});
