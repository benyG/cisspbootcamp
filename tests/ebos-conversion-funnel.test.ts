import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * EBOS lot 1, P0-3 — what the funnel measures and what « paid » means.
 * The browser cannot claim a payment or a booking; a server-side event
 * keeps the lead's first-touch UTM (webhooks carry no cookie); a replayed
 * confirmation pays nothing twice; a short payment never takes a seat.
 * Synthetic data only.
 */

const db = vi.hoisted(() => ({
  lead: { findUnique: vi.fn(async () => null as unknown) },
  funnelEvent: { create: vi.fn(async () => ({})), count: vi.fn(async () => 0) },
  registration: { findUnique: vi.fn(async () => null as unknown) },
  actionLog: { create: vi.fn(async () => ({})) },
  $transaction: vi.fn(async () => undefined),
}));
vi.mock("@/lib/db", () => ({ prisma: db }));
vi.mock("next/cache", () => ({ revalidateTag: vi.fn(), revalidatePath: vi.fn(), unstable_cache: (fn: unknown) => fn }));
const mail = vi.hoisted(() => ({ sendEmail: vi.fn(async () => ({ sent: true, id: null })) }));
vi.mock("@/lib/messaging/email", () => mail);

import { POST as trackPOST } from "@/app/api/track/route";
import { markRegistrationPaid } from "@/lib/registration";
import { CLIENT_EVENTS } from "@/lib/tracking/events";
import { recordEvent } from "@/lib/tracking/server";

const track = (body: object, cookie?: string) => trackPOST(new NextRequest("https://example.test/api/track", { method: "POST", body: JSON.stringify(body), headers: cookie ? { cookie: `cb_v=${cookie}` } : {} }));
const created = () => (db.funnelEvent.create.mock.calls as unknown as Array<[{ data: Record<string, unknown> }]>).map((c) => c[0].data);

beforeEach(() => vi.clearAllMocks());

describe("suivi du parcours : landing → analyse → résultat → RDV → offre → paiement", () => {
  it("le navigateur envoie les étapes de navigation, jamais « payé », « appel réservé » ni « analyse envoyée »", async () => {
    for (const name of ["paid", "booking_done", "scanner_submit", "offer_view", "service_paid", "enterprise_won"]) {
      expect(CLIENT_EVENTS).not.toContain(name);
      expect((await track({ name })).status, name).toBe(400);
    }
    expect(db.funnelEvent.create).not.toHaveBeenCalled();
  });

  it("une visite garde ses UTM et pose le cookie visiteur (sans donnée personnelle)", async () => {
    const res = await track({ name: "landing_view", utm: { source: "linkedin", medium: "social", campaign: "cohorte-janvier", content: "li-abc123" } });
    expect(res.status).toBe(200);
    expect(res.cookies.get("cb_v")?.value).toMatch(/^[\w-]{16,48}$/);
    expect(created()[0]).toMatchObject({ name: "landing_view", leadId: null, utmSource: "linkedin", utmCampaign: "cohorte-janvier", utmContent: "li-abc123" });
  });

  it("un second regard sur le même résultat compte comme un retour", async () => {
    db.funnelEvent.count.mockResolvedValueOnce(1);
    await track({ name: "result_view", label: "tok-1" }, "visitor-synthetic-0001");
    expect(created()[0]).toMatchObject({ name: "result_return", visitorId: "visitor-synthetic-0001" });
  });

  it("un événement serveur (paiement, webhook sans cookie) reprend les UTM du premier contact du prospect", async () => {
    db.lead.findUnique.mockResolvedValue({ utmSource: "facebook", utmMedium: "paid", utmCampaign: "ia-entree-2", utmContent: "fb-1", country: "CM" });
    await recordEvent({ name: "paid", leadId: 3, label: "stripe" });
    expect(created()[0]).toMatchObject({ name: "paid", leadId: 3, utmSource: "facebook", utmCampaign: "ia-entree-2", country: "CM" });
    // Explicit UTM of the event win over the lead's.
    await recordEvent({ name: "scanner_submit", leadId: 3, utm: { source: "whatsapp", medium: null, campaign: "statut", content: null }, country: "SN" });
    expect(created()[1]).toMatchObject({ utmSource: "whatsapp", utmCampaign: "statut", country: "SN" });
  });

  it("la mesure ne casse jamais une vente : une base indisponible est avalée", async () => {
    db.funnelEvent.create.mockRejectedValueOnce(new Error("db down"));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    await expect(recordEvent({ name: "landing_view" })).resolves.toBeUndefined();
    warn.mockRestore();
  });
});

describe("confirmation de paiement côté serveur (markRegistrationPaid)", () => {
  const seat = { id: 7, leadId: 3, reference: "CB-EBOS-0002", amountUsd: 45_000, balanceUsd: 0, creditUsd: 0, method: "stripe", cohortId: 2, stripeSessionId: null, netticketTransactionId: null, lead: { id: 3 }, cohort: { id: 2, program: "cissp" } };

  it("une confirmation rejouée (webhook en double, sondage Netticket + notification) ne refait rien", async () => {
    db.registration.findUnique.mockResolvedValue({ ...seat, status: "paid" });
    expect(await markRegistrationPaid({ reference: seat.reference, amountPaidUsdCents: 45_000, paidAt: new Date(), stripeSessionId: "cs_again" })).toEqual({ ok: true, alreadyPaid: true });
    expect(db.$transaction).not.toHaveBeenCalled();
    expect(mail.sendEmail).not.toHaveBeenCalled();
    expect(db.funnelEvent.create).not.toHaveBeenCalled();
  });

  it("un montant inférieur au dû ne prend pas la place, et l'écart est journalisé", async () => {
    db.registration.findUnique.mockResolvedValue({ ...seat, status: "pending" });
    const out = await markRegistrationPaid({ reference: seat.reference, amountPaidUsdCents: 30_000, paidAt: new Date() });
    expect(out.ok).toBe(false);
    expect(db.$transaction).not.toHaveBeenCalled();
    expect(db.actionLog.create).toHaveBeenCalledWith({ data: { leadId: 3, type: "payment_amount_mismatch", payload: { reference: seat.reference, expected: 45_000, received: 30_000 } } });
    expect(db.funnelEvent.create).not.toHaveBeenCalled();
  });

  it("une référence inconnue ne paie rien", async () => {
    db.registration.findUnique.mockResolvedValue(null);
    expect(await markRegistrationPaid({ reference: "CB-UNKNOWN-1", amountPaidUsdCents: 45_000, paidAt: new Date() })).toEqual({ ok: false, error: "Référence inconnue : CB-UNKNOWN-1" });
    expect(db.$transaction).not.toHaveBeenCalled();
  });
});
