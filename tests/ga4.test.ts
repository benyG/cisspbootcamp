import { beforeEach, describe, expect, it, vi } from "vitest";

const google = vi.hoisted(() => ({ accessToken: vi.fn(async () => ({ token: "test-token" })) }));
vi.mock("@/lib/calendar/google", () => google);

import { brandOfPage, consentCookie, ga4Event, measuredPath, measurementId, purchaseEvent, readConsent } from "@/lib/analytics/ga4";
import { ga4Problem, ga4Report, propertyOf, rowsOf } from "@/lib/analytics/ga4-data";

describe("GA4 : navigateur", () => {
  it("une propriété par marque, choisie par domaine ou chemin", () => {
    expect(measurementId(" g-abc123xyz ")).toBe("G-ABC123XYZ");
    expect(measurementId("UA-123")).toBeNull();
    expect(measurementId(undefined)).toBeNull();
    expect(brandOfPage("www.batisseur-ia.com", "/blog", "batisseur-ia.com")).toBe("ia");
    expect(brandOfPage("www.cisspbootcamp.online", "/ia/entreprises", "batisseur-ia.com")).toBe("ia");
    expect(brandOfPage("www.cisspbootcamp.online", "/blog/x", "batisseur-ia.com")).toBe("cissp");
    expect(brandOfPage("www.cisspbootcamp.online", "/iam", null)).toBe("cissp");
  });

  it("ne mesure jamais l'admin, l'API ni les liens privés", () => {
    for (const p of ["/admin", "/admin/leads", "/api/track", "/documents/x", "/rendu/1", "/desinscription", "/replays/a"]) expect(measuredPath(p)).toBe(false);
    for (const p of ["/", "/blog/article", "/ia", "/rdv/confirme", "/inscription/merci", "/entreprises"]) expect(measuredPath(p)).toBe(true);
  });

  it("consentement : refusé par défaut, lu dans le cookie", () => {
    expect(readConsent("")).toBeNull();
    expect(readConsent("a=1; cb_consent=granted; b=2")).toBe("granted");
    expect(readConsent("cb_consent=denied")).toBe("denied");
    expect(readConsent("cb_consent=yes")).toBeNull();
    expect(consentCookie("granted", true)).toMatch(/^cb_consent=granted; Max-Age=15552000; Path=\/; SameSite=Lax; Secure$/);
  });

  it("les événements du traceur existant, sans donnée personnelle", () => {
    expect(ga4Event("scanner_submit")).toEqual({ name: "generate_lead", params: { lead_type: "diagnostic" } });
    expect(ga4Event("quote_requested")).toEqual({ name: "generate_lead", params: { lead_type: "quote" } });
    expect(ga4Event("booking_done", { label: "discovery" })).toEqual({ name: "book_appointment", params: { label: "discovery" } });
    expect(ga4Event("cta_click", { label: "jean@example.com" })).toEqual({ name: "cta_click", params: {} });
    expect(ga4Event("landing_view")).toBeNull();
    expect(purchaseEvent({ reference: "REF-1", amountUsdCents: 49_900, item: "Cohorte de mars", brand: "cissp" })).toEqual({ name: "purchase", params: { transaction_id: "REF-1", value: 499, currency: "USD", item_name: "Cohorte de mars", item_brand: "cissp" } });
  });
});

describe("GA4 : lecture agrégée (Data API)", () => {
  const ENV = { GA4_PROPERTY_CISSP: "123456789", GA4_PROPERTY_IA: "properties/987654321" };
  beforeEach(() => google.accessToken.mockClear());

  it("une propriété par marque, jamais celle de l'autre", () => {
    expect(propertyOf("cissp", ENV)).toBe("123456789");
    expect(propertyOf("ia", ENV)).toBe("987654321");
    expect(propertyOf("ia", { GA4_PROPERTY_CISSP: "123456789" })).toBeNull();
  });

  it("sans propriété : le dit, n'appelle rien, aucun zéro inventé", async () => {
    const fetchImpl = vi.fn() as unknown as typeof fetch;
    const r = await ga4Report("ia", { env: {}, fetchImpl });
    expect(r).toMatchObject({ available: false, reason: expect.stringMatching(/GA4_PROPERTY_IA/) });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("lit les agrégats de la bonne propriété", async () => {
    const answer = { dimensionHeaders: [{ name: "sessionSource" }, { name: "sessionMedium" }], metricHeaders: [{ name: "sessions" }, { name: "keyEvents" }], rows: [{ dimensionValues: [{ value: "linkedin" }, { value: "social" }], metricValues: [{ value: "42" }, { value: "3" }] }], totals: [{ metricValues: [{ value: "42" }, { value: "3" }] }] };
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify(answer), { status: 200 })) as unknown as typeof fetch;
    const r = await ga4Report("ia", { env: ENV, fetchImpl, now: new Date("2026-12-19T10:00:00Z"), days: 7 });
    expect(r).toMatchObject({ available: true, property: "987654321", from: "2026-12-12", to: "2026-12-18", rows: [{ sessionSource: "linkedin", sessionMedium: "social", sessions: 42, keyEvents: 3 }], totals: { sessions: 42, keyEvents: 3 } });
    const [url, init] = (fetchImpl as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls[0]!;
    expect(url).toBe("https://analyticsdata.googleapis.com/v1beta/properties/987654321:runReport");
    expect(JSON.parse(init.body as string).dateRanges).toEqual([{ startDate: "2026-12-12", endDate: "2026-12-18" }]);
  });

  it("explique un refus de Google", async () => {
    expect(ga4Problem(403, "SERVICE_DISABLED")).toMatch(/Analytics Data API/);
    expect(ga4Problem(403, "Request had insufficient authentication scopes.")).toMatch(/Ajouter l’accès/);
    expect(ga4Problem(403, "User does not have sufficient permissions")).toMatch(/Lecteur/);
    const fetchImpl = vi.fn(async () => new Response("nope", { status: 404 })) as unknown as typeof fetch;
    expect(await ga4Report("cissp", { env: ENV, fetchImpl })).toMatchObject({ available: false, reason: expect.stringMatching(/introuvable/) });
    google.accessToken.mockRejectedValueOnce(new Error("no credential"));
    expect(await ga4Report("cissp", { env: ENV, fetchImpl })).toMatchObject({ available: false, reason: expect.stringMatching(/Aucune connexion Google/) });
  });

  it("réponse vide : zéro ligne, totaux à zéro réels", () => {
    expect(rowsOf({})).toEqual({ columns: [], rows: [], totals: {}, sampled: false });
  });
});
