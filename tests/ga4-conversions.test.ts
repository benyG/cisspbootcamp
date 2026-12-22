import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Conversions sent by the server — docs/GOOGLE-ANALYTICS.md: once, where our
 * own database records them, with the visitor's agreement. Synthetic data.
 */

const tables = vi.hoisted(() => {
  const table = () => ({
    findUnique: vi.fn(async () => null as unknown),
    findFirst: vi.fn(async () => null as unknown),
    findMany: vi.fn(async () => [] as unknown[]),
    create: vi.fn(async () => ({ id: 1 })),
    update: vi.fn(async () => ({})),
    updateMany: vi.fn(async () => ({ count: 1 })),
    count: vi.fn(async () => 0),
  });
  const db = { lead: table(), funnelEvent: table(), registration: table(), serviceOrder: table(), actionLog: table(), cohort: table(), seatHold: table() };
  return { ...db, $transaction: vi.fn(async (work: unknown) => (typeof work === "function" ? work(db) : work)) };
});
vi.mock("@/lib/db", () => ({ prisma: tables }));
vi.mock("next/cache", () => ({ revalidateTag: vi.fn(), revalidatePath: vi.fn(), unstable_cache: (fn: unknown) => fn }));
vi.mock("@/lib/messaging/email", () => ({ sendEmail: vi.fn(async () => ({ sent: true, id: null })) }));
vi.mock("@/lib/admin-records-server", () => ({ issueReceipt: vi.fn(async () => undefined) }));
const request = vi.hoisted(() => ({ cookies: {} as Record<string, string>, headers: {} as Record<string, string> }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: (name: string) => (name in request.cookies ? { value: request.cookies[name] } : undefined) }),
  headers: async () => ({ get: (name: string) => request.headers[name] ?? null }),
}));

import { markServiceOrderPaid } from "@/lib/consulting";
import { markBalancePaid, markRegistrationPaid } from "@/lib/registration";
import { firstTouch } from "@/lib/tracking/first-touch";
import { recordEvent, recordServerEvent } from "@/lib/tracking/server";

const google = vi.fn<typeof fetch>(async () => new Response(null, { status: 204 }));
const sent = () => google.mock.calls.map(([url, init]) => ({ url: new URL(String(url)), body: JSON.parse(String(init?.body)) as { client_id: string; events: Array<{ name: string; params: Record<string, unknown> }> } }));
const ACCEPTED = { cb_consent: "granted", _ga: "GA1.1.111222333.1700000000", _ga_CISSP00001: "GS2.1.s1700000100$o1", _ga_BATIA00001: "GS2.1.s1700000200$o1" };

beforeEach(() => {
  vi.clearAllMocks();
  request.cookies = { ...ACCEPTED };
  request.headers = {};
  vi.stubGlobal("fetch", google);
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("NEXT_PUBLIC_GA4_ID_CISSP", "G-CISSP00001");
  vi.stubEnv("NEXT_PUBLIC_GA4_ID_IA", "G-BATIA00001");
  vi.stubEnv("GA4_API_SECRET_CISSP", "synthetic-cissp");
  vi.stubEnv("GA4_API_SECRET_IA", "synthetic-ia");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("demandes et rendez-vous", () => {
  it("part une fois, à la propriété de la marque, sans rien de la personne", async () => {
    await recordServerEvent({ name: "scanner_submit", leadId: 42, label: "ready", country: "SN" });
    await recordServerEvent({ name: "enterprise_request", leadId: 43, label: "10-50" });
    const [lead, company] = sent();
    expect(sent()).toHaveLength(2);
    expect(lead.url.searchParams.get("measurement_id")).toBe("G-CISSP00001");
    expect(lead.body).toEqual({ client_id: "111222333.1700000000", non_personalized_ads: true, events: [{ name: "generate_lead", params: { brand: "cissp", engagement_time_msec: 1, session_id: "1700000100", lead_type: "diagnostic" } }] });
    expect(company.url.searchParams.get("measurement_id")).toBe("G-BATIA00001");
    expect(company.body.events[0]).toMatchObject({ name: "generate_lead", params: { brand: "ia", lead_type: "enterprise", session_id: "1700000200" } });
  });

  it("l'appel Bâtisseur IA va à sa propriété, la séance de conseil est « consulting »", async () => {
    await recordServerEvent({ name: "booking_done", leadId: 1, ga: { brand: "ia" } });
    await recordServerEvent({ name: "service_booked", leadId: 1, ga: { visit: undefined } });
    expect(sent().map((s) => [s.body.events[0].name, s.body.events[0].params.brand, s.body.events[0].params.lead_type])).toEqual([["book_meeting", "ia", "discovery"], ["book_meeting", "cissp", "consulting"]]);
  });

  it.each([
    ["sans réponse", () => { delete (request.cookies as Record<string, string | undefined>).cb_consent; }],
    ["après un refus", () => { request.cookies.cb_consent = "denied"; }],
    ["avec Global Privacy Control", () => { request.headers["sec-gpc"] = "1"; }],
    ["hors production", () => vi.stubEnv("VERCEL_ENV", "preview")],
    ["sans code secret", () => vi.stubEnv("GA4_API_SECRET_CISSP", "")],
    ["si la base n'a pas enregistré le fait", () => { tables.funnelEvent.create.mockRejectedValueOnce(new Error("db down")); }],
  ])("rien ne part %s", async (_label, arrange) => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    arrange();
    await recordServerEvent({ name: "scanner_submit" });
    expect(google).not.toHaveBeenCalled();
  });

  it("les étapes qui ne sont pas des conversions ne partent pas", async () => {
    for (const name of ["pay_click", "offer_view", "enterprise_won", "landing_view"] as const) await recordServerEvent({ name });
    expect(google).not.toHaveBeenCalled();
  });

  it("Google en panne ne casse rien, et le code secret n'est pas écrit dans les journaux", async () => {
    google.mockRejectedValueOnce(new Error("https://www.google-analytics.com/mp/collect?api_secret=synthetic-cissp"));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    await expect(recordServerEvent({ name: "scanner_submit" })).resolves.toBeUndefined();
    expect(JSON.stringify(warn.mock.calls)).not.toContain("synthetic-cissp");
  });
});

describe("paiements", () => {
  const registration = (over: object = {}) => ({
    id: 7, leadId: 3, reference: "CB-7K3M-9QXZ", status: "pending", method: "stripe", amountUsd: 80_000, balanceUsd: 0, creditUsd: 0, cohortId: 9, gaVisit: "555.666|1700000300", balancePaidAt: null,
    lead: { email: "a@example.test", firstName: "A", unsubscribeToken: "u" }, cohort: { id: 9, program: "cissp", name: "Janvier", startsAt: new Date("2027-01-12") }, ...over,
  });
  const pay = { reference: "CB-7K3M-9QXZ", amountPaidUsdCents: 80_000, paidAt: new Date("2026-12-19") };

  it("le webhook envoie l'achat avec les identifiants gardés, jamais ceux de sa propre requête, et les efface", async () => {
    tables.registration.findUnique.mockResolvedValue(registration());
    await markRegistrationPaid(pay);
    expect(sent()).toHaveLength(1);
    const { client_id, events } = sent()[0].body;
    expect(client_id).toBe("555.666");
    expect(events[0]).toMatchObject({ name: "purchase", params: { brand: "cissp", session_id: "1700000300", value: 800, currency: "USD", tax: 0, items: [{ item_id: "cissp", item_category: "formation", price: 800 }] } });
    expect(JSON.stringify(sent()[0].body)).not.toContain("7K3M");
    expect(events[0].params.transaction_id).toMatch(/^[0-9a-f]{24}$/);
    expect(tables.registration.updateMany.mock.calls[0]).toMatchObject([{ data: { status: "paid", gaVisit: null } }]);
  });

  it("un webhook livré deux fois compte un seul achat", async () => {
    tables.registration.findUnique.mockResolvedValue(registration());
    tables.registration.updateMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 });
    await Promise.all([markRegistrationPaid(pay), markRegistrationPaid(pay)]);
    expect(google).toHaveBeenCalledTimes(1);
  });

  it("sans accord au moment de commander, rien ne part, même si Ben confirme depuis son navigateur", async () => {
    tables.registration.findUnique.mockResolvedValue(registration({ gaVisit: null }));
    await markRegistrationPaid(pay);
    expect(google).not.toHaveBeenCalled();
  });

  it("deux versements : deux achats distincts, à leur montant, le second sans la visite d'origine", async () => {
    tables.registration.findUnique.mockResolvedValue(registration({ balanceUsd: 30_000, cohort: { id: 9, program: "ia", name: "Janvier", startsAt: new Date("2027-01-12") } }));
    tables.$transaction.mockResolvedValueOnce(true);
    await markRegistrationPaid({ ...pay, amountPaidUsdCents: 50_000 });
    tables.registration.findUnique.mockResolvedValue(registration({ status: "paid", balanceUsd: 30_000, cohort: { id: 9, program: "ia", name: "Janvier", startsAt: new Date("2027-01-12") } }));
    await markBalancePaid({ ...pay, amountPaidUsdCents: 30_000, method: "stripe" });
    const [first, second] = sent().map((s) => s.body.events[0].params);
    expect([first.value, second.value, first.brand]).toEqual([500, 300, "ia"]);
    expect(first.transaction_id).not.toBe(second.transaction_id);
    expect(second).not.toHaveProperty("session_id");
    expect(tables.registration.updateMany.mock.calls.at(-1)).toMatchObject([{ data: { gaVisit: null } }]);
  });

  it("une séance de conseil est un achat « conseil »", async () => {
    tables.serviceOrder.findUnique.mockResolvedValue({ id: 2, leadId: 3, reference: "CS-7K3M-9QXZ", status: "pending", amountUsd: 12_000, serviceCode: "bilan", gaVisit: "555.666", service: { name: "Bilan", creditable: false, sessionMinutes: 60 }, sessionsTotal: 1, bookingToken: "tok", requestedStart: null, lead: { email: "a@example.test", firstName: "A", country: "CM", unsubscribeToken: "u", status: "new" } });
    await markServiceOrderPaid({ ...pay, reference: "CS-7K3M-9QXZ", amountPaidUsdCents: 12_000 });
    expect(sent()[0].body.events[0]).toMatchObject({ name: "purchase", params: { value: 120, items: [{ item_id: "bilan", item_category: "conseil" }] } });
  });

  it("un « paid » sans détail d'achat n'envoie rien (inscription saisie par Ben)", async () => {
    await recordEvent({ name: "paid", leadId: 3, label: "manual" });
    expect(google).not.toHaveBeenCalled();
  });
});

describe("première campagne d'un prospect créé hors du scanner", () => {
  it("vient de son premier événement, sinon de l'adresse de la page, sinon de rien", async () => {
    request.cookies = { cb_v: "visitor-synthetic-0001" };
    const first = { utmSource: "linkedin", utmMedium: "social", utmCampaign: "c1", utmContent: null };
    tables.funnelEvent.findFirst.mockResolvedValueOnce(first);
    expect(await firstTouch()).toEqual(first);
    request.headers.referer = "https://www.example.test/rdv?utm_source=whatsapp&utm_campaign=c2&t=SECRET";
    expect(await firstTouch()).toEqual({ utmSource: "whatsapp", utmMedium: null, utmCampaign: "c2", utmContent: null });
    request.headers = {};
    expect(await firstTouch()).toEqual({});
  });
});
